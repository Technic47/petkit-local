// The Stats tab: per-day, per-pet charts over the event history.
//
// Everything the charts show is derived server-side from the SAME session
// grouping the Timeline renders (web/api/stats.py), so a chart can never
// disagree with the day view about what a visit was or who it belonged to.
// The client only shapes the series and draws them — no chart library, the
// SVGs below are string building.
//
// Charts are drawn at the container's MEASURED pixel size, 1:1 — no viewBox
// scaling — so axis text is 12px on screen at ANY chart width, and a chart
// expanded to full width gets more days on the axis instead of bigger text.
//
// Display preferences (window, pet, unit, which charts, per-chart pet) are
// per-browser, like the theme: localStorage, no server round-trip. The ONE
// server-side setting (the stats storage limit) lives in the settings panel
// under the charts — hidden in Standalone client mode, where a client should
// not be tuning the server's storage.
import { api, esc, toast } from './core.js';
import { onAction, onChange } from './delegate.js';

const PREF_DAYS = 'statsDays',
  PREF_CHARTS = 'statsCharts',
  PREF_PET = 'statsPet',
  PREF_UNIT = 'statsUnit',
  PREF_CHART_PETS = 'statsChartPets';

const CHART_DEFS = [
  ['weight', 'Weight'],
  ['visits', 'Visits / day'],
  ['duration', 'Visit duration'],
  ['alerts', 'Alerts & faults'],
  ['cleanings', 'Cleanings / day'],
];

let days = parseInt(localStorage.getItem(PREF_DAYS) || '30', 10) || 30;
let petFilter = localStorage.getItem(PREF_PET) || 'all';
let unit = localStorage.getItem(PREF_UNIT) === 'lb' ? 'lb' : 'kg';
let charts = {};
try {
  charts = JSON.parse(localStorage.getItem(PREF_CHARTS) || '{}') || {};
} catch (e) {
  charts = {};
}
// A chart key that predates this list (or a damaged blob) falls back to ON.
CHART_DEFS.forEach(([k]) => {
  if (typeof charts[k] !== 'boolean') charts[k] = true;
});
// Per-chart pet filter: 'all', '0' (the unattributed bucket) or a pet id.
// This is the "show me ONE cat's weight" control — the toolbar's pet filter
// narrows the whole tab server-side; this narrows a single chart client-side.
let chartPets = {};
try {
  chartPets = JSON.parse(localStorage.getItem(PREF_CHART_PETS) || '{}') || {};
} catch (e) {
  chartPets = {};
}
CHART_DEFS.forEach(([k]) => {
  if (typeof chartPets[k] !== 'string') chartPets[k] = 'all';
});
// Which chart is expanded to full width. Transient: it is a viewing state,
// not a preference, so a reload starts with the grid.
let bigChart = null;

// One colour per pet, stable by id; the unattributed bucket (recognised as
// nobody — the bulk of a box that has not downloaded enough faces yet) is
// grey. Null sorts before ids, so Unknown is always the first stack/line.
const PALETTE = [
  '#4e79a7',
  '#f28e2b',
  '#e15759',
  '#76b7b2',
  '#59a14f',
  '#edc948',
  '#b07aa1',
  '#ff9da7',
  '#9c755f',
  '#bab0ac',
];
const petColor = pid => (pid == null ? '#8a93a0' : PALETTE[(pid - 1) % PALETTE.length]);
const petName = (names, pid) => (pid == null ? 'Unknown' : names[pid] || `Pet ${pid}`);

let DATA = null;
let _resizeBound = false;

export async function loadStats() {
  const view = document.getElementById('statsView');
  if (!view) return;
  view.innerHTML = '<p class="sub">Loading stats…</p>';
  try {
    const q =
      '?days=' + days + (petFilter !== 'all' ? '&pet=' + encodeURIComponent(petFilter) : '');
    DATA = await api('stats' + q);
  } catch (e) {
    DATA = null;
    view.innerHTML = `<p class="sub">Stats unavailable: ${esc(e.message || e)}</p>`;
    return;
  }
  bindResize();
  render();
}

