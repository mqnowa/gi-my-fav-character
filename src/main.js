import { loadCharacters } from "./api.js";
import {
  GROUP_MODES,
  filterCharactersForGroup,
  getCharacterGroupValue,
  getGroupColor,
  getGroupMarkUrls,
  getModeGroups,
} from "./groups.js";
import {
  CROP_LIMITS,
  DEFAULT_CROP,
  buildShareUrl,
  getCrop,
  getGroupSelectionIds,
  isDefaultCrop,
  loadStoredCrops,
  loadStoredPrefs,
  loadStoredSelections,
  normalizeCrop,
  parseShareHash,
  saveCrops,
  savePrefs,
  saveSelections,
  setCrop,
  setGroupSelectionSlot,
} from "./state.js";
import {
  clearImageCaches,
  prefetchCharacterArtwork,
} from "./imageCache.js";
import {
  copyCanvasPng,
  downloadCanvasPng,
  renderSummaryCanvas,
  renderSummaryCanvasSync,
} from "./renderer.js";

const appState = {
  characters: [],
  characterById: new Map(),
  fetchedAt: null,
  isLoading: true,
  selections: loadStoredSelections(),
  crops: loadStoredCrops(),
  prefs: loadStoredPrefs(),
  activeCropTarget: null, // { groupName: string, slotIndex: number } | null
  lastLayout: null,
  picker: {
    isOpen: false,
    groupName: null,
    slotIndex: 0,
    searchQuery: "",
    rarityFilter: "all",
  },
  renderToken: 0,
};

