// The panel's i18n core.
//
// KEYS ARE THE ENGLISH SOURCE STRINGS. `t('Refresh')` looks 'Refresh' up in
// the active dictionary and falls back to the key itself — so English needs
// no dictionary at all, and a missing translation degrades to English instead
// of showing a key on screen. The Russian dictionary (i18n-ru.js) is a pure
// ADDITION to the codebase: upstream merges never conflict with it, and a
// renamed English string upstream silently falls back to English (grep the
// old key and fix the dictionary — the failure mode is visible, not silent).
//
// Language is a per-browser preference (localStorage, like the theme), NOT a
// server setting: it changes how text renders and nothing about the server.
// The switcher lives in Setup → Settings; every JS-rendered string goes
// through t(), static markup (the nav) through data-i18n attributes.
import { RU } from './i18n-ru.js';

const DICTS = { ru: RU };
const LANG_KEY = 'petkit-lang';

function detect() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch (e) {
    // Storage can throw in privacy modes — the navigator guess below covers it.
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  return nav.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

let lang = detect();

export function getLang() {
  return lang;
}

export function setLang(l) {
  lang = l === 'ru' ? 'ru' : 'en';
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch (e) {
    // Same as above: the choice lasts until the tab closes instead of forever.
  }
}

export function t(key, params) {
  let s = lang === 'ru' && DICTS.ru[key] != null ? DICTS.ru[key] : key;
  if (params) {
    s = String(s).replace(/\{(\w+)\}/g, (m, name) =>
      params[name] != null ? String(params[name]) : m,
    );
  }
  return s;
}

// Russian has three plural forms, English two. Call sites carry the forms
// INLINE — a count string is self-contained and needs no dictionary entry:
//   tPlural(n, { en: ['{n} visit', '{n} visits'],
//                ru: ['{n} визит', '{n} визита', '{n} визитов'] })
// The rule is the standard Slavic one: 1/21/101 → "one", 2-4/22-24 → "few",
// everything else (incl. 11-14, 0) → "many".
function ruForm(n) {
  if (n % 10 === 1 && n % 100 !== 11) return 0;
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) return 1;
  return 2;
}

export function tPlural(n, forms) {
  const set = forms[lang] || forms.en;
  const idx = lang === 'ru' ? ruForm(n) : n === 1 ? 0 : Math.min(1, set.length - 1);
  return String(set[idx]).replace(/\{n\}/g, String(n));
}

// Static markup (index.html's nav buttons) carries data-i18n="English text";
// everything rendered by JS calls t() directly. Applied on import, so a page
// load translates the shell as soon as the module graph is up — the brief
// English flash is the price of not shipping the dictionaries inline.
export function applyI18n(root) {
  // `typeof document` guard: core.js imports this module, and a few test
  // harnesses load it under node before any DOM stub exists. Referencing a
  // bare `document` there throws before the null-check below can run.
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || !scope.querySelectorAll) return;
  scope.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  // data-i18n-html for strings whose value carries markup (<code>, <b>):
  // textContent would show the tags literally. Dictionary values are trusted
  // (written in this repo, not user input), same contract as t() params.
  scope.querySelectorAll('[data-i18n-html]').forEach(el => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  scope.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
}

applyI18n();
