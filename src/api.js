const CACHE_KEY = "genshin_fav_chars_cache_v3";
const LEGACY_CACHE_KEYS = ["genshin_fav_chars_cache_v1", "genshin_fav_chars_cache_v2"];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const PROJECT_AMBER_AVATAR_ENDPOINT = "https://gi.yatta.moe/api/v2/jp/avatar";

const FALLBACK_GENSHIN_DB_ENDPOINTS = [
  "https://genshin-db-api.vercel.app/api/v5/characters?query=names&matchCategories=true&verboseCategories=true&queryLanguages=Japanese&resultLanguage=Japanese",
  "https://genshin-db-api.vercel.app/api/v5/characters?query=names&matchCategories=true&verboseCategories=true&resultLanguage=Japanese",
];

const ELEMENT_CODE_MAP = {
  // Project Amber
  Fire: "炎",
  Water: "水",
  Wind: "風",
  Electric: "雷",
  Grass: "草",
  Ice: "氷",
  Rock: "岩",
  // genshin-db-api
  ELEMENT_PYRO: "炎",
  ELEMENT_HYDRO: "水",
  ELEMENT_ANEMO: "風",
  ELEMENT_ELECTRO: "雷",
  ELEMENT_DENDRO: "草",
  ELEMENT_CRYO: "氷",
  ELEMENT_GEO: "岩",
  ELEMENT_NONE: "",
};

const WEAPON_TYPE_MAP = {
  WEAPON_SWORD_ONE_HAND: "片手剣",
  WEAPON_CLAYMORE: "両手剣",
  WEAPON_POLE: "長柄武器",
  WEAPON_CATALYST: "法器",
  WEAPON_BOW: "弓",
};

const REGION_CODE_PREFIX_MAP = [
  ["MONDSTADT", "モンド"],
  ["LIYUE", "璃月"],
  ["INAZUMA", "稲妻"],
  ["SUMERU", "スメール"],
  ["FONTAINE", "フォンテーヌ"],
  ["NATLAN", "ナタ"],
  ["NODKRAI", "ナド・クライ"],
  ["SNEZHNAYA", "スネージナヤ"],
  ["FATUI", "スネージナヤ"],
];

// 各メジャーバージョンの開始タイムスタンプ（Unix秒, UTC基準）
const REGION_RELEASE_BOUNDARIES = [
  { startSec: Date.UTC(2026, 7, 10) / 1000, region: "スネージナヤ" }, // 7.0 (2026-08-10〜)
  { startSec: Date.UTC(2025, 6, 30) / 1000, region: "ナド・クライ" }, // 5.8 / 6.x (2025-07-30〜)
  { startSec: Date.UTC(2024, 7, 28) / 1000, region: "ナタ" },         // 5.0 (2024-08-28〜)
  { startSec: Date.UTC(2023, 7, 16) / 1000, region: "フォンテーヌ" }, // 4.0 (2023-08-16〜)
  { startSec: Date.UTC(2022, 7, 24) / 1000, region: "スメール" },     // 3.0 (2022-08-24〜)
  { startSec: Date.UTC(2021, 6, 21) / 1000, region: "稲妻" },         // 2.0 (2021-07-21〜)
];

const EMPTY_VALUE_SET = new Set([
  "",
  "無",
  "なし",
  "無し",
  "None",
  "none",
  "Unknown",
  "unknown",
  "-",
  "——",
]);

function extractInternalName(filenameIcon, fallbackId) {
  if (typeof filenameIcon === "string" && filenameIcon.startsWith("UI_AvatarIcon_")) {
    return filenameIcon.slice("UI_AvatarIcon_".length);
  }
  if (typeof filenameIcon === "string" && filenameIcon.length > 0) {
    return filenameIcon;
  }
  return String(fallbackId ?? "").replace(/[^A-Za-z0-9_-]/g, "");
}

function resolveRegionFromCode(code) {
  const normalized = String(code ?? "")
    .trim()
    .toUpperCase()
    .replace(/^ASSOC_/, "");
  if (!normalized) return "";
  for (const [prefix, regionName] of REGION_CODE_PREFIX_MAP) {
    if (normalized === prefix || normalized.startsWith(`${prefix}_`)) {
      return regionName;
    }
  }
  return "";
}

/**
 * 実装日（Unix秒タイムスタンプ）から実装時期の地域を割り当てる
 */
