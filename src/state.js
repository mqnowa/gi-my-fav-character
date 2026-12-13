import { GROUP_MODES } from "./groups.js";

const SELECTION_KEY = "genshin_fav_selection_v1";
const PREFS_KEY = "genshin_fav_prefs_v2";
const CROPS_KEY = "genshin_fav_crops_v1";

const VALID_MODES = new Set(Object.keys(GROUP_MODES));
const VALID_CANVAS_THEMES = new Set(["dark", "light", "element"]);
const VALID_ORIENTATIONS = new Set(["horizontal", "vertical"]);
const VALID_ASPECT_RATIOS = new Set(["16:9", "19.5:9"]);
const VALID_MARK_POSITIONS = new Set(["start", "end"]);

export const DEFAULT_CROP = Object.freeze({
  scale: 1,
  offsetX: 0,
  offsetY: 0,
});

export const CROP_LIMITS = Object.freeze({
  minScale: 0.5,
  maxScale: 3.0,
  minOffset: -300,
  maxOffset: 300,
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeCrop(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CROP };
  }
  const scale = Number.isFinite(Number(raw.scale))
    ? clamp(Math.round(Number(raw.scale) * 100) / 100, CROP_LIMITS.minScale, CROP_LIMITS.maxScale)
    : DEFAULT_CROP.scale;
  const offsetX = Number.isFinite(Number(raw.offsetX))
    ? clamp(Math.round(Number(raw.offsetX) * 10) / 10, CROP_LIMITS.minOffset, CROP_LIMITS.maxOffset)
    : DEFAULT_CROP.offsetX;
  const offsetY = Number.isFinite(Number(raw.offsetY))
    ? clamp(Math.round(Number(raw.offsetY) * 10) / 10, CROP_LIMITS.minOffset, CROP_LIMITS.maxOffset)
    : DEFAULT_CROP.offsetY;
  return { scale, offsetX, offsetY };
}

export function isDefaultCrop(crop) {
  if (!crop) return true;
  return (
    Math.abs((crop.scale ?? 1) - 1) < 0.005 &&
    Math.abs(crop.offsetX ?? 0) < 0.5 &&
    Math.abs(crop.offsetY ?? 0) < 0.5
  );
}

export function getCropKey(mode, groupName, slotIndex, charId) {
  return `${mode}|${groupName}|${slotIndex}|${charId}`;
}

function createEmptySelections() {
  return {
    element: {},
    region: {},
    weapon: {},
  };
}

function createDefaultPrefs() {
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  return {
    mode: "element",
    uiTheme: prefersDark ? "dark" : "light",
    canvasTheme: "dark",
    orientation: "horizontal", // "horizontal" (横出力・縦長横並び) | "vertical" (縦出力・横長縦並び)
    aspectRatio: "16:9",       // "16:9" | "19.5:9"
    markPosition: "start",     // 横出力: start=上 / end=下, 縦出力: start=左 / end=右
    showMark: true,
    slotsPerGroup: 1,
    includeTraveler: false,
    applyScaleToAll: false,
    showName: false,
    showGroup: false,
    showCredit: true,
  };
}

function normalizeSlotValue(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v || "").trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function serializeSelectionsForStorage(selections) {
  const output = createEmptySelections();
  for (const mode of VALID_MODES) {
    const modeMap = selections[mode] || {};
    for (const [group, rawVal] of Object.entries(modeMap)) {
      const list = normalizeSlotValue(rawVal);
      if (list.length === 1) {
        output[mode][group] = list[0];
      } else if (list.length > 1) {
        output[mode][group] = list;
      }
    }
  }
  return output;
}

