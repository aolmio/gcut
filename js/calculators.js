import { SYSTEMS, CM_PER_INCH, MM_PER_INCH, MM_PER_PE } from './constants.js';
import {
  sanitizeDecimalInput,
  parseVal,
  isFieldFilled,
  getLengthInCm,
  formatWeightPair,
  formatInchPe,
  formatInchesRounded,
  showError
} from './utils.js';
import { setRulerData } from './ruler.js';

let weightSystem = 'new';
let lastVWeightSource = 'myanmar';
let isSyncing = false;
let onSaveCallback = null;

export function getWeightSystem() {
  return weightSystem;
}

export function setWeightSystemState(sys) {
  if (SYSTEMS[sys]) {
    weightSystem = sys;
  }
}

export function getLastVWeightSource() {
  return lastVWeightSource;
}

export function setLastVWeightSource(src) {
  lastVWeightSource = src || 'myanmar';
}

function getActiveSystem() {
  return SYSTEMS[weightSystem] || SYSTEMS.new;
}

export function updateSystemUI() {
  const cfg = getActiveSystem();
  document.getElementById('btnSysNew').classList.toggle('active', cfg.key === 'new');
  document.getElementById('btnSysOld').classList.toggle('active', cfg.key === 'old');
  document.getElementById('systemSpecText').textContent = cfg.specText;

  document.querySelectorAll('[data-sys-badge]').forEach((el) => {
    el.textContent = cfg.label;
  });

  const equivLabelText = `${cfg.otherLabel}ဖြင့် ညီမျှချိန်:`;
  document.getElementById('totalWeight1EquivLbl').textContent = equivLabelText;
  document.getElementById('cutWeight1EquivLbl').textContent = equivLabelText;
  document.getElementById('remainWeight1EquivLbl').textContent = equivLabelText;
  document.getElementById('totalWeight2EquivLbl').textContent = equivLabelText;
  document.getElementById('cutWeight2EquivLbl').textContent = equivLabelText;
  document.getElementById('remainWeight2EquivLbl').textContent = equivLabelText;
  document.getElementById('resVSystemLabel').textContent = cfg.label;
  document.getElementById('resVWeightEquivLbl').textContent = equivLabelText;
}

export function toggleUnitInputs(suffix, skipCalc) {
  const unit = document.getElementById('lenUnit' + suffix).value;
  const container = document.getElementById('lenContainer' + suffix);
  const lbl1 = document.getElementById('lblLen' + suffix + 'Val1');
  const wrap2 = document.getElementById('wrapLen' + suffix + 'Val2');
  const val2Id = suffix === '1' ? 'origLenVal2' : (suffix === '2Total' ? 'wTotalLenVal2' : 'wCutLenVal2');

  if (unit === 'in') {
    container.classList.remove('cm-mode');
    lbl1.textContent = 'လက်မ (in)';
    wrap2.style.display = 'flex';
  } else {
    container.classList.add('cm-mode');
    lbl1.textContent = 'စင်တီမီတာ (cm)';
    document.getElementById(val2Id).value = '';
    wrap2.style.display = 'none';
  }

  if (!skipCalc) {
    if (suffix === '1') {
      calcTab1();
    } else {
      calcTab2();
    }
    if (typeof onSaveCallback === 'function') onSaveCallback();
  }
}

