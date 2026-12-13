export const GROUP_MODES = {
  element: {
    key: "element",
    label: "元素ごと",
    shortLabel: "元素",
    heading: "元素ごとのお気に入り",
  },
  region: {
    key: "region",
    label: "地域ごと",
    shortLabel: "地域",
    heading: "地域ごとのお気に入り",
  },
  weapon: {
    key: "weapon",
    label: "武器ごと",
    shortLabel: "武器",
    heading: "武器ごとのお気に入り",
  },
};

export const ELEMENT_ORDER = ["炎", "水", "風", "雷", "草", "氷", "岩"];

export const BASE_REGION_ORDER = [
  "モンド",
  "璃月",
  "稲妻",
  "スメール",
  "フォンテーヌ",
  "ナタ",
  "ナド・クライ",
  "スネージナヤ",
];

export const WEAPON_ORDER = ["片手剣", "両手剣", "長柄武器", "法器", "弓"];

export const ELEMENT_COLORS = {
  炎: { accent: "#D9534F", bgTop: "#4A1E22", bgBottom: "#1E1218" },
  水: { accent: "#3B82F6", bgTop: "#1A335C", bgBottom: "#101829" },
  風: { accent: "#2EB89A", bgTop: "#17423B", bgBottom: "#101D1E" },
  雷: { accent: "#8B5CF6", bgTop: "#332259", bgBottom: "#171327" },
  草: { accent: "#52B74A", bgTop: "#204224", bgBottom: "#121D16" },
  氷: { accent: "#4DB6D6", bgTop: "#1C3F52", bgBottom: "#111B24" },
  岩: { accent: "#C89B3C", bgTop: "#47371B", bgBottom: "#1D1812" },
};

const GROUP_FALLBACK_PALETTE = [
  { accent: "#3361DB", bgTop: "#1E2D52", bgBottom: "#111624" },
  { accent: "#2E8B78", bgTop: "#1A3D37", bgBottom: "#101C1B" },
  { accent: "#8E57C7", bgTop: "#31224D", bgBottom: "#161324" },
  { accent: "#C27D2C", bgTop: "#463119", bgBottom: "#1C1611" },
  { accent: "#3B8EA5", bgTop: "#1B3B48", bgBottom: "#101A22" },
  { accent: "#C95A5A", bgTop: "#472125", bgBottom: "#1D1317" },
  { accent: "#529E56", bgTop: "#1F3E23", bgBottom: "#121C15" },
  { accent: "#5B78A8", bgTop: "#1F2C45", bgBottom: "#121724" },
];

/**
 * 公式アセットの元素・地域・武器種アイコン URL（すべて CORS: * 対応 CDN）
 * 配列順でフォールバック読み込みする
 */
const OFFICIAL_ELEMENT_MARK_URLS = {
  炎: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Fire.png",
    "https://enka.network/ui/UI_Buff_Element_Fire.png",
  ],
  水: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Water.png",
    "https://enka.network/ui/UI_Buff_Element_Water.png",
  ],
  風: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Wind.png",
    "https://enka.network/ui/UI_Buff_Element_Wind.png",
  ],
  雷: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Electric.png",
    "https://enka.network/ui/UI_Buff_Element_Electric.png",
  ],
  草: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Grass.png",
    "https://enka.network/ui/UI_Buff_Element_Grass.png",
  ],
  氷: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Ice.png",
  ],
  岩: [
    "https://gi.yatta.moe/assets/UI/UI_Buff_Element_Rock.png",
    "https://enka.network/ui/UI_Buff_Element_Rock.png",
  ],
};

const OFFICIAL_REGION_MARK_URLS = {
  モンド: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Mengde.png",
    "https://enka.network/ui/UI_ChapterIcon_Mengde.png",
  ],
  璃月: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Liyue.png",
    "https://enka.network/ui/UI_ChapterIcon_Liyue.png",
  ],
  稲妻: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Inazuma.png",
    "https://enka.network/ui/UI_ChapterIcon_Inazuma.png",
  ],
  スメール: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Sumeru.png",
    "https://enka.network/ui/UI_ChapterIcon_Sumeru.png",
  ],
  フォンテーヌ: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Fontaine.png",
  ],
  ナタ: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Natlan.png",
  ],
  "ナド・クライ": [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_NodKrai.png",
  ],
  スネージナヤ: [
    "https://gi.yatta.moe/assets/UI/chapter/UI_ChapterIcon_Snezhnaya.png",
  ],
};

