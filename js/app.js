import { initCalibration } from './calibration.js';
import { initRulers, redrawAllRulers } from './ruler.js';
import { initCalculators } from './calculators.js';
import { initState, saveAllState } from './state.js';
import { initPwa } from './pwa.js';

initCalibration(() => {
  redrawAllRulers();
});

initRulers(() => {
  saveAllState();
});

initCalculators(() => {
  saveAllState();
});

initState();
initPwa();
