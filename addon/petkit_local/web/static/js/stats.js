// The Stats tab: per-day, per-pet charts over the event history.
//
// Everything the charts show is derived server-side from the SAME session
// grouping the Timeline renders (web/api/stats.py), so a chart can never
// disagree with the day view about what a visit was or who it belonged to.
// The client only shapes the series and draws them — no chart library, the
// SVGs below are ~100 lines of string building.
//
// Display preferences (window, pet, unit, which charts) are per-browser, like
// the theme: localStorage, no server round-trip. The ONE server-side setting
// (the stats storage limit) lives in the settings panel under the charts —
// hidden in Standalone client mode, where a client should not be tuning the
// server's storage.
import { api, esc, toast } from './core.js';
import { onAction, onChange } from './delegate.js';

const PREF_DAYS = 'statsDays',
  PREF_CHARTS = 'statsCharts',
  PREF_PET = 'statsPet',
  PREF_UNIT = 'statsUnit';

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
  render();
}

// ---- chart geometry --------------------------------------------------------

const W = 720,
  H = 230,
  ML = 46,
  MR = 10,
  MT = 12,
  MB = 26;
const PW = W - ML - MR,
  PH = H - MT - MB;

function niceMax(v) {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function xLabelStep(n) {
  return Math.max(1, Math.ceil(n / 8));
}

function yGrid(ymin, ymax, yFmt) {
  let g = '';
  for (let t = 0; t <= 2; t++) {
    const v = ymin + ((ymax - ymin) / 2) * t;
    const y = MT + PH - (PH * (v - ymin)) / (ymax - ymin || 1);
    g += `<line class="grid" x1="${ML}" y1="${y.toFixed(1)}" x2="${W - MR}" y2="${y.toFixed(1)}"/>`;
    g += `<text x="${ML - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${esc(yFmt(v))}</text>`;
  }
  return g;
}

function xLabels(labels) {
  const n = labels.length,
    step = xLabelStep(n);
  let g = '';
  labels.forEach((lab, i) => {
    if (i % step) return;
    const x = ML + (PW / n) * (i + 0.5);
    g += `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(lab)}</text>`;
  });
  return g;
}

function barChart(labels, stacks, yFmt) {
  const n = labels.length;
  if (!n) return '';
  const totals = labels.map((_, i) => stacks.reduce((s, st) => s + (st.values[i] || 0), 0));
  const ymax = niceMax(Math.max(...totals, 1));
  const bw = (PW / n) * 0.68;
  let g = yGrid(0, ymax, yFmt);
  labels.forEach((lab, i) => {
    const x = ML + (PW / n) * i + (PW / n - bw) / 2;
    let yCur = MT + PH;
    stacks.forEach(st => {
      const v = st.values[i] || 0;
      if (!v) return;
      const h = (PH * v) / ymax;
      yCur -= h;
      g +=
        `<rect x="${x.toFixed(1)}" y="${yCur.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${st.color}" rx="1">` +
        `<title>${esc(lab)} · ${esc(st.name)}: ${v}</title></rect>`;
    });
  });
  g += xLabels(labels);
  return `<svg class="stat-svg" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}

function lineChart(labels, lines, yFmt) {
  const n = labels.length;
  const vals = lines.flatMap(l => l.points).filter(v => v != null);
  if (!n || !vals.length) return null;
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
  const xAt = i => (n === 1 ? ML + PW / 2 : ML + (PW / (n - 1)) * i);
  const yAt = v => MT + PH - (PH * (v - ymin)) / (ymax - ymin);
  let g = yGrid(ymin, ymax, yFmt);
  lines.forEach(l => {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        g += `<polyline fill="none" stroke="${l.color}" stroke-width="1.8" points="${run.join(' ')}"/>`;
      }
      run = [];
    };
    l.points.forEach((v, i) => {
      if (v == null) {
        flush();
        return;
      }
      run.push(`${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
      g +=
        `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="2.6" fill="${l.color}">` +
        `<title>${esc(labels[i])} · ${esc(l.name)}: ${esc(yFmt(v))}</title></circle>`;
    });
    flush();
  });
  g += xLabels(labels);
  return `<svg class="stat-svg" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}

function legend(items) {
  if (items.length < 2) return '';
  return `<div class="stats-legend">${items
    .map(it => `<span><i class="dot" style="background:${it.color}"></i>${esc(it.name)}</span>`)
    .join('')}</div>`;
}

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

function chartHtml(key, title, s) {
  const box = `<div class="card stat-chart"><h3>${esc(title)}</h3><div class="chart-box" data-chart="${key}">`;
  let inner = '';
  if (!s) {
    inner = '<div class="chart-empty">No data in this window.</div>';
  } else if (key === 'weight') {
    const lines = s.petIds
      .map(pid => ({
        name: petName(s.names, pid),
        color: petColor(pid),
        points: s.dayList.map(d => {
          const w = s.get(d, pid, 'weight_last');
          return w == null ? null : conv(w);
        }),
      }))
      .filter(l => l.points.some(v => v != null));
    const svg = lines.length ? lineChart(s.labels, lines, v => v.toFixed(1)) : null;
    inner = svg
      ? svg + legend(lines.map(l => ({ name: l.name, color: l.color })))
      : '<div class="chart-empty">No weight data yet — weights come from visit events the device reports.</div>';
  } else if (key === 'visits') {
    const stacks = s.petIds.map(pid => ({
      name: petName(s.names, pid),
      color: petColor(pid),
      values: s.dayList.map(d => s.get(d, pid, 'visits') || 0),
    }));
    inner =
      barChart(s.labels, stacks, v => String(Math.round(v))) +
      legend(stacks.map(st => ({ name: st.name, color: st.color })));
  } else if (key === 'duration') {
    const lines = s.petIds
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
    const svg = lines.length ? lineChart(s.labels, lines, v => Math.round(v) + 'm') : null;
    inner = svg
      ? svg +
        '<div class="chart-empty sub" style="text-align:left">Average visit length per day — days without a visit are gaps, not zeros.</div>' +
        legend(lines.map(l => ({ name: l.name, color: l.color })))
      : '<div class="chart-empty">No visit durations in this window.</div>';
  } else if (key === 'alerts') {
    const dayTotals = f =>
      s.dayList.map(d => s.petIds.reduce((sum, pid) => sum + (s.get(d, pid, f) || 0), 0));
    const stacks = [
      { name: 'Health alerts', color: '#e15759', values: dayTotals('alerts') },
      { name: 'Faults', color: '#edc948', values: dayTotals('faults') },
    ];
    inner =
      barChart(s.labels, stacks, v => String(Math.round(v))) +
      legend(stacks.map(st => ({ name: st.name, color: st.color })));
  } else if (key === 'cleanings') {
    const stacks = [
      {
        name: 'Cleanings',
        color: '#76b7b2',
        values: s.dayList.map(d =>
          s.petIds.reduce((sum, pid) => sum + (s.get(d, pid, 'cleanings') || 0), 0),
        ),
      },
    ];
    inner = barChart(s.labels, stacks, v => String(Math.round(v)));
  }
  return box + inner + '</div></div>';
}

// ---- rendering -------------------------------------------------------------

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
  const s = shape();
  let html = toolbar();
  html += `<p class="sub stats-totals">${esc(totalsLine())}</p>`;
  html += '<div class="stats-charts">';
  CHART_DEFS.forEach(([k, lab]) => {
    if (charts[k]) html += chartHtml(k, lab, s);
  });
  html += '</div>';
  html += settingsPanel();
  view.innerHTML = html;
}

// ---- controls ---------------------------------------------------------------

onAction('stats-refresh', () => loadStats());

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
  render(); // display-only: no refetch needed
});

onChange('stats-chart', el => {
  charts[el.dataset.chart] = !!el.checked;
  localStorage.setItem(PREF_CHARTS, JSON.stringify(charts));
  render();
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