const dom = {
  html: document.documentElement,

  globalSearchInput: document.getElementById("globalSearchInput"),
  globalSearchClear: document.getElementById("globalSearchClear"),
  globalSearchDropdown: document.getElementById("globalSearchDropdown"),

  refreshDataBtn: document.getElementById("refreshDataBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  headerDownloadBtn: document.getElementById("headerDownloadBtn"),

  statusBanner: document.getElementById("statusBanner"),
  modeHeading: document.getElementById("modeHeading"),
  modeProgressText: document.getElementById("modeProgressText"),

  canvasStage: document.getElementById("canvasStage"),
  summaryCanvas: document.getElementById("summaryCanvas"),
  canvasOverlay: document.getElementById("canvasOverlay"),
  canvasDimensionsText: document.getElementById("canvasDimensionsText"),
  canvasLoadingOverlay: document.getElementById("canvasLoadingOverlay"),
  exportErrorBox: document.getElementById("exportErrorBox"),

  downloadPngBtn: document.getElementById("downloadPngBtn"),
  copyImageBtn: document.getElementById("copyImageBtn"),
  shareUrlBtn: document.getElementById("shareUrlBtn"),

  cropTargetBadge: document.getElementById("cropTargetBadge"),
  cropChangeCharBtn: document.getElementById("cropChangeCharBtn"),
  cropResetBtn: document.getElementById("cropResetBtn"),
  cropSlotPills: document.getElementById("cropSlotPills"),
  applyScaleAllCheckbox: document.getElementById("applyScaleAllCheckbox"),
  cropScaleRange: document.getElementById("cropScaleRange"),
  cropScaleValue: document.getElementById("cropScaleValue"),
  cropScaleDownBtn: document.getElementById("cropScaleDownBtn"),
  cropScaleUpBtn: document.getElementById("cropScaleUpBtn"),
  cropOffsetXRange: document.getElementById("cropOffsetXRange"),
  cropOffsetXValue: document.getElementById("cropOffsetXValue"),
  cropLeftBtn: document.getElementById("cropLeftBtn"),
  cropRightBtn: document.getElementById("cropRightBtn"),
  cropOffsetYRange: document.getElementById("cropOffsetYRange"),
  cropOffsetYValue: document.getElementById("cropOffsetYValue"),
  cropUpBtn: document.getElementById("cropUpBtn"),
  cropDownBtn: document.getElementById("cropDownBtn"),

  markPosStartBtn: document.getElementById("markPosStartBtn"),
  markPosEndBtn: document.getElementById("markPosEndBtn"),
  showMarkToggle: document.getElementById("showMarkToggle"),
  showNameToggle: document.getElementById("showNameToggle"),
  showGroupToggle: document.getElementById("showGroupToggle"),
  showCreditToggle: document.getElementById("showCreditToggle"),
  includeTravelerToggle: document.getElementById("includeTravelerToggle"),

  statSelectedSlots: document.getElementById("statSelectedSlots"),
  statRarityBreakdown: document.getElementById("statRarityBreakdown"),
  statTotalChars: document.getElementById("statTotalChars"),
  statLastUpdated: document.getElementById("statLastUpdated"),

  selectorSidebar: document.getElementById("selectorSidebar"),
  resetModeBtn: document.getElementById("resetModeBtn"),
  slotsList: document.getElementById("slotsList"),
  mobileJumpSelectorBtn: document.getElementById("mobileJumpSelectorBtn"),

  pickerModal: document.getElementById("pickerModal"),
  pickerModalTitle: document.getElementById("pickerModalTitle"),
  pickerModalSubtitle: document.getElementById("pickerModalSubtitle"),
  pickerCloseBtn: document.getElementById("pickerCloseBtn"),
  pickerSearchInput: document.getElementById("pickerSearchInput"),
  pickerClearSlotBtn: document.getElementById("pickerClearSlotBtn"),
  pickerGrid: document.getElementById("pickerGrid"),

  toastContainer: document.getElementById("toastContainer"),
};

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast${type !== "info" ? ` is-${type}` : ""}`;
  toast.textContent = message;
  dom.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

function setBanner(message, type = "") {
  if (!message) {
    dom.statusBanner.hidden = true;
    dom.statusBanner.textContent = "";
    dom.statusBanner.className = "status-banner";
    return;
  }
  dom.statusBanner.hidden = false;
  dom.statusBanner.textContent = message;
  dom.statusBanner.className = `status-banner${type ? ` is-${type}` : ""}`;
}

function setExportError(message) {
  if (!message) {
    dom.exportErrorBox.hidden = true;
    dom.exportErrorBox.textContent = "";
    return;
  }
  dom.exportErrorBox.hidden = false;
  dom.exportErrorBox.textContent = message;
}

function formatDateTime(timestamp) {
  if (!timestamp) return "取得前";
  const d = new Date(timestamp);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
}

function applyUiTheme() {
  dom.html.dataset.theme = appState.prefs.uiTheme;
}

function getGroupsForMode(mode = appState.prefs.mode) {
  return getModeGroups(mode, appState.characters, {
    includeTraveler: appState.prefs.includeTraveler,
  });
}

function getSlotCharacter(mode, groupName, slotIndex) {
  const ids = getGroupSelectionIds(
    appState.selections,
    mode,
    groupName,
    appState.prefs.slotsPerGroup
  );
  const id = ids[slotIndex];
  return id ? appState.characterById.get(id) || null : null;
}

function getAllFilledSlots(mode = appState.prefs.mode) {
  const groups = getGroupsForMode(mode);
  const list = [];
  groups.forEach((groupName, groupIdx) => {
    for (let slotIndex = 0; slotIndex < appState.prefs.slotsPerGroup; slotIndex += 1) {
      const char = getSlotCharacter(mode, groupName, slotIndex);
      if (char) {
        list.push({ groupName, groupIdx, slotIndex, character: char });
      }
    }
  });
  return list;
}

function ensureValidActiveCropTarget() {
  const mode = appState.prefs.mode;
  const filled = getAllFilledSlots(mode);

  if (filled.length === 0) {
    appState.activeCropTarget = null;
    return null;
  }

  if (appState.activeCropTarget) {
    const { groupName, slotIndex } = appState.activeCropTarget;
    const stillExists = filled.find(
      (entry) => entry.groupName === groupName && entry.slotIndex === slotIndex
    );
    if (stillExists) {
      return stillExists;
    }
  }

  appState.activeCropTarget = {
    groupName: filled[0].groupName,
    slotIndex: filled[0].slotIndex,
  };
  return filled[0];
}

function getActiveCropContext() {
  const entry = ensureValidActiveCropTarget();
  if (!entry) return null;
  const mode = appState.prefs.mode;
  const crop = getCrop(appState.crops, mode, entry.groupName, entry.slotIndex, entry.character.id);
  return {
    mode,
    ...entry,
    crop,
  };
}

function applyScaleToAllFilled(scale) {
  const mode = appState.prefs.mode;
  const filled = getAllFilledSlots(mode);
  for (const entry of filled) {
    const current = getCrop(appState.crops, mode, entry.groupName, entry.slotIndex, entry.character.id);
    setCrop(appState.crops, mode, entry.groupName, entry.slotIndex, entry.character.id, {
      ...current,
      scale,
    });
  }
}

function getCurrentSharedScale() {
  const ctx = getActiveCropContext();
  return ctx ? ctx.crop.scale : DEFAULT_CROP.scale;
}

function updateActiveCrop(partial, { syncSidebar = false } = {}) {
  const ctx = getActiveCropContext();
  if (!ctx) return;
  const next = normalizeCrop({ ...ctx.crop, ...partial });
  setCrop(appState.crops, ctx.mode, ctx.groupName, ctx.slotIndex, ctx.character.id, next);

  if (partial.scale !== undefined && appState.prefs.applyScaleToAll) {
    applyScaleToAllFilled(next.scale);
  }

  saveCrops(appState.crops);
  syncCropControls();
  if (syncSidebar) {
    renderSlotsList();
  }
  renderCanvasNow({ silentLoading: true, skipOverlayRebuild: true });
}

function createCrossOriginImage(src, alt, className, fallbackUrl) {
  const img = document.createElement("img");
  img.crossOrigin = "anonymous";
  img.loading = "lazy";
  img.decoding = "async";
  img.alt = alt;
  img.className = className;

  if (fallbackUrl) {
    img.addEventListener("error", () => {
      if (img.dataset.fallbackApplied === "1") return;
      img.dataset.fallbackApplied = "1";
      img.src = fallbackUrl;
    });
  }

  img.src = src;
  return img;
}

function syncControlsFromPrefs() {
  const {
    mode,
    canvasTheme,
    orientation,
    aspectRatio,
    markPosition,
    showMark,
    slotsPerGroup,
    includeTraveler,
    showName,
    showGroup,
    showCredit,
  } = appState.prefs;

  applyUiTheme();

  document.querySelectorAll("[data-mode]").forEach((el) => {
    const isActive = el.dataset.mode === mode;
    el.classList.toggle("is-active", isActive);
    if (el.getAttribute("role") === "tab") {
      el.setAttribute("aria-selected", String(isActive));
    }
  });

  document.querySelectorAll("[data-slots]").forEach((el) => {
    el.classList.toggle("is-active", Number(el.dataset.slots) === slotsPerGroup);
  });

  document.querySelectorAll("[data-canvas-theme]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.canvasTheme === canvasTheme);
  });

  document.querySelectorAll("[data-orientation]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.orientation === orientation);
  });

  document.querySelectorAll("[data-aspect-ratio]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.aspectRatio === aspectRatio);
  });

  document.querySelectorAll("[data-mark-pos]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.markPos === markPosition);
  });

  // 横出力時は「上 / 下」、縦出力時は「左 / 右」
  dom.markPosStartBtn.textContent = orientation === "vertical" ? "左" : "上";
  dom.markPosEndBtn.textContent = orientation === "vertical" ? "右" : "下";
  dom.canvasStage.classList.toggle("is-vertical", orientation === "vertical");

  dom.includeTravelerToggle.checked = includeTraveler;
  dom.applyScaleAllCheckbox.checked = appState.prefs.applyScaleToAll;
  dom.showMarkToggle.checked = showMark;
  dom.showNameToggle.checked = showName;
  dom.showGroupToggle.checked = showGroup;
  dom.showCreditToggle.checked = showCredit;

  dom.modeHeading.textContent = GROUP_MODES[mode].heading;
}

function updateStatsAndCounts() {
  const currentMode = appState.prefs.mode;
  const slotsPerGroup = appState.prefs.slotsPerGroup;
  const groups = getGroupsForMode(currentMode);
  const totalCapacity = groups.length * slotsPerGroup;
  const filled = getAllFilledSlots(currentMode);

  dom.modeProgressText.textContent = `${filled.length} / ${totalCapacity}`;
  dom.statSelectedSlots.textContent = `${filled.length} / ${totalCapacity}`;

  let count5 = 0;
  let count4 = 0;
  for (const item of filled) {
    if (item.character.rarity === 5) count5 += 1;
    else count4 += 1;
  }
  dom.statRarityBreakdown.textContent = `★5: ${count5} / ★4: ${count4}`;
  dom.statTotalChars.textContent =
    appState.characters.length > 0 ? `${appState.characters.length} 名` : "-";
  dom.statLastUpdated.textContent = formatDateTime(appState.fetchedAt);
}

/* ==========================================================================
   Per-Image Crop Controls UI
   ========================================================================== */
function syncCropControls() {
  const mode = appState.prefs.mode;
  const filled = getAllFilledSlots(mode);
  const active = getActiveCropContext();

  // クイック切替ピルを描画
  dom.cropSlotPills.innerHTML = "";
  if (filled.length > 0) {
    const frag = document.createDocumentFragment();
    for (const entry of filled) {
      const color = getGroupColor(mode, entry.groupName, entry.groupIdx);
      const isCurrent =
        active &&
        active.groupName === entry.groupName &&
        active.slotIndex === entry.slotIndex;

      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `crop-slot-pill${isCurrent ? " is-active" : ""}`;

      const dot = document.createElement("span");
      dot.className = "crop-slot-dot";
      dot.style.backgroundColor = color.accent;

      const labelText =
        appState.prefs.slotsPerGroup > 1
          ? `${entry.groupName}#${entry.slotIndex + 1} ${entry.character.name}`
          : `${entry.groupName}・${entry.character.name}`;

      pill.append(dot, document.createTextNode(labelText));
      pill.addEventListener("click", () => {
        appState.activeCropTarget = {
          groupName: entry.groupName,
          slotIndex: entry.slotIndex,
        };
        syncCropControls();
        renderSlotsList();
        syncOverlayActiveState();
      });
      frag.appendChild(pill);
    }
    dom.cropSlotPills.appendChild(frag);
  }

  const controls = [
    dom.cropChangeCharBtn,
    dom.cropResetBtn,
    dom.cropScaleRange,
    dom.cropScaleDownBtn,
    dom.cropScaleUpBtn,
    dom.cropOffsetXRange,
    dom.cropLeftBtn,
    dom.cropRightBtn,
    dom.cropOffsetYRange,
    dom.cropUpBtn,
    dom.cropDownBtn,
  ];

  if (!active) {
    dom.cropTargetBadge.textContent = "右パネルまたはプレビューからキャラを選択すると調整できます";
    dom.cropTargetBadge.classList.remove("is-selected");
    dom.cropScaleRange.value = "100";
    dom.cropScaleValue.textContent = "100%";
    dom.cropOffsetXRange.value = "0";
    dom.cropOffsetXValue.textContent = "0";
    dom.cropOffsetYRange.value = "0";
    dom.cropOffsetYValue.textContent = "0";
    controls.forEach((el) => {
      el.disabled = true;
    });
    return;
  }

  const slotSuffix = appState.prefs.slotsPerGroup > 1 ? `（枠${active.slotIndex + 1}）` : "";
  dom.cropTargetBadge.textContent = `${active.groupName}${slotSuffix}：${active.character.name}`;
  dom.cropTargetBadge.classList.add("is-selected");

  const scalePct = Math.round(active.crop.scale * 100);
  dom.cropScaleRange.value = String(scalePct);
  dom.cropScaleValue.textContent = `${scalePct}%`;

  const roundedX = Math.round(active.crop.offsetX);
  dom.cropOffsetXRange.value = String(roundedX);
  dom.cropOffsetXValue.textContent = roundedX > 0 ? `+${roundedX}` : String(roundedX);

  const roundedY = Math.round(active.crop.offsetY);
  dom.cropOffsetYRange.value = String(roundedY);
  dom.cropOffsetYValue.textContent = roundedY > 0 ? `+${roundedY}` : String(roundedY);

  controls.forEach((el) => {
    el.disabled = false;
  });
  dom.cropResetBtn.disabled = isDefaultCrop(active.crop);
}

