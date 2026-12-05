import { MM_PER_PE, CM_PER_INCH } from './constants.js';
import { getPxPerMm, getIsCalibrated, openCalibrateModal } from './calibration.js';
import { drawRoundedRect, formatInchPe } from './utils.js';

const rulerData = {
  1: { totalCm: 0, cutCm: 0 },
  2: { totalCm: 0, cutCm: 0 }
};

let barMode1 = 'true';
let barMode2 = 'true';
let cutSide1 = 'left';
let cutSide2 = 'left';

let fsActiveTab = null;
let fsAxis = 'horizontal';
let fsLocked = true;
let fsTapMm = null;
let enteredNativeFs = false;
let savedScrollY = 0;
let onStateChangeCallback = null;

export function setRulerData(tabNum, totalCm, cutCm) {
  rulerData[tabNum] = { totalCm: totalCm || 0, cutCm: cutCm || 0 };
  drawTrueRuler(tabNum);
  if (fsActiveTab === tabNum) {
    drawFullscreenRuler();
  }
}

export function getRulerState() {
  return { barMode1, barMode2, cutSide1, cutSide2 };
}

export function setRulerState(state) {
  if (!state) return;
  if (state.cutSide1) cutSide1 = state.cutSide1;
  if (state.cutSide2) cutSide2 = state.cutSide2;
  updateSideButtons();
  if (state.barMode1) setBarMode(1, state.barMode1, true);
  if (state.barMode2) setBarMode(2, state.barMode2, true);
}

function updateSideButtons() {
  const b1 = document.getElementById('btnCutSide1');
  const b2 = document.getElementById('btnCutSide2');
  if (b1) b1.textContent = cutSide1 === 'left' ? 'ဖြတ်ပိုင်း: ဘယ်ဘက်' : 'ဖြတ်ပိုင်း: ညာဘက်';
  if (b2) b2.textContent = cutSide2 === 'left' ? 'ဖြတ်ပိုင်း: ဘယ်ဘက်' : 'ဖြတ်ပိုင်း: ညာဘက်';

  const fsSide = document.getElementById('fsBtnSide');
  if (fsSide && fsActiveTab) {
    const side = fsActiveTab === 1 ? cutSide1 : cutSide2;
    if (fsAxis === 'vertical') {
      fsSide.textContent = side === 'left' ? '▲' : '▼';
    } else {
      fsSide.textContent = side === 'left' ? '◀' : '▶';
    }
  }
}

function updateFsButtons() {
  const axisBtn = document.getElementById('fsBtnAxis');
  if (axisBtn) {
    axisBtn.textContent = fsAxis === 'horizontal' ? '⇅' : '⇄';
  }

  const lockBtn = document.getElementById('fsBtnLock');
  const viewport = document.getElementById('fsViewport');
  if (lockBtn) {
    lockBtn.classList.toggle('active', fsLocked);
    lockBtn.textContent = fsLocked ? '🔒' : '🔓';
  }
  if (viewport) {
    viewport.classList.toggle('is-locked', fsLocked);
  }

  const calibBtn = document.getElementById('fsBtnCalib');
  if (calibBtn) {
    const calibrated = getIsCalibrated();
    calibBtn.classList.toggle('calibrated', calibrated);
    calibBtn.classList.toggle('uncalibrated', !calibrated);
    calibBtn.textContent = calibrated ? '1:1✓' : '1:1';
  }

  updateSideButtons();
}

