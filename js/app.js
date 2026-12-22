import {
  DRINK_TYPES,
  DRINK_ORDER,
  ACTIVITY_LEVELS,
  CALC_MODES,
  AMOUNT_CHIPS,
  DEFAULT_PRESETS,
  INSTALL_HINT_DISMISSED_KEY
} from './constants.js';
import { getDrinkIcon, UI_ICONS } from './icons.js';
import {
  uid,
  toLocalDateKey,
  shiftDateKey,
  formatTimeHHMM,
  combineDateAndTime,
  formatDisplayDate,
  formatShortDate,
  getWeekdayChar,
  calculateRecommendedGoal,
  getEntryEffectiveMl,
  summarizeDay,
  calculateStreak,
  getLastNDaysSummary,
  sanitizeState,
  loadState,
  saveState,
  formatNumber
} from './store.js';

// App state
let state = loadState();
let activeTab = 'today'; // 'today' | 'stats' | 'settings'
let selectedDateKey = toLocalDateKey();
let lastAddedPresetId = null;
let ringShouldPop = false;
let toastTimer = null;

// DOM refs
const mainEl = document.getElementById('app-main');
const tabButtons = document.querySelectorAll('.tab-btn');
const toastEl = document.getElementById('toast');
const toastMsgEl = document.getElementById('toast-message');
const toastActionEl = document.getElementById('toast-action');
const sheetBackdrop = document.getElementById('sheet-backdrop');
const sheetContent = document.getElementById('sheet-content');
const importInput = document.getElementById('import-file-input');
const installBanner = document.getElementById('install-banner');
const dismissInstallBtn = document.getElementById('dismiss-install-banner');

// Utilities
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function haptic() {
  if (navigator.vibrate) {
    try { navigator.vibrate(10); } catch {}
  }
}

function applyTheme() {
  const theme = state.settings.theme || 'auto';
  document.documentElement.setAttribute('data-theme', theme);
}

function showToast(message, actionLabel = null, onAction = null, duration = 3400) {
  if (toastTimer) clearTimeout(toastTimer);
  toastMsgEl.textContent = message;
  if (actionLabel && onAction) {
    toastActionEl.textContent = actionLabel;
    toastActionEl.classList.remove('hidden');
    toastActionEl.onclick = () => {
      hideToast();
      onAction();
    };
  } else {
    toastActionEl.classList.add('hidden');
    toastActionEl.onclick = null;
  }
  toastEl.classList.remove('hidden');
  toastTimer = setTimeout(hideToast, duration);
}

function hideToast() {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.classList.add('hidden');
}

function openSheet(html) {
  sheetContent.innerHTML = html;
  sheetBackdrop.classList.remove('hidden');
  sheetBackdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeSheet() {
  sheetBackdrop.classList.add('hidden');
  sheetBackdrop.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  sheetContent.innerHTML = '';
}

function persist() {
  saveState(state);
}

function updateSelectedDate(newKey) {
  const todayKey = toLocalDateKey();
  if (newKey > todayKey) return;
  selectedDateKey = newKey;
  render();
}

// Actions
function addDrinkEntry({ type, ml, label, note = '', dateKey = selectedDateKey, timestamp = null }) {
  const drinkInfo = DRINK_TYPES[type] || DRINK_TYPES.water;
  const now = new Date();
  const isToday = dateKey === toLocalDateKey(now);
  const ts = timestamp ?? (isToday ? now.getTime() : combineDateAndTime(dateKey, formatTimeHHMM(now.getTime())));

  const entry = {
    id: uid('e'),
    type: drinkInfo.id,
    ml: Math.max(1, Math.min(5000, Math.round(Number(ml) || drinkInfo.defaultMl))),
    label: (label || drinkInfo.defaultLabel).trim().slice(0, 24),
    note: note.trim().slice(0, 60),
    timestamp: ts,
    dateKey
  };

  const prevSummary = summarizeDay(state.entries, dateKey, state.settings.calcMode);
  state.entries.push(entry);
  persist();
  haptic();

  const nextSummary = summarizeDay(state.entries, dateKey, state.settings.calcMode);
  const goal = state.settings.dailyGoalMl;
  const justHitGoal = prevSummary.totalEffectiveMl < goal && nextSummary.totalEffectiveMl >= goal;

  ringShouldPop = true;
  render();

  if (justHitGoal) {
    showToast(`恭喜達標！今日已攝取 ${formatNumber(nextSummary.totalEffectiveMl)} ml`, '復原', () => {
      state.entries = state.entries.filter((e) => e.id !== entry.id);
      persist();
      render();
    }, 4500);
  } else {
    showToast(`已新增 ${entry.ml} ml ${entry.label}`, '復原', () => {
      state.entries = state.entries.filter((e) => e.id !== entry.id);
      persist();
      render();
    });
  }
}

function updateDrinkEntry(id, updates) {
  const idx = state.entries.findIndex((e) => e.id === id);
  if (idx === -1) return;
  state.entries[idx] = { ...state.entries[idx], ...updates };
  persist();
  haptic();
  render();
  showToast('已更新紀錄');
}

function deleteDrinkEntry(id) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  state.entries = state.entries.filter((e) => e.id !== id);
  persist();
  haptic();
  render();
  showToast(`已刪除 ${entry.ml} ml ${entry.label}`, '復原', () => {
    state.entries.push(entry);
    persist();
    render();
  });
}

function addPreset({ type, ml, label }) {
  const drinkInfo = DRINK_TYPES[type] || DRINK_TYPES.water;
  const cleanMl = Math.max(10, Math.min(3000, Math.round(Number(ml) || drinkInfo.defaultMl)));
  const cleanLabel = (label || drinkInfo.defaultLabel).trim().slice(0, 18);
  const exists = state.presets.some(
    (p) => p.type === drinkInfo.id && p.ml === cleanMl && p.label === cleanLabel
  );
  if (exists) return false;
  state.presets.push({
    id: uid('p'),
    type: drinkInfo.id,
    ml: cleanMl,
    label: cleanLabel
  });
  persist();
  return true;
}

