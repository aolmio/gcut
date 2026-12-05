import {
  DEFAULT_PX_PER_MM,
  MIN_PX_PER_MM,
  MAX_PX_PER_MM,
  CALIB_KEY,
  MM_PER_INCH
} from './constants.js';
import { clamp, sanitizeDecimalInput } from './utils.js';

let pxPerMm = DEFAULT_PX_PER_MM;
let isCalibrated = false;
let tempPxPerMm = DEFAULT_PX_PER_MM;
let onSavedCallback = null;

export function getPxPerMm() {
  return pxPerMm;
}

export function getIsCalibrated() {
  return isCalibrated;
}

export function loadCalibration() {
  try {
    const raw = localStorage.getItem(CALIB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.pxPerMm === 'number' &&
        parsed.pxPerMm >= MIN_PX_PER_MM &&
        parsed.pxPerMm <= MAX_PX_PER_MM
      ) {
        pxPerMm = parsed.pxPerMm;
        isCalibrated = Boolean(parsed.isCalibrated);
      }
    }
  } catch (e) {}
  updateCalibBadges();
}

export function updateCalibBadges() {
  document.querySelectorAll('[data-calib-btn]').forEach((btn) => {
    if (isCalibrated) {
      btn.classList.remove('uncalibrated');
      btn.classList.add('calibrated');
      btn.textContent = '1:1 ချိန်ညှိပြီး ✓';
    } else {
      btn.classList.remove('calibrated');
      btn.classList.add('uncalibrated');
      btn.textContent = 'ပေတံချိန်ညှိရန်';
    }
  });
}

function getSelectedRefMm() {
  const select = document.getElementById('calibRefSelect');
  if (!select) return 85.6;
  if (select.value === 'custom') {
    const customInput = document.getElementById('calibCustomMm');
    const val = parseFloat(customInput.value);
    return !isNaN(val) && val >= 10 && val <= 300 ? val : 60;
  }
  return parseFloat(select.value) || 85.6;
}

function drawCalibrationCanvas() {
  const canvas = document.getElementById('calibCanvas');
  const stage = document.getElementById('calibStage');
  if (!canvas || !stage) return;

  const refMm = getSelectedRefMm();
  const barWidthPx = refMm * tempPxPerMm;
  const padX = 16;
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = Math.max(stage.clientWidth - 20, Math.ceil(barWidthPx + padX * 2));
  const cssHeight = 92;

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const x0 = padX;
  const xEnd = x0 + barWidthPx;
  const topY = 26;
  const botY = 76;

  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(x0, topY, barWidthPx, botY - topY);

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, topY, barWidthPx, botY - topY);

  ctx.font = '700 10px Padauk, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const wholeMm = Math.floor(refMm);
  for (let mm = 0; mm <= wholeMm; mm++) {
    const x = x0 + mm * tempPxPerMm;
    if (mm % 10 === 0) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, topY + 18);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${mm / 10}`, x, topY - 4);
    } else if (mm % 5 === 0) {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, topY + 12);
      ctx.stroke();
    } else if (tempPxPerMm >= 2.2) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, topY + 7);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0, 6);
  ctx.lineTo(x0, cssHeight - 4);
  ctx.moveTo(xEnd, 6);
  ctx.lineTo(xEnd, cssHeight - 4);
  ctx.stroke();

  ctx.fillStyle = '#78350f';
  ctx.font = '700 12px Padauk, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${refMm.toFixed(2)} mm`, x0 + barWidthPx / 2, botY - 14);
}

function updateCalibUI(skipDirectInput) {
  const slider = document.getElementById('calibSlider');
  const pxInput = document.getElementById('calibPxInput');
  const readout = document.getElementById('calibReadout');

  if (slider) slider.value = tempPxPerMm.toFixed(3);
  if (pxInput && !skipDirectInput) pxInput.value = tempPxPerMm.toFixed(3);
  if (readout) {
    const dpi = (tempPxPerMm * MM_PER_INCH).toFixed(2);
    readout.textContent = `DPI: ${dpi}`;
  }
  drawCalibrationCanvas();
}