export function calcTab1() {
  const cfg = getActiveSystem();
  const origKyat = parseVal('origKyat');
  const origPe = parseVal('origPe');
  const origYway = parseVal('origYway');

  const targetKyat = parseVal('targetKyat');
  const targetPe = parseVal('targetPe');
  const targetYway = parseVal('targetYway');

  const origLenCm = getLengthInCm('lenUnit1', 'origLenVal1', 'origLenVal2');

  const totalOrigYway = (origKyat * cfg.ywayPerKyat) + (origPe * cfg.ywayPerPe) + origYway;
  const totalTargetYway = (targetKyat * cfg.ywayPerKyat) + (targetPe * cfg.ywayPerPe) + targetYway;
  const hasTargetInput = isFieldFilled('targetKyat') || isFieldFilled('targetPe') || isFieldFilled('targetYway');

  if (totalOrigYway > 0 && hasTargetInput && totalTargetYway > totalOrigYway) {
    showError('errTab1', 'လိုချင်သောအလေးချိန်သည် မူလအလေးချိန်ထက် များနေပါသည်။');
    clearResultsTab1();
    return;
  }

  showError('errTab1', '');

  if (totalOrigYway <= 0 || origLenCm <= 0 || !hasTargetInput) {
    clearResultsTab1();
    return;
  }

  const cutYwayTotal = Math.max(0, totalOrigYway - totalTargetYway);
  const cutRatio = cutYwayTotal / totalOrigYway;
  const remainRatio = 1 - cutRatio;

  const cutPctVal = (cutRatio * 100).toFixed(2);
  const remainPctVal = (remainRatio * 100).toFixed(2);

  const cutCmVal = cutRatio * origLenCm;
  const remainCmVal = Math.max(0, origLenCm - cutCmVal);

  const cutInVal = cutCmVal / CM_PER_INCH;
  const remainInVal = remainCmVal / CM_PER_INCH;
  const origInVal = origLenCm / CM_PER_INCH;

  const origFormatted = formatWeightPair(totalOrigYway, weightSystem);
  const cutFormatted = formatWeightPair(cutYwayTotal, weightSystem);
  const remainFormatted = formatWeightPair(totalTargetYway, weightSystem);

  setRulerData(1, origLenCm, cutCmVal);

  document.getElementById('barCut1').style.width = `${cutPctVal}%`;
  document.getElementById('barRemain1').style.width = `${remainPctVal}%`;
  document.getElementById('lblCutPct1').textContent = `ဖြတ်မည့်အပိုင်း: ${cutPctVal}%`;
  document.getElementById('lblRemainPct1').textContent = `ကျန်ရှိမည့်အပိုင်း: ${remainPctVal}%`;

  document.getElementById('totalWeight1').textContent = origFormatted.primary;
  document.getElementById('totalWeight1Equiv').textContent = origFormatted.equiv;
  document.getElementById('totalLen1').textContent = `${origLenCm.toFixed(2)} cm / ${formatInchPe(origInVal)}`;

  document.getElementById('cutWeight1').textContent = cutFormatted.primary;
  document.getElementById('cutWeight1Equiv').textContent = cutFormatted.equiv;
  document.getElementById('cutCm1').textContent = `${cutCmVal.toFixed(2)} cm`;
  document.getElementById('cutInPe1').textContent = formatInchPe(cutInVal);
  document.getElementById('cutPct1').textContent = `${cutPctVal}%`;

  document.getElementById('remainWeight1').textContent = remainFormatted.primary;
  document.getElementById('remainWeight1Equiv').textContent = remainFormatted.equiv;
  document.getElementById('remainCm1').textContent = `${remainCmVal.toFixed(2)} cm`;
  document.getElementById('remainInPe1').textContent = formatInchPe(remainInVal);
  document.getElementById('remainPct1').textContent = `${remainPctVal}%`;
}

export function clearResultsTab1() {
  setRulerData(1, 0, 0);

  document.getElementById('barCut1').style.width = '0%';
  document.getElementById('barRemain1').style.width = '100%';
  document.getElementById('lblCutPct1').textContent = 'ဖြတ်မည့်အပိုင်း: 0%';
  document.getElementById('lblRemainPct1').textContent = 'ကျန်ရှိမည့်အပိုင်း: 100%';

  document.getElementById('totalWeight1').textContent = '-';
  document.getElementById('totalWeight1Equiv').textContent = '-';
  document.getElementById('totalLen1').textContent = '-';

  document.getElementById('cutWeight1').textContent = '-';
  document.getElementById('cutWeight1Equiv').textContent = '-';
  document.getElementById('cutCm1').textContent = '-';
  document.getElementById('cutInPe1').textContent = '-';
  document.getElementById('cutPct1').textContent = '-';

  document.getElementById('remainWeight1').textContent = '-';
  document.getElementById('remainWeight1Equiv').textContent = '-';
  document.getElementById('remainCm1').textContent = '-';
  document.getElementById('remainInPe1').textContent = '-';
  document.getElementById('remainPct1').textContent = '-';
}