const OFFICIAL_WEAPON_MARK_URLS = {
  片手剣: [
    "https://enka.network/ui/UI_GachaTypeIcon_Sword.png",
    "https://gi.yatta.moe/assets/UI/UI_GachaTypeIcon_Sword.png",
  ],
  両手剣: [
    "https://enka.network/ui/UI_GachaTypeIcon_Claymore.png",
    "https://gi.yatta.moe/assets/UI/UI_GachaTypeIcon_Claymore.png",
  ],
  長柄武器: [
    "https://enka.network/ui/UI_GachaTypeIcon_Pole.png",
    "https://gi.yatta.moe/assets/UI/UI_GachaTypeIcon_Pole.png",
  ],
  法器: [
    "https://enka.network/ui/UI_GachaTypeIcon_Catalyst.png",
    "https://gi.yatta.moe/assets/UI/UI_GachaTypeIcon_Catalyst.png",
  ],
  弓: [
    "https://enka.network/ui/UI_GachaTypeIcon_Bow.png",
    "https://gi.yatta.moe/assets/UI/UI_GachaTypeIcon_Bow.png",
  ],
};

export function getGroupMarkUrls(mode, groupName) {
  if (mode === "element") {
    return OFFICIAL_ELEMENT_MARK_URLS[groupName] || [];
  }
  if (mode === "region") {
    return OFFICIAL_REGION_MARK_URLS[groupName] || [];
  }
  if (mode === "weapon") {
    return OFFICIAL_WEAPON_MARK_URLS[groupName] || [];
  }
  return [];
}

export function getGroupColor(mode, groupName, index = 0) {
  if (mode === "element" && ELEMENT_COLORS[groupName]) {
    return ELEMENT_COLORS[groupName];
  }
  return GROUP_FALLBACK_PALETTE[index % GROUP_FALLBACK_PALETTE.length];
}

export function getModeGroups(mode, characters = [], { includeTraveler = false } = {}) {
  if (mode === "element") {
    return [...ELEMENT_ORDER];
  }

  if (mode === "region") {
    const known = new Set(BASE_REGION_ORDER);
    const dynamicRegions = [];
    for (const char of characters) {
      if (!includeTraveler && char.isTraveler) continue;
      if (char.region && !known.has(char.region)) {
        known.add(char.region);
        dynamicRegions.push(char.region);
      }
    }
    dynamicRegions.sort((a, b) => a.localeCompare(b, "ja"));
    return [...BASE_REGION_ORDER, ...dynamicRegions];
  }

  if (mode === "weapon") {
    const known = new Set(WEAPON_ORDER);
    const dynamicWeapons = [];
    for (const char of characters) {
      if (!includeTraveler && char.isTraveler) continue;
      if (char.weapon && !known.has(char.weapon)) {
        known.add(char.weapon);
        dynamicWeapons.push(char.weapon);
      }
    }
    return [...WEAPON_ORDER, ...dynamicWeapons];
  }

  return [...ELEMENT_ORDER];
}

export function getCharacterGroupValue(character, mode) {
  if (!character) return "";
  if (mode === "element") {
    return character.element || "";
  }
  if (mode === "region") {
    return character.region || "";
  }
  if (mode === "weapon") {
    return character.weapon || "";
  }
  return "";
}

export function filterCharactersForGroup(
  characters,
  mode,
  groupName,
  { includeTraveler = false } = {}
) {
  return characters.filter((char) => {
    if (!includeTraveler && char.isTraveler) {
      return false;
    }
    // 旅人・ドール（元素可変）が有効な場合、元素モードでは各元素の候補に表示
    if (mode === "element" && char.isTraveler && !char.element) {
      return true;
    }
    return getCharacterGroupValue(char, mode) === groupName;
  });
}
