import { api, esc, toast } from './core.js';
import { onAction } from './delegate.js';
import { loadDevices, scheduleRefresh, scheduleDetail } from './devices.js';
import { t } from './i18n.js';

//: Controls are buttons (see controlRow in entities.js): a switch toggles in
//: place and turns green; number/time/select open this picker. It lives on
//: <body>, outside the panel body, so a WS repaint cannot eat a half-typed
//: value — which is what the old PENDING_EDITS map worked around for inline
//: inputs.
let PICKER = null;
function closePicker() {
  if (!PICKER) return;
  document.removeEventListener('click', PICKER.away, true);
  PICKER.remove();
  PICKER = null;
}
onAction('ctrl-toggle', el =>
  setEntity(
    Number(el.dataset.id),
    el.dataset.key,
    el.dataset.on === '1' ? 'OFF' : 'ON',
    null,
    el.dataset.kind,
  ),
);
onAction('ctrl-pick', el => {
  closePicker();
  const pop = document.createElement('div');
  pop.className = 'ctrl-pop';
  pop.dataset.id = el.dataset.id;
  pop.dataset.key = el.dataset.key;
  pop.dataset.component = el.dataset.component;
  if (el.dataset.kind) pop.dataset.kind = el.dataset.kind;
  if (el.dataset.component === 'select') {
    const opts = JSON.parse(el.dataset.options || '[]');
    pop.innerHTML = opts.length
      ? opts
          .map(
            o =>
              `<button class="ctrl-opt" data-action="ctrl-choose" data-val="${esc(o)}">${esc(t(o))}</button>`,
          )
          .join('')
      : `<span class="mut">${esc(t('No options'))}</span>`;
  } else if (el.dataset.component === 'time') {
    pop.innerHTML =
      `<input type="time" class="ctrl-in" step="60" value="${esc(el.dataset.value)}">` +
      `<button class="mini" data-action="ctrl-apply">${esc(t('OK'))}</button>`;
  } else {
    pop.innerHTML =
      `<input type="number" class="ctrl-in" value="${esc(el.dataset.value)}" min="${esc(el.dataset.min)}" max="${esc(el.dataset.max)}" step="${esc(el.dataset.step)}">` +
      `<button class="mini" data-action="ctrl-apply">${esc(t('OK'))}</button>`;
  }
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  pop.style.left =
    Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.top = r.bottom + window.scrollY + 6 + 'px';
  pop.away = ev => {
    const t = ev.target;
    if (!pop.contains(t) && !(t.closest && t.closest('[data-action="ctrl-pick"]'))) closePicker();
  };
  document.addEventListener('click', pop.away, true);
  PICKER = pop;
  const inp = pop.querySelector('input');
  if (inp) inp.focus();
});
onAction('ctrl-choose', el => {
  if (!PICKER) return;
  const { id, key, kind } = PICKER.dataset;
  setEntity(Number(id), key, el.dataset.val, null, kind);
  closePicker();
});
onAction('ctrl-apply', () => {
  if (!PICKER) return;
  const input = PICKER.querySelector('input');
  if (!input) return closePicker();
  const { id, key, kind, component } = PICKER.dataset;
  if (component === 'time') {
    // Sent verbatim. The server parses it, and it is the only place that
    // decides what a valid time is — the browser's picker is not the authority.
    if (!input.value) return toast(t('Pick a time first'));
  } else {
    const v = Number(input.value);
    const min = Number(input.min),
      max = Number(input.max);
    // Out of range is refused rather than clamped: a silently different number
    // is worse than being told no — and the server refuses it too, since the
    // panel is not the only way in.
    if (input.value === '' || Number.isNaN(v)) return toast(t('Enter a number'));
    if (input.min !== '' && input.max !== '' && (v < min || v > max))
      return toast(t('Must be between {min} and {max}', { min, max }));
  }
  setEntity(Number(id), key, input.value, null, kind);
  closePicker();
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') closePicker();
});

onAction('send-action', el =>
  sendAction(
    el,
    Number(el.dataset.id),
    el.dataset.key,
    el.dataset.destructive === '1',
    el.dataset.name,
  ),
);
async function sendAction(el, id, action, destructive, name) {
  if (destructive && !confirm(t('Send "{name}" to the device?', { name }))) return;
  post(id, { action }, r => {
    const msg = r.ok
      ? r.delivered === 'mqtt'
        ? t('Sent over MQTT')
        : t('Queued — delivers on next heartbeat (~10s)')
      : `${t('Error')}: ${r.error}`;
    // Found by walking up from the button that was pressed, not by a global id:
    // with a panel per device those ids would collide, and every device's
    // result would land in the first panel's slot.
    const card = el.closest('.card');
    const o = card && card.querySelector('.cmd-out');
    if (o) o.textContent = msg;
    toast(msg);
  });
}
async function setEntity(id, key, value, onAccepted, kind) {
  post(
    id,
    { entity: key, value },
    r => {
      if (r.ok && onAccepted) onAccepted();
      toast(
        r.ok
          ? r.delivered === 'mqtt'
            ? t('Updated (MQTT)')
            : r.delivered === 'local'
              ? t('Saved')
              : r.delivered === 'ble'
                ? t('Sent over Bluetooth')
                : t('Queued for heartbeat')
          : `${t('Error')}: ${r.error}`,
      );
    },
    kind,
  );
}
// A `button` entity, as opposed to a device ACTION (`send-action`). The two
// look identical on screen and are different things underneath: an action is
// looked up in `ALL_ACTIONS` and posted as `{action}`, while a button entity is
// one of the device's own entities and is posted as `{entity}` like every other
// control. A BLE accessory only has the second kind.
onAction('press-entity', el =>
  setEntity(Number(el.dataset.id), el.dataset.key, '', null, el.dataset.kind),
);
onAction('send-raw', el => sendRaw(el, Number(el.dataset.id)));
async function sendRaw(el, id) {
  const box = el.closest('details');
  const ta = box && box.querySelector('.cmd-raw');
  let b;
  try {
    b = JSON.parse(ta.value);
  } catch (e) {
    return toast(t('Invalid JSON'));
  }
  post(id, b, r =>
    toast(r.ok ? t('Sent via {via}', { via: r.delivered }) : `${t('Error')}: ${r.error}`),
  );
}
async function post(id, body, cb, kind) {
  // A BLE accessory has its own route: it is reachable only while its parent
  // is on MQTT, so there is no heartbeat queue to fall back to and the server
  // answers 409 rather than pretending to have queued something.
  const path = kind === 'ble' ? 'ble/' + id + '/command' : 'devices/' + id + '/command';
  const r = await api(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (cb) cb(r);
  if (kind === 'ble') {
    if (r && r.error) toast(`${t('Error')}: ${r.error}`);
    loadDevices();
    return;
  }
  // reflect optimistic changes + queue count
  scheduleRefresh();
  scheduleDetail(id);
}

export { setEntity };