export function openCalibrateModal() {
  tempPxPerMm = pxPerMm;
  const measuredInput = document.getElementById('calibMeasuredMm');
  if (measuredInput) measuredInput.value = '';
  document.getElementById('calibrateModal').classList.add('show');
  updateCalibUI(false);
}

export function closeCalibrateModal() {
  document.getElementById('calibrateModal').classList.remove('show');
}

function nudgeCalib(delta) {
  tempPxPerMm = clamp(parseFloat((tempPxPerMm + delta).toFixed(4)), MIN_PX_PER_MM, MAX_PX_PER_MM);
  updateCalibUI(false);
}

function applyMeasuredCorrection() {
  const measuredEl = document.getElementById('calibMeasuredMm');
  sanitizeDecimalInput(measuredEl);
  const measuredMm = parseFloat(measuredEl.value);
  if (isNaN(measuredMm) || measuredMm <= 0) return;

  const expectedMm = getSelectedRefMm();
  const corrected = tempPxPerMm * (expectedMm / measuredMm);
  tempPxPerMm = clamp(parseFloat(corrected.toFixed(4)), MIN_PX_PER_MM, MAX_PX_PER_MM);
  measuredEl.value = '';
  updateCalibUI(false);
}

function saveCalibration() {
  pxPerMm = tempPxPerMm;
  isCalibrated = true;
  try {
    localStorage.setItem(CALIB_KEY, JSON.stringify({ pxPerMm, isCalibrated: true }));
  } catch (e) {}
  updateCalibBadges();
  closeCalibrateModal();
  if (typeof onSavedCallback === 'function') {
    onSavedCallback();
  }
}

function resetCalibrationDefault() {
  tempPxPerMm = DEFAULT_PX_PER_MM;
  updateCalibUI(false);
}

export function initCalibration(onSaved) {
  onSavedCallback = onSaved;
  loadCalibration();

  const modal = document.getElementById('calibrateModal');
  const refSelect = document.getElementById('calibRefSelect');
  const customWrap = document.getElementById('calibCustomWrap');
  const customMm = document.getElementById('calibCustomMm');
  const slider = document.getElementById('calibSlider');
  const pxInput = document.getElementById('calibPxInput');
  const measuredInput = document.getElementById('calibMeasuredMm');

  document.querySelectorAll('[data-calib-btn]').forEach((btn) => {
    btn.addEventListener('click', openCalibrateModal);
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeCalibrateModal();
  });

  refSelect.addEventListener('change', () => {
    customWrap.classList.toggle('show', refSelect.value === 'custom');
    updateCalibUI(false);
  });

  customMm.addEventListener('input', () => {
    sanitizeDecimalInput(customMm);
    updateCalibUI(false);
  });

  slider.addEventListener('input', () => {
    tempPxPerMm = clamp(parseFloat(slider.value) || DEFAULT_PX_PER_MM, MIN_PX_PER_MM, MAX_PX_PER_MM);
    updateCalibUI(false);
  });

  pxInput.addEventListener('input', () => {
    sanitizeDecimalInput(pxInput);
    const val = parseFloat(pxInput.value);
    if (!isNaN(val) && val >= MIN_PX_PER_MM && val <= MAX_PX_PER_MM) {
      tempPxPerMm = val;
      updateCalibUI(true);
    }
  });

  measuredInput.addEventListener('input', () => sanitizeDecimalInput(measuredInput));

  document.querySelectorAll('.fine-btn[data-delta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      nudgeCalib(parseFloat(btn.dataset.delta));
    });
  });

  document.getElementById('btnApplyMeasured').addEventListener('click', applyMeasuredCorrection);
  document.getElementById('btnCalibSave').addEventListener('click', saveCalibration);
  document.getElementById('btnCalibDefault').addEventListener('click', resetCalibrationDefault);
  document.getElementById('btnCalibCancel').addEventListener('click', closeCalibrateModal);

  window.addEventListener('resize', () => {
    if (modal.classList.contains('show')) {
      drawCalibrationCanvas();
    }
  });
}
