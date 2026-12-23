import { api } from './core.js';
import { onAction } from './delegate.js';
import { t } from './i18n.js';
import { loadDevices } from './devices.js';
import { loadDeviceLogs } from './log.js';
import { loadCapture } from './capture.js';
import { loadPatchers } from './patchers.js';
import { loadSetup } from './setup.js';
import { loadProvision } from './provision.js';
import { loadTimeline } from './timeline.js';
import { loadStats } from './stats.js';
import { loadPets } from './pets.js';

document.querySelectorAll('nav button').forEach(b =>
  b.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach(x => {
      x.classList.remove('on');
      x.setAttribute('aria-selected', 'false');
    });
    b.classList.add('on');
    b.setAttribute('aria-selected', 'true');
    [
      'devices',
      'timeline',
      'stats',
      'pets',
      'provision',
      'log',
      'capture',
      'patchers',
      'setup',
    ].forEach(tab =>
      document.getElementById('tab-' + tab).classList.toggle('hidden', tab !== b.dataset.tab),
    );
    // Devices needs an entry now: refreshes are skipped while the tab is
    // hidden, so coming back to it has to repaint rather than wait for a tick.
    if (b.dataset.tab === 'devices') loadDevices();
    if (b.dataset.tab === 'log') loadDeviceLogs();
    if (b.dataset.tab === 'capture') loadCapture();
    if (b.dataset.tab === 'patchers') loadPatchers();
    if (b.dataset.tab === 'setup') loadSetup();
    if (b.dataset.tab === 'provision') loadProvision();
    if (b.dataset.tab === 'timeline') loadTimeline();
    if (b.dataset.tab === 'stats') loadStats();
    if (b.dataset.tab === 'pets') loadPets();
  }),
);

function gotoTab(tab) {
  if (tabHidden(tab)) return;
  document.querySelector('nav button[data-tab="' + tab + '"]').click();
}
onAction('goto-tab', el => gotoTab(el.dataset.tab));

//: Standalone client mode hides the server-side tabs (Provision, Capture,
//: Patchers) — a link to one of them from a visible card must not dead-end
//: into a panel with no way back to the bar, so goto-tab refuses them.
const SIMPLE_HIDDEN_TABS = ['provision', 'capture', 'patchers'];
function tabHidden(tab) {
  return document.body.classList.contains('simple-mode') && SIMPLE_HIDDEN_TABS.includes(tab);
}

// The mode is a server setting (like Traffic capture: the same for every
// browser), applied as a body class; CSS does the hiding. Called at startup;
// setup.js flips the class itself from the POST answer, so the toggle takes
// effect without a reload.
export async function applyClientMode() {
  let on = false;
  try {
    const i = await api('info');
    on = !!(i && i.settings && i.settings.client_mode);
  } catch (_) {
    // no info yet: default to the full panel
  }
  document.body.classList.toggle('simple-mode', on);
}

//: Interface theme: System / Dark / Light. Stored per browser (localStorage —
//: a preference of this screen, not of the server, so it never rides the
//: settings API). 'system' means NO data-theme attribute: the CSS media query
//: then follows the OS live, and switching the OS theme repaints the panel
//: without a reload. The anti-flash script in index.html's head applies the
//: saved theme before the first paint.
const THEME_KEY = 'petkit-theme';
const THEME_LABELS = { system: '🌗 System', dark: '🌙 Dark', light: '☀️ Light' };
function savedTheme() {
  try {
    const key = localStorage.getItem(THEME_KEY);
    return THEME_LABELS[key] ? key : 'system';
  } catch (_) {
    return 'system';
  }
}
function applyTheme(mode) {
  const root = document.documentElement;
  if (root && root.dataset) {
    if (mode === 'dark' || mode === 'light') root.dataset.theme = mode;
    else delete root.dataset.theme;
  }
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = t(THEME_LABELS[mode] || THEME_LABELS.system);
}
applyTheme(savedTheme());

let themePop = null;
function closeThemePop() {
  if (!themePop) return;
  document.removeEventListener('click', themePop.away, true);
  themePop.remove();
  themePop = null;
}
onAction('theme-menu', el => {
  closeThemePop();
  const cur = savedTheme();
  const pop = document.createElement('div');
  pop.className = 'ctrl-pop';
  pop.innerHTML = Object.keys(THEME_LABELS)
    .map(
      m =>
        `<button class="ctrl-opt" data-action="theme-choose" data-theme="${m}">${t(THEME_LABELS[m])}${m === cur ? ' ✓' : ''}</button>`,
    )
    .join('');
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  pop.style.left =
    Math.max(
      8,
      Math.min(r.right + window.scrollX - pop.offsetWidth, window.innerWidth - pop.offsetWidth - 8),
    ) + 'px';
  pop.style.top = r.bottom + window.scrollY + 6 + 'px';
  pop.away = ev => {
    const tgt = ev.target;
    if (!pop.contains(tgt) && !(tgt.closest && tgt.closest('[data-action="theme-menu"]')))
      closeThemePop();
  };
  document.addEventListener('click', pop.away, true);
  themePop = pop;
});
onAction('theme-choose', el => {
  const mode = el.dataset.theme;
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch (_) {
    // private mode / storage full: the theme applies until reload, that is all
  }
  applyTheme(mode);
  closeThemePop();
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') closeThemePop();
});
