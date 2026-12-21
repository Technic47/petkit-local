// The Russian dictionary. Keys are the English source strings VERBATIM —
// that is the i18n.js fallback contract: rename an English string and its
// translation silently stops matching (the UI shows English), so when a key
// disappears from the UI, grep it here and remove it too.
//
// This file is the ONLY i18n artifact upstream merges ever conflict with,
// and even then only additively. Keep keys sorted by area, comments naming
// the area.
export const RU = {
  // --- nav (index.html, data-i18n) ---
  Devices: 'Устройства',
  Timeline: 'Хронология',
  Stats: 'Статистика',
  'AI / Pets': 'ИИ / Питомцы',
  Provision: 'Подключение',
  Log: 'Журнал',
  Capture: 'Захват',
  Patchers: 'Патчеры',
  Setup: 'Сервис',
  // --- Setup → Settings: the language row (Phase 0 pilot) ---
  Language: 'Язык',
  'Interface language — per browser, stored on this device only':
    'Язык интерфейса — только для этого браузера',
  // --- strings the i18n tests exercise (real UI strings too) ---
  Refresh: 'Обновить',
};