export function resolveRegionFromReleaseTimestamp(releaseSec) {
  const sec = Number(releaseSec);
  if (!Number.isFinite(sec) || sec <= 0) {
    return "モンド";
  }
  for (const boundary of REGION_RELEASE_BOUNDARIES) {
    if (sec >= boundary.startSec) {
      return boundary.region;
    }
  }
  return "モンド";
}

/**
 * 実装バージョン文字列（genshin-db-api フォールバック用）から地域を割り当てる
 */
export function resolveRegionFromVersion(version) {
  const text = String(version ?? "").trim();
  const match = text.match(/^(\d+)(?:\.(\d+))?/);
  if (!match) {
    return "モンド";
  }
  const major = Number(match[1]);
  const minor = Number(match[2] ?? 0);

  if (major <= 1) return "モンド";
  if (major === 2) return "稲妻";
  if (major === 3) return "スメール";
  if (major === 4) return "フォンテーヌ";
  if (major === 5) return minor >= 8 ? "ナド・クライ" : "ナタ";
  if (major === 6) return "ナド・クライ";
  return "スネージナヤ";
}

/**
 * Project Amber API (gi.yatta.moe/api/v2/jp/avatar) の1エントリを正規化する
 */
export function normalizeAmberCharacter(raw) {
  if (!raw || typeof raw !== "object" || !raw.name) {
    return null;
  }
  // 未実装ベータエントリは除外
  if (raw.beta === true) {
    return null;
  }

  const iconAsset = String(raw.icon ?? "").trim();
  const id = extractInternalName(iconAsset, raw.route ?? raw.id);
  if (!id) {
    return null;
  }

  const rarity = Number(raw.rank) === 5 ? 5 : 4;
  const weapon = WEAPON_TYPE_MAP[raw.weaponType] || String(raw.weaponType ?? "").trim();
  const isMainActor =
    String(raw.region ?? "").toUpperCase() === "MAINACTOR" ||
    /(Player|Mannequin)(Boy|Girl)/i.test(iconAsset);

  const isPlayerTraveler = /Player(Boy|Girl)/i.test(iconAsset);
  const rawElement = raw.element ? ELEMENT_CODE_MAP[raw.element] || "" : "";
  const element = isMainActor ? "" : rawElement;

  const regionFromCode = resolveRegionFromCode(raw.region);
  const region = isPlayerTraveler
    ? "モンド"
    : regionFromCode || resolveRegionFromReleaseTimestamp(raw.release);

  let displayName = String(raw.name).trim();
  if (isPlayerTraveler && !/[（(]/.test(displayName)) {
    displayName = /Boy/i.test(iconAsset) ? `${displayName}（男）` : `${displayName}（女）`;
  }

  const gachaAsset = `UI_Gacha_AvatarImg_${id}`;
  const resolvedIcon = iconAsset || `UI_AvatarIcon_${id}`;

  return {
    id,
    name: displayName,
    rarity,
    element,
    region,
    weapon,
    release: Number(raw.release) || 0,
    isTraveler: isMainActor || element === "",
    gachaImageUrl: `https://enka.network/ui/${gachaAsset}.png`,
    gachaFallbackUrl: `https://gi.yatta.moe/assets/UI/${gachaAsset}.png`,
    iconImageUrl: `https://enka.network/ui/${resolvedIcon}.png`,
    iconFallbackUrl: `https://gi.yatta.moe/assets/UI/${resolvedIcon}.png`,
  };
}

/**
 * genshin-db-api（障害時フォールバック用）の1エントリを正規化する
 */
export function normalizeCharacter(raw) {
  if (!raw || typeof raw !== "object" || !raw.name) {
    return null;
  }

  const filenameIcon = String(raw?.images?.filename_icon ?? "").trim();
  const id = extractInternalName(filenameIcon, raw.id ?? raw.name);
  if (!id) {
    return null;
  }

  const gachaAsset =
    String(raw?.images?.filename_gachaSplash ?? "").trim() || `UI_Gacha_AvatarImg_${id}`;
  const iconAsset = filenameIcon || `UI_AvatarIcon_${id}`;

  const rarity = Number(raw.rarity) === 5 ? 5 : 4;

  let element = "";
  if (raw.elementType && raw.elementType in ELEMENT_CODE_MAP) {
    element = ELEMENT_CODE_MAP[raw.elementType];
  } else {
    const text = String(raw.elementText ?? raw.element ?? "").trim();
    element = EMPTY_VALUE_SET.has(text) ? "" : text.replace(/元素$/, "");
  }

  const weapon =
    (raw.weaponType && WEAPON_TYPE_MAP[raw.weaponType]) ||
    String(raw.weaponText ?? raw.weapontype ?? raw.weapon ?? "").trim();

  const explicitRegion = String(raw.region ?? "").trim();
  const region = !EMPTY_VALUE_SET.has(explicitRegion)
    ? explicitRegion
    : resolveRegionFromCode(raw.associationType) || resolveRegionFromVersion(raw.version);

  const isTraveler =
    raw.associationType === "ASSOC_MAINACTOR" ||
    raw.elementType === "ELEMENT_NONE" ||
    element === "" ||
    /(Player|Mannequin)(Boy|Girl)/i.test(filenameIcon);

  return {
    id,
    name: String(raw.name).trim(),
    rarity,
    element,
    region,
    weapon,
    release: 0,
    isTraveler,
    gachaImageUrl: `https://enka.network/ui/${gachaAsset}.png`,
    gachaFallbackUrl: `https://gi.yatta.moe/assets/UI/${gachaAsset}.png`,
    iconImageUrl: `https://enka.network/ui/${iconAsset}.png`,
    iconFallbackUrl: `https://gi.yatta.moe/assets/UI/${iconAsset}.png`,
  };
}

function sortCharacters(items) {
  return items.sort((a, b) => {
    if (b.rarity !== a.rarity) return b.rarity - a.rarity;
    return a.name.localeCompare(b.name, "ja");
  });
}

async function fetchFromProjectAmber() {
  const response = await fetch(PROJECT_AMBER_AVATAR_ENDPOINT, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const json = await response.json();
  const rawItems = Object.values(json?.data?.items || {});
  if (rawItems.length === 0) {
    throw new Error("キャラクター一覧が空でした");
  }

  const deduped = new Map();
  for (const raw of rawItems) {
    const item = normalizeAmberCharacter(raw);
    if (!item) continue;
    // 旅人（元素別エントリ）など同一内部IDは最初の1件に統合
    if (!deduped.has(item.id)) {
      deduped.set(item.id, item);
    }
  }

  const items = sortCharacters(Array.from(deduped.values()));
  if (items.length === 0) {
    throw new Error("有効なキャラクターデータを抽出できませんでした");
  }
  return items;
}

async function fetchFromGenshinDbFallback() {
  let lastError = null;
  for (const endpoint of FALLBACK_GENSHIN_DB_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error("空のレスポンスが返却されました");
      }

      const deduped = new Map();
      for (const raw of data) {
        const item = normalizeCharacter(raw);
        if (!item) continue;
        if (!deduped.has(item.id)) {
          deduped.set(item.id, item);
        }
      }

      const items = sortCharacters(Array.from(deduped.values()));
      if (items.length > 0) {
        return items;
      }
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("フォールバックAPIからの取得に失敗しました");
}

function cleanupLegacyCaches() {
  try {
    for (const key of LEGACY_CACHE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

function readCache() {
  cleanupLegacyCaches();
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.fetchedAt !== "number" || !Array.isArray(parsed.items)) {
      return null;
    }
    if (parsed.items.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(items) {
  const payload = {
    fetchedAt: Date.now(),
    items,
  };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  return payload;
}

async function fetchAllCharactersFromRemote() {
  try {
    return await fetchFromProjectAmber();
  } catch {
    return await fetchFromGenshinDbFallback();
  }
}

/**
 * キャラクター一覧を取得する（24時間TTL付き localStorage キャッシュを使用）
 * プライマリ: Project Amber API (gi.yatta.moe) / フォールバック: genshin-db-api
 * @param {{ forceRefresh?: boolean }} options
 */
export async function loadCharacters({ forceRefresh = false } = {}) {
  const cached = readCache();
  const isFresh = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (!forceRefresh && isFresh) {
    return {
      items: cached.items,
      fetchedAt: cached.fetchedAt,
      fromCache: true,
      staleFallback: false,
    };
  }

  try {
    const items = await fetchAllCharactersFromRemote();
    const saved = writeCache(items);
    return {
      items,
      fetchedAt: saved.fetchedAt,
      fromCache: false,
      staleFallback: false,
    };
  } catch (error) {
    if (cached && cached.items.length > 0) {
      return {
        items: cached.items,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        staleFallback: true,
        error,
      };
    }
    throw error;
  }
}

export function clearCharactersCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
