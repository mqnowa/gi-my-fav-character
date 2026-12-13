import { getGroupColor } from "./groups.js";
import {
  getCachedCharacterArtworkSync,
  getCachedGroupMarkSync,
  loadCharacterArtwork,
  loadGroupMarkImage,
} from "./imageCache.js";
import { DEFAULT_CROP, normalizeCrop } from "./state.js";

const FONT_FAMILY =
  '"Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, sans-serif';
const SITE_CREDIT_TEXT = "mqnowa.github.io/gi-my-fav-character";
const DATA_CREDIT_TEXT = "Data: genshin-db-api / Assets: Enka.Network";

let fontsReadyResolved = false;

async function ensureFontsReadyOnce() {
  if (fontsReadyResolved) return;
  if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 600)),
    ]);
  }
  fontsReadyResolved = true;
}

function drawRoundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function getThemePalette(canvasTheme) {
  if (canvasTheme === "light") {
    return {
      canvasBg: "#F4F6FA",
      cardBgTop: "#FFFFFF",
      cardBgBottom: "#E9EDF5",
      cardBorder: "#D0D7E5",
      emptyTextColor: "#6E778C",
      badgeBg: "rgba(26, 30, 41, 0.78)",
      badgeText: "#FFFFFF",
      markMedalBg: "rgba(20, 25, 38, 0.64)",
      markMedalBorder: "rgba(255, 255, 255, 0.24)",
      creditColor: "rgba(26, 30, 41, 0.30)",
    };
  }
  if (canvasTheme === "element") {
    return {
      canvasBg: "#0E111B",
      cardBgTop: "#20273B",
      cardBgBottom: "#121624",
      cardBorder: "rgba(255, 255, 255, 0.16)",
      emptyTextColor: "#8E99B2",
      badgeBg: "rgba(14, 17, 27, 0.78)",
      badgeText: "#EEF1F8",
      markMedalBg: "rgba(14, 17, 27, 0.60)",
      markMedalBorder: "rgba(255, 255, 255, 0.22)",
      creditColor: "rgba(238, 241, 248, 0.28)",
    };
  }
  return {
    canvasBg: "#0E111B",
    cardBgTop: "#1D2336",
    cardBgBottom: "#131724",
    cardBorder: "#2E3650",
    emptyTextColor: "#8490A8",
    badgeBg: "rgba(14, 17, 27, 0.80)",
    badgeText: "#EEF1F8",
    markMedalBg: "rgba(14, 17, 27, 0.62)",
    markMedalBorder: "rgba(255, 255, 255, 0.18)",
    creditColor: "rgba(238, 241, 248, 0.28)",
  };
}

/**
 * 出力解像度を向きと縦横比から算出する
 * - horizontal + 16:9   -> 1920 x 1080
 * - horizontal + 19.5:9 -> 2340 x 1080
 * - vertical   + 16:9   -> 1080 x 1920
 * - vertical   + 19.5:9 -> 1080 x 2340
 */
export function getCanvasDimensions(orientation = "horizontal", aspectRatio = "16:9") {
  const longSide = aspectRatio === "19.5:9" ? 2340 : 1920;
  const shortSide = 1080;
  if (orientation === "vertical") {
    return { width: shortSide, height: longSide };
  }
  return { width: longSide, height: shortSide };
}

/**
 * パネル内に個別トリミング設定（scale, offsetX, offsetY）を反映して描画する
 * offset ±100 = パネル幅・高さの ±100%（ドラッグ移動量と 1:1 一致）
 */