// ---- chart geometry (REAL PIXELS) ------------------------------------------

const ML = 52,
  MR = 14,
  MT = 14,
  MB = 30;
const H_NORMAL = 240,
  H_BIG = 340;

function niceMax(v) {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function xLabelStep(n) {
  return Math.max(1, Math.ceil(n / 8));
}

function yGrid(ymin, ymax, yFmt, w, h) {
  const pw = w - ML - MR,
    ph = h - MT - MB;
  let g = '';
  for (let t = 0; t <= 2; t++) {
    const v = ymin + ((ymax - ymin) / 2) * t;
    const y = MT + ph - (ph * (v - ymin)) / (ymax - ymin || 1);
    g += `<line class="grid" x1="${ML}" y1="${y.toFixed(1)}" x2="${w - MR}" y2="${y.toFixed(1)}"/>`;
    g += `<text x="${ML - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end">${esc(yFmt(v))}</text>`;
  }
  return g;
}

function xLabels(labels, w, h) {
  const n = labels.length,
    step = xLabelStep(n),
    pw = w - ML - MR;
  let g = '';
  labels.forEach((lab, i) => {
    if (i % step) return;
    const x = ML + (pw / n) * (i + 0.5);
    g += `<text x="${x.toFixed(1)}" y="${h - 9}" text-anchor="middle">${esc(lab)}</text>`;
  });
  return g;
}

function barChart(labels, stacks, yFmt, w, h) {
  const n = labels.length;
  if (!n) return '';
  const pw = w - ML - MR,
    ph = h - MT - MB;
  const totals = labels.map((_, i) => stacks.reduce((s, st) => s + (st.values[i] || 0), 0));
  const ymax = niceMax(Math.max(...totals, 1));
  const bw = (pw / n) * 0.68;
  let g = yGrid(0, ymax, yFmt, w, h);
  labels.forEach((lab, i) => {
    const x = ML + (pw / n) * i + (pw / n - bw) / 2;
    let yCur = MT + ph;
    stacks.forEach(st => {
      const v = st.values[i] || 0;
      if (!v) return;
      const hh = (ph * v) / ymax;
      yCur -= hh;
      g += `<rect x="${x.toFixed(1)}" y="${yCur.toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" fill="${st.color}" rx="2" data-tip="${esc(String(v))}" data-sub="${esc(st.name + ' · ' + lab)}"/>`;
    });
  });
  g += xLabels(labels, w, h);
  return `<svg class="stat-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
}

function lineChart(labels, lines, yFmt, w, h, tipFmt) {
  const n = labels.length;
  const vals = lines.flatMap(l => l.points).filter(v => v != null);
  if (!n || !vals.length) return null;
  const pw = w - ML - MR,
    ph = h - MT - MB;
  let ymin = Math.min(...vals),
    ymax = Math.max(...vals);
  if (ymax - ymin < 1e-9) {
    ymin -= 1;
    ymax += 1;
  } else {
    const pad = (ymax - ymin) * 0.12;
    ymin -= pad;
    ymax += pad;
  }
  // Weights and durations never go below zero; do not let the padding imply
  // a negative axis for a chart whose floor is physically zero.
  if (Math.min(...vals) >= 0 && ymin < 0) ymin = 0;
  const xAt = i => (n === 1 ? ML + pw / 2 : ML + (pw / (n - 1)) * i);
  const yAt = v => MT + ph - (ph * (v - ymin)) / (ymax - ymin);
  let g = yGrid(ymin, ymax, yFmt, w, h);
  lines.forEach(l => {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        g += `<polyline fill="none" stroke="${l.color}" stroke-width="2" points="${run.join(' ')}"/>`;
      }
      run = [];
    };
    l.points.forEach((v, i) => {
      if (v == null) {
        flush();
        return;
      }
      run.push(`${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
      // A transparent 7px stroke + pointer-events="all" makes the 3.4px dot
      // comfortable to hover without changing how it looks.
      g += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="3.4" fill="${l.color}" stroke="transparent" stroke-width="7" pointer-events="all" data-tip="${esc((tipFmt || yFmt)(v))}" data-sub="${esc(l.name + ' · ' + labels[i])}"/>`;
    });
    flush();
  });
  g += xLabels(labels, w, h);
  return `<svg class="stat-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
}

function legend(items) {
  if (items.length < 2) return '';
  return `<div class="stats-legend">${items
    .map(it => `<span><i class="dot" style="background:${it.color}"></i>${esc(it.name)}</span>`)
    .join('')}</div>`;
}

// ---- hover tooltip ----------------------------------------------------------

// A custom tooltip instead of the SVG <title>: the native one waits about a
// second, ignores the theme, and cannot show the series name AND the value on
// two lines. ONE div for the whole tab, positioned with fixed coordinates so
// no scroll math enters; hidden on mouseout, on repaint and on scroll (a
// fixed element would otherwise drift away from its point).
function hideTip() {
  const t = document.getElementById('statsTip');
  if (t) t.style.display = 'none';
}

function showTip(el) {
  const main = el.getAttribute('data-tip');
  if (!main) return;
  let t = document.getElementById('statsTip');
  if (!t) {
    t = document.createElement('div');
    t.id = 'statsTip';
    t.className = 'stats-tip';
    document.body.appendChild(t);
  }
  const sub = el.getAttribute('data-sub') || '';
  t.innerHTML = `<b>${esc(main)}</b>` + (sub ? `<span class="tip-sub">${esc(sub)}</span>` : '');
  t.style.display = 'block';
  const r = el.getBoundingClientRect();
  const tw = t.offsetWidth,
    th = t.offsetHeight;
  let x = r.left + r.width / 2 - tw / 2;
  let y = r.top - th - 8;
  const vw = (typeof window !== 'undefined' && window.innerWidth) || 1200;
  x = Math.max(6, Math.min(x, vw - tw - 6));
  if (y < 4) y = r.bottom + 8; // clipped at the top edge: flip below the point
  t.style.left = `${x}px`;
  t.style.top = `${y}px`;
}

// Document-level, so repainted charts need no re-binding. Bound at module
// load; the load-test stub's document swallows the listeners.
document.addEventListener('mouseover', ev => {
  const el = ev.target && ev.target.closest ? ev.target.closest('.stat-svg [data-tip]') : null;
  if (el) showTip(el);
});
document.addEventListener('mouseout', ev => {
  if (ev.target && ev.target.closest && ev.target.closest('.stat-svg')) hideTip();
});

// ---- data shaping ----------------------------------------------------------

const conv = grams => (unit === 'lb' ? grams / 453.59237 : grams / 1000);
const convFmt = v => (v == null ? '–' : conv(v).toFixed(unit === 'lb' ? 1 : 2));

function shape() {
  const series = (DATA && DATA.series) || [];
  if (!series.length) return null;
  let minD = Infinity,
    maxD = -Infinity;
  series.forEach(r => {
    minD = Math.min(minD, r.day);
    maxD = Math.max(maxD, r.day);
  });
  const dayList = [];
  for (let d = minD; d <= maxD; d++) dayList.push(d);
  const labels = dayList.map(d => {
    const row = series.find(r => r.day === d);
    return row ? row.label : '';
  });
  // A gap day has no row; its label is derived from the index so the axis
  // stays continuous (the server only labels days it actually saw).
  const byKey = new Map(series.map(r => [r.day + '|' + (r.pet_id == null ? 0 : r.pet_id), r]));
  const get = (d, pid, f) => {
    const r = byKey.get(d + '|' + (pid == null ? 0 : pid));
    return r ? r[f] : null;
  };
  const petIds = [...new Set(series.map(r => r.pet_id))].sort(
    (a, b) => (a == null ? -1 : a) - (b == null ? -1 : b),
  );
  const names = {};
  ((DATA && DATA.pets) || []).forEach(p => {
    names[p.id] = p.name;
  });
  return { dayList, labels, petIds, names, get, series };
}

// The pets ONE chart shows: 'all', the unattributed bucket ('0'), or one id.
function petIdsFor(s, key) {
  const f = chartPets[key] || 'all';
  if (f === 'all') return s.petIds;
  return s.petIds.filter(p => String(p == null ? 0 : p) === f);
}

function petOptions(sel) {
  const pets = (DATA && DATA.pets) || [];
  const opt = (v, lab) =>
    `<option value="${esc(v)}"${String(sel) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
  return (
    opt('all', 'All pets') + opt('0', 'Unknown') + pets.map(p => opt(String(p.id), p.name)).join('')
  );
}

// One chart's SVG (or empty state) at a measured pixel size.
function chartSvg(key, s, w, h) {
  if (!s) return '<div class="chart-empty">No data in this window.</div>';
  const pids = petIdsFor(s, key);
  if (key === 'weight') {
    const lines = pids
      .map(pid => ({
        name: petName(s.names, pid),
        color: petColor(pid),
        points: s.dayList.map(d => {
          const wt = s.get(d, pid, 'weight_last');
          return wt == null ? null : conv(wt);
        }),
      }))
      .filter(l => l.points.some(v => v != null));
    if (!lines.length) {
      return '<div class="chart-empty">No weight data yet — weights come from visit events the device reports.</div>';
    }
    return (
      lineChart(
        s.labels,
        lines,
        v => v.toFixed(1),
        w,
        h,
        v => v.toFixed(1) + ' ' + unit,
      ) + legend(lines.map(l => ({ name: l.name, color: l.color })))
    );
  }
  if (key === 'visits') {
    const stacks = pids.map(pid => ({
      name: petName(s.names, pid),
      color: petColor(pid),
      values: s.dayList.map(d => s.get(d, pid, 'visits') || 0),
    }));
    return (
      barChart(s.labels, stacks, v => String(Math.round(v)), w, h) +
      legend(stacks.map(st => ({ name: st.name, color: st.color })))
    );
  }
  if (key === 'duration') {
    const lines = pids
      .map(pid => ({
        name: petName(s.names, pid),
        color: petColor(pid),
        points: s.dayList.map(d => {
          const v = s.get(d, pid, 'visits') || 0,
            ms = s.get(d, pid, 'visit_ms') || 0;
          return v ? ms / v / 60000 : null;
        }),
      }))
      .filter(l => l.points.some(v => v != null));
    if (!lines.length) return '<div class="chart-empty">No visit durations in this window.</div>';
    return (
      lineChart(
        s.labels,
        lines,
        v => Math.round(v) + 'm',
        w,
        h,
        v => Math.round(v) + ' min',
      ) +
      '<div class="chart-empty" style="text-align:left;padding:6px 0 0">Average visit length per day — days without a visit are gaps, not zeros.</div>' +
      legend(lines.map(l => ({ name: l.name, color: l.color })))
    );
  }
  if (key === 'alerts') {
    const dayTotals = f =>
      s.dayList.map(d => pids.reduce((sum, pid) => sum + (s.get(d, pid, f) || 0), 0));
    const stacks = [
      { name: 'Health alerts', color: '#e15759', values: dayTotals('alerts') },
      { name: 'Faults', color: '#edc948', values: dayTotals('faults') },
    ];
    return (
      barChart(s.labels, stacks, v => String(Math.round(v)), w, h) +
      legend(stacks.map(st => ({ name: st.name, color: st.color })))
    );
  }
  if (key === 'cleanings') {
    const stacks = [
      {
        name: 'Cleanings',
        color: '#76b7b2',
        values: s.dayList.map(d =>
          pids.reduce((sum, pid) => sum + (s.get(d, pid, 'cleanings') || 0), 0),
        ),
      },
    ];
    return barChart(s.labels, stacks, v => String(Math.round(v)), w, h);
  }
  return '';
}

// ---- rendering -------------------------------------------------------------

function chartCard(key, title) {
  const big = bigChart === key ? ' big' : '';
  return `<div class="card stat-chart${big}" data-action="stats-chart-toggle" data-chart="${key}" title="Click to expand / collapse">
  <div class="stat-chart-head"><h3>${esc(title)}</h3>
  <select data-change="stats-chart-pet" data-chart="${key}" title="Show one pet in this chart">${petOptions(chartPets[key])}</select></div>
  <div class="chart-box" data-chart="${key}"></div></div>`;
}

// Paint every chart box at its CURRENT pixel width — called after render
// (the boxes exist only then), after an expand/collapse (one box changed
// size), after a per-chart pet change, and on window resize.
function paintCharts() {
  hideTip(); // the point under the cursor is about to be repainted
  const view = document.getElementById('statsView');
  if (!view || !DATA) return;
  const s = shape();
  view.querySelectorAll('.chart-box').forEach(box => {
    const card = box.closest('.stat-chart');
    const big = !!card && card.classList.contains('big');
    const w = Math.max(280, box.clientWidth || 640);
    const h = big ? H_BIG : H_NORMAL;
    box.innerHTML = chartSvg(box.dataset.chart, s, w, h);
  });
}

function toolbar() {
  const pets = (DATA && DATA.pets) || [];
  const opt = (v, lab, cur) =>
    `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
  return `<div class="stats-toolbar">
  <label class="sub">Window
    <select data-change="stats-days">${opt('7', '7 days', days)}${opt('30', '30 days', days)}${opt('90', '90 days', days)}${opt('365', '365 days', days)}</select>
  </label>
  <label class="sub">Pet
    <select data-change="stats-pet">${opt('all', 'All pets', petFilter)}${pets.map(p => opt(String(p.id), p.name, petFilter)).join('')}</select>
  </label>
  <label class="sub">Weight
    <select data-change="stats-unit">${opt('kg', 'kg', unit)}${opt('lb', 'lb', unit)}</select>
  </label>
  <button class="pill" data-action="stats-refresh" title="Recompute from the event history">Refresh</button>
  <span class="stats-chips">${CHART_DEFS.map(
    ([k, lab]) =>
      `<label class="chip"><input type="checkbox" data-change="stats-chart" data-chart="${k}"${charts[k] ? ' checked' : ''}> ${esc(lab)}</label>`,
  ).join('')}</span>
</div>`;
}

function totalsLine() {
  const t = (DATA && DATA.totals) || {};
  const ms = t.visit_ms || 0;
  const h = Math.floor(ms / 3600000),
    m = Math.round((ms % 3600000) / 60000);
  let w = '';
  if (t.weight_min != null && t.weight_max != null) {
    w = ` · weight ${convFmt(t.weight_min)}–${convFmt(t.weight_max)} ${unit}`;
  }
  return (
    `${t.visits || 0} visits · ${h}h ${m}m in box · ${t.alerts || 0} health alerts · ` +
    `${t.faults || 0} faults · ${t.cleanings || 0} cleanings · ${t.seen || 0} sightings${w}`
  );
}

function settingsPanel() {
  const st = (DATA && DATA.stored) || {};
  const ret = String(st.retention_days || '');
  const opt = (v, lab) =>
    `<option value="${esc(v)}"${ret === v ? ' selected' : ''}>${esc(lab)}</option>`;
  return `<div class="card stats-settings">
  <h3>Stats settings</h3>
  <p class="sub">Daily aggregates are stored server-side (one row per day and pet) so the storage
    limit below has something to limit. The raw event history the Timeline reads is never touched —
    pruning here only drops the derived stats.</p>
  <label class="sub">Stats storage limit
    <select data-change="stats-retention">
      ${opt('', 'Off — keep everything')}${opt('90', '90 days')}${opt('180', '180 days')}${opt('365', '365 days')}
    </select>
  </label>
  <p class="sub mut">Stored: ${st.rows || 0} day-row${st.rows === 1 ? '' : 's'}${ret ? ` · pruning beyond ${esc(ret)} days` : ''}</p>
</div>`;
}

function render() {
  const view = document.getElementById('statsView');
  if (!view || !DATA) return;
  let html = toolbar();
  html += `<p class="sub stats-totals">${esc(totalsLine())}</p>`;
  html += '<div class="stats-charts">';
  CHART_DEFS.forEach(([k, lab]) => {
    if (charts[k]) html += chartCard(k, lab);
  });
  html += '</div>';
  html += settingsPanel();
  view.innerHTML = html;
  paintCharts();
}

// Re-measure and repaint on resize (debounced), but only while the tab is
// actually visible — a hidden section measures 0 and would paint fallbacks.
function bindResize() {
  if (_resizeBound || typeof window === 'undefined' || !window.addEventListener) return;
  _resizeBound = true;
  let t = null;
  window.addEventListener('scroll', hideTip, true);
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const sec = document.getElementById('tab-stats');
      if (DATA && sec && !sec.classList.contains('hidden')) paintCharts();
    }, 250);
  });
}

