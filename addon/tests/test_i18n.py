"""The i18n core's pure logic under Node: the Russian plural rules, the
fallback-to-key chain and the lang switch. A plural rule off by one case
turns "5 визитов" into "5 визит" and no Python-side test would ever see it —
the strings live in JS, so the rules are tested where they run."""
import re
import subprocess
import textwrap
from pathlib import Path

JS_DIR = Path(__file__).resolve().parents[1] / "petkit_local" / "web" / "static" / "js"

HARNESS = textwrap.dedent(
    """
    globalThis.localStorage = { getItem: () => 'ru', setItem: () => {}, removeItem: () => {} };
    globalThis.document = { querySelectorAll: () => [], title: '' };
    // NO navigator stub: Node 21+ made it a read-only global (assignment
    // throws), and detect() never reaches it — the localStorage stub answers.
    const m = await import('__URL__');
    const F = {
      en: ['{n} visit', '{n} visits'],
      ru: ['{n} визит', '{n} визита', '{n} визитов'],
    };
    let ok = true;
    const fail = msg => { ok = false; console.log('FAIL: ' + msg); };
    // The standard Slavic rule: 1/21/101/121 -> one, 2-4/22-24 -> few,
    // everything else (0, 5-20, 11-14, 114) -> many.
    const ruCases = [
      [1, '1 визит'], [2, '2 визита'], [4, '4 визита'], [5, '5 визитов'],
      [11, '11 визитов'], [12, '12 визитов'], [14, '14 визитов'],
      [21, '21 визит'], [25, '25 визитов'], [0, '0 визитов'],
      [101, '101 визит'], [114, '114 визитов'], [121, '121 визит'],
    ];
    for (const [n, want] of ruCases) {
      const got = m.tPlural(n, F);
      if (got !== want) fail(`ru plural ${n}: ${got} != ${want}`);
    }
    if (m.t('Refresh') !== 'Обновить') fail('ru dictionary lookup');
    if (m.t('Missing key') !== 'Missing key') fail('fallback to the key');
    if (m.t('visits {n} of {m}', { n: 3, m: 5 }) !== 'visits 3 of 5') fail('params');
    m.setLang('en');
    if (m.t('Refresh') !== 'Refresh') fail('en must fall back to the key');
    if (m.tPlural(2, F) !== '2 visits') fail('en plural many');
    if (m.tPlural(1, F) !== '1 visit') fail('en plural one');
    console.log(ok ? 'I18N OK' : 'I18N FAIL');
    """
).replace("__URL__", (JS_DIR / "i18n.js").as_uri())


def test_i18n_rules(tmp_path):
    harness = tmp_path / "harness.mjs"
    harness.write_text(HARNESS)
    r = subprocess.run(["node", str(harness)], capture_output=True, text=True, timeout=60)
    assert "I18N OK" in r.stdout, (
        "the i18n core misbehaved:\n" f"{r.stdout.strip()[:1000]}\n{r.stderr.strip()[:1000]}"
    )


def test_server_label_tables_are_ru_covered():
    """Every human-readable label the server composes for the panel must have
    a Russian dictionary entry, or it silently renders English under a RU UI.
    PRODUCT names (DEVICE_NAMES) are the deliberate exception — commercial
    names are identical in both languages — and raw content keys used as
    debug-field labels stay technical, so neither is asserted here."""
    from petkit_local.events import codes, decode

    values = set(decode.TRIGGER.values()) | set(decode.TRIGGER_SHORT.values())
    values |= set(decode.RESULT.values()) | {decode.RESULT_KITTEN}
    values |= set(decode.ERR_TEXT.values())
    values |= set(codes.WORK_MODES.values()) | set(codes.FOUNTAIN_W7H_WORK_MODES.values())
    values |= set(codes.SAND_TYPES.values())
    values |= set(codes.FEED_SRC.values()) | set(codes.FEED_RESULT.values())
    for _members, table in codes.ERROR_FLAGS:
        values |= set(table.values())

    src = (JS_DIR / "i18n-ru.js").read_text(encoding="utf-8")
    keys = set()
    for m in re.finditer(
        r"^\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|([A-Za-z_$][\w$]*))\s*:", src, re.M
    ):
        keys.add(m.group(1) or m.group(2) or m.group(3))
    missing = sorted(v for v in values if v not in keys)
    assert not missing, f"server labels without a ru translation: {missing}"


def test_patcher_names_are_ru_covered():
    """Patcher names render through t() like every other server label; a new
    patcher without a ru entry would show its English name in a RU UI. The
    long descriptions degrade to English by the fallback contract instead —
    they change with the patchers, so pinning them here would only fight
    upstream edits."""
    from petkit_local.web.api.patchers import ALL_PATCHERS

    src = (JS_DIR / "i18n-ru.js").read_text(encoding="utf-8")
    keys = set()
    for m in re.finditer(
        r"^\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|([A-Za-z_$][\w$]*))\s*:", src, re.M
    ):
        keys.add(m.group(1) or m.group(2) or m.group(3))
    missing = sorted(p["name"] for p in ALL_PATCHERS.values() if p["name"] not in keys)
    assert not missing, f"patcher names without a ru translation: {missing}"