function drawCroppedArtwork(ctx, artwork, x, y, w, h, cropRaw) {
  const { img, isIconFallback } = artwork;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return;

  const crop = normalizeCrop(cropRaw || DEFAULT_CROP);
  const baseCover = Math.max(w / imgW, h / imgH);

  let baseScale;
  let baseAnchorY;
  if (isIconFallback) {
    baseScale = Math.min((w * 0.85) / imgW, (h * 0.82) / imgH);
    baseAnchorY = 0.45;
  } else {
    const isWideSplash = imgW / imgH > 1.35;
    const isLandscapeCard = w > h * 1.1;
    baseScale = isLandscapeCard ? baseCover * 1.05 : isWideSplash ? baseCover * 1.12 : baseCover * 1.02;
    baseAnchorY = isLandscapeCard ? 0.26 : isWideSplash ? 0.24 : 0.18;
  }

  const finalScale = baseScale * crop.scale;
  const drawW = imgW * finalScale;
  const drawH = imgH * finalScale;

  const dx = x + (w - drawW) / 2 + (crop.offsetX / 100) * w;
  const dy = y + (h - drawH) * baseAnchorY + (crop.offsetY / 100) * h;

  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawFittedText(ctx, text, anchorX, baselineY, maxWidth, fontSize, align = "center") {
  let size = fontSize;
  ctx.font = `700 ${size}px ${FONT_FAMILY}`;
  while (ctx.measureText(text).width > maxWidth && size > 13) {
    size -= 1;
    ctx.font = `700 ${size}px ${FONT_FAMILY}`;
  }
  ctx.textAlign = align;
  ctx.fillText(text, anchorX, baselineY);
}

/**
 * 向き（横並び / 縦並び）と縦横比（16:9 / 19.5:9）に応じたレイアウトを計算する
 */
export function computeStripLayout(
  groups,
  slotsPerGroup,
  { orientation = "horizontal", aspectRatio = "16:9" } = {}
) {
  const count = Math.max(1, groups.length);
  const { width, height } = getCanvasDimensions(orientation, aspectRatio);

  const paddingX = orientation === "vertical" ? 28 : 34;
  const paddingTop = 26;
  const footerH = 44;

  const usableW = width - paddingX * 2;
  const usableH = height - paddingTop - footerH;

  const groupRects = [];
  const slotHitAreas = [];

  if (orientation === "vertical") {
    // 縦出力：各グループは横長帯パネルとして縦に1列に並ぶ
    const gapY = count >= 8 ? 12 : 14;
    const cardH = Math.floor((usableH - gapY * (count - 1)) / count);
    const totalStackH = cardH * count + gapY * (count - 1);
    const startY = paddingTop + Math.round((usableH - totalStackH) / 2);

    groups.forEach((groupName, idx) => {
      const x = paddingX;
      const y = startY + idx * (cardH + gapY);
      const w = usableW;
      const h = cardH;
      groupRects.push({ groupName, colIdx: idx, x, y, w, h });

      // 複数体モード時は横長パネル内を左右分割
      const subW = w / slotsPerGroup;
      for (let slotIndex = 0; slotIndex < slotsPerGroup; slotIndex += 1) {
        slotHitAreas.push({
          groupName,
          slotIndex,
          x: x + subW * slotIndex,
          y,
          w: subW,
          h,
        });
      }
    });
  } else {
    // 横出力：各グループは縦長パネルとして横に1列に並ぶ
    const gapX = count >= 8 ? 12 : count >= 7 ? 14 : 18;
    const cardW = Math.floor((usableW - gapX * (count - 1)) / count);
    const totalStripW = cardW * count + gapX * (count - 1);
    const startX = Math.round((width - totalStripW) / 2);

    groups.forEach((groupName, idx) => {
      const x = startX + idx * (cardW + gapX);
      const y = paddingTop;
      const w = cardW;
      const h = usableH;
      groupRects.push({ groupName, colIdx: idx, x, y, w, h });

      // 複数体モード時は縦長パネル内を上下分割
      const subH = h / slotsPerGroup;
      for (let slotIndex = 0; slotIndex < slotsPerGroup; slotIndex += 1) {
        slotHitAreas.push({
          groupName,
          slotIndex,
          x,
          y: y + subH * slotIndex,
          w,
          h: subH,
        });
      }
    });
  }

  return {
    width,
    height,
    orientation,
    aspectRatio,
    paddingX,
    paddingTop,
    footerH,
    groupRects,
    slotHitAreas,
  };
}

function drawMarkMedal(ctx, cx, cy, radius, markImg, groupColor, palette, canvasTheme) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = palette.markMedalBg;
  ctx.fill();

  ctx.lineWidth = 1.75;
  ctx.strokeStyle = canvasTheme === "element" ? groupColor.accent : palette.markMedalBorder;
  ctx.stroke();

  if (markImg) {
    const imgW = markImg.naturalWidth || markImg.width;
    const imgH = markImg.naturalHeight || markImg.height;
    if (imgW && imgH) {
      const maxDim = radius * 1.5;
      const scale = Math.min(maxDim / imgW, maxDim / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      ctx.drawImage(markImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    }
  } else {
    // 画像取得失敗時の控えめなアクセントドットフォールバック
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = groupColor.accent;
    ctx.fill();
  }
  ctx.restore();
}

function drawGroupLabelPill(ctx, cx, cy, text, groupColor, palette, maxWidth) {
  const fontSize = 15;
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
  const textW = Math.min(ctx.measureText(text).width, maxWidth - 20);
  const pillH = 26;
  const pillW = Math.min(maxWidth, textW + 22);
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;

  drawRoundedRectPath(ctx, px, py, pillW, pillH, 999);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();

  ctx.fillStyle = palette.badgeText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 0.5, pillW - 14);
  ctx.restore();
}

function drawCard(ctx, rect, options) {
  const {
    orientation,
    groupName,
    groupColor,
    markImg,
    markPosition,
    showMark,
    slots,
    canvasTheme,
    palette,
    showName,
    showGroup,
  } = options;
  const { x, y, w, h } = rect;
  const radius = orientation === "vertical" ? 14 : 16;
  const isVertical = orientation === "vertical";

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  // 1. 背景グラデーション
  const bgGrad = ctx.createLinearGradient(x, y, isVertical ? x + w : x, isVertical ? y : y + h);
  if (canvasTheme === "element") {
    bgGrad.addColorStop(0, groupColor.bgTop);
    bgGrad.addColorStop(1, groupColor.bgBottom);
  } else {
    bgGrad.addColorStop(0, palette.cardBgTop);
    bgGrad.addColorStop(1, palette.cardBgBottom);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  // 2. 各スロットの画像（横出力は上下分割、縦出力は左右分割）
  const slotCount = slots.length;

  slots.forEach((slot, idx) => {
    const sx = isVertical ? x + (w / slotCount) * idx : x;
    const sy = isVertical ? y : y + (h / slotCount) * idx;
    const sw = isVertical ? w / slotCount : w;
    const sh = isVertical ? h : h / slotCount;

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();

    if (slot.character && slot.artwork) {
      drawCroppedArtwork(ctx, slot.artwork, sx, sy, sw, sh, slot.crop);
    } else if (!slot.character) {
      ctx.fillStyle = palette.emptyTextColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 ${slotCount > 1 ? 17 : 20}px ${FONT_FAMILY}`;
      ctx.fillText(slotCount > 1 ? `枠 ${idx + 1}` : "未選択", sx + sw / 2, sy + sh / 2);
    }

    // 3. 文字可読性のための暗転グラデーション＆キャラ名テキスト
    if (slot.character && showName) {
      if (isVertical && slotCount === 1) {
        // 縦出力・単体：マークと反対側の端（左マーク→右端、右マーク→左端）に読みやすく表示
        const nameOnRight = markPosition === "start";
        const fadeW = Math.min(340, sw * 0.44);
        const fadeGrad = nameOnRight
          ? ctx.createLinearGradient(sx + sw - fadeW, sy, sx + sw, sy)
          : ctx.createLinearGradient(sx + fadeW, sy, sx, sy);
        fadeGrad.addColorStop(0, "rgba(10, 13, 22, 0)");
        fadeGrad.addColorStop(0.55, "rgba(10, 13, 22, 0.58)");
        fadeGrad.addColorStop(1, "rgba(10, 13, 22, 0.88)");
        ctx.fillStyle = fadeGrad;
        ctx.fillRect(nameOnRight ? sx + sw - fadeW : sx, sy, fadeW, sh);

        ctx.fillStyle = "#FFFFFF";
        ctx.textBaseline = "middle";
        const fontSize = sh >= 230 ? 30 : sh >= 190 ? 26 : 23;
        const pad = 26;
        drawFittedText(
          ctx,
          slot.character.name,
          nameOnRight ? sx + sw - pad : sx + pad,
          sy + sh / 2 + 1,
          sw * 0.45,
          fontSize,
          nameOnRight ? "right" : "left"
        );
      } else {
        // 横出力（または縦出力の複数体分割）：下部グラデーション＋中央揃え
        const fadeH = Math.min(160, sh * 0.42);
        const fadeGrad = ctx.createLinearGradient(sx, sy + sh - fadeH, sx, sy + sh);
        fadeGrad.addColorStop(0, "rgba(10, 13, 22, 0)");
        fadeGrad.addColorStop(0.55, "rgba(10, 13, 22, 0.64)");
        fadeGrad.addColorStop(1, "rgba(10, 13, 22, 0.92)");
        ctx.fillStyle = fadeGrad;
        ctx.fillRect(sx, sy + sh - fadeH, sw, fadeH);

        ctx.fillStyle = "#FFFFFF";
        ctx.textBaseline = "alphabetic";
        const baseFontSize = sw >= 280 ? 28 : sw >= 220 ? 24 : 20;
        const fontSize = slotCount > 1 ? Math.min(baseFontSize, 20) : baseFontSize;
        drawFittedText(ctx, slot.character.name, sx + sw / 2, sy + sh - 18, sw - 22, fontSize, "center");
      }
    }

    ctx.restore();

    if (idx > 0) {
      ctx.fillStyle = "rgba(14, 17, 27, 0.65)";
      if (isVertical) {
        ctx.fillRect(sx - 1, sy, 2, sh);
      } else {
        ctx.fillRect(sx, sy - 1, sw, 2);
      }
    }
  });

  // 4. アイコン & グループ名（横出力: 上/下、縦出力: 左/右）
  const hasAnyFilled = slots.some((s) => Boolean(s.character));

  if (isVertical) {
    // 縦出力：左端 (start) または 右端 (end) の垂直中央
    const medalR = Math.min(58, Math.max(36, Math.floor(h * 0.30)));
    const edgePad = medalR + 18;
    const cx = markPosition === "end" ? x + w - edgePad : x + edgePad;
    const cy = y + h / 2;

    if (showMark) {
      drawMarkMedal(ctx, cx, cy, medalR, markImg, groupColor, palette, canvasTheme);
      if (showGroup) {
        const labelX = markPosition === "end" ? cx - medalR - 54 : cx + medalR + 54;
        drawGroupLabelPill(
          ctx,
          labelX,
          cy,
          groupName,
          groupColor,
          palette,
          Math.min(140, w * 0.22)
        );
      }
    } else if (showGroup) {
      drawGroupLabelPill(ctx, cx, cy, groupName, groupColor, palette, Math.min(140, w * 0.25));
    }
  } else {
    // 横出力：上端 (start) または 下端 (end) の水平中央
    const medalR = Math.min(54, Math.max(36, Math.floor(w * 0.22)));
    const cx = x + w / 2;

    if (markPosition === "end") {
      // 下配置：キャラ名が表示されている場合は名前の上へ綺麗に積む
      const nameReserve = hasAnyFilled && showName ? 56 : 18;
      const cy = y + h - nameReserve - medalR;
      if (showMark) {
        drawMarkMedal(ctx, cx, cy, medalR, markImg, groupColor, palette, canvasTheme);
        if (showGroup) {
          drawGroupLabelPill(ctx, cx, cy - medalR - 18, groupName, groupColor, palette, w - 18);
        }
      } else if (showGroup) {
        drawGroupLabelPill(ctx, cx, y + h - nameReserve - 14, groupName, groupColor, palette, w - 18);
      }
    } else {
      // 上配置
      const cy = y + 18 + medalR;
      if (showMark) {
        drawMarkMedal(ctx, cx, cy, medalR, markImg, groupColor, palette, canvasTheme);
        if (showGroup) {
          drawGroupLabelPill(ctx, cx, cy + medalR + 18, groupName, groupColor, palette, w - 18);
        }
      } else if (showGroup) {
        drawGroupLabelPill(ctx, cx, y + 26, groupName, groupColor, palette, w - 18);
      }
    }
  }

  ctx.restore();

  // 5. カード外枠線
  ctx.save();
  drawRoundedRectPath(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, radius);
  if (canvasTheme === "element") {
    ctx.strokeStyle = groupColor.accent;
    ctx.globalAlpha = 0.72;
  } else {
    ctx.strokeStyle = palette.cardBorder;
  }
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function paintSummaryToCanvas(canvas, layout, groupSlotsMap, artworkMap, markMap, options) {
  const {
    mode,
    canvasTheme,
    orientation,
    markPosition,
    showMark,
    showName,
    showGroup,
    showCredit,
  } = options;

  // 同値代入による Canvas バックバッファ再確保を防止
  if (canvas.width !== layout.width) {
    canvas.width = layout.width;
  }
  if (canvas.height !== layout.height) {
    canvas.height = layout.height;
  }

  const ctx = canvas.getContext("2d");
  const palette = getThemePalette(canvasTheme);

  // 背景塗りつぶし
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // カード描画
  for (const rect of layout.groupRects) {
    const rawSlots = groupSlotsMap.get(rect.groupName) || [];
    const hydratedSlots = rawSlots.map((slot) => ({
      character: slot.character,
      crop: slot.crop,
      artwork: slot.character ? artworkMap.get(slot.character.id) || null : null,
    }));

    drawCard(ctx, rect, {
      orientation,
      groupName: rect.groupName,
      groupColor: getGroupColor(mode, rect.groupName, rect.colIdx),
      markImg: showMark ? markMap.get(rect.groupName) || null : null,
      markPosition,
      showMark,
      slots: hydratedSlots,
      canvasTheme,
      palette,
      showName,
      showGroup,
    });
  }

  // フッター（左下: サイトURL、右下: 薄いデータソース表記）
  const footerY = layout.height - layout.footerH / 2 + 1;
  ctx.fillStyle = palette.creditColor;
  ctx.textBaseline = "middle";
  ctx.font = `500 15px ${FONT_FAMILY}`;

  ctx.textAlign = "left";
  ctx.fillText(SITE_CREDIT_TEXT, layout.paddingX, footerY);

  if (showCredit) {
    ctx.textAlign = "right";
    ctx.fillText(DATA_CREDIT_TEXT, layout.width - layout.paddingX, footerY);
  }
}

function collectSlotsAndChars(groups, slotsPerGroup, getSlotData) {
  const uniqueChars = new Map();
  const groupSlotsMap = new Map();

  for (const groupName of groups) {
    const slots = [];
    for (let slotIndex = 0; slotIndex < slotsPerGroup; slotIndex += 1) {
      const data = getSlotData(groupName, slotIndex);
      slots.push(data);
      if (data.character) {
        uniqueChars.set(data.character.id, data.character);
      }
    }
    groupSlotsMap.set(groupName, slots);
  }

  return { uniqueChars, groupSlotsMap };
}

/**
 * 全アセットが L1 メモリキャッシュ済みのとき、非同期待機なしで即座に同期描画する
 * 未キャッシュ画像が 1 件でもある場合は null を返す
 */
export function renderSummaryCanvasSync(canvas, config) {
  if (!fontsReadyResolved) return null;

  const {
    mode,
    groups,
    getSlotData,
    slotsPerGroup,
    canvasTheme,
    orientation = "horizontal",
    aspectRatio = "16:9",
    markPosition = "start",
    showMark = true,
    showName = false,
    showGroup = false,
    showCredit = true,
  } = config;

  const { uniqueChars, groupSlotsMap } = collectSlotsAndChars(groups, slotsPerGroup, getSlotData);
  const artworkMap = new Map();
  const markMap = new Map();

  for (const char of uniqueChars.values()) {
    const hit = getCachedCharacterArtworkSync(char);
    if (!hit) return null;
    artworkMap.set(char.id, hit);
  }

  if (showMark) {
    for (const groupName of groups) {
      const hit = getCachedGroupMarkSync(mode, groupName);
      if (hit === undefined) return null;
      if (hit) {
        markMap.set(groupName, hit);
      }
    }
  }

  const layout = computeStripLayout(groups, slotsPerGroup, { orientation, aspectRatio });
  paintSummaryToCanvas(canvas, layout, groupSlotsMap, artworkMap, markMap, {
    mode,
    canvasTheme,
    orientation,
    markPosition,
    showMark,
    showName,
    showGroup,
    showCredit,
  });

  return layout;
}

/**
 * まとめ画像を Canvas 2D に描画する（L1 ヒット時は同期ファストパスで即座に完了）
 */
export async function renderSummaryCanvas(canvas, config) {
  const syncLayout = renderSummaryCanvasSync(canvas, config);
  if (syncLayout) {
    return syncLayout;
  }

  const {
    mode,
    groups,
    getSlotData,
    slotsPerGroup,
    canvasTheme,
    orientation = "horizontal",
    aspectRatio = "16:9",
    markPosition = "start",
    showMark = true,
    showName = false,
    showGroup = false,
    showCredit = true,
  } = config;

  const layout = computeStripLayout(groups, slotsPerGroup, { orientation, aspectRatio });
  await ensureFontsReadyOnce();

  const { uniqueChars, groupSlotsMap } = collectSlotsAndChars(groups, slotsPerGroup, getSlotData);
  const artworkMap = new Map();
  const markMap = new Map();

  await Promise.all([
    ...Array.from(uniqueChars.values()).map(async (char) => {
      const result = await loadCharacterArtwork(char);
      if (result) {
        artworkMap.set(char.id, result);
      }
    }),
    ...(showMark
      ? groups.map(async (groupName) => {
          const img = await loadGroupMarkImage(mode, groupName);
          if (img) {
            markMap.set(groupName, img);
          }
        })
      : []),
  ]);

  paintSummaryToCanvas(canvas, layout, groupSlotsMap, artworkMap, markMap, {
    mode,
    canvasTheme,
    orientation,
    markPosition,
    showMark,
    showName,
    showGroup,
    showCredit,
  });

  return layout;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("PNGデータの生成に失敗しました。"));
          return;
        }
        resolve(blob);
      }, "image/png");
    } catch (error) {
      reject(error);
    }
  });
}

export async function downloadCanvasPng(canvas, filename) {
  const blob = await canvasToPngBlob(canvas);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyCanvasPng(canvas) {
  if (!navigator.clipboard || typeof window.ClipboardItem === "undefined") {
    throw new Error(
      "このブラウザは画像のクリップボードコピーに対応していません。PNGをダウンロードしてご利用ください。"
    );
  }
  const blob = await canvasToPngBlob(canvas);
  await navigator.clipboard.write([
    new window.ClipboardItem({
      "image/png": blob,
    }),
  ]);
}