export function setBarMode(tabNum, mode, skipSave) {
  if (tabNum === 1) {
    barMode1 = mode;
    document.getElementById('btnMode1True').classList.toggle('active', mode === 'true');
    document.getElementById('btnMode1Pct').classList.toggle('active', mode === 'pct');
    document.getElementById('truePanel1').classList.toggle('active', mode === 'true');
    document.getElementById('pctPanel1').classList.toggle('hidden', mode !== 'pct');
    if (mode === 'true') drawTrueRuler(1);
  } else {
    barMode2 = mode;
    document.getElementById('btnMode2True').classList.toggle('active', mode === 'true');
    document.getElementById('btnMode2Pct').classList.toggle('active', mode === 'pct');
    document.getElementById('truePanel2').classList.toggle('active', mode === 'true');
    document.getElementById('pctPanel2').classList.toggle('hidden', mode !== 'pct');
    if (mode === 'true') drawTrueRuler(2);
  }
  if (!skipSave && typeof onStateChangeCallback === 'function') {
    onStateChangeCallback();
  }
}

export function toggleCutSide(tabNum, skipSave) {
  if (tabNum === 1) {
    cutSide1 = cutSide1 === 'left' ? 'right' : 'left';
  } else {
    cutSide2 = cutSide2 === 'left' ? 'right' : 'left';
  }
  updateSideButtons();
  drawTrueRuler(tabNum);
  if (fsActiveTab === tabNum) {
    drawFullscreenRuler();
  }
  if (!skipSave && typeof onStateChangeCallback === 'function') {
    onStateChangeCallback();
  }
}

export function redrawAllRulers() {
  drawTrueRuler(1);
  drawTrueRuler(2);
  if (fsActiveTab) {
    drawFullscreenRuler();
  }
}