// Render Progress Ring SVG
function renderProgressRing(summary, goal, calcMode) {
  const size = 224;
  const cx = 112;
  const cy = 112;
  const r = 96;
  const circumference = 2 * Math.PI * r;
  const totalEff = summary.totalEffectiveMl;
  const ratio = goal > 0 ? totalEff / goal : 0;
  const clampedPct = Math.max(0, Math.min(1, ratio));
  const displayPct = Math.round(ratio * 100);
  const goalHit = totalEff >= goal;
  const remaining = Math.max(0, goal - totalEff);

  // Liquid wave Y inside inner circle (radius 78, y from 34 to 190)
  const innerR = 78;
  const innerTop = cy - innerR;
  const innerBottom = cy + innerR;
  const fillY = innerBottom - Math.min(1, clampedPct) * (innerR * 2);

  // Build stacked arc segments
  let offset = 0;
  const segmentsHtml = [];
  if (totalEff > 0) {
    for (const type of DRINK_ORDER) {
      const val = summary.effectiveByType[type] || 0;
      if (val <= 0) continue;
      const frac = Math.min(val / goal, Math.max(0, 1 - offset / circumference));
      const segLen = frac * circumference;
      if (segLen <= 0.5) continue;
      segmentsHtml.push(
        `<circle class="ring-segment" cx="${cx}" cy="${cy}" r="${r}" fill="none"
          stroke="${DRINK_TYPES[type].color}" stroke-width="14"
          stroke-dasharray="${segLen.toFixed(2)} ${circumference.toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})" />`
      );
      offset += segLen;
    }
  }

  const wavePath = `M 0 8 Q 40 0, 80 8 T 160 8 T 240 8 T 320 8 T 400 8 V 220 H 0 Z`;

  return `
    <div class="ring-wrap ${ringShouldPop ? 'pop' : ''}">
      <svg class="ring-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <defs>
          <clipPath id="inner-circle-clip">
            <circle cx="${cx}" cy="${cy}" r="${innerR}" />
          </clipPath>
        </defs>

        <!-- Track -->
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="14" />

        <!-- Subtle Inner Liquid Fill -->
        <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="var(--surface-subtle)" fill-opacity="0.55" />
        <g clip-path="url(#inner-circle-clip)">
          <g transform="translate(0, ${fillY.toFixed(1)})">
            <path class="liquid-wave-group slow" d="${wavePath}" fill="var(--accent)" fill-opacity="0.11" />
            <path class="liquid-wave-group" d="${wavePath}" fill="var(--accent)" fill-opacity="0.15" transform="translate(0, 5)" />
          </g>
        </g>

        <!-- Stacked Drink Segments -->
        ${segmentsHtml.join('')}
      </svg>

      <div class="ring-center">
        <span class="ring-pct tabular ${goalHit ? 'goal-hit' : ''}">
          ${goalHit ? '已達標 ' : ''}${displayPct}%
        </span>
        <div class="ring-value tabular">${formatNumber(totalEff)}</div>
        <div class="ring-unit tabular">/ ${formatNumber(goal)} ml</div>
        <div class="ring-remaining tabular">
          ${goalHit ? '今天表現很棒' : `還差 ${formatNumber(remaining)} ml`}
        </div>
      </div>
    </div>
    ${calcMode !== 'total'
      ? `<div class="ring-mode-note tabular">
          ${calcMode === 'weighted' ? '依補水係數計算' : '僅計算純水'} · 今日飲品總量 ${formatNumber(summary.totalRawMl)} ml
        </div>`
      : ''}
  `;
}