export function calcTab2() {
  const cfg = getActiveSystem();
  const origKyat = parseVal('wOrigKyat');
  const origPe = parseVal('wOrigPe');
  const origYway = parseVal('wOrigYway');

  const totalOrigYway = (origKyat * cfg.ywayPerKyat) + (origPe * cfg.ywayPerPe) + origYway;
  const totalLenCm = getLengthInCm('lenUnit2Total', 'wTotalLenVal1', 'wTotalLenVal2');
  const cutLenCm = getLengthInCm('lenUnit2Cut', 'wCutLenVal1', 'wCutLenVal2');
  const hasCutInput = isFieldFilled('wCutLenVal1') || isFieldFilled('wCutLenVal2');

  if (totalLenCm > 0 && hasCutInput && cutLenCm > totalLenCm) {
    showError('errTab2', 'ဖြတ်မည့်အရှည်သည် မူလစုစုပေါင်းအရှည်ထက် များနေပါသည်။');
    clearResultsTab2();
    return;
  }

  showError('errTab2', '');

  if (totalOrigYway <= 0 || totalLenCm <= 0 || !hasCutInput) {
    clearResultsTab2();
    return;
  }

  const cutRatio = cutLenCm / totalLenCm;
  const remainRatio = 1 - cutRatio;

  const cutPctVal = (cutRatio * 100).toFixed(2);
  const remainPctVal = (remainRatio * 100).toFixed(2);

  const cutYwayTotal = cutRatio * totalOrigYway;
  const remainYwayTotal = Math.max(0, totalOrigYway - cutYwayTotal);
  const remainCmVal = Math.max(0, totalLenCm - cutLenCm);

  const totalInVal = totalLenCm / CM_PER_INCH;
  const cutInVal = cutLenCm / CM_PER_INCH;
  const remainInVal = remainCmVal / CM_PER_INCH;

  const origFormatted = formatWeightPair(totalOrigYway, weightSystem);
  const cutFormatted = formatWeightPair(cutYwayTotal, weightSystem);
  const remainFormatted = formatWeightPair(remainYwayTotal, weightSystem);

  setRulerData(2, totalLenCm, cutLenCm);

  document.getElementById('barCut2').style.width = `${cutPctVal}%`;
  document.getElementById('barRemain2').style.width = `${remainPctVal}%`;
  document.getElementById('lblCutPct2').textContent = `ဖြတ်မည့်အပိုင်း: ${cutPctVal}%`;
  document.getElementById('lblRemainPct2').textContent = `ကျန်ရှိမည့်အပိုင်း: ${remainPctVal}%`;

  document.getElementById('totalWeight2').textContent = origFormatted.primary;
  document.getElementById('totalWeight2Equiv').textContent = origFormatted.equiv;
  document.getElementById('totalLen2').textContent = `${totalLenCm.toFixed(2)} cm / ${formatInchPe(totalInVal)}`;

  document.getElementById('cutLen2').textContent = `${cutLenCm.toFixed(2)} cm / ${formatInchPe(cutInVal)}`;
  document.getElementById('cutWeight2').textContent = cutFormatted.primary;
  document.getElementById('cutWeight2Equiv').textContent = cutFormatted.equiv;
  document.getElementById('cutPct2').textContent = `${cutPctVal}%`;

  document.getElementById('remainWeight2').textContent = remainFormatted.primary;
  document.getElementById('remainWeight2Equiv').textContent = remainFormatted.equiv;
  document.getElementById('remainCm2').textContent = `${remainCmVal.toFixed(2)} cm`;
  document.getElementById('remainInPe2').textContent = formatInchPe(remainInVal);
  document.getElementById('remainPct2').textContent = `${remainPctVal}%`;
}

export function clearResultsTab2() {
  setRulerData(2, 0, 0);

  document.getElementById('barCut2').style.width = '0%';
  document.getElementById('barRemain2').style.width = '100%';
  document.getElementById('lblCutPct2').textContent = 'ဖြတ်မည့်အပိုင်း: 0%';
  document.getElementById('lblRemainPct2').textContent = 'ကျန်ရှိမည့်အပိုင်း: 100%';

  document.getElementById('totalWeight2').textContent = '-';
  document.getElementById('totalWeight2Equiv').textContent = '-';
  document.getElementById('totalLen2').textContent = '-';

  document.getElementById('cutLen2').textContent = '-';
  document.getElementById('cutWeight2').textContent = '-';
  document.getElementById('cutWeight2Equiv').textContent = '-';
  document.getElementById('cutPct2').textContent = '-';

  document.getElementById('remainWeight2').textContent = '-';
  document.getElementById('remainWeight2Equiv').textContent = '-';
  document.getElementById('remainCm2').textContent = '-';
  document.getElementById('remainInPe2').textContent = '-';
  document.getElementById('remainPct2').textContent = '-';
}