function renderHorizontalRuler(canvas, viewportW, cssHeight, data, cutSide, padLeft, padRight, tapMm, showGrid) {
  const pxPerMm = getPxPerMm();
  const dpr = window.devicePixelRatio || 1;
  const maxSafeCssW = Math.floor(15000 / dpr);

  const totalCm = data.totalCm || 0;
  const cutCm = data.cutCm || 0;
  const hasValidBar = totalCm > 0;

  const visibleMm = Math.max(10, (viewportW - padLeft - 10) / pxPerMm);
  const totalMm = hasValidBar ? totalCm * 10 : Math.max(visibleMm, 300);
  const cutMm = hasValidBar ? Math.min(totalMm, Math.max(0, cutCm * 10)) : 0;
  const remainMm = Math.max(0, totalMm - cutMm);

  const rawBarPx = totalMm * pxPerMm;
  const rawCssW = Math.max(viewportW, Math.ceil(padLeft + rawBarPx + padRight));
  const cssWidth = Math.min(rawCssW, maxSafeCssW);

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const x0 = padLeft;
  const scaleTopH = Math.min(48, Math.max(36, Math.round(cssHeight * 0.18)));
  const scaleBotH = Math.min(48, Math.max(38, Math.round(cssHeight * 0.18)));
  const barTop = scaleTopH;
  const barBottom = cssHeight - scaleBotH;
  const barHeight = Math.max(42, barBottom - barTop);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, cssWidth, barTop);
  ctx.fillRect(0, barBottom, cssWidth, cssHeight - barBottom);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, barTop);
  ctx.lineTo(cssWidth, barTop);
  ctx.moveTo(0, barBottom);
  ctx.lineTo(cssWidth, barBottom);
  ctx.stroke();

  const maxDrawMm = Math.ceil((cssWidth - padLeft - 6) / pxPerMm);
  ctx.font = '700 11px Padauk, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  for (let mm = 0; mm <= maxDrawMm; mm++) {
    const x = x0 + mm * pxPerMm;
    if (x > cssWidth - 4) break;

    if (mm % 10 === 0) {
      const cmNum = mm / 10;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, barTop - 16);
      ctx.lineTo(x, barTop);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillText(cmNum === 0 ? '0' : `${cmNum}`, x, barTop - 18);

      if (showGrid && mm > 0) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, barTop);
        ctx.lineTo(x, barBottom);
        ctx.stroke();
      }
    } else if (mm % 5 === 0) {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, barTop - 11);
      ctx.lineTo(x, barTop);
      ctx.stroke();
    } else if (pxPerMm >= 2.0) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, barTop - 6);
      ctx.lineTo(x, barTop);
      ctx.stroke();
    }
  }

  const pxPerPe = MM_PER_PE * pxPerMm;
  const maxDrawPe = Math.ceil((cssWidth - padLeft - 6) / pxPerPe);
  ctx.textBaseline = 'top';

  for (let pe = 0; pe <= maxDrawPe; pe++) {
    const x = x0 + pe * pxPerPe;
    if (x > cssWidth - 4) break;

    if (pe % 16 === 0) {
      const inNum = pe / 16;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, barBottom);
      ctx.lineTo(x, barBottom + 16);
      ctx.stroke();

      ctx.fillStyle = '#78350f';
      ctx.fillText(inNum === 0 ? '0' : `${inNum}"`, x, barBottom + 18);
    } else if (pe % 8 === 0) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, barBottom);
      ctx.lineTo(x, barBottom + 11);
      ctx.stroke();
    } else if (pe % 4 === 0) {
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, barBottom);
      ctx.lineTo(x, barBottom + 8);
      ctx.stroke();
    } else if (pxPerPe >= 2.8) {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, barBottom);
      ctx.lineTo(x, barBottom + 5);
      ctx.stroke();
    }
  }

  if (hasValidBar) {
    const drawBarW = Math.min(rawBarPx, cssWidth - padLeft - 4);
    const xEnd = x0 + drawBarW;
    const cutWidthPx = cutMm * pxPerMm;
    const remainWidthPx = remainMm * pxPerMm;

    let cutStartX = x0;
    let remainStartX = x0 + cutWidthPx;
    let xCutLine = x0 + cutWidthPx;

    if (cutSide === 'right') {
      remainStartX = x0;
      cutStartX = x0 + remainWidthPx;
      xCutLine = cutStartX;
    }

    if (remainWidthPx > 0) {
      ctx.fillStyle = 'rgba(220, 252, 231, 0.85)';
      ctx.fillRect(remainStartX, barTop + 1, Math.min(remainWidthPx, cssWidth - remainStartX), barHeight - 2);
    }

    if (cutWidthPx > 0) {
      const clampedCutW = Math.min(cutWidthPx, cssWidth - cutStartX);
      if (clampedCutW > 0) {
        ctx.fillStyle = 'rgba(254, 226, 226, 0.85)';
        ctx.fillRect(cutStartX, barTop + 1, clampedCutW, barHeight - 2);

        ctx.save();
        ctx.beginPath();
        ctx.rect(cutStartX, barTop + 1, clampedCutW, barHeight - 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.lineWidth = 1.5;
        for (let hx = cutStartX - barHeight; hx < cutStartX + clampedCutW + barHeight; hx += 12) {
          ctx.beginPath();
          ctx.moveTo(hx, barBottom);
          ctx.lineTo(hx + barHeight, barTop);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, barTop + 1, drawBarW, barHeight - 2);

    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(xEnd, barTop - 12);
    ctx.lineTo(xEnd, barBottom + 12);
    ctx.stroke();

    ctx.font = '700 12px Padauk, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    if (cutWidthPx >= 56 && cutStartX + cutWidthPx / 2 < cssWidth - 20) {
      ctx.fillStyle = '#991b1b';
      ctx.fillText('ဖြတ်ပိုင်း', cutStartX + cutWidthPx / 2, barTop + barHeight / 2);
    }

    if (remainWidthPx >= 56 && remainStartX + remainWidthPx / 2 < cssWidth - 20) {
      ctx.fillStyle = '#065f46';
      ctx.fillText('ကျန်ပိုင်း', remainStartX + remainWidthPx / 2, barTop + barHeight / 2);
    }

    if (cutMm > 0 && cutMm < totalMm && xCutLine < cssWidth - 4) {
      ctx.save();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      ctx.moveTo(xCutLine, 2);
      ctx.lineTo(xCutLine, cssHeight - 2);
      ctx.stroke();
      ctx.restore();

      const markFromZeroCm = cutSide === 'left' ? cutCm : (totalCm - cutCm);
      const badgeText = `${markFromZeroCm.toFixed(2)} cm`;
      ctx.font = '700 11px Padauk, system-ui, sans-serif';
      const textW = ctx.measureText(badgeText).width;
      const pillW = textW + 14;
      const pillH = 20;
      const pillX = Math.max(4, Math.min(cssWidth - pillW - 4, xCutLine - pillW / 2));
      const pillY = barTop + (barHeight - pillH) / 2;

      ctx.fillStyle = '#dc2626';
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    }
  } else if (!showGrid) {
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(x0, barTop + 2, Math.max(0, cssWidth - padLeft - 8), barHeight - 4);
    ctx.fillStyle = '#92400e';
    ctx.font = '700 12px Padauk, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('1:1 ပေတံ (0 မျဉ်းမှစ၍ တိုက်ရိုက်တိုင်းတာနိုင်သည်)', x0 + 12, barTop + barHeight / 2);
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, 4);
  ctx.lineTo(x0, cssHeight - 4);
  ctx.stroke();

  if (typeof tapMm === 'number' && tapMm >= 0) {
    const tx = x0 + tapMm * pxPerMm;
    if (tx <= cssWidth) {
      ctx.save();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx, cssHeight);
      ctx.stroke();
      ctx.restore();
    }
  }

  return visibleMm / 10;
}

