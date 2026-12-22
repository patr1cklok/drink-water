export const STORAGE_KEY = 'drink_pwa_v1';
export const INSTALL_HINT_DISMISSED_KEY = 'drink_install_hint_dismissed';

export const DRINK_TYPES = {
  water: {
    id: 'water',
    name: '水',
    color: '#0EA5E9',
    colorEnd: '#38BDF8',
    softLight: '#E0F2FE',
    softDark: 'rgba(14, 165, 233, 0.18)',
    textLight: '#0369A1',
    textDark: '#7DD3FC',
    factor: 1.0,
    defaultMl: 250,
    defaultLabel: '水'
  },
  coffee: {
    id: 'coffee',
    name: '咖啡',
    color: '#9A6338',
    colorEnd: '#C08552',
    softLight: '#F4EAE1',
    softDark: 'rgba(154, 99, 56, 0.22)',
    textLight: '#6F4321',
    textDark: '#E5BE9A',
    factor: 0.8,
    defaultMl: 240,
    defaultLabel: '咖啡'
  },
  milktea: {
    id: 'milktea',
    name: '奶茶',
    color: '#D97706',
    colorEnd: '#F59E0B',
    softLight: '#FEF3C7',
    softDark: 'rgba(217, 119, 6, 0.22)',
    textLight: '#92400E',
    textDark: '#FCD34D',
    factor: 0.85,
    defaultMl: 350,
    defaultLabel: '奶茶'
  },
  lemontea: {
    id: 'lemontea',
    name: '檸檬茶',
    color: '#65A30D',
    colorEnd: '#A3E635',
    softLight: '#ECFCCB',
    softDark: 'rgba(101, 163, 13, 0.22)',
    textLight: '#3F6212',
    textDark: '#BEF264',
    factor: 0.9,
    defaultMl: 350,
    defaultLabel: '檸檬茶'
  }
};

export const DRINK_ORDER = ['water', 'coffee', 'milktea', 'lemontea'];

export const ACTIVITY_LEVELS = [
  { id: 'light', label: '輕量', desc: '久坐 / 少運動', multiplier: 30 },
  { id: 'moderate', label: '適中', desc: '日常活動', multiplier: 35 },
  { id: 'active', label: '活躍', desc: '規律運動', multiplier: 40 }
];

export const CALC_MODES = [
  {
    id: 'total',
    label: '全部 1:1 計算',
    desc: '所有飲品均按實際 ml 計算進目標'
  },
  {
    id: 'weighted',
    label: '依補水係數',
    desc: '水 100% · 檸檬茶 90% · 奶茶 85% · 咖啡 80%'
  },
  {
    id: 'waterOnly',
    label: '僅計算純水',
    desc: '目標進度只計算純水，其他飲品仍會紀錄'
  }
];

export const AMOUNT_CHIPS = [100, 150, 200, 250, 350, 500];

export const DEFAULT_PRESETS = [
  { id: 'p-water-150', type: 'water', ml: 150, label: '小杯水' },
  { id: 'p-water-250', type: 'water', ml: 250, label: '一杯水' },
  { id: 'p-water-500', type: 'water', ml: 500, label: '水壺' },
  { id: 'p-coffee-240', type: 'coffee', ml: 240, label: '咖啡' },
  { id: 'p-milktea-350', type: 'milktea', ml: 350, label: '奶茶' },
  { id: 'p-lemontea-350', type: 'lemontea', ml: 350, label: '檸檬茶' }
];

export const DEFAULT_SETTINGS = {
  weightKg: 65,
  activityLevel: 'moderate',
  hotWeatherBonus: false,
  bonusMl: 300,
  dailyGoalMl: 2300,
  calcMode: 'total',
  theme: 'auto'
};
