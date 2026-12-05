export const SYSTEMS = {
  new: {
    key: 'new',
    label: 'စနစ်သစ်',
    otherKey: 'old',
    otherLabel: 'စနစ်ဟောင်း',
    kyatToGram: 16.329325,
    pePerKyat: 16,
    ywayPerPe: 8,
    ywayPerKyat: 128,
    specText: 'စနစ်သစ်: ၁ ကျပ် = 16.329325 g (၁၂၈ ရွေး)'
  },
  old: {
    key: 'old',
    label: 'စနစ်ဟောင်း',
    otherKey: 'new',
    otherLabel: 'စနစ်သစ်',
    kyatToGram: 16.606,
    pePerKyat: 16,
    ywayPerPe: 8,
    ywayPerKyat: 128,
    specText: 'စနစ်ဟောင်း: ၁ ကျပ် = 16.606 g (၁၂၈ ရွေး)'
  }
};

export const CM_PER_INCH = 2.54;
export const MM_PER_INCH = 25.4;
export const MM_PER_PE = 25.4 / 16;
export const DEFAULT_PX_PER_MM = 96 / 25.4;
export const MIN_PX_PER_MM = 1.5;
export const MAX_PX_PER_MM = 14.0;
export const STORAGE_KEY = 'gold_calculator_suite_state_v5';
export const CALIB_KEY = 'gold_calculator_screen_calib_v2';

export const TAB_FIELDS = {
  tab1: ['origKyat', 'origPe', 'origYway', 'targetKyat', 'targetPe', 'targetYway', 'origLenVal1', 'origLenVal2'],
  tab2: ['wOrigKyat', 'wOrigPe', 'wOrigYway', 'wTotalLenVal1', 'wTotalLenVal2', 'wCutLenVal1', 'wCutLenVal2'],
  tab3: [
    'kyats', 'pe', 'yway', 'grams',
    'targetWidthInch', 'targetWidthPe', 'targetWidthTotalPe', 'targetWidthMm',
    'targetLengthInch', 'targetLengthPe', 'targetLengthTotalPe', 'targetLengthMm'
  ]
};