export function syncFromMyanmarWeight(skipSave) {
  if (isSyncing) return;
  isSyncing = true;
  lastVWeightSource = 'myanmar';
  const cfg = getActiveSystem();
  const kyatsInput = document.getElementById('kyats');
  const peInput = document.getElementById('pe');
  const ywayInput = document.getElementById('yway');
  const gramsInput = document.getElementById('grams');

  sanitizeDecimalInput(kyatsInput);
  sanitizeDecimalInput(peInput);
  sanitizeDecimalInput(ywayInput);

  if (kyatsInput.value === '' && peInput.value === '' && ywayInput.value === '') {
    gramsInput.value = '';
    isSyncing = false;
    if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
    return;
  }

  const k = parseFloat(kyatsInput.value) || 0;
  const p = parseFloat(peInput.value) || 0;
  const y = parseFloat(ywayInput.value) || 0;
  const totalYway = (k * cfg.ywayPerKyat) + (p * cfg.ywayPerPe) + y;
  const totalKyats = totalYway / cfg.ywayPerKyat;
  gramsInput.value = totalKyats > 0 ? (totalKyats * cfg.kyatToGram).toFixed(4) : '';
  isSyncing = false;
  if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
}

export function syncFromGrams(skipSave) {
  if (isSyncing) return;
  isSyncing = true;
  lastVWeightSource = 'grams';
  const cfg = getActiveSystem();
  const kyatsInput = document.getElementById('kyats');
  const peInput = document.getElementById('pe');
  const ywayInput = document.getElementById('yway');
  const gramsInput = document.getElementById('grams');

  sanitizeDecimalInput(gramsInput);

  if (gramsInput.value === '') {
    kyatsInput.value = '';
    peInput.value = '';
    ywayInput.value = '';
    isSyncing = false;
    if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
    return;
  }

  const g = parseFloat(gramsInput.value) || 0;
  if (g <= 0) {
    kyatsInput.value = '';
    peInput.value = '';
    ywayInput.value = '';
    isSyncing = false;
    if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
    return;
  }

  const kyatHundredths = cfg.ywayPerKyat * 100;
  const peHundredths = cfg.ywayPerPe * 100;
  const totalYwayHundredths = Math.round((g / cfg.kyatToGram) * cfg.ywayPerKyat * 100);

  const k = Math.floor(totalYwayHundredths / kyatHundredths);
  const remKyat = totalYwayHundredths % kyatHundredths;
  const p = Math.floor(remKyat / peHundredths);
  const y = (remKyat % peHundredths) / 100;

  kyatsInput.value = k;
  peInput.value = p;
  ywayInput.value = parseFloat(y.toFixed(2));
  isSyncing = false;
  if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
}

function syncDimensionFields(inchEl, peEl, totalPeEl, mmEl, source) {
  if (isSyncing) return;
  isSyncing = true;
  sanitizeDecimalInput(inchEl);
  sanitizeDecimalInput(peEl);
  sanitizeDecimalInput(totalPeEl);
  sanitizeDecimalInput(mmEl);

  if (source === 'parts') {
    if (inchEl.value === '' && peEl.value === '') {
      totalPeEl.value = '';
      mmEl.value = '';
    } else {
      const inch = parseFloat(inchEl.value) || 0;
      const pe = parseFloat(peEl.value) || 0;
      const totalPe = (inch * 16) + pe;
      totalPeEl.value = parseFloat(totalPe.toFixed(2));
      mmEl.value = (totalPe * MM_PER_PE).toFixed(2);
    }
  } else if (source === 'totalPe') {
    if (totalPeEl.value === '') {
      inchEl.value = '';
      peEl.value = '';
      mmEl.value = '';
    } else {
      const totalPe = parseFloat(totalPeEl.value) || 0;
      const totalPeHundredths = Math.round(totalPe * 100);
      inchEl.value = Math.floor(totalPeHundredths / 1600);
      peEl.value = parseFloat(((totalPeHundredths % 1600) / 100).toFixed(2));
      mmEl.value = (totalPe * MM_PER_PE).toFixed(2);
    }
  } else if (source === 'mm') {
    if (mmEl.value === '') {
      totalPeEl.value = '';
      inchEl.value = '';
      peEl.value = '';
    } else {
      const mm = parseFloat(mmEl.value) || 0;
      const totalPe = mm / MM_PER_PE;
      const totalPeHundredths = Math.round(totalPe * 100);
      totalPeEl.value = parseFloat(totalPe.toFixed(2));
      inchEl.value = Math.floor(totalPeHundredths / 1600);
      peEl.value = parseFloat(((totalPeHundredths % 1600) / 100).toFixed(2));
    }
  }

  isSyncing = false;
  if (typeof onSaveCallback === 'function') onSaveCallback();
}