function renderVerticalRuler(canvas, cssWidth, viewportH, data, cutSide, padTop, padBottom, tapMm) {
  const pxPerMm = getPxPerMm();
  const dpr = window.devicePixelRatio || 1;
  const maxSafeCssH = Math.floor(15000 / dpr);

  const totalCm = data.totalCm || 0;
  const cutCm = data.cutCm || 0;
  const hasValidBar = totalCm > 0;

  const visibleMm = Math.max(10, (viewportH - padTop - 10) / pxPerMm);
  const totalMm = hasValidBar ? totalCm * 10 : Math.max(visibleMm, 300);
  const cutMm = hasValidBar ? Math.min(totalMm, Math.max(0, cutCm * 10)) : 0;
  const remainMm = Math.max(0, totalMm - cutMm);

  const rawBarPx = totalMm * pxPerMm;
  const rawCssH = Math.max(viewportH, Math.ceil(padTop + rawBarPx + padBottom));
  const cssHeight = Math.min(rawCssH, maxSafeCssH);

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const y0 = padTop;
  const scaleLeftW = Math.min(62, Math.max(48, Math.round(cssWidth * 0.16)));
  const scaleRightW = Math.min(62, Math.max(48, Math.round(cssWidth * 0.16)));
  const barLeft = scaleLeftW;
  const barRight = cssWidth - scaleRightW;
  const barWidth = Math.max(60, barRight - barLeft);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, barLeft, cssHeight);
  ctx.fillRect(barRight, 0, cssWidth - barRight, cssHeight);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(barLeft, 0);
  ctx.lineTo(barLeft, cssHeight);
  ctx.moveTo(barRight, 0);
  ctx.lineTo(barRight, cssHeight);
  ctx.stroke();

  const maxDrawMm = Math.ceil((cssHeight - padTop - 6) / pxPerMm);
  ctx.font = '700 11px Padauk, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';

  for (let mm = 0; mm <= maxDrawMm; mm++) {
    const y = y0 + mm * pxPerMm;
    if (y > cssHeight - 4) break;

    if (mm % 10 === 0) {
      const cmNum = mm / 10;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(barLeft - 16, y);
      ctx.lineTo(barLeft, y);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillText(cmNum === 0 ? '0' : `${cmNum}`, barLeft - 20, y);

      if (mm > 0) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(barLeft, y);
        ctx.lineTo(barRight, y);
        ctx.stroke();
      }
    } else if (mm % 5 === 0) {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(barLeft - 11, y);
      ctx.lineTo(barLeft, y);
      ctx.stroke();
    } else if (pxPerMm >= 2.0) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(barLeft - 6, y);
      ctx.lineTo(barLeft, y);
      ctx.stroke();
    }
  }

  const pxPerPe = MM_PER_PE * pxPerMm;
  const maxDrawPe = Math.ceil((cssHeight - padTop - 6) / pxPerPe);
  ctx.textAlign = 'left';

  for (let pe = 0; pe <= maxDrawPe; pe++) {
    const y = y0 + pe * pxPerPe;
    if (y > cssHeight - 4) break;

    if (pe % 16 === 0) {
      const inNum = pe / 16;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(barRight, y);
      ctx.lineTo(barRight + 16, y);
      ctx.stroke();

      ctx.fillStyle = '#78350f';
      ctx.fillText(inNum === 0 ? '0' : `${inNum}"`, barRight + 20, y);
    } else if (pe % 8 === 0) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(barRight, y);
      ctx.lineTo(barRight + 11, y);
      ctx.stroke();
    } else if (pe % 4 === 0) {
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(barRight, y);
      ctx.lineTo(barRight + 8, y);
      ctx.stroke();
    } else if (pxPerPe >= 2.8) {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(barRight, y);
      ctx.lineTo(barRight + 5, y);
      ctx.stroke();
    }
  }

  if (hasValidBar) {
    const drawBarH = Math.min(rawBarPx, cssHeight - padTop - 4);
    const yEnd = y0 + drawBarH;
    const cutHeightPx = cutMm * pxPerMm;
    const remainHeightPx = remainMm * pxPerMm;

    let cutStartY = y0;
    let remainStartY = y0 + cutHeightPx;
    let yCutLine = y0 + cutHeightPx;

    if (cutSide === 'right') {
      remainStartY = y0;
      cutStartY = y0 + remainHeightPx;
      yCutLine = cutStartY;
    }

    if (remainHeightPx > 0) {
      ctx.fillStyle = 'rgba(220, 252, 231, 0.85)';
      ctx.fillRect(barLeft + 1, remainStartY, barWidth - 2, Math.min(remainHeightPx, cssHeight - remainStartY));
    }

    if (cutHeightPx > 0) {
      const clampedCutH = Math.min(cutHeightPx, cssHeight - cutStartY);
      if (clampedCutH > 0) {
        ctx.fillStyle = 'rgba(254, 226, 226, 0.85)';
        ctx.fillRect(barLeft + 1, cutStartY, barWidth - 2, clampedCutH);

        ctx.save();
        ctx.beginPath();
        ctx.rect(barLeft + 1, cutStartY, barWidth - 2, clampedCutH);
        ctx.clip();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.lineWidth = 1.5;
        for (let hy = cutStartY - barWidth; hy < cutStartY + clampedCutH + barWidth; hy += 12) {
          ctx.beginPath();
          ctx.moveTo(barLeft, hy);
          ctx.lineTo(barRight, hy + barWidth);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(barLeft + 1, y0, barWidth - 2, drawBarH);

    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(barLeft - 12, yEnd);
    ctx.lineTo(barRight + 12, yEnd);
    ctx.stroke();

    ctx.font = '700 12px Padauk, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (cutHeightPx >= 34 && cutStartY + cutHeightPx / 2 < cssHeight - 16) {
      ctx.fillStyle = '#991b1b';
      ctx.fillText('ဖြတ်ပိုင်း', barLeft + barWidth / 2, cutStartY + cutHeightPx / 2);
    }

    if (remainHeightPx >= 34 && remainStartY + remainHeightPx / 2 < cssHeight - 16) {
      ctx.fillStyle = '#065f46';
      ctx.fillText('ကျန်ပိုင်း', barLeft + barWidth / 2, remainStartY + remainHeightPx / 2);
    }

    if (cutMm > 0 && cutMm < totalMm && yCutLine < cssHeight - 4) {
      ctx.save();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      ctx.moveTo(2, yCutLine);
      ctx.lineTo(cssWidth - 2, yCutLine);
      ctx.stroke();
      ctx.restore();

      const markFromZeroCm = cutSide === 'left' ? cutCm : (totalCm - cutCm);
      const badgeText = `${markFromZeroCm.toFixed(2)} cm`;
      ctx.font = '700 11px Padauk, system-ui, sans-serif';
      const textW = ctx.measureText(badgeText).width;
      const pillW = Math.min(barWidth - 8, textW + 14);
      const pillH = 20;
      const pillX = barLeft + (barWidth - pillW) / 2;
      const pillY = Math.max(4, Math.min(cssHeight - pillH - 4, yCutLine - pillH / 2));

      ctx.fillStyle = '#dc2626';
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    }
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, y0);
  ctx.lineTo(cssWidth - 4, y0);
  ctx.stroke();

  if (typeof tapMm === 'number' && tapMm >= 0) {
    const ty = y0 + tapMm * pxPerMm;
    if (ty <= cssHeight) {
      ctx.save();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, ty);
      ctx.lineTo(cssWidth, ty);
      ctx.stroke();
      ctx.restore();
    }
  }

  return visibleMm / 10;
}

