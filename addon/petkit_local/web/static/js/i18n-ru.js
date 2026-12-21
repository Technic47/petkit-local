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

  // --- Stats tab (Phase 1, module 1) ---
  'Loading stats…': 'Загрузка статистики…',
  'Stats unavailable': 'Статистика недоступна',
  Weight: 'Вес',
  'Visits / day': 'Посещения / день',
  'Visit duration': 'Длительность визитов',
  'Alerts & faults': 'Тревоги и сбои',
  'Cleanings / day': 'Уборки / день',
  Unknown: 'Неизвестно',
  Pet: 'Питомец',
  'No data in this window.': 'Нет данных за этот период.',
  'No weight data yet — weights come from visit events the device reports.':
    'Пока нет данных о весе — вес приходит из событий визитов, которые сообщает устройство.',
  'No visit durations in this window.': 'Нет данных о длительности визитов за этот период.',
  'Average visit length per day — days without a visit are gaps, not zeros.':
    'Средняя длительность визита по дням — дни без визита это пропуски, а не нули.',
  'Health alerts': 'Тревоги здоровья',
  Faults: 'Сбои',
  Cleanings: 'Уборки',
  min: 'мин',
  Window: 'Период',
  '7 days': '7 дней',
  '30 days': '30 дней',
  '90 days': '90 дней',
  '180 days': '180 дней',
  '365 days': '365 дней',
  'All pets': 'Все питомцы',
  'Recompute from the event history': 'Пересчитать из истории событий',
  h: 'ч',
  m: 'м',
  'in box': 'в лотке',
  weight: 'вес',
  'Stats settings': 'Настройки статистики',
  'Daily aggregates are stored server-side (one row per day and pet) so the storage limit below has something to limit. The raw event history the Timeline reads is never touched — pruning here only drops the derived stats.':
    'Дневные агрегаты хранятся на сервере (по строке на день и питомца), чтобы нижнему лимиту хранения было что лимитировать. Сырую историю событий, которую читает Timeline, это не касается — здесь удаляются только производные данные.',
  'Stats storage limit': 'Лимит хранения статистики',
  'Off — keep everything': 'Выкл — хранить всё',
  Stored: 'Сохранено',
  'pruning beyond {n} days': 'очистка старше {n} дней',
  'Click to expand / collapse': 'Клик — развернуть / свернуть',
  'Show one pet in this chart': 'Показать одного питомца на этом графике',
  'Saved · stats storage limit': 'Сохранено · лимит хранения статистики',
  Error: 'Ошибка',
  failed: 'не удалось',
};