/* ==========================================================================
   Right Side Panel: Character Selection List
   ========================================================================== */
function renderSlotsList() {
  const mode = appState.prefs.mode;
  const slotsPerGroup = appState.prefs.slotsPerGroup;
  const groups = getGroupsForMode(mode);
  const active = appState.activeCropTarget;

  dom.slotsList.innerHTML = "";

  if (appState.isLoading && appState.characters.length === 0) {
    for (let i = 0; i < groups.length; i += 1) {
      const skel = document.createElement("div");
      skel.className = "side-skeleton";
      skel.setAttribute("aria-hidden", "true");
      dom.slotsList.appendChild(skel);
    }
    return;
  }

  const frag = document.createDocumentFragment();

  groups.forEach((groupName, groupIdx) => {
    const color = getGroupColor(mode, groupName, groupIdx);
    const block = document.createElement("div");
    block.className = "side-group-block";

    const head = document.createElement("div");
    head.className = "side-group-head";

    const tag = document.createElement("span");
    tag.className = "slot-group-tag";
    const markUrls = getGroupMarkUrls(mode, groupName);
    if (markUrls.length > 0) {
      const markWrap = document.createElement("span");
      markWrap.className = "side-group-mark-wrap";
      const markImg = createCrossOriginImage(
        markUrls[0],
        "",
        "side-group-mark",
        markUrls[1] || ""
      );
      markImg.setAttribute("aria-hidden", "true");
      markWrap.appendChild(markImg);
      tag.append(markWrap, document.createTextNode(groupName));
    } else {
      const dot = document.createElement("span");
      dot.className = "slot-group-dot";
      dot.style.backgroundColor = color.accent;
      tag.append(dot, document.createTextNode(groupName));
    }
    head.appendChild(tag);

    block.appendChild(head);

    for (let slotIdx = 0; slotIdx < slotsPerGroup; slotIdx += 1) {
      const char = getSlotCharacter(mode, groupName, slotIdx);
      const isEditingCrop =
        Boolean(char) &&
        active &&
        active.groupName === groupName &&
        active.slotIndex === slotIdx;

      const row = document.createElement("div");
      row.className = `side-slot-row${isEditingCrop ? " is-active-crop" : ""}`;

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "side-slot-main";
      mainBtn.addEventListener("click", () => {
        openPickerModal(groupName, slotIdx);
      });

      if (char) {
        const thumb = createCrossOriginImage(
          char.iconImageUrl,
          char.name,
          "side-slot-thumb",
          char.iconFallbackUrl
        );
        const info = document.createElement("span");
        info.className = "side-slot-info";

        const nameEl = document.createElement("span");
        nameEl.className = "side-slot-name";
        nameEl.textContent = char.name;

        const crop = getCrop(appState.crops, mode, groupName, slotIdx, char.id);
        const subEl = document.createElement("span");
        subEl.className = "side-slot-sub tabular-nums";
        subEl.textContent = isDefaultCrop(crop)
          ? `★${char.rarity}・標準トリミング`
          : `★${char.rarity}・${Math.round(crop.scale * 100)}% (${Math.round(crop.offsetX)}, ${Math.round(crop.offsetY)})`;

        info.append(nameEl, subEl);
        mainBtn.append(thumb, info);
      } else {
        const ph = document.createElement("span");
        ph.className = "side-slot-placeholder";
        ph.setAttribute("aria-hidden", "true");
        ph.innerHTML =
          '<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>';

        const info = document.createElement("span");
        info.className = "side-slot-info";
        const nameEl = document.createElement("span");
        nameEl.className = "side-slot-name";
        nameEl.textContent = slotsPerGroup > 1 ? `枠 ${slotIdx + 1} を選択` : "キャラを選択";
        const subEl = document.createElement("span");
        subEl.className = "side-slot-sub";
        subEl.textContent = `${groupName}グループ`;
        info.append(nameEl, subEl);
        mainBtn.append(ph, info);
      }

      row.appendChild(mainBtn);

      if (char) {
        const actions = document.createElement("div");
        actions.className = "side-slot-actions";

        const cropBtn = document.createElement("button");
        cropBtn.type = "button";
        cropBtn.className = `mini-action-btn${isEditingCrop ? " is-active" : ""}`;
        cropBtn.textContent = "調整";
        cropBtn.title = `${char.name}のトリミングを調整`;
        cropBtn.addEventListener("click", () => {
          appState.activeCropTarget = { groupName, slotIndex: slotIdx };
          syncCropControls();
          renderSlotsList();
          syncOverlayActiveState();
        });

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "mini-action-btn mini-icon-btn";
        clearBtn.setAttribute("aria-label", `${char.name}を解除`);
        clearBtn.title = "選択を解除";
        clearBtn.innerHTML =
          '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>';
        clearBtn.addEventListener("click", () => {
          setGroupSelectionSlot(appState.selections, mode, groupName, slotIdx, "", slotsPerGroup);
          saveSelections(appState.selections);
          refreshAllViews({ immediateCanvas: true });
        });

        actions.append(cropBtn, clearBtn);
        row.appendChild(actions);
      }

      block.appendChild(row);
    }

    frag.appendChild(block);
  });

  dom.slotsList.appendChild(frag);
}