export function loadStoredSelections() {
  const result = createEmptySelections();
  try {
    const raw = localStorage.getItem(SELECTION_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return result;

    for (const mode of VALID_MODES) {
      if (!parsed[mode] || typeof parsed[mode] !== "object") continue;
      for (const [group, val] of Object.entries(parsed[mode])) {
        const list = normalizeSlotValue(val);
        if (list.length > 0) {
          result[mode][group] = list;
        }
      }
    }
  } catch {
    // ignore
  }
  return result;
}

export function saveSelections(selections) {
  try {
    const payload = serializeSelectionsForStorage(selections);
    localStorage.setItem(SELECTION_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function loadStoredCrops() {
  const result = {};
  try {
    const raw = localStorage.getItem(CROPS_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return result;
    for (const [key, val] of Object.entries(parsed)) {
      const normalized = normalizeCrop(val);
      if (!isDefaultCrop(normalized)) {
        result[key] = normalized;
      }
    }
  } catch {
    // ignore
  }
  return result;
}

export function saveCrops(crops) {
  try {
    const cleaned = {};
    for (const [key, val] of Object.entries(crops || {})) {
      const normalized = normalizeCrop(val);
      if (!isDefaultCrop(normalized)) {
        cleaned[key] = normalized;
      }
    }
    localStorage.setItem(CROPS_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore
  }
}

export function getCrop(crops, mode, groupName, slotIndex, charId) {
  if (!charId) return { ...DEFAULT_CROP };
  const key = getCropKey(mode, groupName, slotIndex, charId);
  return crops?.[key] ? normalizeCrop(crops[key]) : { ...DEFAULT_CROP };
}

export function setCrop(crops, mode, groupName, slotIndex, charId, nextCrop) {
  if (!charId) return;
  const key = getCropKey(mode, groupName, slotIndex, charId);
  const normalized = normalizeCrop(nextCrop);
  if (isDefaultCrop(normalized)) {
    delete crops[key];
  } else {
    crops[key] = normalized;
  }
}

export function loadStoredPrefs() {
  const defaults = createDefaultPrefs();
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaults;

    const slots = Number(parsed.slotsPerGroup);
    return {
      mode: VALID_MODES.has(parsed.mode) ? parsed.mode : defaults.mode,
      uiTheme: parsed.uiTheme === "dark" || parsed.uiTheme === "light" ? parsed.uiTheme : defaults.uiTheme,
      canvasTheme: VALID_CANVAS_THEMES.has(parsed.canvasTheme) ? parsed.canvasTheme : defaults.canvasTheme,
      orientation: VALID_ORIENTATIONS.has(parsed.orientation) ? parsed.orientation : defaults.orientation,
      aspectRatio: VALID_ASPECT_RATIOS.has(parsed.aspectRatio) ? parsed.aspectRatio : defaults.aspectRatio,
      markPosition: VALID_MARK_POSITIONS.has(parsed.markPosition) ? parsed.markPosition : defaults.markPosition,
      showMark: parsed.showMark !== undefined ? Boolean(parsed.showMark) : defaults.showMark,
      slotsPerGroup: slots >= 1 && slots <= 3 ? slots : defaults.slotsPerGroup,
      includeTraveler: Boolean(parsed.includeTraveler),
      applyScaleToAll: Boolean(parsed.applyScaleToAll),
      showName: parsed.showName !== undefined ? Boolean(parsed.showName) : defaults.showName,
      showGroup: parsed.showGroup !== undefined ? Boolean(parsed.showGroup) : defaults.showGroup,
      showCredit: parsed.showCredit !== undefined ? Boolean(parsed.showCredit) : defaults.showCredit,
    };
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

/**
 * URL ハッシュを解析して復元用オブジェクトを返す
 */
export function parseShareHash(hashString = window.location.hash) {
  if (!hashString || hashString.length <= 1) return null;
  const raw = hashString.startsWith("#") ? hashString.slice(1) : hashString;
  const params = new URLSearchParams(raw);

  const mode = params.get("mode");
  const selParam = params.get("sel");
  const slotsParam = Number(params.get("slots"));
  const themeParam = params.get("theme");
  const orientParam = params.get("orient");
  const ratioParam = params.get("ratio");
  const markPosParam = params.get("mark");
  const cropParam = params.get("crop");

  if (!mode && !selParam) return null;

  const validMode = VALID_MODES.has(mode) ? mode : "element";
  const selectionMap = {};
  let maxEntryCount = 1;

  if (selParam) {
    for (const pair of selParam.split(",")) {
      const colonIdx = pair.indexOf(":");
      if (colonIdx <= 0) continue;
      const group = pair.slice(0, colonIdx).trim();
      const idsRaw = pair.slice(colonIdx + 1).trim();
      if (!group || !idsRaw) continue;
      const ids = idsRaw
        .split("+")
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, 3);
      if (ids.length > 0) {
        selectionMap[group] = ids;
        if (ids.length > maxEntryCount) {
          maxEntryCount = ids.length;
        }
      }
    }
  }

  const cropEntries = {};
  if (cropParam) {
    for (const token of cropParam.split(",")) {
      const parts = token.split(":");
      if (parts.length !== 5) continue;
      const [group, slotIdxStr, scaleStr, oxStr, oyStr] = parts;
      const slotIndex = Number(slotIdxStr);
      const ids = selectionMap[group];
      if (!ids || !ids[slotIndex]) continue;
      const charId = ids[slotIndex];
      const normalized = normalizeCrop({
        scale: Number(scaleStr),
        offsetX: Number(oxStr),
        offsetY: Number(oyStr),
      });
      if (!isDefaultCrop(normalized)) {
        cropEntries[getCropKey(validMode, group, slotIndex, charId)] = normalized;
      }
    }
  }

  return {
    mode: validMode,
    selectionMap,
    cropEntries,
    slotsPerGroup:
      slotsParam >= 1 && slotsParam <= 3
        ? Math.max(slotsParam, maxEntryCount)
        : maxEntryCount,
    canvasTheme: VALID_CANVAS_THEMES.has(themeParam) ? themeParam : null,
    orientation: VALID_ORIENTATIONS.has(orientParam) ? orientParam : null,
    aspectRatio: VALID_ASPECT_RATIOS.has(ratioParam) ? ratioParam : null,
    markPosition: VALID_MARK_POSITIONS.has(markPosParam) ? markPosParam : null,
  };
}

/**
 * 現在の選択状態・レイアウト・トリミング状態から共有URL（ハッシュ形式）を構築する
 */
export function buildShareUrl({
  mode,
  selectionMap,
  crops,
  slotsPerGroup,
  canvasTheme,
  orientation,
  aspectRatio,
  markPosition,
}) {
  const entries = [];
  const cropTokens = [];

  for (const [group, rawIds] of Object.entries(selectionMap || {})) {
    const ids = normalizeSlotValue(rawIds).slice(0, slotsPerGroup);
    if (ids.length > 0) {
      entries.push(`${group}:${ids.join("+")}`);
      ids.forEach((charId, slotIdx) => {
        const c = getCrop(crops, mode, group, slotIdx, charId);
        if (!isDefaultCrop(c)) {
          cropTokens.push(`${group}:${slotIdx}:${c.scale}:${c.offsetX}:${c.offsetY}`);
        }
      });
    }
  }

  const parts = [`mode=${encodeURIComponent(mode)}`];
  if (entries.length > 0) {
    parts.push(`sel=${encodeURIComponent(entries.join(","))}`);
  }
  if (slotsPerGroup > 1) {
    parts.push(`slots=${slotsPerGroup}`);
  }
  if (canvasTheme && canvasTheme !== "dark") {
    parts.push(`theme=${encodeURIComponent(canvasTheme)}`);
  }
  if (orientation && orientation !== "horizontal") {
    parts.push(`orient=${encodeURIComponent(orientation)}`);
  }
  if (aspectRatio && aspectRatio !== "16:9") {
    parts.push(`ratio=${encodeURIComponent(aspectRatio)}`);
  }
  if (markPosition && markPosition !== "start") {
    parts.push(`mark=${encodeURIComponent(markPosition)}`);
  }
  if (cropTokens.length > 0) {
    parts.push(`crop=${encodeURIComponent(cropTokens.join(","))}`);
  }

  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#${parts.join("&")}`;
}

export function getGroupSelectionIds(selections, mode, groupName, slotsPerGroup) {
  const raw = selections?.[mode]?.[groupName];
  return normalizeSlotValue(raw).slice(0, slotsPerGroup);
}

export function setGroupSelectionSlot(selections, mode, groupName, slotIndex, characterId, slotsPerGroup) {
  const current = [...getGroupSelectionIds(selections, mode, groupName, slotsPerGroup)];

  while (current.length <= slotIndex) {
    current.push("");
  }
  current[slotIndex] = characterId || "";

  const cleaned = current.filter(Boolean).slice(0, slotsPerGroup);
  if (cleaned.length === 0) {
    delete selections[mode][groupName];
  } else {
    selections[mode][groupName] = cleaned;
  }
}