// TODAY VIEW
function renderTodayView() {
  const todayKey = toLocalDateKey();
  const isToday = selectedDateKey === todayKey;
  const calcMode = state.settings.calcMode || 'total';
  const goal = state.settings.dailyGoalMl;
  const summary = summarizeDay(state.entries, selectedDateKey, calcMode);
  const streak = calculateStreak(state.entries, state.settings);

  const breakdownHtml = DRINK_ORDER.map((type) => {
    const info = DRINK_TYPES[type];
    const ml = summary.byType[type] || 0;
    return `
      <button type="button" class="breakdown-chip drink-${type} ${ml > 0 ? 'has-value' : ''}" data-action="open-add" data-type="${type}">
        <span class="breakdown-dot-row">
          ${getDrinkIcon(type, 15)}
          <span class="breakdown-label">${info.name}</span>
        </span>
        <span class="breakdown-ml tabular">${formatNumber(ml)}<small style="font-weight:500;font-size:10px;opacity:0.75"> ml</small></span>
      </button>
    `;
  }).join('');

  const presetsHtml = state.presets.map((p) => {
    const info = DRINK_TYPES[p.type] || DRINK_TYPES.water;
    const isAdded = lastAddedPresetId === p.id;
    return `
      <button type="button" class="preset-btn drink-${info.id} ${isAdded ? 'just-added' : ''}" data-action="quick-add" data-preset-id="${escapeHtml(p.id)}">
        <div class="preset-top">
          <span class="preset-icon">${getDrinkIcon(info.id, 20)}</span>
          <span class="preset-plus">+</span>
        </div>
        <div class="preset-info">
          <span class="preset-ml tabular">${formatNumber(p.ml)}<small>ml</small></span>
          <span class="preset-name">${escapeHtml(p.label)}</span>
        </div>
      </button>
    `;
  }).join('');

  let timelineHtml;
  if (summary.entries.length === 0) {
    timelineHtml = `
      <div class="timeline-empty">
        <div class="timeline-empty-icon">${getDrinkIcon('water', 26)}</div>
        <strong>${isToday ? '今天還沒有紀錄' : '這一天沒有紀錄'}</strong>
        <span>點一下上方的常用飲品即可快速新增<br/>或點「+ 自訂」輸入任意水量</span>
      </div>
    `;
  } else {
    timelineHtml = summary.entries.map((e) => {
      const info = DRINK_TYPES[e.type] || DRINK_TYPES.water;
      const eff = getEntryEffectiveMl(e, calcMode);
      const showEffBadge = calcMode === 'weighted' && eff !== e.ml;
      const showExcluded = calcMode === 'waterOnly' && e.type !== 'water';
      return `
        <div class="timeline-item drink-${info.id}">
          <div class="entry-icon">${getDrinkIcon(info.id, 21)}</div>
          <div class="entry-meta">
            <div class="entry-title-row">
              <span class="entry-label">${escapeHtml(e.label)}</span>
            </div>
            <div class="entry-sub tabular">
              <span>${formatTimeHHMM(e.timestamp)}</span>
              ${e.note ? `<span>· ${escapeHtml(e.note)}</span>` : ''}
              ${showEffBadge ? `<span class="entry-eff-badge">補水 ${eff} ml</span>` : ''}
              ${showExcluded ? `<span class="entry-eff-badge">不計入純水</span>` : ''}
            </div>
          </div>
          <div class="entry-right">
            <span class="entry-ml tabular">${formatNumber(e.ml)}<small> ml</small></span>
            <button type="button" class="icon-btn subtle" data-action="edit-entry" data-entry-id="${escapeHtml(e.id)}" aria-label="編輯">
              ${UI_ICONS.edit}
            </button>
            <button type="button" class="icon-btn subtle danger" data-action="delete-entry" data-entry-id="${escapeHtml(e.id)}" aria-label="刪除">
              ${UI_ICONS.trash}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  return `
    <header class="page-header">
      <div class="brand-row">
        <img src="./icons/apple-touch-icon.png" alt="Drink" class="brand-mark" />
        <div>
          <h1 class="page-title">Drink</h1>
        </div>
      </div>
      <div class="streak-pill tabular ${streak === 0 ? 'zero' : ''}">
        ${UI_ICONS.flame}
        <span>${streak > 0 ? `連續 ${streak} 天` : '今日開始'}</span>
      </div>
    </header>

    <div class="date-switcher">
      <button type="button" class="date-nav-btn" data-action="prev-day" aria-label="前一天">${UI_ICONS.chevronLeft}</button>
      <button type="button" class="date-label-btn" data-action="jump-today">
        <span>${escapeHtml(formatDisplayDate(selectedDateKey))}</span>
        ${!isToday ? `<span class="date-today-tag">回今天</span>` : ''}
      </button>
      <button type="button" class="date-nav-btn" data-action="next-day" ${isToday ? 'disabled' : ''} aria-label="後一天">${UI_ICONS.chevronRight}</button>
    </div>

    <section class="card hero-card">
      ${renderProgressRing(summary, goal, calcMode)}
      <div class="breakdown-row">${breakdownHtml}</div>
    </section>

    <section>
      <div class="section-header">
        <h2 class="section-title">快速新增</h2>
        <div class="section-actions">
          <button type="button" class="pill-btn" data-action="manage-presets">管理</button>
          <button type="button" class="pill-btn primary" data-action="open-add">${UI_ICONS.plus}<span>自訂</span></button>
        </div>
      </div>
      <div class="preset-grid">${presetsHtml}</div>
    </section>

    <section>
      <div class="section-header">
        <h2 class="section-title">${isToday ? '今日紀錄' : `${formatShortDate(selectedDateKey)} 紀錄`}</h2>
        <span class="page-subtitle tabular">${summary.count} 筆 · 總量 ${formatNumber(summary.totalRawMl)} ml</span>
      </div>
      <div class="card timeline-card">${timelineHtml}</div>
    </section>
  `;
}

// STATS VIEW
function renderStatsView() {
  const goal = state.settings.dailyGoalMl;
  const calcMode = state.settings.calcMode || 'total';
  const last7 = getLastNDaysSummary(state.entries, state.settings, 7);
  const streak = calculateStreak(state.entries, state.settings);

  const total7Eff = last7.reduce((acc, d) => acc + d.totalEffectiveMl, 0);
  const avg7 = Math.round(total7Eff / 7);
  const hitCount = last7.filter((d) => d.totalEffectiveMl >= goal).length;

  const maxBarValue = Math.max(goal * 1.15, ...last7.map((d) => d.totalEffectiveMl), 500);
  const trackHeightPx = 128;
  const goalBottomPx = Math.round(Math.min(trackHeightPx - 4, (goal / maxBarValue) * trackHeightPx));

  const todayKey = toLocalDateKey();
  const barsHtml = last7.map((d) => {
    const isHit = d.totalEffectiveMl >= goal;
    const isToday = d.dateKey === todayKey;
    const segs = DRINK_ORDER.map((type) => {
      const val = d.effectiveByType[type] || 0;
      if (val <= 0) return '';
      const hPct = Math.max(1, (val / maxBarValue) * 100);
      return `<div class="bar-seg" style="height:${hPct.toFixed(2)}%;background:${DRINK_TYPES[type].color};"></div>`;
    }).join('');
    const shortAmt = d.totalEffectiveMl > 0
      ? (d.totalEffectiveMl >= 1000 ? `${(d.totalEffectiveMl / 1000).toFixed(1)}L` : `${d.totalEffectiveMl}`)
      : '–';
    return `
      <button type="button" class="bar-col ${isHit ? 'hit' : ''}" data-action="inspect-date" data-date="${d.dateKey}" aria-label="${d.dateKey} ${d.totalEffectiveMl} ml">
        <span class="bar-amt tabular">${shortAmt}</span>
        <div class="bar-track" style="height:${trackHeightPx}px">${segs}</div>
        <span class="bar-day ${isToday ? 'today' : ''}">${isToday ? '今' : getWeekdayChar(d.dateKey)}</span>
      </button>
    `;
  }).join('');

  // Drink breakdown over last 7 days (raw ml)
  const rawTotals = { water: 0, coffee: 0, milktea: 0, lemontea: 0 };
  let totalRaw7 = 0;
  for (const d of last7) {
    for (const type of DRINK_ORDER) {
      rawTotals[type] += d.byType[type] || 0;
      totalRaw7 += d.byType[type] || 0;
    }
  }

  const distHtml = DRINK_ORDER.map((type) => {
    const info = DRINK_TYPES[type];
    const ml = rawTotals[type];
    const pct = totalRaw7 > 0 ? Math.round((ml / totalRaw7) * 100) : 0;
    return `
      <div class="dist-row drink-${type}">
        <div class="dist-top">
          <span class="dist-name">${getDrinkIcon(type, 16)} ${info.name}</span>
          <span class="dist-stats tabular">${formatNumber(ml)} ml (${pct}%)</span>
        </div>
        <div class="dist-bar-bg">
          <div class="dist-bar-fill" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  const legendHtml = DRINK_ORDER.map((type) => `
    <span class="legend-item">
      <span class="legend-swatch" style="background:${DRINK_TYPES[type].color}"></span>
      ${DRINK_TYPES[type].name}
    </span>
  `).join('');

  const recentRows = [...last7].reverse().map((d) => {
    const hit = d.totalEffectiveMl >= goal;
    const pct = goal > 0 ? Math.round((d.totalEffectiveMl / goal) * 100) : 0;
    return `
      <button type="button" class="day-summary-row" data-action="inspect-date" data-date="${d.dateKey}">
        <div class="day-summary-left">
          <span class="day-summary-date">${escapeHtml(formatDisplayDate(d.dateKey))}</span>
          <span class="day-summary-count tabular">${d.count} 筆紀錄 · 總飲用 ${formatNumber(d.totalRawMl)} ml</span>
        </div>
        <div class="day-summary-right">
          <span class="status-dot tabular ${hit ? 'hit' : ''}">${hit ? '達標' : `${pct}%`}</span>
          <span class="day-summary-ml tabular">${formatNumber(d.totalEffectiveMl)}<small style="font-size:11px;font-weight:500;color:var(--text-muted)"> ml</small></span>
        </div>
      </button>
    `;
  }).join('');

  return `
    <header class="page-header">
      <div>
        <h1 class="page-title">統計紀錄</h1>
        <p class="page-subtitle">最近 7 天喝水與飲品趨勢</p>
      </div>
    </header>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-value tabular">${streak}<small>天</small></span>
        <span class="kpi-label">連續達標</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-value tabular">${formatNumber(avg7)}<small>ml</small></span>
        <span class="kpi-label">7 日平均</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-value tabular">${hitCount}<small>/7</small></span>
        <span class="kpi-label">本週達標</span>
      </div>
    </div>

    <section class="card chart-card">
      <div class="section-header" style="margin-bottom:8px">
        <h2 class="section-title">7 日飲水量</h2>
        <span class="goal-pill-badge tabular">虛線目標 ${formatNumber(goal)} ml</span>
      </div>
      <div class="bar-chart">
        <div class="goal-line" style="bottom: ${31 + goalBottomPx}px;"></div>
        ${barsHtml}
      </div>
      <div class="chart-legend">${legendHtml}</div>
    </section>

    <section class="card">
      <div class="section-header">
        <h2 class="section-title">飲品比例</h2>
        <span class="page-subtitle tabular">共 ${formatNumber(totalRaw7)} ml</span>
      </div>
      <div class="dist-list">${distHtml}</div>
    </section>

    <section>
      <div class="section-header">
        <h2 class="section-title">近期每日明細</h2>
      </div>
      <div class="card timeline-card">${recentRows}</div>
    </section>
  `;
}

// SETTINGS VIEW
function renderSettingsView() {
  const s = state.settings;
  const activity = ACTIVITY_LEVELS.find((a) => a.id === s.activityLevel) || ACTIVITY_LEVELS[1];
  const recommended = calculateRecommendedGoal(s);
  const isApplied = s.dailyGoalMl === recommended;

  const activityHtml = ACTIVITY_LEVELS.map((lvl) => `
    <button type="button" class="seg-btn ${s.activityLevel === lvl.id ? 'active' : ''}" data-action="set-activity" data-value="${lvl.id}">
      <span>${lvl.label}</span>
      <small>×${lvl.multiplier} ml/kg</small>
    </button>
  `).join('');

  const modeHtml = CALC_MODES.map((m) => `
    <button type="button" class="option-item ${s.calcMode === m.id ? 'active' : ''}" data-action="set-calc-mode" data-value="${m.id}">
      <div>
        <strong>${m.label}</strong>
        <span>${m.desc}</span>
      </div>
      <span class="radio-dot">${s.calcMode === m.id ? UI_ICONS.check : ''}</span>
    </button>
  `).join('');

  const themeOptions = [
    { id: 'auto', label: '跟隨系統' },
    { id: 'light', label: '淺色' },
    { id: 'dark', label: '深色' }
  ];
  const themeHtml = themeOptions.map((t) => `
    <button type="button" class="seg-btn ${s.theme === t.id ? 'active' : ''}" data-action="set-theme" data-value="${t.id}">
      <span>${t.label}</span>
    </button>
  `).join('');

  return `
    <header class="page-header">
      <div>
        <h1 class="page-title">目標與設定</h1>
        <p class="page-subtitle">依體重計算每日建議喝水量</p>
      </div>
    </header>

    <section class="card">
      <h2 class="setting-card-title">依體重建議喝水量</h2>
      <p class="setting-card-desc">輸入體重與活動量，自動計算適合你的每日建議補水量（四捨五入至 50 ml）。</p>

      <div class="weight-row">
        <span class="field-label">目前體重</span>
        <div class="stepper">
          <button type="button" class="stepper-btn" data-action="weight-step" data-delta="-1" aria-label="減少體重">${UI_ICONS.minus}</button>
          <input id="weight-input" class="stepper-input tabular" type="number" inputmode="decimal" min="20" max="250" step="0.5" value="${s.weightKg}" aria-label="體重公斤" />
          <span class="stepper-unit">kg</span>
          <button type="button" class="stepper-btn" data-action="weight-step" data-delta="1" aria-label="增加體重">${UI_ICONS.plus}</button>
        </div>
      </div>

      <div class="segmented">${activityHtml}</div>

      <div class="toggle-row">
        <div class="toggle-text">
          <strong>炎熱天氣 / 運動日加成</strong>
          <span>額外增加 +${s.bonusMl} ml 建議量</span>
        </div>
        <button type="button" class="switch ${s.hotWeatherBonus ? 'on' : ''}" data-action="toggle-bonus" role="switch" aria-checked="${s.hotWeatherBonus}" aria-label="炎熱天氣或運動加成"></button>
      </div>

      <div class="rec-box">
        <div class="rec-info">
          <span class="rec-eyebrow">建議每日目標</span>
          <span id="rec-value" class="rec-value tabular">${formatNumber(recommended)} ml</span>
          <span id="rec-formula" class="rec-formula tabular">${s.weightKg} kg × ${activity.multiplier} ml${s.hotWeatherBonus ? ` + ${s.bonusMl} ml` : ''}</span>
        </div>
        <button type="button" id="apply-rec-btn" class="pill-btn ${isApplied ? 'soft' : 'primary'}" data-action="apply-recommended">
          ${isApplied ? '已套用' : '套用目標'}
        </button>
      </div>
    </section>

    <section class="card">
      <div class="goal-slider-row">
        <div>
          <h2 class="setting-card-title" style="margin:0">每日目標</h2>
          <span style="font-size:12px;color:var(--text-muted)">亦可手動微調目標</span>
        </div>
        <span id="goal-display" class="goal-big tabular">${formatNumber(s.dailyGoalMl)} <small>ml</small></span>
      </div>
      <input id="goal-slider" class="range-slider" type="range" min="500" max="6000" step="50" value="${s.dailyGoalMl}" aria-label="每日喝水目標" />
      <div class="range-bounds tabular">
        <span>500 ml</span>
        <span>3,000 ml</span>
        <span>6,000 ml</span>
      </div>
    </section>

    <section class="card">
      <h2 class="setting-card-title">飲品計算方式</h2>
      <p class="setting-card-desc">控制咖啡、奶茶與檸檬茶如何計入每日目標進度。</p>
      <div class="option-list">${modeHtml}</div>
    </section>

    <section class="card">
      <h2 class="setting-card-title" style="margin-bottom:12px">外觀主題</h2>
      <div class="segmented" style="margin-bottom:0">${themeHtml}</div>
    </section>

    <section class="card">
      <h2 class="setting-card-title" style="margin-bottom:4px">管理與資料</h2>
      <div class="action-list">
        <button type="button" class="action-row" data-action="manage-presets">
          <span class="action-row-left">
            <span class="action-row-icon">${UI_ICONS.bookmark}</span>
            <span>管理常用飲品（${state.presets.length}）</span>
          </span>
          ${UI_ICONS.chevronRight}
        </button>
        <button type="button" class="action-row" data-action="export-data">
          <span class="action-row-left">
            <span class="action-row-icon">${UI_ICONS.download}</span>
            <span>匯出備份 (JSON)</span>
          </span>
          ${UI_ICONS.chevronRight}
        </button>
        <button type="button" class="action-row" data-action="import-data">
          <span class="action-row-left">
            <span class="action-row-icon">${UI_ICONS.upload}</span>
            <span>匯入還原 (JSON)</span>
          </span>
          ${UI_ICONS.chevronRight}
        </button>
        <button type="button" class="action-row danger" data-action="confirm-reset">
          <span class="action-row-left">
            <span class="action-row-icon">${UI_ICONS.trash}</span>
            <span>清除所有紀錄</span>
          </span>
          ${UI_ICONS.chevronRight}
        </button>
      </div>
    </section>

    <section class="card">
      <h2 class="setting-card-title" style="margin-bottom:10px">在 iPhone 安裝為 App</h2>
      <div class="ios-guide">
        <div class="ios-guide-step"><span class="step-num">1</span><span>使用 <strong>Safari</strong> 開啟本頁面。</span></div>
        <div class="ios-guide-step"><span class="step-num">2</span><span>點擊工具列的分享圖示 ${UI_ICONS.share}。</span></div>
        <div class="ios-guide-step"><span class="step-num">3</span><span>往下捲動選擇「<strong>加入主畫面</strong>」，名稱為 <strong>Drink</strong>，即可全螢幕離線紀錄。</span></div>
      </div>
    </section>
  `;
}

// SHEETS: Add / Edit Drink
function openDrinkSheet({ mode = 'add', type = 'water', entry = null } = {}) {
  const isEdit = mode === 'edit' && entry;
  const activeType = isEdit ? entry.type : type;
  const info = DRINK_TYPES[activeType] || DRINK_TYPES.water;
  const initialMl = isEdit ? entry.ml : info.defaultMl;
  const initialLabel = isEdit ? entry.label : info.defaultLabel;
  const initialTime = isEdit ? formatTimeHHMM(entry.timestamp) : formatTimeHHMM(Date.now());
  const initialNote = isEdit ? entry.note : '';

  const typeButtons = DRINK_ORDER.map((t) => `
    <button type="button" class="drink-type-btn drink-${t} ${t === activeType ? 'active' : ''}" data-sheet-type="${t}">
      ${getDrinkIcon(t, 22)}
      <span>${DRINK_TYPES[t].name}</span>
    </button>
  `).join('');

  const chipsHtml = AMOUNT_CHIPS.map((amt) => `
    <button type="button" class="amount-chip tabular ${amt === initialMl ? 'active' : ''}" data-chip-ml="${amt}">${amt} ml</button>
  `).join('');

  openSheet(`
    <div class="sheet-header">
      <h2 class="sheet-title">${isEdit ? '編輯飲品紀錄' : '新增飲品紀錄'}</h2>
      <button type="button" class="icon-btn" data-action="close-sheet" aria-label="關閉">${UI_ICONS.close}</button>
    </div>

    <form id="drink-form">
      <input type="hidden" name="entryId" value="${isEdit ? escapeHtml(entry.id) : ''}" />
      <input type="hidden" name="type" id="form-drink-type" value="${activeType}" />

      <div class="drink-type-grid">${typeButtons}</div>

      <div class="amount-input-box">
        <button type="button" class="stepper-btn" id="form-ml-minus" aria-label="減少 50ml">${UI_ICONS.minus}</button>
        <div class="amount-center">
          <input id="form-ml-input" name="ml" class="amount-field tabular" type="number" inputmode="numeric" min="1" max="5000" value="${initialMl}" required />
          <span class="amount-unit">ml</span>
        </div>
        <button type="button" class="stepper-btn" id="form-ml-plus" aria-label="增加 50ml">${UI_ICONS.plus}</button>
      </div>

      <div class="chip-row">${chipsHtml}</div>

      <div class="form-grid">
        <div class="form-group" style="margin-bottom:0">
          <label for="form-label-input">名稱</label>
          <input id="form-label-input" name="label" class="text-input" type="text" maxlength="18" value="${escapeHtml(initialLabel)}" placeholder="例如：小杯水" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label for="form-time-input">時間</label>
          <input id="form-time-input" name="time" class="text-input tabular" type="time" value="${initialTime}" />
        </div>
      </div>

      <div class="form-group">
        <label for="form-note-input">備註（選填）</label>
        <input id="form-note-input" name="note" class="text-input" type="text" maxlength="60" value="${escapeHtml(initialNote)}" placeholder="例如：微糖少冰、晨間第一杯" />
      </div>

      ${!isEdit ? `
        <div class="toggle-row" style="padding:4px 0 16px">
          <div class="toggle-text">
            <strong>同時儲存為常用飲品</strong>
            <span>之後可在首頁一鍵快速新增</span>
          </div>
          <button type="button" id="save-preset-toggle" class="switch" role="switch" aria-checked="false" aria-label="同時儲存為常用飲品"></button>
        </div>
      ` : ''}

      <button type="submit" class="primary-btn">${isEdit ? '儲存變更' : '新增紀錄'}</button>
    </form>
  `);

  const typeInput = document.getElementById('form-drink-type');
  const mlInput = document.getElementById('form-ml-input');
  const labelInput = document.getElementById('form-label-input');
  const savePresetToggle = document.getElementById('save-preset-toggle');
  let customLabelTouched = isEdit;
  let saveAsPreset = false;

  labelInput.addEventListener('input', () => {
    customLabelTouched = true;
  });

  function syncChipActive() {
    const val = Number(mlInput.value);
    sheetContent.querySelectorAll('[data-chip-ml]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.chipMl) === val);
    });
  }

  sheetContent.querySelectorAll('[data-sheet-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextType = btn.dataset.sheetType;
      typeInput.value = nextType;
      sheetContent.querySelectorAll('[data-sheet-type]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      if (!customLabelTouched) {
        labelInput.value = DRINK_TYPES[nextType].defaultLabel;
      }
    });
  });

  sheetContent.querySelectorAll('[data-chip-ml]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mlInput.value = btn.dataset.chipMl;
      syncChipActive();
    });
  });

  document.getElementById('form-ml-minus').addEventListener('click', () => {
    mlInput.value = Math.max(10, (Number(mlInput.value) || 0) - 50);
    syncChipActive();
  });

  document.getElementById('form-ml-plus').addEventListener('click', () => {
    mlInput.value = Math.min(5000, (Number(mlInput.value) || 0) + 50);
    syncChipActive();
  });

  mlInput.addEventListener('input', syncChipActive);

  if (savePresetToggle) {
    savePresetToggle.addEventListener('click', () => {
      saveAsPreset = !saveAsPreset;
      savePresetToggle.classList.toggle('on', saveAsPreset);
      savePresetToggle.setAttribute('aria-checked', String(saveAsPreset));
    });
  }

  document.getElementById('drink-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const chosenType = typeInput.value;
    const mlVal = Math.max(1, Math.min(5000, Math.round(Number(mlInput.value) || 0)));
    if (!mlVal) return;
    const labelVal = labelInput.value.trim() || DRINK_TYPES[chosenType].defaultLabel;
    const timeVal = document.getElementById('form-time-input').value;
    const noteVal = document.getElementById('form-note-input').value.trim();

    closeSheet();

    if (isEdit) {
      updateDrinkEntry(entry.id, {
        type: chosenType,
        ml: mlVal,
        label: labelVal,
        note: noteVal,
        timestamp: combineDateAndTime(entry.dateKey, timeVal)
      });
    } else {
      if (saveAsPreset) {
        addPreset({ type: chosenType, ml: mlVal, label: labelVal });
      }
      addDrinkEntry({
        type: chosenType,
        ml: mlVal,
        label: labelVal,
        note: noteVal,
        dateKey: selectedDateKey,
        timestamp: combineDateAndTime(selectedDateKey, timeVal)
      });
    }
  });
}