/* ==========================================================================
   Interactive Canvas Overlay (Click / Drag Pan / Wheel Zoom / Double-click Reset)
   ========================================================================== */
let dragState = null;
let dragRenderRafId = null;

function syncOverlayActiveState() {
  const active = appState.activeCropTarget;
  dom.canvasOverlay.querySelectorAll(".overlay-slot-box").forEach((box) => {
    const isMatch =
      Boolean(active) &&
      box.dataset.filled === "1" &&
      box.dataset.groupName === active.groupName &&
      Number(box.dataset.slotIndex) === active.slotIndex;

    box.classList.toggle("is-active", isMatch);
    box.classList.toggle(
      "is-dragging",
      Boolean(dragState) &&
        dragState.groupName === box.dataset.groupName &&
        dragState.slotIndex === Number(box.dataset.slotIndex)
    );

    const existingTag = box.querySelector(".overlay-slot-tag");
    if (isMatch && !existingTag) {
      const tag = document.createElement("span");
      tag.className = "overlay-slot-tag";
      tag.textContent = "調整中";
      box.appendChild(tag);
    } else if (!isMatch && existingTag) {
      existingTag.remove();
    }
  });
}

function renderCanvasOverlay() {
  const layout = appState.lastLayout;
  dom.canvasOverlay.innerHTML = "";
  if (!layout) return;

  const mode = appState.prefs.mode;
  const active = appState.activeCropTarget;
  const frag = document.createDocumentFragment();

  for (const area of layout.slotHitAreas) {
    const char = getSlotCharacter(mode, area.groupName, area.slotIndex);
    const isActive =
      Boolean(char) &&
      active &&
      active.groupName === area.groupName &&
      active.slotIndex === area.slotIndex;

    const box = document.createElement("div");
    box.className = `overlay-slot-box${isActive ? " is-active" : ""}`;
    box.dataset.groupName = area.groupName;
    box.dataset.slotIndex = String(area.slotIndex);
    box.dataset.filled = char ? "1" : "0";
    box.style.left = `${(area.x / layout.width) * 100}%`;
    box.style.top = `${(area.y / layout.height) * 100}%`;
    box.style.width = `${(area.w / layout.width) * 100}%`;
    box.style.height = `${(area.h / layout.height) * 100}%`;
    box.title = char
      ? `${area.groupName}: ${char.name}（ドラッグで位置移動 / ホイールで拡大縮小）`
      : `${area.groupName}のキャラクターを選択`;

    if (isActive) {
      const tag = document.createElement("span");
      tag.className = "overlay-slot-tag";
      tag.textContent = "調整中";
      box.appendChild(tag);
    }

    box.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;

      // 未選択枠ならクリックでキャラ選択モーダルを開く
      if (!char) {
        openPickerModal(area.groupName, area.slotIndex);
        return;
      }

      const canvasRect = dom.summaryCanvas.getBoundingClientRect();
      if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

      appState.activeCropTarget = {
        groupName: area.groupName,
        slotIndex: area.slotIndex,
      };
      const startCrop = getCrop(appState.crops, mode, area.groupName, area.slotIndex, char.id);

      // 画面上の CSS px 移動量 → Canvas 論理座標 → スロット寸法に対する % (offset) への厳密な 1:1 変換係数
      const offsetPerCssPxX = (layout.width / canvasRect.width / area.w) * 100;
      const offsetPerCssPxY = (layout.height / canvasRect.height / area.h) * 100;

      dragState = {
        mode,
        groupName: area.groupName,
        slotIndex: area.slotIndex,
        charId: char.id,
        startX: e.clientX,
        startY: e.clientY,
        startOffsetX: startCrop.offsetX,
        startOffsetY: startCrop.offsetY,
        scale: startCrop.scale,
        offsetPerCssPxX,
        offsetPerCssPxY,
        moved: false,
      };

      syncCropControls();
      renderSlotsList();
      syncOverlayActiveState();
      e.preventDefault();
    });

    box.addEventListener(
      "wheel",
      (e) => {
        if (!char) return;
        e.preventDefault();

        appState.activeCropTarget = {
          groupName: area.groupName,
          slotIndex: area.slotIndex,
        };
        const current = getCrop(appState.crops, mode, area.groupName, area.slotIndex, char.id);
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        const nextScale = Math.min(
          CROP_LIMITS.maxScale,
          Math.max(CROP_LIMITS.minScale, Math.round((current.scale + delta) * 100) / 100)
        );
        setCrop(appState.crops, mode, area.groupName, area.slotIndex, char.id, {
          ...current,
          scale: nextScale,
        });
        if (appState.prefs.applyScaleToAll) {
          applyScaleToAllFilled(nextScale);
        }
        saveCrops(appState.crops);
        syncCropControls();
        renderSlotsList();
        syncOverlayActiveState();
        renderCanvasNow({ silentLoading: true, skipOverlayRebuild: true });
      },
      { passive: false }
    );

    box.addEventListener("dblclick", () => {
      if (!char) return;
      appState.activeCropTarget = {
        groupName: area.groupName,
        slotIndex: area.slotIndex,
      };
      const current = getCrop(appState.crops, mode, area.groupName, area.slotIndex, char.id);
      const resetCrop = appState.prefs.applyScaleToAll
        ? { scale: current.scale, offsetX: 0, offsetY: 0 }
        : DEFAULT_CROP;
      setCrop(appState.crops, mode, area.groupName, area.slotIndex, char.id, resetCrop);
      saveCrops(appState.crops);
      syncCropControls();
      renderSlotsList();
      syncOverlayActiveState();
      renderCanvasNow({ silentLoading: true, skipOverlayRebuild: true });
      showToast(
        appState.prefs.applyScaleToAll
          ? `${char.name}の位置を初期位置に戻しました（拡大率は全員共通を維持）。`
          : `${char.name}のトリミングを初期位置に戻しました。`
      );
    });

    frag.appendChild(box);
  }

  dom.canvasOverlay.appendChild(frag);
}

