import { getGroupMarkUrls } from "./groups.js";

const CACHE_STORAGE_NAME = "gi-fav-assets-v1";
const MAX_PERSISTENT_ENTRIES = 250;
const MAX_ARTWORK_LRU = 36;
const MAX_MARK_LRU = 32;
const NEGATIVE_TTL_MS = 6 * 60 * 60 * 1000; // 6時間

/**
 * 単純かつ安全な LRU キャッシュ（追い出し時に ImageBitmap.close() で GPU メモリを解放）
 */
export class BitmapLruCache {
  constructor(maxSize) {
    this.maxSize = maxSize;
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return null;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  has(key) {
    return this.map.has(key);
  }

  set(key, value) {
    if (this.map.has(key)) {
      const prev = this.map.get(key);
      this.map.delete(key);
      if (prev && prev !== value && typeof prev.close === "function") {
        try {
          prev.close();
        } catch {
          // ignore
        }
      }
    }
    this.map.set(key, value);

    while (this.map.size > this.maxSize) {
      const oldestKey = this.map.keys().next().value;
      const oldestVal = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldestVal && typeof oldestVal.close === "function") {
        try {
          oldestVal.close();
        } catch {
          // ignore
        }
      }
    }
  }

  clear() {
    for (const val of this.map.values()) {
      if (val && typeof val.close === "function") {
        try {
          val.close();
        } catch {
          // ignore
        }
      }
    }
    this.map.clear();
  }

  get size() {
    return this.map.size;
  }
}

const artworkLru = new BitmapLruCache(MAX_ARTWORK_LRU);
const markLru = new BitmapLruCache(MAX_MARK_LRU);

// 解決済みマッピングのみ保持（実体ビットマップは常に LRU から取り出し、close 済み参照を構造的に防止）
const characterResolvedUrlMap = new Map(); // charId -> { url, isIconFallback }
const markResolvedUrlMap = new Map(); // `${mode}|${groupName}` -> url | null

// 404 / 取得失敗のネガティブキャッシュ（url -> timestamp）
const failedUrlMap = new Map();

// 同一URLへの同時リクエスト重複排除
const inflightRequests = new Map();

let cacheStoragePromise = null;

function isNegativeCached(url) {
  const failedAt = failedUrlMap.get(url);
  if (failedAt === undefined) return false;
  if (Date.now() - failedAt < NEGATIVE_TTL_MS) {
    return true;
  }
  failedUrlMap.delete(url);
  return false;
}

function recordFailure(url) {
  failedUrlMap.set(url, Date.now());
}

async function openPersistentCache() {
  if (typeof caches === "undefined" || !caches || typeof caches.open !== "function") {
    return null;
  }
  if (!cacheStoragePromise) {
    cacheStoragePromise = caches.open(CACHE_STORAGE_NAME).catch(() => null);
  }
  return cacheStoragePromise;
}

async function prunePersistentCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_PERSISTENT_ENTRIES) return;
    const excess = keys.length - MAX_PERSISTENT_ENTRIES;
    await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
  } catch {
    // ignore
  }
}

function decodeBlobViaImage(blob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("画像のデコードに失敗しました"));
    };
    img.src = objectUrl;
  });
}

async function decodeBlobToDrawable(blob) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(blob);
    } catch {
      // createImageBitmap 非対応形式などは HTMLImageElement へフォールバック
    }
  }
  return decodeBlobViaImage(blob);
}

function loadViaHtmlImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${url}`));
    img.src = url;
  });
}

async function fetchImageBlobWithPersistentCache(url) {
  const cache = await openPersistentCache();

  // L2: Cache Storage から検索
  if (cache) {
    try {
      const cachedRes = await cache.match(url);
      if (cachedRes && cachedRes.ok) {
        return await cachedRes.blob();
      }
    } catch {
      // Cache Storage 読み取り失敗時はネットワークへフォールバック
    }
  }

  // L3: ネットワーク取得（CORS）
  const response = await fetch(url, {
    method: "GET",
    mode: "cors",
    credentials: "omit",
  });

  if (!response.ok) {
    const err = new Error(`HTTP ${response.status}: ${url}`);
    err.status = response.status;
    throw err;
  }

  if (cache) {
    cache
      .put(url, response.clone())
      .then(() => prunePersistentCache(cache))
      .catch(() => {
        // 容量制限やプライベートモード時は無視
      });
  }

  return await response.blob();
}

/**
 * URL から Canvas 描画可能オブジェクト（ImageBitmap / HTMLImageElement）を取得する
 * L1 (LRU) -> ネガティブキャッシュ確認 -> L2 (Cache Storage) -> L3 (fetch)
 */
export function loadCachedImage(url, { bucket = "artwork" } = {}) {
  if (!url) {
    return Promise.reject(new Error("画像URLが空です"));
  }

  const lru = bucket === "mark" ? markLru : artworkLru;
  const hit = lru.get(url);
  if (hit) {
    return Promise.resolve(hit);
  }

  if (isNegativeCached(url)) {
    return Promise.reject(new Error(`Negative cached: ${url}`));
  }

  const inflightKey = `${bucket}|${url}`;
  if (inflightRequests.has(inflightKey)) {
    return inflightRequests.get(inflightKey);
  }

  const task = (async () => {
    try {
      const blob = await fetchImageBlobWithPersistentCache(url);
      const drawable = await decodeBlobToDrawable(blob);
      lru.set(url, drawable);
      return drawable;
    } catch (error) {
      // HTTP 4xx/5xx（明確な 404 等）は即座にネガティブキャッシュへ記録
      if (error && typeof error.status === "number") {
        recordFailure(url);
        throw error;
      }
      // fetch が環境要因で失敗した場合のみ HTMLImageElement で最終試行
      try {
        const img = await loadViaHtmlImage(url);
        lru.set(url, img);
        return img;
      } catch (fallbackError) {
        recordFailure(url);
        throw fallbackError;
      }
    } finally {
      inflightRequests.delete(inflightKey);
    }
  })();

  inflightRequests.set(inflightKey, task);
  return task;
}

/**
 * L1 メモリキャッシュから同期的にキャラ画像を取得する（未ロード時は null）
 */
export function getCachedCharacterArtworkSync(character) {
  if (!character) return null;
  const resolved = characterResolvedUrlMap.get(character.id);
  if (resolved) {
    const img = artworkLru.get(resolved.url);
    if (img) {
      return { img, isIconFallback: resolved.isIconFallback };
    }
  }
  const gachaUrls = [character.gachaImageUrl, character.gachaFallbackUrl].filter(Boolean);
  for (const url of gachaUrls) {
    const hit = artworkLru.get(url);
    if (hit) {
      return { img: hit, isIconFallback: false };
    }
  }
  const allGachaFailed = gachaUrls.length > 0 && gachaUrls.every((u) => isNegativeCached(u));
  if (allGachaFailed) {
    const iconUrls = [character.iconImageUrl, character.iconFallbackUrl].filter(Boolean);
    for (const url of iconUrls) {
      const hit = artworkLru.get(url);
      if (hit) {
        return { img: hit, isIconFallback: true };
      }
    }
  }
  return null;
}

/**
 * キャラの立ち絵（Enka -> Project Amber -> アイコンへ自動フォールバック）を 3 層キャッシュ経由で読み込む
 */
export async function loadCharacterArtwork(character) {
  if (!character) return null;

  const syncHit = getCachedCharacterArtworkSync(character);
  if (syncHit) return syncHit;

  const resolved = characterResolvedUrlMap.get(character.id);
  if (resolved) {
    try {
      const img = await loadCachedImage(resolved.url, { bucket: "artwork" });
      return { img, isIconFallback: resolved.isIconFallback };
    } catch {
      characterResolvedUrlMap.delete(character.id);
    }
  }

  const gachaCandidates = [character.gachaImageUrl, character.gachaFallbackUrl].filter(Boolean);
  for (const url of gachaCandidates) {
    try {
      const img = await loadCachedImage(url, { bucket: "artwork" });
      characterResolvedUrlMap.set(character.id, { url, isIconFallback: false });
      return { img, isIconFallback: false };
    } catch {
      // 次の立ち絵候補へ
    }
  }

  const iconCandidates = [character.iconImageUrl, character.iconFallbackUrl].filter(Boolean);
  for (const url of iconCandidates) {
    try {
      const img = await loadCachedImage(url, { bucket: "artwork" });
      characterResolvedUrlMap.set(character.id, { url, isIconFallback: true });
      return { img, isIconFallback: true };
    } catch {
      // 次のアイコン候補へ
    }
  }

  return null;
}

/**
 * L1 メモリキャッシュから同期的にグループアイコンを取得する
 * - 取得済み: ImageBitmap / HTMLImageElement
 * - 全候補失敗が確定済み: false
 * - 未取得: undefined
 */
export function getCachedGroupMarkSync(mode, groupName) {
  const key = `${mode}|${groupName}`;
  if (markResolvedUrlMap.has(key)) {
    const url = markResolvedUrlMap.get(key);
    if (url === null) return false;
    const hit = markLru.get(url);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * グループアイコン（元素・地域・武器種）を 3 層キャッシュ経由で読み込む
 */
export async function loadGroupMarkImage(mode, groupName) {
  const key = `${mode}|${groupName}`;
  const syncHit = getCachedGroupMarkSync(mode, groupName);
  if (syncHit === false) return null;
  if (syncHit) return syncHit;

  const urls = getGroupMarkUrls(mode, groupName);
  for (const url of urls) {
    try {
      const img = await loadCachedImage(url, { bucket: "mark" });
      markResolvedUrlMap.set(key, url);
      return img;
    } catch {
      // 次のフォールバックURLへ
    }
  }
  markResolvedUrlMap.set(key, null);
  return null;
}

/**
 * キャラ立ち絵をバックグラウンドで先読みする（データ節約モード時は抑止）
 */
export function prefetchCharacterArtwork(character) {
  if (!character) return;
  if (typeof navigator !== "undefined" && navigator.connection?.saveData) {
    return;
  }
  if (getCachedCharacterArtworkSync(character)) return;
  loadCharacterArtwork(character).catch(() => {
    // 先読み失敗は無視
  });
}

/**
 * ネガティブキャッシュおよび L1 / L2 画像キャッシュをクリアする
 */
export async function clearImageCaches({ clearPersistent = true } = {}) {
  failedUrlMap.clear();
  characterResolvedUrlMap.clear();
  markResolvedUrlMap.clear();
  artworkLru.clear();
  markLru.clear();

  if (clearPersistent && typeof caches !== "undefined" && typeof caches.delete === "function") {
    cacheStoragePromise = null;
    try {
      await caches.delete(CACHE_STORAGE_NAME);
    } catch {
      // ignore
    }
  }
}

export function getImageCacheDebugStats() {
  return {
    artworkLruSize: artworkLru.size,
    markLruSize: markLru.size,
    negativeCount: failedUrlMap.size,
  };
}