// SHEETS: Manage Quick Presets
function openManagePresetsSheet() {
  const listHtml = state.presets.map((p, idx) => {
    const info = DRINK_TYPES[p.type] || DRINK_TYPES.water;
    return `
      <div class="manage-item drink-${info.id}">
        <span class="preset-icon" style="width:36px;height:36px;flex-shrink:0">${getDrinkIcon(info.id, 19)}</span>
        <div class="manage-item-info">
          <strong>${escapeHtml(p.label)}</strong>
          <span class="tabular">${info.name} · ${formatNumber(p.ml)} ml</span>
        </div>
        <div class="manage-actions">
          <button type="button" class="icon-btn" data-preset-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="上移">${UI_ICONS.arrowUp}</button>
          <button type="button" class="icon-btn" data-preset-move="down" data-idx="${idx}" ${idx === state.presets.length - 1 ? 'disabled' : ''} aria-label="下移">${UI_ICONS.arrowDown}</button>
          <button type="button" class="icon-btn danger" data-preset-delete="${escapeHtml(p.id)}" ${state.presets.length <= 1 ? 'disabled' : ''} aria-label="刪除">${UI_ICONS.trash}</button>
        </div>
      </div>
    `;
  }).join('');

  const typeButtons = DRINK_ORDER.map((t, i) => `
    <button type="button" class="drink-type-btn drink-${t} ${i === 0 ? 'active' : ''}" data-np-type="${t}">
      ${getDrinkIcon(t, 20)}
      <span>${DRINK_TYPES[t].name}</span>
    </button>
  `).join('');

  openSheet(`
    <div class="sheet-header">
      <h2 class="sheet-title">管理常用飲品</h2>
      <button type="button" class="icon-btn" data-action="close-sheet" aria-label="關閉">${UI_ICONS.close}</button>
    </div>

    <div class="manage-list">${listHtml}</div>

    <div class="divider-title">新增常用項目</div>
    <form id="new-preset-form">
      <input type="hidden" id="np-type-input" value="water" />
      <div class="drink-type-grid" style="margin-bottom:12px">${typeButtons}</div>
      <div class="form-grid">
        <div class="form-group" style="margin-bottom:0">
          <label for="np-ml-input">水量 (ml)</label>
          <input id="np-ml-input" class="text-input tabular" type="number" inputmode="numeric" min="10" max="3000" value="150" required />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label for="np-label-input">顯示名稱</label>
          <input id="np-label-input" class="text-input" type="text" maxlength="18" value="小杯水" placeholder="例如：保溫杯" />
        </div>
      </div>
      <button type="submit" class="primary-btn" style="margin-top:4px">加入常用飲品</button>
      <button type="button" class="secondary-btn" id="restore-default-presets" style="margin-top:10px">還原預設常用清單</button>
    </form>
  `);

  sheetContent.querySelectorAll('[data-preset-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const dir = btn.dataset.presetMove === 'up' ? -1 : 1;
      const target = idx + dir;
      if (target < 0 || target >= state.presets.length) return;
      [state.presets[idx], state.presets[target]] = [state.presets[target], state.presets[idx]];
      persist();
      render();
      openManagePresetsSheet();
    });
  });

  sheetContent.querySelectorAll('[data-preset-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.presets.length <= 1) return;
      state.presets = state.presets.filter((p) => p.id !== btn.dataset.presetDelete);
      persist();
      render();
      openManagePresetsSheet();
    });
  });

  const npTypeInput = document.getElementById('np-type-input');
  const npMlInput = document.getElementById('np-ml-input');
  const npLabelInput = document.getElementById('np-label-input');
  let labelEdited = false;
  npLabelInput.addEventListener('input', () => { labelEdited = true; });

  sheetContent.querySelectorAll('[data-np-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.npType;
      npTypeInput.value = t;
      sheetContent.querySelectorAll('[data-np-type]').forEach((b) => b.classList.toggle('active', b === btn));
      if (!labelEdited) {
        npLabelInput.value = DRINK_TYPES[t].defaultLabel;
        npMlInput.value = DRINK_TYPES[t].defaultMl;
      }
    });
  });

  document.getElementById('new-preset-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const added = addPreset({
      type: npTypeInput.value,
      ml: Number(npMlInput.value),
      label: npLabelInput.value.trim()
    });
    render();
    if (added) {
      showToast('已加入常用飲品');
      openManagePresetsSheet();
    } else {
      showToast('已有相同的常用飲品');
    }
  });

  document.getElementById('restore-default-presets').addEventListener('click', () => {
    state.presets = DEFAULT_PRESETS.map((p) => ({ ...p }));
    persist();
    render();
    showToast('已還原預設常用清單');
    openManagePresetsSheet();
  });
}