function finishDrag() {
  if (!dragState) return;
  const wasMoved = dragState.moved;
  dragState = null;

  if (dragRenderRafId !== null) {
    cancelAnimationFrame(dragRenderRafId);
    dragRenderRafId = null;
  }

  syncOverlayActiveState();
  if (wasMoved) {
    saveCrops(appState.crops);
    renderSlotsList();
    renderCanvasNow({ silentLoading: true, skipOverlayRebuild: true });
  }
}

window.addEventListener("pointermove", (e) => {
  if (!dragState) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
    dragState.moved = true;
  }

  // ポインタ移動量 (CSS px) を厳密な 1:1 係数でオフセットへ変換
  const deltaOffsetX = dx * dragState.offsetPerCssPxX;
  const deltaOffsetY = dy * dragState.offsetPerCssPxY;

  const next = normalizeCrop({
    scale: dragState.scale,
    offsetX: dragState.startOffsetX + deltaOffsetX,
    offsetY: dragState.startOffsetY + deltaOffsetY,
  });

  setCrop(
    appState.crops,
    dragState.mode,
    dragState.groupName,
    dragState.slotIndex,
    dragState.charId,
    next
  );
  syncCropControls();

  if (dragRenderRafId === null) {
    dragRenderRafId = requestAnimationFrame(() => {
      dragRenderRafId = null;
      renderCanvasNow({ silentLoading: true, skipOverlayRebuild: true });
    });
  }
});

window.addEventListener("pointerup", finishDrag);
window.addEventListener("pointercancel", finishDrag);

/* ==========================================================================
   Canvas Rendering
   ========================================================================== */
let renderDebounceTimer = null;

function scheduleCanvasRender(immediate = false) {
  clearTimeout(renderDebounceTimer);
  if (immediate) {
    renderCanvasNow();
    return;
  }
  renderDebounceTimer = setTimeout(() => renderCanvasNow(), 70);
}

function buildRenderConfig(mode = appState.prefs.mode) {
  const groups = getGroupsForMode(mode);
  return {
    mode,
    groups,
    getSlotData: (groupName, slotIndex) => {
      const character = getSlotCharacter(mode, groupName, slotIndex);
      const crop = character
        ? getCrop(appState.crops, mode, groupName, slotIndex, character.id)
        : DEFAULT_CROP;
      return { character, crop };
    },
    slotsPerGroup: appState.prefs.slotsPerGroup,
    canvasTheme: appState.prefs.canvasTheme,
    orientation: appState.prefs.orientation,
    aspectRatio: appState.prefs.aspectRatio,
    markPosition: appState.prefs.markPosition,
    showMark: appState.prefs.showMark,
    showName: appState.prefs.showName,
    showGroup: appState.prefs.showGroup,
    showCredit: appState.prefs.showCredit,
  };
}

function applyRenderedLayout(layout, groupCount, { skipOverlayRebuild = false } = {}) {
  appState.lastLayout = layout;
  const orientLabel = layout.orientation === "vertical" ? "縦並び" : "横並び";
  dom.canvasDimensionsText.textContent = `解像度 ${layout.width} × ${layout.height} px（${layout.aspectRatio}・${orientLabel} ${groupCount}枠）`;
  if (skipOverlayRebuild && dom.canvasOverlay.childElementCount > 0) {
    syncOverlayActiveState();
  } else {
    renderCanvasOverlay();
  }
}

async function renderCanvasNow({ silentLoading = false, skipOverlayRebuild = false } = {}) {
  const token = ++appState.renderToken;
  const config = buildRenderConfig();

  // 全アセットが L1 キャッシュ済みなら非同期待機なしで即座に同期描画
  const syncLayout = renderSummaryCanvasSync(dom.summaryCanvas, config);
  if (syncLayout) {
    setExportError("");
    applyRenderedLayout(syncLayout, config.groups.length, { skipOverlayRebuild });
    return;
  }

  if (!silentLoading) {
    dom.canvasLoadingOverlay.hidden = false;
  }
  setExportError("");

  try {
    const layout = await renderSummaryCanvas(dom.summaryCanvas, config);

    if (token === appState.renderToken) {
      applyRenderedLayout(layout, config.groups.length, { skipOverlayRebuild });
    }
  } catch (error) {
    if (token === appState.renderToken) {
      setExportError(`まとめ画像の描画中にエラーが発生しました: ${error.message}`);
    }
  } finally {
    if (token === appState.renderToken) {
      dom.canvasLoadingOverlay.hidden = true;
    }
  }
}

function refreshAllViews({ immediateCanvas = false } = {}) {
  syncControlsFromPrefs();
  ensureValidActiveCropTarget();
  updateStatsAndCounts();
  syncCropControls();
  renderSlotsList();
  scheduleCanvasRender(immediateCanvas);
}

/* ==========================================================================
   Character Picker Modal
   ========================================================================== */
function openPickerModal(groupName, slotIndex = 0) {
  if (appState.characters.length === 0) {
    showToast("キャラクターデータを読み込み中です。", "warning");
    return;
  }

  appState.picker.isOpen = true;
  appState.picker.groupName = groupName;
  appState.picker.slotIndex = slotIndex;
  appState.picker.searchQuery = "";
  appState.picker.rarityFilter = "all";

  dom.pickerSearchInput.value = "";
  document.querySelectorAll("[data-rarity]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.rarity === "all");
  });

  const modeLabel = GROUP_MODES[appState.prefs.mode].shortLabel;
  dom.pickerModalTitle.textContent = `${groupName}のキャラクターを選択`;
  dom.pickerModalSubtitle.textContent =
    appState.prefs.slotsPerGroup > 1
      ? `${modeLabel}グループ「${groupName}」の枠 ${slotIndex + 1}`
      : `${modeLabel}グループ「${groupName}」`;

  renderPickerGrid();
  dom.pickerModal.hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(() => dom.pickerSearchInput.focus(), 20);
}

function closePickerModal() {
  appState.picker.isOpen = false;
  dom.pickerModal.hidden = true;
  document.body.style.overflow = "";
}

