import { esc } from './core.js';
import { fmtEntityValue } from './format.js';
import { help } from './help.js';
import { t } from './i18n.js';

//: Device ids whose State card is showing every entity rather than just the
//: sensors. Not persisted: it is a "let me check something" mode, and coming
//: back later to a wall of 67 rows is not what anyone meant by it.
const SHOW_ALL = new Set();

// The State table, and — behind the toggle — the whole entity list. These were
// two tables: "State" and a collapsed "All Home Assistant entities" that was a
// strict superset of it, re-listing every sensor plus every control, button and
// event. One table with a switch says the same thing without the duplication.
function entityTable(d, sensors) {
  const all = SHOW_ALL.has(d.id);
  const rows = all ? d.entities || [] : sensors;
  return `<table class="stbl"><tbody>${rows
    .map(
      e => `<tr><td>${esc(t(e.name))}</td>
      <td>${fmtEntityValue(e)}</td>
      <td class="mut">${all ? `${esc(e.component)}<br>` : ''}<code>${esc(e.value_path || e.key)}</code></td></tr>`,
    )
    .join('')}</tbody></table>`;
}

// Both are Beta in PetKit's own app, and pH has a hardware prerequisite that is
// invisible from here — without the right litter the toggle is on and nothing
// is ever measured, which looks like a bug rather than a missing consumable.
//: Per-control explanations, keyed by entity key, rendered as a `?` beside the
//: label by `controlRow`. These used to be one paragraph sitting UNDER both
//: switches it described, with its bold words ("Yowling", "Urine pH") not even
//: matching the labels above it ("Yowling Detection", "Urine pH Detection") —
//: so the reader had to work out which sentence went with which toggle.
//:
//: Only add an entry where the label genuinely is not enough. A `?` on every
//: row is the same wall of text with extra clicks.
const ENTITY_HELP = {
  yowling_detection:
    "Listens for meowing while a cat is in the box and records when it heard some. PetKit frames repeated yowling as a possible sign of discomfort — it is a health signal, not a novelty. Beta in PetKit's app.",
  ph_detection:
    "Reads the colour of PetKit's own pH-indicator litter from the camera. With ordinary litter it measures nothing at all. Beta in PetKit's app.",
  vomit_detection:
    'Watches for vomiting. A detection result carries a `vomit_info` list, which stays empty while this is off.',
};

// Seconds since midnight -> HH:MM:SS, or '' for anything that is not a time of
// day. Empty rather than 00:00:00 on purpose: none of these settings is seeded,
// so before the device reports one there is no hour to show, and a zero would
// read as midnight.
function secondsToClock(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n >= 86400) return '';
  const p = x => String(Math.floor(x)).padStart(2, '0');
  return `${p(n / 3600)}:${p((n / 60) % 60)}:${p(n % 60)}`;
}

//: Controls are BUTTONS now, not switches and not inline inputs: a switch
//: toggles in place and turns green (on) or neutral (off); a number, time or
//: select opens a small picker — the choices, or a field to type into. The
//: picker is built in commands.js and lives on <body>, outside the panel body,
//: so a WS repaint cannot eat a half-typed value (which is what the old
//: PENDING_EDITS map worked around for inline inputs).
function controlRow(id, e, kind) {
  const k = kind ? ` data-kind="${esc(kind)}"` : '';
  const nm = esc(t(e.name));
  const h = ENTITY_HELP[e.key] ? help(t(ENTITY_HELP[e.key])) : '';
  const cell = btn => `<span class="ctrl-cell">${btn}${h}</span>`;
  if (e.component === 'switch') {
    const on = e.value === 1 || e.value === true || e.value === '1';
    return cell(
      `<button class="ctrl-btn${on ? ' on' : ''}" data-action="ctrl-toggle" data-id="${esc(id)}" data-key="${esc(e.key)}" data-on="${on ? 1 : 0}"${k}>${nm}</button>`,
    );
  }
  if (e.component === 'number') {
    // The range is SHOWN, not just enforced by the picker: a bare spinner
    // gives no clue what the maximum is. It rides along on the button; the
    // picker reads it back.
    const range =
      e.min != null && e.max != null
        ? ` (${esc(e.min)}–${esc(e.max)}${e.unit ? ' ' + esc(t(e.unit)) : ''})`
        : e.unit
          ? ` (${esc(t(e.unit))})`
          : '';
    return cell(
      `<button class="ctrl-btn" data-action="ctrl-pick" data-component="number" data-id="${esc(id)}" data-key="${esc(e.key)}" data-value="${esc(e.value ?? '')}" data-min="${esc(e.min ?? '')}" data-max="${esc(e.max ?? '')}" data-step="${esc(e.step ?? '')}"${k}>${nm}: ${esc(e.value ?? '—')}${range ? `<span class="mut">${range}</span>` : ''}</button>`,
    );
  }
  if (e.component === 'time') {
    // The device stores seconds since midnight; the button shows a clock. Same
    // conversion Home Assistant gets from ha/discovery.py::_time_value_template,
    // and the payload sent back is the same HH:MM:SS string an HA time entity
    // publishes — so both paths land on ha/commands.py::_coerce_time.
    const clock = secondsToClock(e.value);
    return cell(
      `<button class="ctrl-btn" data-action="ctrl-pick" data-component="time" data-id="${esc(id)}" data-key="${esc(e.key)}" data-value="${esc(clock)}"${k}>${nm}: ${esc(clock || '—')}</button>`,
    );
  }
  // select — device value maps to an option via option_values, or by bare
  // index when an entity declares none (ha/discovery.py::_select_value_template
  // does the same fallback server-side: `option_values or range(len(options))`).
  const values =
    e.option_values && e.option_values.length
      ? e.option_values
      : (e.options || []).map((_, idx) => idx);
  const sel = values.findIndex(v => String(v) === String(e.value));
  const cur = sel >= 0 ? (e.options || [])[sel] : null;
  return cell(
    `<button class="ctrl-btn" data-action="ctrl-pick" data-component="select" data-id="${esc(id)}" data-key="${esc(e.key)}" data-value="${esc(e.value ?? '')}" data-options="${esc(JSON.stringify(e.options || []))}"${k}>${nm}: ${esc(cur == null ? '—' : t(cur))}</button>`,
  );
}

export { SHOW_ALL, entityTable, controlRow };