export function setVGrooveVisibility(visible) {
  document.getElementById('resultBox').classList.toggle('show', visible);
  document.getElementById('vGroovePlaceholder').style.display = visible ? 'none' : '';
}

export function calculateVGroove(skipSave) {
  const cfg = getActiveSystem();
  const g = parseVal('grams');
  const density = parseFloat(document.getElementById('goldPurity').value) || 17.8;

  if (g <= 0) {
    showError('errTab3', 'ကျေးဇူးပြု၍ ရွှေအလေးချိန်ကို ထည့်ပါ။');
    setVGrooveVisibility(false);
    return;
  }

  const volumeMm3 = (g / density) * 1000;
  const widthTotalPe = parseVal('targetWidthTotalPe');
  const lengthTotalPe = parseVal('targetLengthTotalPe');
  const widthMm = widthTotalPe * MM_PER_PE;
  const lengthMm = lengthTotalPe * MM_PER_PE;

  if (widthMm <= 0 || lengthMm <= 0) {
    showError('errTab3', 'ကျေးဇူးပြု၍ လိုချင်သည့် အကျယ်နှင့် အရှည်ကို ထည့်ပါ။');
    setVGrooveVisibility(false);
    return;
  }

  showError('errTab3', '');

  const totalYway = (g / cfg.kyatToGram) * cfg.ywayPerKyat;
  const weightFormatted = formatWeightPair(totalYway, weightSystem);

  document.getElementById('resVWeightPrimary').textContent = weightFormatted.primary;
  document.getElementById('resVWeightEquiv').textContent = weightFormatted.equiv;

  const thicknessMm = volumeMm3 / (widthMm * lengthMm);
  const thicknessPe = thicknessMm / MM_PER_PE;

  document.getElementById('resVolume').textContent = `${(volumeMm3 / 1000).toFixed(3)} cm³ (${volumeMm3.toFixed(1)} mm³)`;
  document.getElementById('resPlateThickness').textContent = `${thicknessMm.toFixed(2)} mm (${thicknessPe.toFixed(2)} ပဲ)`;

  const rectWidthMm = widthMm;
  const rectThickMm = Math.max(thicknessMm * 2.5, 2.5);
  const rectThickPe = rectThickMm / MM_PER_PE;
  const rectLenMm = volumeMm3 / (rectWidthMm * rectThickMm);
  const rectLenParsed = formatInchesRounded(rectLenMm / MM_PER_INCH);

  document.getElementById('resRectWidth').textContent = `${widthTotalPe.toFixed(2)} ပဲ (${rectWidthMm.toFixed(2)} mm)`;
  document.getElementById('resRectThick').textContent = `${rectThickPe.toFixed(2)} ပဲ (${rectThickMm.toFixed(2)} mm)`;
  document.getElementById('resRectLen').textContent = `${rectLenParsed.inch} လက်မ ${rectLenParsed.pe.toFixed(2)} ပဲ (${rectLenMm.toFixed(1)} mm)`;

  const v1SidePe = 3.5;
  const v1SideMm = v1SidePe * MM_PER_PE;
  const v1LenMm = volumeMm3 / (v1SideMm * v1SideMm);
  const v1LenParsed = formatInchesRounded(v1LenMm / MM_PER_INCH);

  document.getElementById('resV1Side').textContent = `${v1SidePe} ပဲ (${v1SideMm.toFixed(2)} mm)`;
  document.getElementById('resV1Len').textContent = `${v1LenParsed.inch} လက်မ ${v1LenParsed.pe.toFixed(2)} ပဲ (${v1LenMm.toFixed(1)} mm)`;

  const v2SidePe = 4.5;
  const v2SideMm = v2SidePe * MM_PER_PE;
  const v2LenMm = volumeMm3 / (v2SideMm * v2SideMm);
  const v2LenParsed = formatInchesRounded(v2LenMm / MM_PER_INCH);

  document.getElementById('resV2Side').textContent = `${v2SidePe} ပဲ (${v2SideMm.toFixed(2)} mm)`;
  document.getElementById('resV2Len').textContent = `${v2LenParsed.inch} လက်မ ${v2LenParsed.pe.toFixed(2)} ပဲ (${v2LenMm.toFixed(1)} mm)`;

  setVGrooveVisibility(true);
  if (!skipSave && typeof onSaveCallback === 'function') onSaveCallback();
}

