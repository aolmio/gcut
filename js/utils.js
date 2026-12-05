import { SYSTEMS, CM_PER_INCH } from './constants.js';

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function sanitizeDecimalInput(el) {
  let v = el.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDot = v.indexOf('.');
  if (firstDot !== -1) {
    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
  }
  if (el.value !== v) {
    el.value = v;
  }
}

export function parseVal(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  sanitizeDecimalInput(el);
  const val = parseFloat(el.value.trim());
  return isNaN(val) || val < 0 ? 0 : val;
}

export function isFieldFilled(id) {
  const el = document.getElementById(id);
  return Boolean(el && el.value.trim() !== '');
}

export function getLengthInCm(unitId, val1Id, val2Id) {
  const unit = document.getElementById(unitId).value;
  const val1 = parseVal(val1Id);
  const val2 = parseVal(val2Id);
  if (unit === 'cm') {
    return val1;
  }
  return (val1 + (val2 / 16)) * CM_PER_INCH;
}

export function formatUnitsOnly(totalYway, cfg) {
  const kyatHundredths = cfg.ywayPerKyat * 100;
  const peHundredths = cfg.ywayPerPe * 100;
  const totalHundredths = Math.round(totalYway * 100);

  if (totalHundredths <= 0) return '၀ ရွေး';

  const kyat = Math.floor(totalHundredths / kyatHundredths);
  const remAfterKyat = totalHundredths % kyatHundredths;
  const pe = Math.floor(remAfterKyat / peHundredths);
  const yway = (remAfterKyat % peHundredths) / 100;

  const parts = [];
  if (kyat > 0) parts.push(`${kyat} ကျပ်`);
  if (pe > 0) parts.push(`${pe} ပဲ`);
  if (yway > 0) parts.push(`${parseFloat(yway.toFixed(2))} ရွေး`);

  return parts.length > 0 ? parts.join(' ') : '၀ ရွေး';
}

export function formatWeightPair(totalYway, weightSystem) {
  const cfg = SYSTEMS[weightSystem] || SYSTEMS.new;
  const otherCfg = SYSTEMS[cfg.otherKey];
  const grams = (totalYway / cfg.ywayPerKyat) * cfg.kyatToGram;
  const otherTotalYway = (grams / otherCfg.kyatToGram) * otherCfg.ywayPerKyat;

  return {
    primary: `${formatUnitsOnly(totalYway, cfg)} (${grams.toFixed(2)} g)`,
    equiv: formatUnitsOnly(otherTotalYway, otherCfg)
  };
}

export function formatInchPe(totalInches) {
  const totalPeHundredths = Math.round(totalInches * 16 * 100);
  if (totalPeHundredths <= 0) return '0 in (0 ပဲ)';

  const wholeInches = Math.floor(totalPeHundredths / 1600);
  const remPe = (totalPeHundredths % 1600) / 100;
  const peFormatted = parseFloat(remPe.toFixed(2));

  const parts = [];
  if (wholeInches > 0) parts.push(`${wholeInches} in`);
  if (peFormatted > 0) parts.push(`${peFormatted} ပဲ`);

  const standardText = parts.length > 0 ? parts.join(' ') : `${wholeInches} in`;
  return `${standardText} (${totalInches.toFixed(2)} in)`;
}

export function formatInchesRounded(totalInches) {
  const totalPeHundredths = Math.round(totalInches * 16 * 100);
  const inchPart = Math.floor(totalPeHundredths / 1600);
  const pePart = (totalPeHundredths % 1600) / 100;
  return { inch: inchPart, pe: pePart };
}

export function showError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!msg) {
    el.textContent = '';
    el.classList.remove('show');
  } else {
    el.textContent = msg;
    el.classList.add('show');
  }
}

export function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
