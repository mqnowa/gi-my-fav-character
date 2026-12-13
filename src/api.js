const CACHE_KEY = "genshin_fav_chars_cache_v2";
const LEGACY_CACHE_KEYS = ["genshin_fav_chars_cache_v1"];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const API_ENDPOINTS = [
  "https://genshin-db-api.vercel.app/api/v5/characters?query=names&matchCategories=true&verboseCategories=true&queryLanguages=Japanese&resultLanguage=Japanese",
  "https://genshin-db-api.vercel.app/api/v5/characters?query=names&matchCategories=true&verboseCategories=true&resultLanguage=Japanese",
];

const ELEMENT_TYPE_MAP = {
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

const ASSOCIATION_PREFIX_REGION_MAP = [
  ["ASSOC_MONDSTADT", "モンド"],
  ["ASSOC_LIYUE", "璃月"],
  ["ASSOC_INAZUMA", "稲妻"],
  ["ASSOC_SUMERU", "スメール"],
  ["ASSOC_FONTAINE", "フォンテーヌ"],
  ["ASSOC_NATLAN", "ナタ"],
  ["ASSOC_NODKRAI", "ナド・クライ"],
  ["ASSOC_SNEZHNAYA", "スネージナヤ"],
  ["ASSOC_FATUI", "スネージナヤ"],
];

const EMPTY_VALUE_SET = new Set(["", "無", "なし", "無し", "None", "none", "Unknown", "unknown", "-", "——"]);

function normalizeElement(raw) {
  if (raw?.elementType && raw.elementType in ELEMENT_TYPE_MAP) {
    return ELEMENT_TYPE_MAP[raw.elementType];
  }
  const text = String(raw?.elementText ?? raw?.element ?? "").trim();
  if (EMPTY_VALUE_SET.has(text)) {
    return "";
  }
  return text.replace(/元素$/, "");
}

function normalizeWeapon(raw) {
  if (raw?.weaponType && raw.weaponType in WEAPON_TYPE_MAP) {
    return WEAPON_TYPE_MAP[raw.weaponType];
  }
  return String(raw?.weaponText ?? raw?.weapontype ?? raw?.weapon ?? "").trim();
}

/**
 * associationType のプレフィックスから地域を解決する
 * （genshin-db-api で region が未定義のスネージナヤ系・ナドクライ系等を正確に分類）
 */
function resolveRegionFromAssociation(associationType) {
  const assoc = String(associationType ?? "").trim().toUpperCase();
  if (!assoc) return "";
  for (const [prefix, regionName] of ASSOCIATION_PREFIX_REGION_MAP) {
    if (assoc === prefix || assoc.startsWith(`${prefix}_`)) {
      return regionName;
    }
  }
  return "";
}

/**
 * 地域未設定のキャラクターを、実装バージョン（version）に対応する実装時期の地域へ割り当てる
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

export function normalizeRegion(raw) {
  const explicitRegion = String(raw?.region ?? "").trim();
  if (!EMPTY_VALUE_SET.has(explicitRegion)) {
    return explicitRegion;
  }

  const fromAssociation = resolveRegionFromAssociation(raw?.associationType);
  if (fromAssociation) {
    return fromAssociation;
  }

  return resolveRegionFromVersion(raw?.version);
}

function extractInternalName(filenameIcon, fallbackId) {
  if (typeof filenameIcon === "string" && filenameIcon.startsWith("UI_AvatarIcon_")) {
    return filenameIcon.slice("UI_AvatarIcon_".length);
  }
  if (typeof filenameIcon === "string" && filenameIcon.length > 0) {
    return filenameIcon;
  }
  return String(fallbackId ?? "").replace(/[^A-Za-z0-9_-]/g, "");
}

export function normalizeCharacter(raw) {
  if (!raw || typeof raw !== "object" || !raw.name) {
    return null;
  }

  const filenameIcon = String(raw?.images?.filename_icon ?? "").trim();
  const id = extractInternalName(filenameIcon, raw.id ?? raw.name);
  if (!id) {
    return null;
  }

  const filenameGacha =
    String(raw?.images?.filename_gachaSplash ?? "").trim() || `UI_Gacha_AvatarImg_${id}`;
  const iconAsset = filenameIcon || `UI_AvatarIcon_${id}`;

  const parsedRarity = Number(raw.rarity);
  const rarity = parsedRarity === 5 ? 5 : 4;
  const element = normalizeElement(raw);
  const weapon = normalizeWeapon(raw);
  const region = normalizeRegion(raw);

  // 旅人・ドール等の主人公／カスタムアバターを構造フィールドから判定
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
    version: String(raw.version ?? "").trim(),
    isTraveler,
    gachaImageUrl: `https://enka.network/ui/${filenameGacha}.png`,
    iconImageUrl: `https://enka.network/ui/${iconAsset}.png`,
  };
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
    // localStorage 容量超過やプライベートモード時は無視して続行
  }
  return payload;
}

async function fetchFromApi() {
  let lastError = null;

  for (const endpoint of API_ENDPOINTS) {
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

      const items = Array.from(deduped.values()).sort((a, b) => {
        if (b.rarity !== a.rarity) return b.rarity - a.rarity;
        return a.name.localeCompare(b.name, "ja");
      });

      if (items.length === 0) {
        throw new Error("有効なキャラクターデータを抽出できませんでした");
      }

      return items;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("キャラクターデータの取得に失敗しました");
}

/**
 * キャラクター一覧を取得する（24時間TTL付き localStorage キャッシュを使用）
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
    const items = await fetchFromApi();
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