function renderPickerGrid() {
  const mode = appState.prefs.mode;
  const { groupName, slotIndex, searchQuery, rarityFilter } = appState.picker;

  const candidates = filterCharactersForGroup(appState.characters, mode, groupName, {
    includeTraveler: appState.prefs.includeTraveler,
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = candidates.filter((char) => {
    if (rarityFilter !== "all" && String(char.rarity) !== rarityFilter) {
      return false;
    }
    if (normalizedQuery) {
      const hitName = char.name.toLowerCase().includes(normalizedQuery);
      const hitId = char.id.toLowerCase().includes(normalizedQuery);
      if (!hitName && !hitId) return false;
    }
    return true;
  });

  const selectedIds = getGroupSelectionIds(
    appState.selections,
    mode,
    groupName,
    appState.prefs.slotsPerGroup
  );
  const currentSlotCharId = selectedIds[slotIndex] || "";

  dom.pickerGrid.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "picker-empty";
    empty.textContent = "条件に一致するキャラクターが見つかりませんでした。";
    dom.pickerGrid.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const char of filtered) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `picker-item${char.id === currentSlotCharId ? " is-selected" : ""}`;
    btn.setAttribute("role", "listitem");

    const avatarWrap = document.createElement("span");
    avatarWrap.className = "picker-avatar-wrap";
    const img = createCrossOriginImage(
      char.iconImageUrl,
      char.name,
      "picker-avatar",
      char.iconFallbackUrl
    );

    const badge = document.createElement("span");
    badge.className = `picker-rarity-badge rarity-${char.rarity} tabular-nums`;
    badge.textContent = `★${char.rarity}`;

    avatarWrap.append(img, badge);

    const nameSpan = document.createElement("span");
    nameSpan.className = "picker-name";
    nameSpan.textContent = char.name;

    btn.append(avatarWrap, nameSpan);
    btn.addEventListener("pointerenter", () => {
      prefetchCharacterArtwork(char);
    });
    btn.addEventListener("click", () => {
      const sharedScale = appState.prefs.applyScaleToAll ? getCurrentSharedScale() : null;
      setGroupSelectionSlot(
        appState.selections,
        mode,
        groupName,
        slotIndex,
        char.id,
        appState.prefs.slotsPerGroup
      );
      if (sharedScale !== null) {
        const currentCrop = getCrop(appState.crops, mode, groupName, slotIndex, char.id);
        setCrop(appState.crops, mode, groupName, slotIndex, char.id, {
          ...currentCrop,
          scale: sharedScale,
        });
        saveCrops(appState.crops);
      }
      saveSelections(appState.selections);
      appState.activeCropTarget = { groupName, slotIndex };
      closePickerModal();
      refreshAllViews({ immediateCanvas: true });
    });

    fragment.appendChild(btn);
  }

  dom.pickerGrid.appendChild(fragment);
}

/* ==========================================================================
   Global Quick Search (Header Search Bar)
   ========================================================================== */
function renderGlobalSearchResults() {
  const query = dom.globalSearchInput.value.trim().toLowerCase();
  dom.globalSearchClear.hidden = query.length === 0;

  if (!query || appState.characters.length === 0) {
    dom.globalSearchDropdown.hidden = true;
    dom.globalSearchDropdown.innerHTML = "";
    return;
  }

  const mode = appState.prefs.mode;
  const availableGroups = new Set(getGroupsForMode(mode));

  const matches = appState.characters
    .filter((char) => {
      if (!appState.prefs.includeTraveler && char.isTraveler) return false;
      const group = getCharacterGroupValue(char, mode);
      if (!availableGroups.has(group)) return false;
      return (
        char.name.toLowerCase().includes(query) ||
        char.id.toLowerCase().includes(query) ||
        group.toLowerCase().includes(query)
      );
    })
    .slice(0, 12);

  dom.globalSearchDropdown.innerHTML = "";

  if (matches.length === 0) {
    const empty = document.createElement("div");
    empty.className = "search-result-empty";
    empty.textContent = "一致するキャラクターが見つかりません";
    dom.globalSearchDropdown.appendChild(empty);
    dom.globalSearchDropdown.hidden = false;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const char of matches) {
    const targetGroup = getCharacterGroupValue(char, mode);
    const item = document.createElement("button");
    item.type = "button";
    item.className = "search-result-item";
    item.setAttribute("role", "option");

    const avatar = createCrossOriginImage(
      char.iconImageUrl,
      char.name,
      "search-result-avatar",
      char.iconFallbackUrl
    );
    const meta = document.createElement("span");
    meta.className = "search-result-meta";

    const name = document.createElement("span");
    name.className = "search-result-name";
    name.textContent = char.name;

    const sub = document.createElement("span");
    sub.className = "search-result-sub";
    sub.textContent = `★${char.rarity}・${char.element || "元素可変"}・${char.region}・${char.weapon} →「${targetGroup}」枠に追加`;

    meta.append(name, sub);
    item.append(avatar, meta);

    item.addEventListener("click", () => {
      const sharedScale = appState.prefs.applyScaleToAll ? getCurrentSharedScale() : null;
      const current = getGroupSelectionIds(
        appState.selections,
        mode,
        targetGroup,
        appState.prefs.slotsPerGroup
      );
      const nextSlot =
        current.length < appState.prefs.slotsPerGroup
          ? current.length
          : appState.prefs.slotsPerGroup - 1;
      setGroupSelectionSlot(
        appState.selections,
        mode,
        targetGroup,
        nextSlot,
        char.id,
        appState.prefs.slotsPerGroup
      );
      if (sharedScale !== null) {
        const currentCrop = getCrop(appState.crops, mode, targetGroup, nextSlot, char.id);
        setCrop(appState.crops, mode, targetGroup, nextSlot, char.id, {
          ...currentCrop,
          scale: sharedScale,
        });
        saveCrops(appState.crops);
      }
      saveSelections(appState.selections);
      appState.activeCropTarget = { groupName: targetGroup, slotIndex: nextSlot };

      dom.globalSearchInput.value = "";
      dom.globalSearchClear.hidden = true;
      dom.globalSearchDropdown.hidden = true;

      refreshAllViews({ immediateCanvas: true });
      showToast(`「${targetGroup}」枠に ${char.name} を設定しました。`, "success");
    });

    fragment.appendChild(item);
  }

  dom.globalSearchDropdown.appendChild(fragment);
  dom.globalSearchDropdown.hidden = false;
}

/* ==========================================================================
   Export & Share Actions
   ========================================================================== */
async function handleDownloadPng() {
  setExportError("");
  try {
    await renderCanvasNow();
    const mode = appState.prefs.mode;
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    await downloadCanvasPng(dom.summaryCanvas, `genshin-fav-${mode}-${datePart}.png`);
    showToast("まとめ画像（PNG）をダウンロードしました。", "success");
  } catch (error) {
    const msg =
      error?.name === "SecurityError"
        ? "外部画像のセキュリティ制限（CORS）によりPNGを書き出せませんでした。時間をおいて再度お試しください。"
        : error?.message || "PNGの保存に失敗しました。";
    setExportError(msg);
    showToast(msg, "danger");
  }
}

