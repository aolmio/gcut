import { SYSTEMS, STORAGE_KEY, TAB_FIELDS } from './constants.js';
import { isFieldFilled, showError } from './utils.js';
import { drawTrueRuler, redrawAllRulers, getRulerState, setRulerState } from './ruler.js';
import {
  getWeightSystem,
  setWeightSystemState,
  getLastVWeightSource,
  setLastVWeightSource,
  updateSystemUI,
  toggleUnitInputs,
  calcTab1,
  clearResultsTab1,
  calcTab2,
  clearResultsTab2,
  syncFromMyanmarWeight,
  syncFromGrams,
  setVGrooveVisibility,
  calculateVGroove
} from './calculators.js';

const resetTimers = {};
let undoSnapshot = null;
let undoToastTimer = null;

function hasDataInTab(tabId) {
  return TAB_FIELDS[tabId].some((id) => isFieldFilled(id));
}

export function hasAnyData() {
  return hasDataInTab('tab1') || hasDataInTab('tab2') || hasDataInTab('tab3');
}

export function switchTab(tabId, skipSave) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-content').forEach((content) => {
    content.classList.toggle('active', content.id === tabId);
  });
  if (tabId === 'tab1') drawTrueRuler(1);
  if (tabId === 'tab2') drawTrueRuler(2);
  if (!skipSave) saveAllState();
}

export function setWeightSystem(sys, skipSave) {
  if (!SYSTEMS[sys]) return;
  setWeightSystemState(sys);
  updateSystemUI();

  if (getLastVWeightSource() === 'grams' && isFieldFilled('grams')) {
    syncFromGrams(true);
  } else if (isFieldFilled('kyats') || isFieldFilled('pe') || isFieldFilled('yway')) {
    syncFromMyanmarWeight(true);
  } else if (isFieldFilled('grams')) {
    syncFromGrams(true);
  }

  calcTab1();
  calcTab2();

  if (document.getElementById('resultBox').classList.contains('show')) {
    calculateVGroove(true);
  }

  if (!skipSave) {
    saveAllState();
  }
}

export function captureCurrentSnapshot() {
  const activeTabBtn = document.querySelector('.tab-btn.active');
  const rulerState = getRulerState();
  const data = {
    weightSystem: getWeightSystem(),
    lastVWeightSource: getLastVWeightSource(),
    barMode1: rulerState.barMode1,
    barMode2: rulerState.barMode2,
    cutSide1: rulerState.cutSide1,
    cutSide2: rulerState.cutSide2,
    activeTab: activeTabBtn ? activeTabBtn.dataset.tab : 'tab1',
    selects: {
      lenUnit1: document.getElementById('lenUnit1').value,
      lenUnit2Total: document.getElementById('lenUnit2Total').value,
      lenUnit2Cut: document.getElementById('lenUnit2Cut').value,
      goldPurity: document.getElementById('goldPurity').value
    },
    inputs: {},
    vGrooveVisible: document.getElementById('resultBox').classList.contains('show')
  };

  Object.values(TAB_FIELDS).flat().forEach((id) => {
    const el = document.getElementById(id);
    if (el) data.inputs[id] = el.value;
  });

  return data;
}

export function restoreSnapshot(data) {
  if (!data) return;

  if (data.weightSystem && SYSTEMS[data.weightSystem]) {
    setWeightSystemState(data.weightSystem);
    updateSystemUI();
  }

  if (data.lastVWeightSource) {
    setLastVWeightSource(data.lastVWeightSource);
  }

  setRulerState({
    barMode1: data.barMode1,
    barMode2: data.barMode2,
    cutSide1: data.cutSide1,
    cutSide2: data.cutSide2
  });

  if (data.selects) {
    if (data.selects.lenUnit1) {
      document.getElementById('lenUnit1').value = data.selects.lenUnit1;
      toggleUnitInputs('1', true);
    }
    if (data.selects.lenUnit2Total) {
      document.getElementById('lenUnit2Total').value = data.selects.lenUnit2Total;
      toggleUnitInputs('2Total', true);
    }
    if (data.selects.lenUnit2Cut) {
      document.getElementById('lenUnit2Cut').value = data.selects.lenUnit2Cut;
      toggleUnitInputs('2Cut', true);
    }
    if (data.selects.goldPurity) {
      document.getElementById('goldPurity').value = data.selects.goldPurity;
    }
  }

  if (data.inputs) {
    Object.entries(data.inputs).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
  }

  calcTab1();
  calcTab2();

  if (data.vGrooveVisible) {
    calculateVGroove(true);
  } else {
    setVGrooveVisibility(false);
  }

  if (data.activeTab) {
    switchTab(data.activeTab, true);
  }
}