export function drawTrueRuler(tabNum) {
  const canvas = document.getElementById('rulerCanvas' + tabNum);
  const viewport = document.getElementById('rulerViewport' + tabNum);
  const statusEl = document.getElementById('rulerStatus' + tabNum);
  const spanEl = document.getElementById('screenSpan' + tabNum);
  if (!canvas || !viewport) return;

  const data = rulerData[tabNum];
  const cutSide = tabNum === 1 ? cutSide1 : cutSide2;
  const viewportW = Math.max(260, viewport.clientWidth || 320);

  const visibleCm = renderHorizontalRuler(canvas, viewportW, 148, data, cutSide, 18, 46, null, false);
  spanEl.textContent = `ဖန်သားပြင်အကျယ်: ${visibleCm.toFixed(1)} cm`;

  const isCalibrated = getIsCalibrated();
  if (data.totalCm <= 0) {
    statusEl.textContent = isCalibrated
      ? '1:1 ပေတံ အသင့်ဖြစ်ပါပြီ (အလေးချိန်နှင့် အရှည်ထည့်ပါ)'
      : 'တိကျစေရန် "ပေတံချိန်ညှိရန်" ဖြင့် တစ်ကြိမ်ချိန်ညှိပါ';
  } else if (data.totalCm > visibleCm) {
    statusEl.textContent = `စုစုပေါင်း (${data.totalCm.toFixed(2)} cm) သည် ဖန်သားပြင်ထက်ရှည်သဖြင့် ဘေးသို့ဆွဲရွှေ့တိုင်းပါ`;
  } else {
    statusEl.textContent = isCalibrated
      ? '0 မျဉ်းတွင် ရွှေစွန်းကပ်၍ အနီရောင်ဖြတ်မှတ်မျဉ်းအတိုင်း မှတ်သားဖြတ်တောက်ပါ'
      : 'သတိပြုရန်: ပေတံမချိန်ညှိရသေးပါ ("ပေတံချိန်ညှိရန်" နှိပ်ပါ)';
  }
}