async function handleCopyImage() {
  setExportError("");
  try {
    await renderCanvasNow();
    await copyCanvasPng(dom.summaryCanvas);
    showToast("まとめ画像をクリップボードにコピーしました。", "success");
  } catch (error) {
    const msg =
      error?.name === "SecurityError"
        ? "外部画像のセキュリティ制限（CORS）によりコピーできませんでした。"
        : error?.message || "画像のコピーに失敗しました。";
    setExportError(msg);
    showToast(msg, "warning");
  }
}

async function handleShareUrl() {
  const mode = appState.prefs.mode;
  const shareUrl = buildShareUrl({
    mode,
    selectionMap: appState.selections[mode],
    crops: appState.crops,
    slotsPerGroup: appState.prefs.slotsPerGroup,
    canvasTheme: appState.prefs.canvasTheme,
    orientation: appState.prefs.orientation,
    aspectRatio: appState.prefs.aspectRatio,
    markPosition: appState.prefs.markPosition,
  });

  try {
    window.history.replaceState(null, "", shareUrl);
  } catch {
    // ignore
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      showToast("共有URLをクリップボードにコピーしました。", "success");
      return;
    }
  } catch {
    // fallback below
  }

  window.prompt("共有URLをコピーしてください:", shareUrl);
}

/* ==========================================================================
   Data Fetching & Hash Restoration
   ========================================================================== */
function applyHashIfPresent() {
  const parsed = parseShareHash(window.location.hash);
  if (!parsed) return false;

  appState.prefs.mode = parsed.mode;
  appState.prefs.slotsPerGroup = parsed.slotsPerGroup;
  if (parsed.canvasTheme) {
    appState.prefs.canvasTheme = parsed.canvasTheme;
  }
  if (parsed.orientation) {
    appState.prefs.orientation = parsed.orientation;
  }
  if (parsed.aspectRatio) {
    appState.prefs.aspectRatio = parsed.aspectRatio;
  }
  if (parsed.markPosition) {
    appState.prefs.markPosition = parsed.markPosition;
  }

  if (Object.keys(parsed.selectionMap).length > 0) {
    appState.selections[parsed.mode] = parsed.selectionMap;
    saveSelections(appState.selections);
  }
  if (parsed.cropEntries && Object.keys(parsed.cropEntries).length > 0) {
    Object.assign(appState.crops, parsed.cropEntries);
    saveCrops(appState.crops);
  }
  savePrefs(appState.prefs);
  return true;
}

