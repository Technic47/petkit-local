import { api } from './core.js';
import { onAction } from './delegate.js';
import { loadDevices } from './devices.js';
import { loadDeviceLogs } from './log.js';
import { loadCapture } from './capture.js';
import { loadPatchers } from './patchers.js';
import { loadSetup } from './setup.js';
import { loadProvision } from './provision.js';
import { loadTimeline } from './timeline.js';
import { loadPets } from './pets.js';

document.querySelectorAll('nav button').forEach(b =>
  b.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach(x => {
      x.classList.remove('on');
      x.setAttribute('aria-selected', 'false');
    });
    b.classList.add('on');
    b.setAttribute('aria-selected', 'true');
    ['devices', 'timeline', 'pets', 'provision', 'log', 'capture', 'patchers', 'setup'].forEach(t =>
      document.getElementById('tab-' + t).classList.toggle('hidden', t !== b.dataset.tab),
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
    if (b.dataset.tab === 'pets') loadPets();
  }),
);

function gotoTab(t) {
  if (tabHidden(t)) return;
  document.querySelector('nav button[data-tab="' + t + '"]').click();
}
onAction('goto-tab', el => gotoTab(el.dataset.tab));

//: Standalone client mode hides the server-side tabs (Provision, Capture,
//: Patchers) — a link to one of them from a visible card must not dead-end
//: into a panel with no way back to the bar, so goto-tab refuses them.
const SIMPLE_HIDDEN_TABS = ['provision', 'capture', 'patchers'];
function tabHidden(t) {
  return document.body.classList.contains('simple-mode') && SIMPLE_HIDDEN_TABS.includes(t);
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