function updateFsInfoText(visibleCm) {
  const infoEl = document.getElementById('fsInfo');
  if (!infoEl || !fsActiveTab) return;

  if (typeof fsTapMm === 'number') {
    const cm = fsTapMm / 10;
    const inches = cm / CM_PER_INCH;
    infoEl.textContent = `${cm.toFixed(2)} cm (${fsTapMm.toFixed(1)} mm) • ${formatInchPe(inches)}`;
    return;
  }

  const data = rulerData[fsActiveTab];
  if (data.totalCm > 0) {
    const remainCm = Math.max(0, data.totalCm - data.cutCm);
    infoEl.textContent = `ဖြတ် ${data.cutCm.toFixed(2)} • ကျန် ${remainCm.toFixed(2)} cm (စုစုပေါင်း ${data.totalCm.toFixed(2)})`;
  } else {
    infoEl.textContent = `0–${visibleCm.toFixed(1)} cm (${(visibleCm / CM_PER_INCH).toFixed(1)}")`;
  }
}

function drawFullscreenRuler() {
  if (!fsActiveTab) return;
  const viewport = document.getElementById('fsViewport');
  const canvas = document.getElementById('fsCanvas');
  if (!viewport || !canvas) return;

  updateFsButtons();

  const data = rulerData[fsActiveTab];
  const cutSide = fsActiveTab === 1 ? cutSide1 : cutSide2;
  const vw = Math.max(240, viewport.clientWidth || window.innerWidth);
  const vh = Math.max(200, viewport.clientHeight || window.innerHeight - 40);

  viewport.classList.toggle('axis-horizontal', fsAxis === 'horizontal');
  viewport.classList.toggle('axis-vertical', fsAxis === 'vertical');

  let visibleCm = 0;
  if (fsAxis === 'horizontal') {
    visibleCm = renderHorizontalRuler(canvas, vw, vh, data, cutSide, 16, 48, fsTapMm, true);
  } else {
    visibleCm = renderVerticalRuler(canvas, vw, vh, data, cutSide, 16, 48, fsTapMm);
  }

  updateFsInfoText(visibleCm);
}

