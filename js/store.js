import {
  STORAGE_KEY,
  DRINK_TYPES,
  ACTIVITY_LEVELS,
  DEFAULT_PRESETS,
  DEFAULT_SETTINGS
} from './constants.js';

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDateKey(dateKey, deltaDays) {
  const dt = parseLocalDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function formatTimeHHMM(timestamp) {
  const dt = new Date(timestamp);
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

export function combineDateAndTime(dateKey, hhmm) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (hhmm || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0).getTime();
}

export function formatDisplayDate(dateKey) {
  const todayKey = toLocalDateKey();
  const yesterdayKey = shiftDateKey(todayKey, -1);
  if (dateKey === todayKey) return '今天';
  if (dateKey === yesterdayKey) return '昨天';
  const dt = parseLocalDateKey(dateKey);
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${dt.getMonth() + 1}月${dt.getDate()}日 (週${weekdays[dt.getDay()]})`;
}

export function formatShortDate(dateKey) {
  const dt = parseLocalDateKey(dateKey);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

export function getWeekdayChar(dateKey) {
  const dt = parseLocalDateKey(dateKey);
  return ['日', '一', '二', '三', '四', '五', '六'][dt.getDay()];
}

export function calculateRecommendedGoal(settings) {
  const weight = Math.max(20, Math.min(250, Number(settings.weightKg) || 65));
  const activity = ACTIVITY_LEVELS.find((a) => a.id === settings.activityLevel) || ACTIVITY_LEVELS[1];
  const bonus = settings.hotWeatherBonus ? (Number(settings.bonusMl) || 300) : 0;
  const raw = weight * activity.multiplier + bonus;
  return Math.max(500, Math.min(6000, Math.round(raw / 50) * 50));
}

export function getEntryEffectiveMl(entry, calcMode = 'total') {
  const ml = Number(entry.ml) || 0;
  if (calcMode === 'waterOnly') {
    return entry.type === 'water' ? ml : 0;
  }
  if (calcMode === 'weighted') {
    const info = DRINK_TYPES[entry.type];
    return Math.round(ml * (info ? info.factor : 1));
  }
  return ml;
}

export function summarizeDay(entries, dateKey, calcMode = 'total') {
  const byType = { water: 0, coffee: 0, milktea: 0, lemontea: 0 };
  const effectiveByType = { water: 0, coffee: 0, milktea: 0, lemontea: 0 };
  let totalRawMl = 0;
  let totalEffectiveMl = 0;

  const dayEntries = entries
    .filter((e) => e.dateKey === dateKey)
    .sort((a, b) => b.timestamp - a.timestamp);

  for (const e of dayEntries) {
    const ml = Number(e.ml) || 0;
    const eff = getEntryEffectiveMl(e, calcMode);
    if (byType[e.type] !== undefined) {
      byType[e.type] += ml;
      effectiveByType[e.type] += eff;
    } else {
      byType.water += ml;
      effectiveByType.water += eff;
    }
    totalRawMl += ml;
    totalEffectiveMl += eff;
  }

  return {
    dateKey,
    entries: dayEntries,
    count: dayEntries.length,
    byType,
    effectiveByType,
    totalRawMl,
    totalEffectiveMl
  };
}

export function calculateStreak(entries, settings) {
  const goal = Number(settings.dailyGoalMl) || 2000;
  const calcMode = settings.calcMode || 'total';
  const todayKey = toLocalDateKey();

  // Build map of dateKey -> effective ml
  const map = new Map();
  for (const e of entries) {
    const prev = map.get(e.dateKey) || 0;
    map.set(e.dateKey, prev + getEntryEffectiveMl(e, calcMode));
  }

  let streak = 0;
  let cursor = todayKey;

  // If today hasn't reached goal yet, still count streak ending yesterday
  if ((map.get(cursor) || 0) < goal) {
    cursor = shiftDateKey(cursor, -1);
  }

  while ((map.get(cursor) || 0) >= goal && streak < 3650) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return streak;
}

export function getLastNDaysSummary(entries, settings, days = 7, endDateKey = toLocalDateKey()) {
  const calcMode = settings.calcMode || 'total';
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = shiftDateKey(endDateKey, -i);
    result.push(summarizeDay(entries, key, calcMode));
  }
  return result;
}

function createInitialState() {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    presets: DEFAULT_PRESETS.map((p) => ({ ...p })),
    entries: []
  };
}

export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialState();

  const settings = {
    weightKg: clampNum(raw.settings?.weightKg, 20, 250, DEFAULT_SETTINGS.weightKg),
    activityLevel: ACTIVITY_LEVELS.some((a) => a.id === raw.settings?.activityLevel)
      ? raw.settings.activityLevel
      : DEFAULT_SETTINGS.activityLevel,
    hotWeatherBonus: Boolean(raw.settings?.hotWeatherBonus),
    bonusMl: clampNum(raw.settings?.bonusMl, 100, 1000, DEFAULT_SETTINGS.bonusMl),
    dailyGoalMl: clampNum(raw.settings?.dailyGoalMl, 500, 6000, DEFAULT_SETTINGS.dailyGoalMl),
    calcMode: ['total', 'weighted', 'waterOnly'].includes(raw.settings?.calcMode)
      ? raw.settings.calcMode
      : DEFAULT_SETTINGS.calcMode,
    theme: ['auto', 'light', 'dark'].includes(raw.settings?.theme)
      ? raw.settings.theme
      : DEFAULT_SETTINGS.theme
  };

  const presets = Array.isArray(raw.presets) && raw.presets.length > 0
    ? raw.presets
        .filter((p) => p && DRINK_TYPES[p.type] && Number(p.ml) > 0)
        .map((p) => ({
          id: String(p.id || uid('p')),
          type: p.type,
          ml: Math.round(clampNum(p.ml, 10, 3000, 150)),
          label: String(p.label || DRINK_TYPES[p.type].defaultLabel).trim().slice(0, 18)
        }))
    : DEFAULT_PRESETS.map((p) => ({ ...p }));

  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .filter((e) => e && DRINK_TYPES[e.type] && Number(e.ml) > 0)
        .map((e) => {
          const ts = Number(e.timestamp) || Date.now();
          const dateKey = typeof e.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.dateKey)
            ? e.dateKey
            : toLocalDateKey(new Date(ts));
          return {
            id: String(e.id || uid('e')),
            type: e.type,
            ml: Math.round(clampNum(e.ml, 1, 5000, 150)),
            label: String(e.label || DRINK_TYPES[e.type].defaultLabel).trim().slice(0, 24),
            note: String(e.note || '').trim().slice(0, 60),
            timestamp: ts,
            dateKey
          };
        })
    : [];

  return { version: 1, settings, presets, entries };
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state:', err);
  }
}

export function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}