export function initCalculators(onSave) {
  onSaveCallback = onSave;

  ['origKyat', 'origPe', 'origYway', 'targetKyat', 'targetPe', 'targetYway', 'origLenVal1', 'origLenVal2'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
      calcTab1();
      if (typeof onSaveCallback === 'function') onSaveCallback();
    });
  });

  ['wOrigKyat', 'wOrigPe', 'wOrigYway', 'wTotalLenVal1', 'wTotalLenVal2', 'wCutLenVal1', 'wCutLenVal2'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
      calcTab2();
      if (typeof onSaveCallback === 'function') onSaveCallback();
    });
  });

  document.getElementById('lenUnit1').addEventListener('change', () => toggleUnitInputs('1', false));
  document.getElementById('lenUnit2Total').addEventListener('change', () => toggleUnitInputs('2Total', false));
  document.getElementById('lenUnit2Cut').addEventListener('change', () => toggleUnitInputs('2Cut', false));

  document.getElementById('kyats').addEventListener('input', () => syncFromMyanmarWeight(false));
  document.getElementById('pe').addEventListener('input', () => syncFromMyanmarWeight(false));
  document.getElementById('yway').addEventListener('input', () => syncFromMyanmarWeight(false));
  document.getElementById('grams').addEventListener('input', () => syncFromGrams(false));

  document.getElementById('goldPurity').addEventListener('change', () => {
    if (document.getElementById('resultBox').classList.contains('show')) {
      calculateVGroove(false);
    } else if (typeof onSaveCallback === 'function') {
      onSaveCallback();
    }
  });

  const wIn = document.getElementById('targetWidthInch');
  const wPe = document.getElementById('targetWidthPe');
  const wTot = document.getElementById('targetWidthTotalPe');
  const wMm = document.getElementById('targetWidthMm');

  wIn.addEventListener('input', () => syncDimensionFields(wIn, wPe, wTot, wMm, 'parts'));
  wPe.addEventListener('input', () => syncDimensionFields(wIn, wPe, wTot, wMm, 'parts'));
  wTot.addEventListener('input', () => syncDimensionFields(wIn, wPe, wTot, wMm, 'totalPe'));
  wMm.addEventListener('input', () => syncDimensionFields(wIn, wPe, wTot, wMm, 'mm'));

  const lIn = document.getElementById('targetLengthInch');
  const lPe = document.getElementById('targetLengthPe');
  const lTot = document.getElementById('targetLengthTotalPe');
  const lMm = document.getElementById('targetLengthMm');

  lIn.addEventListener('input', () => syncDimensionFields(lIn, lPe, lTot, lMm, 'parts'));
  lPe.addEventListener('input', () => syncDimensionFields(lIn, lPe, lTot, lMm, 'parts'));
  lTot.addEventListener('input', () => syncDimensionFields(lIn, lPe, lTot, lMm, 'totalPe'));
  lMm.addEventListener('input', () => syncDimensionFields(lIn, lPe, lTot, lMm, 'mm'));

  document.getElementById('btnCalcVGroove').addEventListener('click', () => calculateVGroove(false));
}
