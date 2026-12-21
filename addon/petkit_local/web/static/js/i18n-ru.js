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

  // --- Timeline tab (Phase 1, module 2) ---
  All: 'Все',
  Sightings: 'Обнаружения',
  Toileting: 'Туалет',
  Feeding: 'Кормление',
  Drinking: 'Питьё',
  Cleaning: 'Уборка',
  'Health Alert': 'Тревоги',
  'All devices': 'Все устройства',
  'Filter by pet': 'Фильтр по питомцу',
  'Debug info': 'Отладка',
  'No activity on this day.': 'За этот день нет событий.',
  'Show what the device actually reported': 'Показать, что на самом деле сообщило устройство',
  'Loading…': 'Загрузка…',
  // kind pills (KIND_TAG values are the keys)
  Toilet: 'Туалет',
  Appeared: 'Появился',
  Motion: 'Движение',
  Alert: 'Сбой',
  System: 'Система',
  // visit-card facts
  spent: 'в лотке',
  s: 'с',
  weighed: 'вес',
  'Open weight in Stats': 'Открыть вес в статистике',
  'toilet visit': 'визит в туалет',
  // Debug-info panel (meta labels go through t() at the map site)
  'Event id': 'ID события',
  Code: 'Код',
  Kind: 'Тип',
  Transport: 'Транспорт',
  Device: 'Устройство',
  Received: 'Получено',
  Episode: 'Эпизод',
  'Parent episode': 'Родительский эпизод',
  'Dedup key': 'Ключ дедупликации',
  'Reported pet id': 'ID питомца от устройства',
  'Match score': 'Оценка совпадения',
  Means: 'Означает',
  Firmware: 'Прошивка',
  'This code is in no table yet — it will read as a bare "Event N".':
    'Этого кода ещё нет ни в одной таблице — он будет отображаться как «Event N».',
  'What this code means': 'Что означает этот код',
  'Decoded payload': 'Расшифрованные данные',
  'Event record': 'Запись события',
  'Raw content JSON': 'Исходный JSON content',
  'Raw state snapshot': 'Исходный снимок state',
  'The device sent no content.': 'Устройство не прислало данных.',

  // --- Devices tab (Phase 1, module 3) + shared relTime/copyText + entity help ---
  offline: 'не в сети',
  'via HTTP': 'по HTTP',
  'Cannot load devices': 'Не удалось загрузить устройства',
  'No devices connected yet': 'Устройства ещё не подключены',
  'Provision a PetKit device over Bluetooth, or point its <code>apiServers</code> URL at this app.<br>Open the <a data-action="goto-tab" data-tab="provision">Provision</a> tab to start.':
    'Подключите устройство PetKit по Bluetooth или укажите его URL <code>apiServers</code> на это приложение.<br>Откройте вкладку <a data-action="goto-tab" data-tab="provision">Подключение</a>, чтобы начать.',
  Copied: 'Скопировано',
  'Asked the relay for a reading': 'Попросили ретранслятор снять показания',
  'never reported': 'не отчитывалось',
  'relayed by': 'через',
  'no parent': 'нет родителя',
  'Bluetooth address': 'Bluetooth-адрес',
  'Relayed by': 'Ретранслирует',
  Serial: 'Серийный номер',
  'Last reading': 'Последние данные',
  never: 'никогда',
  'Poll interval': 'Интервал опроса',
  'Scan type': 'Тип сканирования',
  'The scan type for this model is a guess.': 'Тип сканирования для этой модели — предположение.',
  'Nobody has captured what a real {type} pairing carries, so <code>{scan}</code> is borrowed from its product line. If this accessory never reports, that number is the first thing to change — unpair and pair again with a different <b>Scan type</b> under Advanced, and please say which value worked.':
    'Никто не снимал, что несёт реальное сопряжение {type}, поэтому <code>{scan}</code> заимствован из линейки продукта. Если этот аксессуар никогда не отчитывается, это число меняют первым — расспрячьте и сопрягите заново с другим <b>Типом сканирования</b> в Расширенно, и напишите, какое значение сработало.',
  Actions: 'Действия',
  'Read now is about the relay rather than the accessory: it speaks only when its parent is told to open a Bluetooth session, and otherwise that happens on a timer up to the poll interval away. The rest are the accessory’s own — a filter reset carries no settings and is the one write that works before it has ever reported.':
    '«Считать сейчас» относится к ретранслятору, а не к аксессуару: он отзывается, только когда родителю дают открыть Bluetooth-сессию, иначе — по таймеру, раз в интервал опроса. Остальное — кнопки самого аксессуара: сброс фильтра не передаёт настроек и это единственная запись, которая работает, даже если аксессуар ещё ничего не сообщил.',
  'Read now': 'Считать сейчас',
  State: 'Состояние',
  'Raw parsed state JSON': 'Исходный JSON разобранного state',
  'Nothing reported yet. An accessory only speaks when its parent is asked to open a Bluetooth session to it.':
    'Пока ничего не сообщалось. Аксессуар отзывается, только когда его родителя просят открыть к нему Bluetooth-сессию.',
  Controls: 'Управление',
  'Settings travel as one block, so a change needs a reading first — before the accessory has reported, a write is refused rather than guessed at.':
    'Настройки передаются одним блоком, поэтому изменение требует свежих показаний — пока аксессуар не отчитался, запись отклоняется, а не подставляется наугад.',
  queued: 'в очереди',
  'No mugshots cached on the device yet. It re-reads them at boot and about once an hour; a reboot forces it.':
    'На устройстве пока нет кэша фото. Оно перечитывает их при загрузке и примерно раз в час; перезагрузка заставляет сделать это сразу.',
  ' — yours, so the device is matching against your mugshots.':
    ' — ваши, устройство сопоставляет с вашими фото.',
  Saved: 'Сохранено',
  'Paired — the device picks it up on its next poll':
    'Сопряжено — устройство подхватит при следующем опросе',
  'Asking PetKit…': 'Спрашиваем PetKit…',
  'Nothing new to import': 'Новых для импорта нет',
  skipped: 'пропущено',
  'Delete {name}?\n\nThis removes the device from the registry and all its Home Assistant entities. Events and media are kept.':
    'Удалить {name}?\n\nЭто удалит устройство из реестра и все его сущности Home Assistant. События и медиа сохранятся.',
  'Device removed': 'Устройство удалено',
  'No scheduled feeds.': 'Запланированных кормлений нет.',
  Delete: 'Удалить',
  'Pick a date and time': 'Выберите дату и время',
  'Feed scheduled': 'Кормление запланировано',
  Removed: 'Удалено',
  'No custom sounds uploaded.': 'Пользовательские звуки не загружены.',
  'Sound {n}': 'Звук {n}',
  Play: 'Играть',
  Select: 'Выбрать',
  Uploaded: 'Загружено',
  Playing: 'Играет',
  Selected: 'Выбрано',
  'Delete this sound?': 'Удалить этот звук?',
  Deleted: 'Удалено',
  'Unpair the {name}?\n\nIts Home Assistant entities stay until you delete the device there.':
    'Расспрячь {name}?\n\nЕго сущности Home Assistant останутся, пока вы не удалите устройство там.',
  Unpaired: 'Расспряжено',
  'Sent to the device': 'Отправлено устройству',
  'Saved — applies on its next check-in': 'Сохранено — применится при следующем подключении',
  'Import from PetKit': 'Импортировать из PetKit',
  'Asks PetKit which accessories this device owns, and copies each one’s Bluetooth address and pairing secret across. The secret exists nowhere else — it cannot be worked out here — so this is the one way to get it without reading it off the accessory. Nothing is sent to PetKit until you press this.':
    'Спрашивает PetKit, какие аксессуары принадлежат этому устройству, и переносит Bluetooth-адрес и секрет сопряжения каждого. Секрета больше нигде нет — узнать его здесь нельзя, — поэтому это единственный способ получить его, не считывая с аксессуара. Пока вы не нажмёте, в PetKit ничего не отправляется.',
  'Device info': 'Информация об устройстве',
  'Last heartbeat': 'Последний heartbeat',
  'Last state': 'Последнее состояние',
  'Queued cmds': 'Команд в очереди',
  "This device type ({type}) isn't recognized, so no Home Assistant entities are defined for it. It still connects, appears here, and its traffic is logged — you can send raw commands below.":
    'Этот тип устройства ({type}) не распознан, поэтому сущности Home Assistant для него не определены. Он всё равно подключается, появляется здесь, и его трафик логируется — сырые команды можно отправить ниже.',
  'Live view': 'Видео',
  'This device has a live MQTT session, so a command reaches it immediately.':
    'У этого устройства живая MQTT-сессия, поэтому команда доходит сразу.',
  "This device is not on MQTT, so a command waits in a queue until its next HTTP heartbeat — about 10 seconds. Nothing is lost, it just isn't instant.":
    'Этого устройства нет в MQTT, поэтому команда ждёт в очереди до следующего HTTP heartbeat — около 10 секунд. Ничего не теряется, просто не мгновенно.',
  'What this device is reporting right now. "Show every entity" adds the controls, buttons and event entities too — the full list Home Assistant has, so you can check the two agree.':
    'Что устройство сообщает прямо сейчас. «Показать все сущности» добавит также элементы управления, кнопки и событийные сущности — полный список, который есть у Home Assistant, чтобы сверить, что всё сходится.',
  'Show every entity ({n})': 'Показать все сущности ({n})',
  'Media Capabilities': 'Возможности медиа',
  "Turns the upload off at the source: the device stops sending that media type at all, so there is nothing to prune and no bandwidth spent. Takes effect on the device's next STS poll.":
    'Выключает загрузку у источника: устройство перестаёт отправлять этот тип медиа совсем, поэтому чистить нечего и трафик не тратится. Вступает в силу при следующем STS-опросе устройства.',
  Timezone: 'Часовой пояс',
  'The device has no clock of its own: it is given an offset once, over Bluetooth, and burns it into its video watermarks. Setting one here pushes it to a device that is already paired, so a box provisioned before this field existed can be corrected without re-provisioning. The device reports back to one decimal, so 5.75 reads as 5.8.':
    'У устройства нет своих часов: смещение задаётся один раз по Bluetooth и вшивается в водяные знаки видео. Установка здесь отправляет его на уже сопряжённое устройство, так что лоток, настроенный до появления этого поля, можно исправить без повторного подключения. Устройство сообщает с точностью до одного знака, поэтому 5.75 отображается как 5.8.',
  Effective: 'Действует',
  ', from': ', из',
  'this override': 'переопределения',
  'what the device reported': 'показаний устройства',
  "this server's clock": 'часы сервера',
  'device said': 'устройство сообщило',
  'Offset from UTC': 'Смещение от UTC',
  auto: 'авто',
  Set: 'Задать',
  'Debug log collection': 'Сбор отладочных логов',
  'Lets the device upload its own devRun.log here instead of to PetKit. Needs the cacert patcher, since the upload is HTTPS to our self-signed bucket. The device decides when to send one — a reboot is the usual trigger.':
    'Позволяет устройству загружать свой devRun.log сюда, а не в PetKit. Нужен патчер cacert, так как загрузка идёт по HTTPS на наше self-signed хранилище. Устройство само решает, когда отправить — обычно это перезагрузка.',
  'The firmware’s own view of what it was doing, in the <a data-action="goto-tab" data-tab="log">Log</a> tab.':
    'Собственное представление прошивки о том, что она делала, на вкладке <a data-action="goto-tab" data-tab="log">Журнал</a>.',
  'Cannot collect right now:': 'Сейчас собрать нельзя:',
  'Collect debug logs': 'Собирать отладочные логи',
  'BLE accessories': 'BLE-аксессуары',
  'The device never goes looking for accessories: it asks us for a list of Bluetooth addresses and scans for exactly those, and no firmware can report a new one back. Pairing normally happens in PetKit’s app, so with the app gone it has to be entered here.':
    'Устройство само не ищет аксессуары: оно просит у нас список Bluetooth-адресов и сканирует ровно их, и никакая прошивка не может сообщить о новом. Сопряжение обычно происходит в приложении PetKit, поэтому без приложения его нужно ввести здесь.',
  'A Pura Air spray or an EverSweet fountain has no network of its own — this device relays for it over Bluetooth.':
    'A Pura Air spray или фонтан EverSweet не имеют собственной сети — это устройство ретранслирует её по Bluetooth.',
  unpair: 'расспрячь',
  'Nothing paired.': 'Ничего не сопряжено.',
  'Pair an accessory': 'Сопрячь аксессуар',
  'You need two things off the accessory: its <b>Bluetooth address</b> and its <b>pairing secret</b>. Both come from the accessory itself or from PetKit’s app — there is no way to work them out here, and the accessory will refuse the connection without the right secret.':
    'С аксессуара нужно два значения: его <b>Bluetooth-адрес</b> и <b>секрет сопряжения</b>. Оба берутся у самого аксессуара или из приложения PetKit — узнать их здесь невозможно, и аксессуар отклонит соединение без правильного секрета.',
  Accessory: 'Аксессуар',
  'Bluetooth address (MAC)': 'Bluetooth-адрес (MAC)',
  'Pairing secret': 'Секрет сопряжения',
  'Eight bytes, written into the accessory once and kept there until a factory reset. PetKit’s cloud generates it the first time the app sets the fountain up, and the accessory then refuses any session that presents a different one — so a fountain that has already been through PetKit’s app needs THAT secret, not a new one. A factory-fresh accessory has none and accepts eight zero bytes, which is what a reset gets you back to.':
    'Восемь байт, записанные в аксессуар один раз и хранящиеся до сброса до заводских. Облако PetKit генерирует их, когда приложение впервые настраивает фонтан, и затем аксессуар отклоняет любую сессию с другим секретом — поэтому фонтану, прошедшему через приложение PetKit, нужен ИМЕННО тот секрет, а не новый. У нетронутого аксессуара секрета нет, и он принимает восемь нулевых байт — к этому возвращает сброс.',
  'from the accessory': 'с аксессуара',
  'Name it (optional)': 'Название (необязательно)',
  'serial or a label': 'серийный номер или метка',
  Advanced: 'Расширенно',
  Identifier: 'Идентификатор',
  'A number this app uses to refer to the accessory; it becomes its Home Assistant device id. The relay only ever reports back by Bluetooth address, so this one is ours to pick. Leave it blank unless you want to reuse the id PetKit’s app gave it.':
    'Номер, которым это приложение ссылается на аксессуар; он становится id устройства Home Assistant. Ретранслятор сообщает об аксессуаре только по Bluetooth-адресу, так что этот номер выбираем мы. Оставьте пустым, если не хотите переиспользовать id, который дало ему приложение PetKit.',
  'chosen for you': 'подберётся автоматически',
  'Poll interval (s)': 'Интервал опроса (с)',
  'How often the relay opens a Bluetooth session to read the accessory.':
    'Как часто ретранслятор открывает Bluetooth-сессию, чтобы считать данные аксессуара.',
  'The number the relay is told to scan for. 14 is the only value anybody has read off a real pairing, and that was a W5 — the other fountains reuse it because they are the same Bluetooth family, which is a guess. If one of them never reports, this is the field to try another number in. Leave blank to use the default, and please say which value worked.':
    'Номер, который ретранслятору дают сканировать. 14 — единственное значение, которое кто-то считывал с реального сопряжения, и то с W5 — остальные фонтаны используют его, потому что это тот же семейство Bluetooth, — это догадка. Если один из них никогда не отчитывается, попробуйте в этом поле другое число. Оставьте пустым для значения по умолчанию и напишите, какое сработало.',
  default: 'по умолчанию',
  'Pair accessory': 'Сопрячь аксессуар',
  'Camera & media': 'Камера и медиа',
  'Live view comes from this app’s own go2rtc, which reads the device and republishes it as RTSP. It only pulls from the device while somebody is watching. Recordings arrive whether or not any of this is set up.':
    'Прямое видео идёт из собственного go2rtc этого приложения, который читает устройство и перепубликует его как RTSP. Он тянет с устройства только пока кто-то смотрит. Записи приходят независимо от того, настроено ли это.',
  'Recorded clips and snapshots are in the <a data-action="goto-tab" data-tab="timeline">Timeline</a> and in Home Assistant’s media browser.':
    'Записанные клипы и снимки — в <a data-action="goto-tab" data-tab="timeline">Хронологии</a> и в медио-браузере Home Assistant.',
  'Live view — give this one to Home Assistant': 'Прямое видео — этот адрес отдайте Home Assistant',
  'Add it as a Generic Camera. Do NOT use the device’s own address below for that: Home Assistant opens a stream with PyAV, and the device’s FLV segfaults libav and restarts the whole of HA. go2rtc stands between the two.':
    'Добавьте как Generic Camera. НЕ используйте для этого адрес устройства ниже: Home Assistant открывает поток через PyAV, и FLV устройства роняет libav и перезапускает весь HA. go2rtc стоит между ними.',
  Copy: 'Копировать',
  'Straight from the device (VLC, ffmpeg — not Home Assistant)':
    'Напрямую с устройства (VLC, ffmpeg — не Home Assistant)',
  'No live stream. The device is only checked for one every few minutes, and it answers with a stream once <b>Local Camera Streaming</b> is applied on the <a data-action="goto-tab" data-tab="patchers">Patchers</a> tab':
    'Нет прямого видео. Устройство проверяют на него каждые несколько минут, и оно отвечает потоком, когда на вкладке <a data-action="goto-tab" data-tab="patchers">Патчеры</a> применён <b>Local Camera Streaming</b>',
  ' — and it has not reported an IP yet either.': ' — и IP-адрес оно пока не сообщало.',
  'Last clip': 'Последний клип',
  Entities: 'Сущности',
  'Not shown above': 'Не показаны выше',
  'These entities are published to Home Assistant but this panel has no card for them, which means <code>ENTITY_SECTION</code> in <code>devices.js</code> is missing an entry. Please report it.':
    'Эти сущности публикуются в Home Assistant, но в этой панели нет для них карточки — значит, в <code>ENTITY_SECTION</code> внутри <code>devices.js</code> не хватает записи. Пожалуйста, сообщите об этом.',
  'Schedule a Feed': 'Запланировать кормление',
  Add: 'Добавить',
  'Date, time, portions hopper 1, portions hopper 2.':
    'Дата, время, порции бункера 1, порции бункера 2.',
  'Custom Sounds': 'Пользовательские звуки',
  'Upload sound': 'Загрузить звук',
  'Diagnostics & raw payloads': 'Диагностика и сырые данные',
  'Last HTTP state_report': 'Последний HTTP state_report',
  'none yet': 'пока нет',
  'Last MQTT property.post': 'Последний MQTT property.post',
  'MQTT connection': 'Подключение MQTT',
  'no MQTT connect seen — device is on HTTP heartbeat':
    'MQTT-подключений не видно — устройство работает через HTTP',
  'Remove device': 'Удалить устройство',
  'Permanently delete this device from the registry and remove all its Home Assistant entities. Events and media are kept.':
    'Безвозвратно удалить это устройство из реестра и удалить все его сущности Home Assistant. События и медиа сохранятся.',
  'Delete device': 'Удалить устройство',
  'Advanced: send raw command': 'Расширенно: отправить сырую команду',
  'Publishes VERBATIM — nothing is added. The firmware dispatches on <code>method</code>, so an envelope without one does nothing at all. Sent over MQTT if the device has a session, else queued for its heartbeat.':
    'Отправляет ДОСЛОВНО — ничего не добавляется. Прошивка маршрутизирует по <code>method</code>, поэтому конверт без него не сделает ничего. Отправляется по MQTT, если у устройства есть сессия, иначе встаёт в очередь к heartbeat.',
  'Send raw': 'Отправить',
  'Examples — click one to load it:': 'Примеры — нажмите, чтобы подставить:',
  "Listens for meowing while a cat is in the box and records when it heard some. PetKit frames repeated yowling as a possible sign of discomfort — it is a health signal, not a novelty. Beta in PetKit's app.":
    'Слушает мяуканье, пока кот в лотке, и записывает, когда слышит его. PetKit трактует повторное мяуканье как возможный признак дискомфорта — это сигнал здоровья, а не новинка. Бета в приложении PetKit.',
  "Reads the colour of PetKit's own pH-indicator litter from the camera. With ordinary litter it measures nothing at all. Beta in PetKit's app.":
    'Считывает по камере цвет собственного наполнителя PetKit с pH-индикатором. С обычным наполнителем не измеряет ничего. Бета в приложении PetKit.',
  'Watches for vomiting. A detection result carries a `vomit_info` list, which stays empty while this is off.':
    'Следит за рвотой. Результат обнаружения несёт список `vomit_info`, который пуст, пока это выключено.',
  'just now': 'только что',
  'Could not copy — select it by hand': 'Не удалось скопировать — выделите вручную',

  // --- Schedules block + Controls picker / action toasts (Phase 1, module 3 cont.) ---
  'Invalid JSON — not sent': 'Неверный JSON — не отправлено',
  'Not set — nothing here restricts the device. Add a period to change that.':
    'Не задано — здесь ничего не ограничивает устройство. Добавьте период, чтобы изменить это.',
  Sun: 'Вс',
  Mon: 'Пн',
  Tue: 'Вт',
  Wed: 'Ср',
  Thu: 'Чт',
  Fri: 'Пт',
  Sat: 'Сб',
  'All day': 'Весь день',
  'next day': 'след. день',
  'Pick times': 'Выбрать время',
  'Remove this period': 'Удалить этот период',
  'Add period': 'Добавить период',
  'Add entry': 'Добавить запись',
  Enabled: 'Включено',
  'Remove this entry': 'Удалить эту запись',
  'Add days': 'Добавить дни',
  'No meals set — the feeder dispenses only when you press Feed.':
    'Кормления не заданы — кормушка выдаёт корм только когда вы сами нажмёте кормление.',
  'Remove these days': 'Удалить эти дни',
  'Hopper 1': 'Бункер 1',
  Portions: 'Порции',
  'Hopper 2': 'Бункер 2',
  'Remove this meal': 'Удалить это кормление',
  'No meals on these days.': 'В эти дни кормлений нет.',
  'Add meal': 'Добавить кормление',
  'Scheduled cleaning': 'Плановая уборка',
  'Periodic deodorizing': 'Периодический деодорант',
  Other: 'Прочее',
  type: 'тип',
  'Remove this time': 'Удалить это время',
  'No times set.': 'Время не задано.',
  'Add time': 'Добавить время',
  Save: 'Сохранить',
  Discard: 'Отменить',
  Schedules: 'Расписания',
  'The device runs these on its own clock — this app answers when it asks. Times are local, and nothing is set for you: a schedule you have not filled in is empty, and the device is simply not restricted. A period that ends before it starts runs through midnight, which is normal and is how PetKit’s own app writes quiet hours.':
    'Устройство выполняет это по своим часам — приложение отвечает, когда устройство спрашивает. Время локальное, и ничего не задано за вас: незаполненное расписание пусто, и устройство просто не ограничено. Период, который заканчивается раньше начала, проходит через полночь — это нормально, так приложение PetKit записывает тихие часы.',
  'Those two are a single time of day. The periods below are RANGES — a start and an end — which is why they look different.':
    'Это два отдельных момента времени. Периоды ниже — это ДИАПАЗОНЫ — начало и конец — поэтому они выглядят иначе.',
  'Raw JSON': 'Сырой JSON',
  'What the device is actually served. Also the only way to edit a shape the editor above does not know — nothing here rewrites a field it does not understand.':
    'Что на самом деле отдаётся устройству. Также единственный способ изменить формат, который не знает редактор выше — здесь ничего не перезаписывает поле, которое не понимает.',
  'Saved — sent to the device': 'Сохранено — отправлено устройству',
  'Saved — the device picks it up on its next poll':
    'Сохранено — устройство подхватит при следующем опросе',
  'Save failed': 'Не удалось сохранить',
  'No options': 'Нет вариантов',
  OK: 'ОК',
  'Pick a time first': 'Сначала выберите время',
  'Enter a number': 'Введите число',
  'Must be between {min} and {max}': 'Должно быть между {min} и {max}',
  'Send "{name}" to the device?': 'Отправить «{name}» на устройство?',
  'Sent over MQTT': 'Отправлено по MQTT',
  'Queued — delivers on next heartbeat (~10s)':
    'В очереди — доставится на следующем heartbeat (~10 с)',
  'Updated (MQTT)': 'Обновлено (MQTT)',
  'Sent over Bluetooth': 'Отправлено по Bluetooth',
  'Queued for heartbeat': 'В очереди до heartbeat',
  'Invalid JSON': 'Неверный JSON',
  'Sent via {via}': 'Отправлено через {via}',
};