export function openFullscreenRuler(tabNum) {
  fsActiveTab = tabNum;
  fsTapMm = null;
  fsLocked = true;
  fsAxis = window.innerHeight > window.innerWidth * 1.15 ? 'vertical' : 'horizontal';

  savedScrollY = window.scrollY || window.pageYOffset || 0;
  document.body.style.top = `-${savedScrollY}px`;
  document.body.classList.add('fs-locked');

  const overlay = document.getElementById('fsRulerOverlay');
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');

  const viewport = document.getElementById('fsViewport');
  viewport.scrollLeft = 0;
  viewport.scrollTop = 0;

  enteredNativeFs = false;
  if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement
      .requestFullscreen()
      .then(() => {
        enteredNativeFs = true;
      })
      .catch(() => {
        enteredNativeFs = false;
      });
  }

  requestAnimationFrame(() => {
    drawFullscreenRuler();
  });
}

export function closeFullscreenRuler() {
  fsActiveTab = null;
  fsTapMm = null;
  const overlay = document.getElementById('fsRulerOverlay');
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');

  document.body.classList.remove('fs-locked');
  document.body.style.top = '';
  window.scrollTo(0, savedScrollY);

  if (document.fullscreenElement && document.exitFullscreen) {
    enteredNativeFs = false;
    document.exitFullscreen().catch(() => {});
  }
}

function setupDragScroll(viewportEl, getAxis, isLockedFn) {
  if (!viewportEl) return;
  let isDown = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let scrollLeft = 0;
  let scrollTop = 0;

  viewportEl.addEventListener('mousedown', (e) => {
    if (isLockedFn && isLockedFn()) return;
    isDown = true;
    moved = false;
    startX = e.pageX;
    startY = e.pageY;
    scrollLeft = viewportEl.scrollLeft;
    scrollTop = viewportEl.scrollTop;
  });

  viewportEl.addEventListener('mouseleave', () => {
    isDown = false;
  });

  viewportEl.addEventListener('mouseup', () => {
    isDown = false;
  });

  viewportEl.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    if (isLockedFn && isLockedFn()) {
      isDown = false;
      return;
    }
    const dx = e.pageX - startX;
    const dy = e.pageY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    e.preventDefault();
    if (getAxis() === 'vertical') {
      viewportEl.scrollTop = scrollTop - dy * 1.1;
    } else {
      viewportEl.scrollLeft = scrollLeft - dx * 1.1;
    }
  });

  viewportEl.addEventListener('click', (e) => {
    if (moved) {
      e.stopPropagation();
      moved = false;
    }
  }, true);
}