// ---- controls ---------------------------------------------------------------

onAction('stats-refresh', () => loadStats());

onAction('stats-chart-toggle', (el, ev) => {
  // A click on the card's own controls (the per-chart pet select) must not
  // expand the chart.
  if (ev && ev.target && ev.target.closest && ev.target.closest('select,input,button,a,label'))
    return;
  const key = el.dataset.chart;
  bigChart = bigChart === key ? null : key;
  document
    .querySelectorAll('#statsView .stat-chart')
    .forEach(c => c.classList.toggle('big', c.dataset.chart === bigChart));
  paintCharts();
  const card = document.querySelector(`#statsView .stat-chart[data-chart="${key}"]`);
  if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// The Timeline's "weighed 2.72 kg" is a link into this tab: open Stats with
// this pet's weight chart expanded to full width. Clicking the nav button is
// how the tab loads — importing gotoTab would make nav.js and stats.js
// circular, and the button click is the same path a human takes.
export function openStatsWeight(petId) {
  chartPets.weight = petId === '' ? 'all' : String(petId);
  localStorage.setItem(PREF_CHART_PETS, JSON.stringify(chartPets));
  // An expanded chart that the toolbar has switched off would open nothing.
  charts.weight = true;
  localStorage.setItem(PREF_CHARTS, JSON.stringify(charts));
  bigChart = 'weight';
  const btn = document.querySelector('nav button[data-tab="stats"]');
  if (btn) btn.click();
}

onAction('stats-weight', el => openStatsWeight(el.dataset.pet || ''));

onChange('stats-days', el => {
  days = parseInt(el.value, 10) || 30;
  localStorage.setItem(PREF_DAYS, String(days));
  loadStats();
});

onChange('stats-pet', el => {
  petFilter = el.value;
  localStorage.setItem(PREF_PET, petFilter);
  loadStats();
});

onChange('stats-unit', el => {
  unit = el.value === 'lb' ? 'lb' : 'kg';
  localStorage.setItem(PREF_UNIT, unit);
  render(); // the totals line carries the unit too, not just the charts
});

onChange('stats-chart', el => {
  charts[el.dataset.chart] = !!el.checked;
  localStorage.setItem(PREF_CHARTS, JSON.stringify(charts));
  render();
});

onChange('stats-chart-pet', el => {
  chartPets[el.dataset.chart] = el.value;
  localStorage.setItem(PREF_CHART_PETS, JSON.stringify(chartPets));
  paintCharts();
});

onChange('stats-retention', async el => {
  try {
    const r = await api('settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stats_retention: el.value }),
    });
    toast(r.ok ? 'Saved · stats storage limit' : 'Error: ' + (r.error || 'failed'));
  } catch (e) {
    toast('Error: ' + (e.message || e));
  }
  loadStats();
});