export function saveAllState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(captureCurrentSnapshot()));
  } catch (e) {}
}

export function loadAllState() {
  updateSystemUI();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      redrawAllRulers();
      return;
    }
    restoreSnapshot(JSON.parse(raw));
  } catch (e) {
    redrawAllRulers();
  }
}

function showUndoToast() {
  const toast = document.getElementById('undoToast');
  toast.classList.add('show');
  clearTimeout(undoToastTimer);
  undoToastTimer = setTimeout(() => {
    toast.classList.remove('show');
    undoSnapshot = null;
  }, 6000);
}

function executeReset(tabId, allowUndo) {
  if (allowUndo) {
    undoSnapshot = captureCurrentSnapshot();
  }

  TAB_FIELDS[tabId].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  if (tabId === 'tab1') {
    showError('errTab1', '');
    clearResultsTab1();
  } else if (tabId === 'tab2') {
    showError('errTab2', '');
    clearResultsTab2();
  } else if (tabId === 'tab3') {
    setLastVWeightSource('myanmar');
    showError('errTab3', '');
    setVGrooveVisibility(false);
  }

  saveAllState();

  if (allowUndo) {
    showUndoToast();
  }
}

function requestSafeReset(tabId) {
  if (!hasDataInTab(tabId)) {
    executeReset(tabId, false);
    return;
  }

  const btnId = tabId === 'tab1' ? 'resetBtnTab1' : (tabId === 'tab2' ? 'resetBtnTab2' : 'resetBtnTab3');
  const btn = document.getElementById(btnId);

  if (btn.classList.contains('confirming')) {
    clearTimeout(resetTimers[tabId]);
    btn.classList.remove('confirming');
    btn.textContent = tabId === 'tab3' ? 'ရှင်းလင်းမည်' : 'ရှင်းလင်းမည် (Reset)';
    executeReset(tabId, true);
  } else {
    btn.classList.add('confirming');
    btn.textContent = 'သေချာပါသလား? ထပ်နှိပ်ပါ';
    resetTimers[tabId] = setTimeout(() => {
      btn.classList.remove('confirming');
      btn.textContent = tabId === 'tab3' ? 'ရှင်းလင်းမည်' : 'ရှင်းလင်းမည် (Reset)';
    }, 3500);
  }
}

function undoLastReset() {
  if (!undoSnapshot) return;
  restoreSnapshot(undoSnapshot);
  undoSnapshot = null;
  clearTimeout(undoToastTimer);
  document.getElementById('undoToast').classList.remove('show');
  saveAllState();
}

export function initState() {
  document.getElementById('btnSysNew').addEventListener('click', () => setWeightSystem('new', false));
  document.getElementById('btnSysOld').addEventListener('click', () => setWeightSystem('old', false));

  document.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab, false));
  });

  document.getElementById('resetBtnTab1').addEventListener('click', () => requestSafeReset('tab1'));
  document.getElementById('resetBtnTab2').addEventListener('click', () => requestSafeReset('tab2'));
  document.getElementById('resetBtnTab3').addEventListener('click', () => requestSafeReset('tab3'));
  document.getElementById('btnUndoReset').addEventListener('click', undoLastReset);

  window.addEventListener('beforeunload', (e) => {
    if (hasAnyData()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  loadAllState();
}