function initAntiZoomGuards() {
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('dblclick', (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
      e.preventDefault();
    }
  });
}

export function initRulers(onStateChange) {
  onStateChangeCallback = onStateChange;
  initAntiZoomGuards();

  document.getElementById('btnMode1True').addEventListener('click', () => setBarMode(1, 'true', false));
  document.getElementById('btnMode1Pct').addEventListener('click', () => setBarMode(1, 'pct', false));
  document.getElementById('btnMode2True').addEventListener('click', () => setBarMode(2, 'true', false));
  document.getElementById('btnMode2Pct').addEventListener('click', () => setBarMode(2, 'pct', false));

  document.getElementById('btnCutSide1').addEventListener('click', () => toggleCutSide(1, false));
  document.getElementById('btnCutSide2').addEventListener('click', () => toggleCutSide(2, false));

  document.getElementById('btnFullscreen1').addEventListener('click', () => openFullscreenRuler(1));
  document.getElementById('btnFullscreen2').addEventListener('click', () => openFullscreenRuler(2));

  document.getElementById('fsBtnClose').addEventListener('click', closeFullscreenRuler);
  document.getElementById('fsBtnCalib').addEventListener('click', openCalibrateModal);

  document.getElementById('fsBtnAxis').addEventListener('click', () => {
    fsAxis = fsAxis === 'horizontal' ? 'vertical' : 'horizontal';
    fsTapMm = null;
    const viewport = document.getElementById('fsViewport');
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
    drawFullscreenRuler();
  });

  document.getElementById('fsBtnSide').addEventListener('click', () => {
    if (fsActiveTab) toggleCutSide(fsActiveTab, false);
  });

  document.getElementById('fsBtnLock').addEventListener('click', () => {
    fsLocked = !fsLocked;
    if (fsLocked) {
      fsTapMm = null;
    }
    drawFullscreenRuler();
  });

  const fsViewport = document.getElementById('fsViewport');
  fsViewport.addEventListener('touchstart', (e) => {
    if (fsLocked) {
      e.preventDefault();
    }
  }, { passive: false });

  fsViewport.addEventListener('touchmove', (e) => {
    if (fsLocked) {
      e.preventDefault();
    }
  }, { passive: false });

  fsViewport.addEventListener('wheel', (e) => {
    if (fsLocked) {
      e.preventDefault();
    }
  }, { passive: false });

  const fsCanvas = document.getElementById('fsCanvas');
  fsCanvas.addEventListener('click', (e) => {
    if (!fsActiveTab || fsLocked) return;
    const rect = fsCanvas.getBoundingClientRect();
    const pxPerMm = getPxPerMm();
    const offsetPx = fsAxis === 'horizontal'
      ? (e.clientX - rect.left - 16)
      : (e.clientY - rect.top - 16);
    fsTapMm = Math.max(0, offsetPx / pxPerMm);
    drawFullscreenRuler();
  });

  setupDragScroll(document.getElementById('rulerViewport1'), () => 'horizontal', () => false);
  setupDragScroll(document.getElementById('rulerViewport2'), () => 'horizontal', () => false);
  setupDragScroll(fsViewport, () => fsAxis, () => fsLocked);

  document.addEventListener('fullscreenchange', () => {
    if (enteredNativeFs && !document.fullscreenElement && fsActiveTab) {
      enteredNativeFs = false;
      closeFullscreenRuler();
    } else if (fsActiveTab) {
      requestAnimationFrame(drawFullscreenRuler);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fsActiveTab && !document.getElementById('calibrateModal').classList.contains('show')) {
      closeFullscreenRuler();
    }
  });

  window.addEventListener('resize', redrawAllRulers);
  window.addEventListener('orientationchange', () => {
    setTimeout(redrawAllRulers, 150);
  });

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      if (fsActiveTab) {
        drawFullscreenRuler();
      }
    });
  }
}