// SHEETS: Confirm Modal
function openConfirmSheet({ title, message, confirmLabel = '確定', danger = false, onConfirm }) {
  openSheet(`
    <div class="sheet-header">
      <h2 class="sheet-title">${escapeHtml(title)}</h2>
      <button type="button" class="icon-btn" data-action="close-sheet" aria-label="關閉">${UI_ICONS.close}</button>
    </div>
    <p style="margin:0 0 18px;font-size:14px;color:var(--text-secondary);line-height:1.5">${escapeHtml(message)}</p>
    <div class="sheet-btn-row">
      <button type="button" class="secondary-btn" data-action="close-sheet">取消</button>
      <button type="button" id="confirm-yes-btn" class="${danger ? 'danger-btn' : 'primary-btn'}">${escapeHtml(confirmLabel)}</button>
    </div>
  `);

  document.getElementById('confirm-yes-btn').addEventListener('click', () => {
    closeSheet();
    onConfirm();
  });
}

// Export / Import
function exportBackup() {
  const payload = JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `drink-backup-${toLocalDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('已匯出 JSON 備份檔案');
}

function handleImportFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const next = sanitizeState(parsed);
      state = next;
      persist();
      applyTheme();
      render();
      showToast(`已成功匯入 ${state.entries.length} 筆紀錄`);
    } catch {
      showToast('匯入失敗：檔案格式不正確');
    }
  };
  reader.readAsText(file);
}

// Settings live bindings (slider + weight input without full re-render flicker)
function bindSettingsControls() {
  const weightInput = document.getElementById('weight-input');
  const goalSlider = document.getElementById('goal-slider');
  const goalDisplay = document.getElementById('goal-display');
  const recValue = document.getElementById('rec-value');
  const recFormula = document.getElementById('rec-formula');
  const applyRecBtn = document.getElementById('apply-rec-btn');

  function syncRecUI() {
    const rec = calculateRecommendedGoal(state.settings);
    const activity = ACTIVITY_LEVELS.find((a) => a.id === state.settings.activityLevel) || ACTIVITY_LEVELS[1];
    if (recValue) recValue.textContent = `${formatNumber(rec)} ml`;
    if (recFormula) {
      recFormula.textContent = `${state.settings.weightKg} kg × ${activity.multiplier} ml${state.settings.hotWeatherBonus ? ` + ${state.settings.bonusMl} ml` : ''}`;
    }
    if (applyRecBtn) {
      const applied = state.settings.dailyGoalMl === rec;
      applyRecBtn.textContent = applied ? '已套用' : '套用目標';
      applyRecBtn.className = `pill-btn ${applied ? 'soft' : 'primary'}`;
    }
  }

  if (weightInput) {
    weightInput.addEventListener('change', () => {
      const v = Math.max(20, Math.min(250, Number(weightInput.value) || 65));
      state.settings.weightKg = Math.round(v * 10) / 10;
      weightInput.value = state.settings.weightKg;
      persist();
      syncRecUI();
    });
    weightInput.addEventListener('input', () => {
      const v = Number(weightInput.value);
      if (Number.isFinite(v) && v >= 20 && v <= 250) {
        state.settings.weightKg = v;
        syncRecUI();
      }
    });
  }

  if (goalSlider) {
    goalSlider.addEventListener('input', () => {
      const val = Number(goalSlider.value);
      state.settings.dailyGoalMl = val;
      if (goalDisplay) {
        goalDisplay.innerHTML = `${formatNumber(val)} <small>ml</small>`;
      }
      syncRecUI();
    });
    goalSlider.addEventListener('change', () => {
      persist();
      showToast(`已更新每日目標：${formatNumber(state.settings.dailyGoalMl)} ml`);
    });
  }
}

// Main render
function render() {
  tabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  if (activeTab === 'today') {
    mainEl.innerHTML = renderTodayView();
    if (ringShouldPop) {
      ringShouldPop = false;
      setTimeout(() => {
        const ring = mainEl.querySelector('.ring-wrap');
        if (ring) ring.classList.remove('pop');
      }, 400);
    }
  } else if (activeTab === 'stats') {
    mainEl.innerHTML = renderStatsView();
  } else {
    mainEl.innerHTML = renderSettingsView();
    bindSettingsControls();
  }
}

// Event Delegation
mainEl.addEventListener('click', (ev) => {
  const target = ev.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  switch (action) {
    case 'quick-add': {
      const preset = state.presets.find((p) => p.id === target.dataset.presetId);
      if (!preset) return;
      lastAddedPresetId = preset.id;
      addDrinkEntry({
        type: preset.type,
        ml: preset.ml,
        label: preset.label,
        dateKey: selectedDateKey
      });
      setTimeout(() => {
        if (lastAddedPresetId === preset.id) {
          lastAddedPresetId = null;
          const el = mainEl.querySelector(`[data-preset-id="${preset.id}"]`);
          if (el) el.classList.remove('just-added');
        }
      }, 420);
      break;
    }
    case 'open-add':
      openDrinkSheet({ mode: 'add', type: target.dataset.type || 'water' });
      break;
    case 'edit-entry': {
      const entry = state.entries.find((e) => e.id === target.dataset.entryId);
      if (entry) openDrinkSheet({ mode: 'edit', entry });
      break;
    }
    case 'delete-entry':
      deleteDrinkEntry(target.dataset.entryId);
      break;
    case 'manage-presets':
      openManagePresetsSheet();
      break;
    case 'prev-day':
      updateSelectedDate(shiftDateKey(selectedDateKey, -1));
      break;
    case 'next-day':
      updateSelectedDate(shiftDateKey(selectedDateKey, 1));
      break;
    case 'jump-today':
      updateSelectedDate(toLocalDateKey());
      break;
    case 'inspect-date':
      selectedDateKey = target.dataset.date;
      activeTab = 'today';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'weight-step': {
      const delta = Number(target.dataset.delta) || 0;
      const next = Math.max(20, Math.min(250, Math.round((state.settings.weightKg + delta) * 10) / 10));
      state.settings.weightKg = next;
      persist();
      render();
      break;
    }
    case 'set-activity':
      state.settings.activityLevel = target.dataset.value;
      persist();
      render();
      break;
    case 'toggle-bonus':
      state.settings.hotWeatherBonus = !state.settings.hotWeatherBonus;
      persist();
      render();
      break;
    case 'apply-recommended': {
      const rec = calculateRecommendedGoal(state.settings);
      state.settings.dailyGoalMl = rec;
      persist();
      haptic();
      render();
      showToast(`已套用建議目標：${formatNumber(rec)} ml`);
      break;
    }
    case 'set-calc-mode':
      state.settings.calcMode = target.dataset.value;
      persist();
      render();
      break;
    case 'set-theme':
      state.settings.theme = target.dataset.value;
      persist();
      applyTheme();
      render();
      break;
    case 'export-data':
      exportBackup();
      break;
    case 'import-data':
      importInput.value = '';
      importInput.click();
      break;
    case 'confirm-reset':
      openConfirmSheet({
        title: '清除所有紀錄？',
        message: '這會刪除所有已紀錄的喝水與飲品資料，建議先匯出 JSON 備份。確定要繼續嗎？',
        confirmLabel: '確定清除',
        danger: true,
        onConfirm: () => {
          state.entries = [];
          persist();
          render();
          showToast('已清除所有紀錄');
        }
      });
      break;
  }
});

// Tab Bar Clicks
tabButtons.forEach((btn) => {
  const iconSlot = btn.querySelector('.tab-icon');
  if (iconSlot) iconSlot.innerHTML = UI_ICONS[iconSlot.dataset.icon] || '';
  btn.addEventListener('click', () => {
    const next = btn.dataset.tab;
    if (next === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    activeTab = next;
    render();
    window.scrollTo({ top: 0 });
  });
});

// Sheet Backdrop & Close delegation
sheetBackdrop.addEventListener('click', (ev) => {
  if (ev.target === sheetBackdrop || ev.target.closest('[data-action="close-sheet"]')) {
    closeSheet();
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !sheetBackdrop.classList.contains('hidden')) {
    closeSheet();
  }
});

importInput.addEventListener('change', () => {
  if (importInput.files && importInput.files[0]) {
    handleImportFile(importInput.files[0]);
  }
});

// iOS Safari install banner check
function initInstallBanner() {
  dismissInstallBtn.innerHTML = UI_ICONS.close;
  dismissInstallBtn.addEventListener('click', () => {
    installBanner.classList.add('hidden');
    try { localStorage.setItem(INSTALL_HINT_DISMISSED_KEY, '1'); } catch {}
  });

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let dismissed = false;
  try { dismissed = localStorage.getItem(INSTALL_HINT_DISMISSED_KEY) === '1'; } catch {}

  if (isIOS && !isStandalone && !dismissed) {
    installBanner.classList.remove('hidden');
  }
}

// Register Service Worker
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration failed:', err);
      });
    });
  }
}

// Detect midnight date rollover when returning to the app
let lastOpenedDayKey = toLocalDateKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    const nowKey = toLocalDateKey();
    if (nowKey !== lastOpenedDayKey) {
      if (selectedDateKey === lastOpenedDayKey) {
        selectedDateKey = nowKey;
      }
      lastOpenedDayKey = nowKey;
      render();
    }
  }
});

// Boot
applyTheme();
initInstallBanner();
render();
registerServiceWorker();