async function fetchCharacterData({ forceRefresh = false } = {}) {
  appState.isLoading = true;
  dom.refreshDataBtn.disabled = true;

  if (forceRefresh) {
    setBanner("キャラクターデータと画像キャッシュを最新情報に更新しています...");
    await clearImageCaches({ clearPersistent: true });
  } else if (appState.characters.length === 0) {
    setBanner("キャラクターデータを取得しています...");
    renderSlotsList();
  }

  try {
    const result = await loadCharacters({ forceRefresh });
    appState.characters = result.items;
    appState.characterById = new Map(result.items.map((item) => [item.id, item]));
    appState.fetchedAt = result.fetchedAt;
    appState.isLoading = false;

    if (result.staleFallback) {
      setBanner(
        "最新データの取得に失敗したため、保存済みのキャッシュを表示しています。通信環境を確認のうえ再取得してください。",
        "warning"
      );
    } else {
      setBanner("");
      if (forceRefresh) {
        showToast(`${result.items.length} 名のキャラクターデータを更新しました。`, "success");
      }
    }

    refreshAllViews({ immediateCanvas: true });
  } catch (error) {
    appState.isLoading = false;
    setBanner(
      `キャラクターデータの取得に失敗しました（${error.message}）。右上の「データ更新」ボタンから再試行できます。`,
      "danger"
    );
    updateStatsAndCounts();
    renderSlotsList();
  } finally {
    dom.refreshDataBtn.disabled = false;
  }
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */
function bindEvents() {
  // モード切替
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.mode;
      if (!nextMode || nextMode === appState.prefs.mode) return;
      appState.prefs.mode = nextMode;
      appState.activeCropTarget = null;
      savePrefs(appState.prefs);
      refreshAllViews({ immediateCanvas: true });
    });
  });

  // 1グループあたりの選択枠数
  document.querySelectorAll("[data-slots]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextSlots = Number(btn.dataset.slots);
      if (!nextSlots || nextSlots === appState.prefs.slotsPerGroup) return;
      appState.prefs.slotsPerGroup = nextSlots;
      savePrefs(appState.prefs);
      refreshAllViews({ immediateCanvas: true });
    });
  });

  // まとめ画像テーマ切替
  document.querySelectorAll("[data-canvas-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const theme = btn.dataset.canvasTheme;
      if (!theme || theme === appState.prefs.canvasTheme) return;
      appState.prefs.canvasTheme = theme;
      savePrefs(appState.prefs);
      syncControlsFromPrefs();
      scheduleCanvasRender(true);
    });
  });

  // 出力向き切替（横並び / 縦並び）
  document.querySelectorAll("[data-orientation]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.orientation;
      if (!next || next === appState.prefs.orientation) return;
      appState.prefs.orientation = next;
      savePrefs(appState.prefs);
      syncControlsFromPrefs();
      scheduleCanvasRender(true);
    });
  });

  // 縦横比切替（16:9 / 19.5:9）
  document.querySelectorAll("[data-aspect-ratio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.aspectRatio;
      if (!next || next === appState.prefs.aspectRatio) return;
      appState.prefs.aspectRatio = next;
      savePrefs(appState.prefs);
      syncControlsFromPrefs();
      scheduleCanvasRender(true);
    });
  });

  // 公式マーク位置切替（横出力: 上/下、縦出力: 左/右）
  document.querySelectorAll("[data-mark-pos]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.markPos;
      if (!next || next === appState.prefs.markPosition) return;
      appState.prefs.markPosition = next;
      savePrefs(appState.prefs);
      syncControlsFromPrefs();
      scheduleCanvasRender(true);
    });
  });

  // サイト外観テーマ切替
  dom.themeToggleBtn.addEventListener("click", () => {
    appState.prefs.uiTheme = appState.prefs.uiTheme === "dark" ? "light" : "dark";
    savePrefs(appState.prefs);
    applyUiTheme();
  });

  // データ再取得
  dom.refreshDataBtn.addEventListener("click", () => {
    fetchCharacterData({ forceRefresh: true });
  });

  // 旅人トグル
  dom.includeTravelerToggle.addEventListener("change", () => {
    appState.prefs.includeTraveler = dom.includeTravelerToggle.checked;
    savePrefs(appState.prefs);
    refreshAllViews({ immediateCanvas: true });
  });

  // 現在モードのリセット
  dom.resetModeBtn.addEventListener("click", () => {
    const mode = appState.prefs.mode;
    const hasAny = Object.keys(appState.selections[mode] || {}).length > 0;
    if (!hasAny) {
      showToast("解除する選択がありません。");
      return;
    }
    appState.selections[mode] = {};
    appState.activeCropTarget = null;
    saveSelections(appState.selections);
    refreshAllViews({ immediateCanvas: true });
    showToast(`${GROUP_MODES[mode].label}の選択をすべて解除しました。`);
  });

  // 画像内表示オプション
  dom.showMarkToggle.addEventListener("change", () => {
    appState.prefs.showMark = dom.showMarkToggle.checked;
    savePrefs(appState.prefs);
    scheduleCanvasRender(true);
  });
  dom.showNameToggle.addEventListener("change", () => {
    appState.prefs.showName = dom.showNameToggle.checked;
    savePrefs(appState.prefs);
    scheduleCanvasRender(true);
  });
  dom.showGroupToggle.addEventListener("change", () => {
    appState.prefs.showGroup = dom.showGroupToggle.checked;
    savePrefs(appState.prefs);
    scheduleCanvasRender(true);
  });
  dom.showCreditToggle.addEventListener("change", () => {
    appState.prefs.showCredit = dom.showCreditToggle.checked;
    savePrefs(appState.prefs);
    scheduleCanvasRender(true);
  });

  // トリミング調整スライダー・微調整ボタン・「全員に適用」
  dom.applyScaleAllCheckbox.addEventListener("change", () => {
    appState.prefs.applyScaleToAll = dom.applyScaleAllCheckbox.checked;
    savePrefs(appState.prefs);
    if (appState.prefs.applyScaleToAll) {
      const ctx = getActiveCropContext();
      if (ctx) {
        applyScaleToAllFilled(ctx.crop.scale);
        saveCrops(appState.crops);
        syncCropControls();
        renderSlotsList();
        renderCanvasNow({ silentLoading: true });
        showToast(
          `拡大率（${Math.round(ctx.crop.scale * 100)}%）を選択中の全員に適用しました。`,
          "success"
        );
      }
    }
  });

  dom.cropScaleRange.addEventListener("input", () => {
    updateActiveCrop({ scale: Number(dom.cropScaleRange.value) / 100 });
  });
  dom.cropScaleRange.addEventListener("change", () => {
    renderSlotsList();
  });
  dom.cropScaleDownBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ scale: ctx.crop.scale - 0.1 }, { syncSidebar: true });
  });
  dom.cropScaleUpBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ scale: ctx.crop.scale + 0.1 }, { syncSidebar: true });
  });

  dom.cropOffsetXRange.addEventListener("input", () => {
    updateActiveCrop({ offsetX: Number(dom.cropOffsetXRange.value) });
  });
  dom.cropOffsetXRange.addEventListener("change", () => {
    renderSlotsList();
  });
  dom.cropLeftBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ offsetX: ctx.crop.offsetX - 5 }, { syncSidebar: true });
  });
  dom.cropRightBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ offsetX: ctx.crop.offsetX + 5 }, { syncSidebar: true });
  });

  dom.cropOffsetYRange.addEventListener("input", () => {
    updateActiveCrop({ offsetY: Number(dom.cropOffsetYRange.value) });
  });
  dom.cropOffsetYRange.addEventListener("change", () => {
    renderSlotsList();
  });
  dom.cropUpBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ offsetY: ctx.crop.offsetY - 5 }, { syncSidebar: true });
  });
  dom.cropDownBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    updateActiveCrop({ offsetY: ctx.crop.offsetY + 5 }, { syncSidebar: true });
  });

  dom.cropResetBtn.addEventListener("click", () => {
    updateActiveCrop(DEFAULT_CROP, { syncSidebar: true });
  });

  dom.cropChangeCharBtn.addEventListener("click", () => {
    const ctx = getActiveCropContext();
    if (!ctx) return;
    openPickerModal(ctx.groupName, ctx.slotIndex);
  });

  // 書き出し・コピー・共有ボタン
  dom.headerDownloadBtn.addEventListener("click", handleDownloadPng);
  dom.downloadPngBtn.addEventListener("click", handleDownloadPng);
  dom.copyImageBtn.addEventListener("click", handleCopyImage);
  dom.shareUrlBtn.addEventListener("click", handleShareUrl);

  // モバイル用：キャラ選択サイドパネルへスクロール
  dom.mobileJumpSelectorBtn.addEventListener("click", () => {
    dom.selectorSidebar.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ヘッダー検索
  dom.globalSearchInput.addEventListener("input", renderGlobalSearchResults);
  dom.globalSearchInput.addEventListener("focus", renderGlobalSearchResults);
  dom.globalSearchClear.addEventListener("click", () => {
    dom.globalSearchInput.value = "";
    renderGlobalSearchResults();
    dom.globalSearchInput.focus();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".header-search-wrap")) {
      dom.globalSearchDropdown.hidden = true;
    }
  });

  // キャラクター選択モーダル
  dom.pickerCloseBtn.addEventListener("click", closePickerModal);
  dom.pickerModal.addEventListener("click", (e) => {
    if (e.target === dom.pickerModal) {
      closePickerModal();
    }
  });
  dom.pickerSearchInput.addEventListener("input", () => {
    appState.picker.searchQuery = dom.pickerSearchInput.value;
    renderPickerGrid();
  });
  document.querySelectorAll("[data-rarity]").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.picker.rarityFilter = btn.dataset.rarity || "all";
      document.querySelectorAll("[data-rarity]").forEach((el) => {
        el.classList.toggle("is-active", el === btn);
      });
      renderPickerGrid();
    });
  });
  dom.pickerClearSlotBtn.addEventListener("click", () => {
    if (!appState.picker.groupName) return;
    setGroupSelectionSlot(
      appState.selections,
      appState.prefs.mode,
      appState.picker.groupName,
      appState.picker.slotIndex,
      "",
      appState.prefs.slotsPerGroup
    );
    saveSelections(appState.selections);
    closePickerModal();
    refreshAllViews({ immediateCanvas: true });
  });

  // キーボード操作
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (appState.picker.isOpen) {
        closePickerModal();
      } else if (!dom.globalSearchDropdown.hidden) {
        dom.globalSearchDropdown.hidden = true;
      }
    }
  });

  // URLハッシュ変更時にも同期
  window.addEventListener("hashchange", () => {
    if (applyHashIfPresent()) {
      refreshAllViews({ immediateCanvas: true });
      showToast("URLから選択状態を復元しました。", "success");
    }
  });
}

function init() {
  applyHashIfPresent();
  syncControlsFromPrefs();
  updateStatsAndCounts();
  syncCropControls();
  bindEvents();
  fetchCharacterData();
}

init();
