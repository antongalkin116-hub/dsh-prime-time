/* Сгенерировано build.mjs из src/*.cjs. Не редактируйте вручную. */
window.__ModuleLoader__.load({
  id: "dsh-prime-time",
  factory(require) {
    'use strict';
    const __factories = Object.create(null);
    const __cache = Object.create(null);
    function __define(id, factory) {
      __factories[id] = factory;
    }
    function __load(id) {
      if (__cache[id]) return __cache[id].exports;
      const module = { exports: {} };
      __cache[id] = module;
      const localRequire = (specifier) => {
        if (specifier.startsWith('./')) return __load(specifier.slice(2));
        return require(specifier);
      };
      if (!__factories[id]) throw new Error('prime-time: неизвестный модуль ' + id);
      __factories[id](localRequire, module, module.exports);
      return module.exports;
    }

    __define("holidays.cjs", function (require, module, exports) {
'use strict';

/**
 * Официальные нерабочие праздничные дни КНР на 2026 и 2027 годы.
 *
 * Источник — только официальные уведомления Канцелярии Госсовета КНР
 * (中国政府网, www.gov.cn):
 *
 * 2026: 国办发明电〔2025〕7号 от 04.11.2025
 *       https://www.gov.cn/zhengce/content/202511/content_7047090.htm
 * 2027: 国办发明电〔2026〕10号 от 05.11.2026
 *       https://www.gov.cn/zhengce/content/202611/content_7085101.htm
 *
 * Обе публикации получены и сверены 18.12.2026.
 *
 * В HOLIDAY_RANGES перечислены все даты, которые уведомление называет
 * выходными («放假» / «放假调休»). Выходные дни внутри диапазонов тоже
 * присутствуют в списке; на ответ это не влияет, потому что суббота и
 * воскресенье и без того всегда off-peak.
 *
 * ADJUSTED_WORKING_WEEKENDS — субботы и воскресенья, которые уведомление
 * объявляет рабочими («上班»). По условию задачи peak бывает только с
 * понедельника по пятницу, поэтому эти даты намеренно НЕ считаются буднями.
 * Список хранится для сверки и тестов.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const OFFICIAL_NOTICES = Object.freeze({
  2026: Object.freeze({
    titleZh: '国务院办公厅关于2026年部分节假日安排的通知',
    number: '国办发明电〔2025〕7号',
    published: '2025-11-04',
    url: 'https://www.gov.cn/zhengce/content/202511/content_7047090.htm',
    accessed: '2026-12-18',
  }),
  2027: Object.freeze({
    titleZh: '国务院办公厅关于2027年部分节假日安排的通知',
    number: '国办发明电〔2026〕10号',
    published: '2026-11-05',
    url: 'https://www.gov.cn/zhengce/content/202611/content_7085101.htm',
    accessed: '2026-12-18',
  }),
});

const HOLIDAY_RANGES = Object.freeze([
  // 2026, пункты 1–7 уведомления 国办发明电〔2025〕7号.
  Object.freeze({ year: 2026, nameZh: '元旦', nameRu: 'Новый год', from: '2026-01-01', to: '2026-01-03' }),
  Object.freeze({ year: 2026, nameZh: '春节', nameRu: 'Праздник весны', from: '2026-02-15', to: '2026-02-23' }),
  Object.freeze({ year: 2026, nameZh: '清明节', nameRu: 'Цинмин', from: '2026-04-04', to: '2026-04-06' }),
  Object.freeze({ year: 2026, nameZh: '劳动节', nameRu: 'День труда', from: '2026-05-01', to: '2026-05-05' }),
  Object.freeze({ year: 2026, nameZh: '端午节', nameRu: 'Дуаньу', from: '2026-06-19', to: '2026-06-21' }),
  Object.freeze({ year: 2026, nameZh: '中秋节', nameRu: 'Праздник середины осени', from: '2026-09-25', to: '2026-09-27' }),
  Object.freeze({ year: 2026, nameZh: '国庆节', nameRu: 'Национальный день КНР', from: '2026-10-01', to: '2026-10-07' }),

  // 2027, пункты 1–7 уведомления 国办发明电〔2026〕10号.
  Object.freeze({ year: 2027, nameZh: '元旦', nameRu: 'Новый год', from: '2027-01-01', to: '2027-01-03' }),
  Object.freeze({ year: 2027, nameZh: '春节', nameRu: 'Праздник весны', from: '2027-02-05', to: '2027-02-13' }),
  Object.freeze({ year: 2027, nameZh: '清明节', nameRu: 'Цинмин', from: '2027-04-03', to: '2027-04-05' }),
  Object.freeze({ year: 2027, nameZh: '劳动节', nameRu: 'День труда', from: '2027-05-01', to: '2027-05-05' }),
  Object.freeze({ year: 2027, nameZh: '端午节', nameRu: 'Дуаньу', from: '2027-06-09', to: '2027-06-09' }),
  Object.freeze({ year: 2027, nameZh: '中秋节', nameRu: 'Праздник середины осени', from: '2027-09-15', to: '2027-09-15' }),
  Object.freeze({ year: 2027, nameZh: '国庆节', nameRu: 'Национальный день КНР', from: '2027-10-01', to: '2027-10-07' }),
]);

/**
 * Субботы и воскресенья, объявленные в уведомлениях рабочими днями (переносы).
 * Они перечислены только для сверки: peak по условию бывает лишь пн–пт.
 */
const ADJUSTED_WORKING_WEEKENDS = Object.freeze([
  // 2026
  '2026-01-04', '2026-02-14', '2026-02-28', '2026-05-09', '2026-09-20', '2026-10-10',
  // 2027
  '2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09',
]);

function pad2(value) {
  return String(value).padStart(2, '0');
}

function parseKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) throw new Error(`Некорректная дата праздника: ${key}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function keyFromUtcMs(ms) {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function expandRange(range) {
  const from = parseKey(range.from);
  const to = parseKey(range.to);
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  if (end < start) throw new Error(`Пустой диапазон праздника: ${range.from}..${range.to}`);
  const dates = [];
  for (let cursor = start; cursor <= end; cursor += DAY_MS) dates.push(keyFromUtcMs(cursor));
  return dates;
}

const entries = [];
for (const range of HOLIDAY_RANGES) {
  for (const date of expandRange(range)) {
    entries.push(Object.freeze({ date, year: range.year, nameZh: range.nameZh, nameRu: range.nameRu }));
  }
}
entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

const byDate = {};
for (const entry of entries) {
  if (Object.prototype.hasOwnProperty.call(byDate, entry.date)) {
    throw new Error(`Дата праздника задвоена: ${entry.date}`);
  }
  byDate[entry.date] = entry;
}

/** Отсортированный список дат «ГГГГ-ММ-ДД» (все выходные из уведомлений 2026–2027). */
const HOLIDAY_DATES = Object.freeze(entries.map((entry) => entry.date));

/** Справочник дата → { date, year, nameZh, nameRu }. */
const HOLIDAYS_BY_DATE = Object.freeze(byDate);

/** Годы, для которых в зашитом официальном календаре есть праздничные даты. */
const CALENDAR_YEARS = Object.freeze(
  Array.from(new Set(HOLIDAY_RANGES.map((range) => range.year))).sort((a, b) => a - b),
);
const CALENDAR_FIRST_YEAR = CALENDAR_YEARS[0];
const CALENDAR_THROUGH = CALENDAR_YEARS[CALENDAR_YEARS.length - 1];

module.exports = {
  OFFICIAL_NOTICES,
  HOLIDAY_RANGES,
  ADJUSTED_WORKING_WEEKENDS,
  HOLIDAY_DATES,
  HOLIDAYS_BY_DATE,
  CALENDAR_YEARS,
  CALENDAR_FIRST_YEAR,
  CALENDAR_THROUGH,
};
    });

    __define("schedule.cjs", function (require, module, exports) {
'use strict';

/**
 * Чистое расписание «прайм-тайма» DeepSeek.
 *
 * Тарифное правило (v1.2, ТЗ от 18.12.2026):
 *   peak — по будням пн–пт, кроме государственных праздников КНР:
 *          ровно [01:00, 04:00) и [06:00, 10:00) UTC;
 *   всё остальное — off-peak (скидка 50 % от цены peak).
 *
 * Праздники КНР определяются по китайской календарной дате (UTC+8).
 * Будни и окна — по UTC. Внутри тарифных окон 01:00–10:00 UTC китайская дата
 * совпадает с UTC-датой, но праздничная дата всё равно считается отдельно,
 * через UTC+8, чтобы это было явно и не зависело от пояса пользователя.
 *
 * Отображение (шкала суток, «сейчас», подпись пояса, обратный отсчёт) —
 * в локальном времени компьютера/браузера. Функция getZone вычисляет
 * локальные поля через системные Date-аксессоры (или через явно переданный
 * IANA-пояс для тестов). Смещение берётся на конкретное мгновение, поэтому
 * летнее время и получасовые пояса учитываются автоматически.
 *
 * Версия 1.2: локальные «настенные» часы переводятся в UTC с явным различением
 * несуществующего времени (дыры при переводе часов вперёд) и повторяющегося
 * времени (при переводе часов назад).
 */

const {
  HOLIDAY_DATES,
  HOLIDAYS_BY_DATE,
  CALENDAR_FIRST_YEAR,
  CALENDAR_THROUGH,
} = require('./holidays.cjs');

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const CHINA_OFFSET_MINUTES = 8 * 60;

/** Окна peak в минутах от UTC-полуночи; левая граница входит, правая — нет. */
const PEAK_WINDOWS_UTC = Object.freeze([
  Object.freeze({ from: 1 * 60, to: 4 * 60 }),
  Object.freeze({ from: 6 * 60, to: 10 * 60 }),
]);

/** Часы UTC, когда зона меняется в будний не-праздничный день. */
const BOUNDARY_HOURS_UTC = Object.freeze([1, 4, 6, 10]);
const MAX_SCAN_DAYS = 10000;
const MINUS = '\u2212';

/**
 * Точки опроса смещения для перевода локальных часов в UTC: ±36 часов от
 * «настенной» даты с шагом 12 часов. Современные смещения лежат в пределах
 * UTC−12…UTC+14, поэтому любая пара смещений «до/после» перехода около
 * запрошенного времени попадает в выборку.
 */
const WALL_OFFSET_SAMPLE_HOURS = Object.freeze([-36, -24, -12, 0, 12, 24, 36]);

const zoneFormatters = new Map();

function pad2(value) {
  return String(value).padStart(2, '0');
}

function readInstantMs(date) {
  if (date === null || typeof date !== 'object' || typeof date.getTime !== 'function') {
    throw new TypeError('Ожидается объект Date (мгновение времени).');
  }
  const ms = date.getTime();
  if (!Number.isFinite(ms)) throw new RangeError('Передана некорректная дата (Invalid Date).');
  return ms;
}

/**
 * Строка смещения для подписи: UTC+3, UTC+5:30, UTC−5, UTC−4, UTC+0.
 * Для отрицательных смещений используется типографский минус U+2212.
 */
function formatUtcOffset(offsetMinutes) {
  if (!Number.isFinite(offsetMinutes)) throw new TypeError('Смещение пояса должно быть числом минут.');
  const rounded = Math.round(offsetMinutes);
  const sign = rounded < 0 ? MINUS : '+';
  const abs = Math.abs(rounded);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `UTC${sign}${hours}${minutes === 0 ? '' : `:${pad2(minutes)}`}`;
}

function buildParts(ms, offsetMinutes, timeZone) {
  const shifted = new Date(ms + offsetMinutes * MINUTE_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const millisecond = shifted.getUTCMilliseconds();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
    /** 0 — воскресенье, 1 — понедельник, …, 6 — суббота. */
    weekday: shifted.getUTCDay(),
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    minutesSinceMidnight: hour * 60 + minute + second / 60 + millisecond / 60000,
    offsetMinutes,
    offsetLabel: formatUtcOffset(offsetMinutes),
    timeZone,
  };
}

/** UTC-поля абсолютного мгновения. */
function getUtcParts(date) {
  return buildParts(readInstantMs(date), 0, 'UTC');
}

/** Китайские календарные поля (UTC+8, без летнего времени). */
function getChinaParts(date) {
  return buildParts(readInstantMs(date), CHINA_OFFSET_MINUTES, 'Asia/Shanghai');
}

function getSystemTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

function getZoneFormatter(timeZone) {
  let formatter = zoneFormatters.get(timeZone);
  if (formatter === undefined) {
    // Конструктор сам проверит IANA-имя и бросит RangeError для неизвестного.
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    zoneFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * Локальные поля мгновения.
 *
 * Без второго аргумента используются системные Date-аксессоры браузера/ОС:
 * они уже учитывают текущее смещение, летнее время и получасовые пояса.
 * Явный IANA-пояс (`'America/New_York'`, `'Asia/Kolkata'`, …) нужен для
 * тестов и серверных расчётов и даёт тот же результат через Intl.
 */
function getLocalParts(date, timeZone = undefined) {
  const ms = readInstantMs(date);
  if (timeZone === undefined || timeZone === null) {
    // Нормализуем −0 (UTC в системном поясе) к обычному нулю.
    const offsetMinutes = -date.getTimezoneOffset() || 0;
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();
    const minute = date.getMinutes();
    const second = date.getSeconds();
    const millisecond = date.getMilliseconds();
    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      millisecond,
      weekday: date.getDay(),
      dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
      minutesSinceMidnight: hour * 60 + minute + second / 60 + millisecond / 60000,
      offsetMinutes,
      offsetLabel: formatUtcOffset(offsetMinutes),
      timeZone: getSystemTimeZone(),
    };
  }
  if (typeof timeZone !== 'string' || timeZone.trim() === '') {
    throw new RangeError('Часовой пояс должен быть непустым IANA-именем.');
  }
  const formatter = getZoneFormatter(timeZone);
  const values = {};
  for (const part of formatter.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }
  const year = Number(values.year);
  const month = Number(values.month);
  const day = Number(values.day);
  const hour = Number(values.hour) % 24;
  const minute = Number(values.minute);
  const second = Number(values.second);
  const millisecond = ((ms % 1000) + 1000) % 1000;
  const asIfUtc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const offsetMinutes = Math.round((asIfUtc - ms) / MINUTE_MS);
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    minutesSinceMidnight: hour * 60 + minute + second / 60 + millisecond / 60000,
    offsetMinutes,
    offsetLabel: formatUtcOffset(offsetMinutes),
    timeZone,
  };
}

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year, month) {
  const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[month - 1];
}

/** Проверка реальной григорианской даты вида «ГГГГ-ММ-ДД». */
function isValidDateKey(key) {
  if (typeof key !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

function validateHolidayKey(key) {
  if (typeof key !== 'string') {
    throw new TypeError(`Ключ праздника должен быть строкой «ГГГГ-ММ-ДД», получено: ${typeof key}.`);
  }
  if (!isValidDateKey(key)) {
    throw new RangeError(`Некорректная или несуществующая дата праздника: «${key}». Ожидается реальная дата «ГГГГ-ММ-ДД».`);
  }
  return key;
}

/**
 * Нормализует любой поддерживаемый вход к валидированному Set дат.
 *
 * Членство определяется ТОЛЬКО наличием ключа: значения Map/объекта (true,
 * false, undefined, строка, объект) не влияют на то, считается ли дата
 * праздником. Массив, Set, Map и обычный объект (включая null-прототип)
 * поддерживаются; дубликаты схлопываются; ключи проверяются на формат
 * «ГГГГ-ММ-ДД» и реальность даты. Битый ключ — RangeError, неверный тип
 * контейнера или ключа — TypeError.
 */
function normalizeHolidays(holidays) {
  if (holidays === null || holidays === undefined) {
    throw new TypeError('Список праздников должен быть массивом, Set, Map или объектом дат.');
  }
  const result = new Set();
  const add = (key) => {
    result.add(validateHolidayKey(key));
  };
  if (holidays instanceof Map) {
    for (const key of holidays.keys()) add(key);
    return result;
  }
  if (holidays instanceof Set) {
    for (const key of holidays) add(key);
    return result;
  }
  if (Array.isArray(holidays)) {
    for (const key of holidays) add(key);
    return result;
  }
  const prototype = typeof holidays === 'object' ? Object.getPrototypeOf(holidays) : undefined;
  if (typeof holidays === 'object' && (prototype === Object.prototype || prototype === null)) {
    for (const key of Object.keys(holidays)) add(key);
    return result;
  }
  throw new TypeError('Список праздников должен быть массивом, Set, Map или обычным объектом дат.');
}

const DEFAULT_HOLIDAY_SET = normalizeHolidays(HOLIDAY_DATES);

function resolveHolidaySet(holidays) {
  return holidays === HOLIDAY_DATES ? DEFAULT_HOLIDAY_SET : normalizeHolidays(holidays);
}

function isWithinPeakWindow(utcMinutesSinceMidnight) {
  return PEAK_WINDOWS_UTC.some((window) => utcMinutesSinceMidnight >= window.from && utcMinutesSinceMidnight < window.to);
}

function dateKeyFromUtcDate(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function requireInteger(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} должно быть целым числом в диапазоне ${min}…${max}, получено: ${String(value)}.`);
  }
}

function assertValidWallFields(year, month, day, hour, minute, second, millisecond) {
  requireInteger(year, 'Год', 100, 9999);
  requireInteger(month, 'Месяц', 1, 12);
  requireInteger(day, 'День', 1, daysInMonth(year, month));
  requireInteger(hour, 'Час', 0, 23);
  requireInteger(minute, 'Минуты', 0, 59);
  requireInteger(second, 'Секунды', 0, 59);
  requireInteger(millisecond, 'Миллисекунды', 0, 999);
}

function localWallMsAt(utcMs, timeZone) {
  const parts = getLocalParts(new Date(utcMs), timeZone);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond);
}

function collectOffsets(wallAsUtc, timeZone) {
  const offsets = [];
  for (const hours of WALL_OFFSET_SAMPLE_HOURS) {
    const offsetMinutes = getLocalParts(new Date(wallAsUtc + hours * HOUR_MS), timeZone).offsetMinutes;
    if (!offsets.includes(offsetMinutes)) offsets.push(offsetMinutes);
  }
  return offsets;
}

/**
 * Перевод локальных «настенных» часов в абсолютное UTC-мгновение (мс).
 *
 * Правила для неоднозначностей (явно различаем переходы вперёд и назад):
 *
 * 1. Обычное время — единственное t, локальные поля которого совпадают с
 *    запрошенными.
 * 2. Повторяющееся время (часы перевели назад, например Нью-Йорк
 *    01.11.2026 01:30) — возвращается ПЕРВОЕ вхождение: более раннее
 *    UTC-мгновение, когда действовало смещение до перехода.
 * 3. Несуществующее время (дыра при переводе вперёд, например Нью-Йорк
 *    08.03.2026 02:30 или Сантьяго 06.09.2026 00:00) — возвращается ПЕРВЫЙ
 *    действительный момент после разрыва, то есть мгновение перехода, когда
 *    часы уже показывают время после прыжка. Для полуночной дыры Сантьяго это
 *    начало локальных суток 06.09.2026 (01:00 местного времени).
 *
 * Смещения берутся из реального пояса (системного или указанного IANA) в
 * нескольких точках около запрошенной стенной даты; кандидаты проверяются
 * обратным форматированием, поэтому реализация не зависит от предположения
 * о знаке или величине смещения. Без timeZone используется системный пояс
 * браузера/ОС, с ним — указанный IANA-пояс.
 */
function localWallTimeToUtcMs(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0, timeZone = undefined) {
  assertValidWallFields(year, month, day, hour, minute, second, millisecond);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const offsets = collectOffsets(wallAsUtc, timeZone);
  const candidateTimes = Array.from(new Set(offsets.map((offsetMinutes) => wallAsUtc - offsetMinutes * MINUTE_MS)));
  candidateTimes.sort((left, right) => left - right);

  const valid = [];
  for (const candidate of candidateTimes) {
    if (localWallMsAt(candidate, timeZone) === wallAsUtc) valid.push(candidate);
  }
  if (valid.length > 0) return Math.min(...valid);

  // Время не существует (дыра перевода вперёд). Кандидаты со старым и новым
  // смещением лежат по разные стороны разрыва; ищем первый момент, когда
  // локальные часы достигли запрошенного значения или перескочили его.
  let lo = null;
  let hi = null;
  for (const candidate of candidateTimes) {
    const wall = localWallMsAt(candidate, timeZone);
    if (wall < wallAsUtc) {
      if (lo === null || candidate > lo) lo = candidate;
    } else if (wall > wallAsUtc) {
      if (hi === null || candidate < hi) hi = candidate;
    }
  }
  if (lo === null || hi === null || hi <= lo) {
    throw new Error(`Не удалось разрешить несуществующее локальное время ${year}-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}.`);
  }
  while (hi - lo > 1) {
    const middle = Math.floor((lo + hi) / 2);
    const wall = localWallMsAt(middle, timeZone);
    if (wall >= wallAsUtc) hi = middle;
    else lo = middle;
  }
  return hi;
}

/**
 * Сегменты локальных суток для шкалы 00:00 → 24:00.
 *
 * Учитывается тарифное правило UTC, а не «будний день локального календаря»:
 * например, в Нью-Йорке вечер воскресенья может быть peak, потому что в этот
 * момент уже понедельник по UTC. Поэтому окна peak перечисляются по UTC-датам,
 * пересекаются с абсолютным интервалом локальных суток и только затем
 * переводятся в локальные «настенные» минуты.
 *
 * Границы суток определяются через localWallTimeToUtcMs: на дне с полуночной
 * дырой (Сантьяго) сутки начинаются с первого действительного момента после
 * разрыва, на дне с повторяющейся полуночью — с первого вхождения. Поэтому
 * длительность суток может быть 23 или 25 часов, а шкала всё равно занимает
 * диапазон стенной разметки 00:00–24:00.
 *
 * @returns {ReadonlyArray<{zone:'peak'|'off-peak', start:number, end:number, startMinute:number, endMinute:number}>}
 */
function buildLocalDaySegments(local, holidaySet, timeZone) {
  const startMs = localWallTimeToUtcMs(local.year, local.month, local.day, 0, 0, 0, 0, timeZone);
  const nextCalendar = new Date(Date.UTC(local.year, local.month - 1, local.day + 1));
  const endMs = localWallTimeToUtcMs(
    nextCalendar.getUTCFullYear(),
    nextCalendar.getUTCMonth() + 1,
    nextCalendar.getUTCDate(),
    0, 0, 0, 0,
    timeZone,
  );
  if (!(endMs > startMs)) throw new Error('Не удалось определить границы локальных суток.');

  const intervals = [];
  // Берём UTC-даты с запасом ±2 дня: локальная дата может отличаться от UTC
  // на величину смещения (до ±14 часов), а вечерние окна соседнего UTC-дня
  // могут попадать в текущие локальные сутки (Нью-Йорк и другие западные зоны).
  const baseAnchor = Date.UTC(local.year, local.month - 1, local.day);
  for (let shift = -2; shift <= 2; shift += 1) {
    const anchor = baseAnchor + shift * DAY_MS;
    const utcDay = new Date(anchor);
    const weekday = utcDay.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    if (holidaySet.has(dateKeyFromUtcDate(utcDay))) continue;
    for (const window of PEAK_WINDOWS_UTC) {
      const start = Math.max(anchor + window.from * MINUTE_MS, startMs);
      const end = Math.min(anchor + window.to * MINUTE_MS, endMs);
      if (start < end) intervals.push({ start, end });
    }
  }
  intervals.sort((left, right) => left.start - right.start || left.end - right.end);

  const raw = [];
  const push = (zone, start, end) => {
    if (!(end > start)) return;
    const last = raw[raw.length - 1];
    if (last !== undefined && last.zone === zone && last.end === start) last.end = end;
    else raw.push({ zone, start, end });
  };
  let cursor = startMs;
  for (const interval of intervals) {
    if (interval.start > cursor) push('off-peak', cursor, Math.min(interval.start, endMs));
    const start = Math.max(interval.start, cursor);
    if (interval.end > start) push('peak', start, interval.end);
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < endMs) push('off-peak', cursor, endMs);
  if (raw.length === 0) raw.push({ zone: 'off-peak', start: startMs, end: endMs });

  const toWallMinutes = (boundaryMs, isEnd) => {
    if (boundaryMs === startMs) return 0;
    if (boundaryMs === endMs) return 1440;
    const parts = getLocalParts(new Date(boundaryMs), timeZone);
    return Math.max(0, Math.min(1440, parts.minutesSinceMidnight));
  };

  const segments = [];
  for (const part of raw) {
    const startMinute = toWallMinutes(part.start, false);
    let endMinute = toWallMinutes(part.end, true);
    // В час перевода часов «назад» отображение по стенным минутам может быть
    // немонотонным; для шкалы 00–24 вырожденный отрезок схлопываем, чтобы не
    // получить отрицательную ширину.
    if (endMinute < startMinute) endMinute = startMinute;
    if (endMinute <= startMinute) continue;
    segments.push(Object.freeze({
      zone: part.zone,
      start: startMinute / 60,
      end: endMinute / 60,
      startMinute,
      endMinute,
    }));
  }
  if (segments.length === 0) {
    segments.push(Object.freeze({ zone: 'off-peak', start: 0, end: 24, startMinute: 0, endMinute: 1440 }));
  }
  return Object.freeze(segments);
}

function normalizeOptions(options) {
  if (options === undefined || options === null) return {};
  if (typeof options !== 'object') throw new TypeError('Параметры должны быть объектом.');
  return options;
}

/** Сегменты шкалы локальных суток для указанного мгновения. */
function getLocalDaySegments(date, holidays = HOLIDAY_DATES, options = {}) {
  readInstantMs(date);
  const { timeZone } = normalizeOptions(options);
  const local = getLocalParts(date, timeZone);
  return buildLocalDaySegments(local, resolveHolidaySet(holidays), timeZone);
}

function computeTariffStatus(ms, holidaySet) {
  const utc = buildParts(ms, 0, 'UTC');
  const china = buildParts(ms, CHINA_OFFSET_MINUTES, 'Asia/Shanghai');
  const isHoliday = holidaySet.has(china.dateKey);
  const isWeekend = utc.weekday === 0 || utc.weekday === 6;
  const isWorkday = !isWeekend && !isHoliday;
  const peak = isWorkday && isWithinPeakWindow(utc.minutesSinceMidnight);
  return { utc, china, isHoliday, isWeekend, isWorkday, peak };
}

/**
 * Чистая функция зоны.
 *
 * @param {Date} date — абсолютное мгновение (Date хранит UTC-мгновение).
 * @param {Array<string>|Set<string>|Map<string, unknown>|Record<string, unknown>} [holidays]
 *        список праздников КНР «ГГГГ-ММ-ДД» по китайскому календарю; по умолчанию 2026–2027.
 *        Для Map/объекта важны только ключи; значения могут быть любыми.
 * @param {{timeZone?: string}} [options] — необязательный IANA-пояс для отображения;
 *        без него используется локальный пояс браузера/системы.
 * @returns {Readonly<object>} тарифная зона, локальные поля, китайская дата,
 *          сегменты локальной шкалы, сведения о календаре и следующая смена.
 *          now/nextChange — геттеры, возвращающие новую Date-копию: изменение
 *          полученного объекта не влияет на состояние.
 */
function getZone(date, holidays = HOLIDAY_DATES, options = {}) {
  const ms = readInstantMs(date);
  const { timeZone } = normalizeOptions(options);
  const holidaySet = resolveHolidaySet(holidays);
  const status = computeTariffStatus(ms, holidaySet);
  const { utc, china, isHoliday, isWeekend, isWorkday, peak } = status;
  const local = getLocalParts(date, timeZone);
  const segments = buildLocalDaySegments(local, holidaySet, timeZone);
  const calendarThrough = CALENDAR_THROUGH;
  const calendarKnown = china.year >= CALENDAR_FIRST_YEAR && china.year <= CALENDAR_THROUGH;

  // Следующая смена ищется по UTC-календарю: окна 01–04 и 06–10 UTC.
  const dayAnchorMs = Date.UTC(utc.year, utc.month - 1, utc.day);
  let nextChangeMs;
  for (let offset = 0; offset <= MAX_SCAN_DAYS && nextChangeMs === undefined; offset += 1) {
    const anchor = dayAnchorMs + offset * DAY_MS;
    const dayDate = new Date(anchor);
    const weekday = dayDate.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    // Границы 01:00–10:00 UTC лежат в той же календарной дате Китая (UTC+8).
    if (holidaySet.has(dateKeyFromUtcDate(dayDate))) continue;
    for (const hour of BOUNDARY_HOURS_UTC) {
      const candidate = anchor + hour * HOUR_MS;
      if (candidate > ms) {
        nextChangeMs = candidate;
        break;
      }
    }
  }
  if (nextChangeMs === undefined) {
    throw new Error('Не удалось найти следующую смену зоны: проверьте список праздников.');
  }

  let holiday = null;
  if (isHoliday) {
    const known = HOLIDAYS_BY_DATE[china.dateKey];
    holiday = Object.freeze({
      dateKey: china.dateKey,
      nameZh: known?.nameZh ?? null,
      nameRu: known?.nameRu ?? null,
    });
  }

  const nextDate = new Date(nextChangeMs);
  const state = {
    zone: peak ? 'peak' : 'off-peak',
    peak,
    discountPercent: peak ? 0 : 50,
    isWorkday,
    isWeekend,
    isHoliday,
    holiday,
    /** Год, по который включён официальный праздничный календарь (сейчас 2027). */
    calendarThrough,
    /** true, если китайская дата текущего мгновения покрыта официальным календарём. */
    calendarKnown,
    /** Новый объект Date на каждое обращение; мутация копии не меняет состояние. */
    get now() { return new Date(ms); },
    utc: Object.freeze(utc),
    china: Object.freeze(china),
    local: Object.freeze(local),
    segments,
    /** Новый объект Date на каждое обращение; мутация копии не меняет состояние. */
    get nextChange() { return new Date(nextChangeMs); },
    nextChangeUtc: Object.freeze(getUtcParts(nextDate)),
    nextChangeLocal: Object.freeze(getLocalParts(nextDate, timeZone)),
  };
  return Object.freeze(state);
}

/** Короткая облегчённая проверка: true, если в этот момент действует peak. */
function isPeak(date, holidays = HOLIDAY_DATES) {
  const ms = readInstantMs(date);
  return computeTariffStatus(ms, resolveHolidaySet(holidays)).peak;
}

module.exports = {
  PEAK_WINDOWS_UTC,
  BOUNDARY_HOURS_UTC,
  CHINA_OFFSET_MINUTES,
  formatUtcOffset,
  getUtcParts,
  getChinaParts,
  getLocalParts,
  getLocalDaySegments,
  getZone,
  isPeak,
  localWallTimeToUtcMs,
};
    });

    __define("format.cjs", function (require, module, exports) {
'use strict';

/**
 * Подготовка числовых частей обратного отсчёта, подпись локального пояса и
 * сборка русской строки через переданный переводчик t (словарь локали клиента).
 */

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * @param {object} state — результат getZone(date).
 * @returns {{remainingMs:number,totalMinutes:number,days:number,hours:number,minutes:number,time:string,sameDay:boolean,weekday:number,targetDateKey:string}}
 */
function getCountdownParts(state) {
  const remainingMs = Math.max(0, state.nextChange.getTime() - state.now.getTime());
  // Пока зона не сменилась, показываем минимум «1 мин»: округление вверх.
  // Так в 12:59:59 ещё видно «1 мин», а в 13:00:00 состояние уже off-peak.
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const target = state.nextChangeLocal;
  return {
    remainingMs,
    totalMinutes,
    days,
    hours,
    minutes,
    time: `${pad2(target.hour)}:${pad2(target.minute)}`,
    sameDay: target.dateKey === state.local.dateKey,
    weekday: target.weekday,
    targetDateKey: target.dateKey,
  };
}

/**
 * Динамическая подпись пояса по локальным полям state.local.
 * Для зоны Europe/Moscow со смещением +3 разрешено «время московское (UTC+3)»,
 * для всех остальных — «время вашего компьютера (UTC+…)».
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} local — state.local из getZone.
 */
function formatTimeZoneLabel(t, local) {
  const offset = local.offsetLabel;
  const isMoscow = local.timeZone === 'Europe/Moscow' && local.offsetMinutes === 180;
  return isMoscow
    ? t('timezone.moscow', { offset })
    : t('timezone.local', { offset });
}

/**
 * Строка вида «до 13:00 — 1 ч 40 мин» или «до 04:00 (пн) — 15 ч 00 мин».
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} state — результат getZone(date).
 */
function formatCountdown(t, state) {
  const parts = getCountdownParts(state);
  const chunks = [];
  if (parts.days > 0) chunks.push(t('duration.days', { n: parts.days }));
  if (parts.days > 0 || parts.hours > 0) chunks.push(t('duration.hours', { n: parts.hours }));
  // Когда показаны часы (или сутки), минуты дополняем нулём: «1 ч 00 мин».
  const minuteText = parts.days > 0 || parts.hours > 0 ? pad2(parts.minutes) : parts.minutes;
  chunks.push(t('duration.minutes', { n: minuteText }));
  const duration = chunks.join(' ');
  if (parts.sameDay) return t('countdown.sameDay', { time: parts.time, duration });
  return t('countdown.otherDay', { time: parts.time, weekday: t(`weekday.${parts.weekday}`), duration });
}

module.exports = { getCountdownParts, formatTimeZoneLabel, formatCountdown };
    });

    __define("view.cjs", function (require, module, exports) {
'use strict';

/**
 * Чистая модель представления индикатора: из состояния getZone и переводчика t
 * получает все видимые строки, ARIA-подписи, сегменты и строки подсказки.
 * Не зависит от React/DOM, поэтому проверяется обычными модульными тестами.
 */

const { formatCountdown, formatTimeZoneLabel } = require('./format.cjs');

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} state — результат getZone(date).
 */
function buildWidgetView(t, state) {
  const sign = state.peak ? t('sign.peak') : t('sign.offPeak');
  const signColor = state.peak
    ? 'var(--dsw-alias-state-error-primary)'
    : 'var(--dsw-alias-state-success-primary)';
  const timezone = formatTimeZoneLabel(t, state.local);
  const countdown = formatCountdown(t, state);
  const localTime = `${pad2(state.local.hour)}:${pad2(state.local.minute)}`;
  const nowPercent = `${(state.local.minutesSinceMidnight / 1440) * 100}%`;
  const widgetLabel = t('widget.aria', { sign, countdown, timezone });
  const scaleLabel = t('scale.aria', { time: localTime, sign, timezone });

  const segments = state.segments.map((segment, index) => ({
    key: index,
    zone: segment.zone,
    className: `pt-seg ${segment.zone === 'peak' ? 'pt-seg-peak' : 'pt-seg-off'}`,
    width: `${((segment.endMinute - segment.startMinute) / 1440) * 100}%`,
  }));

  const tooltipLines = [
    { key: 'prices', className: 'pt-tooltip-line', text: t('tooltip.prices') },
    { key: 'schedule', className: 'pt-tooltip-line pt-tooltip-muted', text: t('tooltip.schedule') },
  ];
  if (state.isHoliday) {
    tooltipLines.push({ key: 'holiday', className: 'pt-tooltip-line', text: t('tooltip.holiday') });
  } else if (state.isWeekend) {
    tooltipLines.push({ key: 'weekend', className: 'pt-tooltip-line', text: t('tooltip.weekend') });
  }
  if (!state.calendarKnown) {
    tooltipLines.push({
      key: 'calendar',
      className: 'pt-tooltip-line pt-tooltip-warning',
      text: t('tooltip.calendarUnknown', { through: state.calendarThrough }),
    });
  }

  const meta = [{ key: 'timezone', text: timezone }];
  if (state.isHoliday && state.holiday && state.holiday.nameRu) {
    meta.push({ key: 'holiday', text: `· ${t('holiday.today', { name: state.holiday.nameRu })}` });
  }

  return Object.freeze({
    sign,
    signColor,
    timezone,
    countdown,
    localTime,
    nowPercent,
    widgetLabel,
    scaleLabel,
    segments: Object.freeze(segments.map((segment) => Object.freeze(segment))),
    tooltipLines: Object.freeze(tooltipLines.map((line) => Object.freeze(line))),
    meta: Object.freeze(meta.map((item) => Object.freeze(item))),
  });
}

module.exports = { buildWidgetView };
    });

    __define("locales.cjs", function (require, module, exports) {
'use strict';

/**
 * Тексты интерфейса плагина. По условию ТЗ интерфейс индикатора всегда
 * русский, поэтому один и тот же словарь регистрируется для активной
 * русской и английской локали (английская — запасная цепочка Locale).
 * Все видимые строки компонента берутся отсюда через t(), кроме имён
 * праздников из официального календаря.
 */

const RU_DICTIONARY = Object.freeze({
  'widget.label': 'Прайм-тайм DeepSeek',
  'sign.peak': 'СЕЙЧАС ДОРОГО (полная цена)',
  'sign.offPeak': 'СЕЙЧАС ДЕШЕВО (−50%)',
  'timezone.local': 'время вашего компьютера ({offset})',
  'timezone.moscow': 'время московское ({offset})',
  'marker.now': 'сейчас',
  'countdown.sameDay': 'до {time} — {duration}',
  'countdown.otherDay': 'до {time} ({weekday}) — {duration}',
  'duration.days': '{n} дн',
  'duration.hours': '{n} ч',
  'duration.minutes': '{n} мин',
  'weekday.0': 'вс',
  'weekday.1': 'пн',
  'weekday.2': 'вт',
  'weekday.3': 'ср',
  'weekday.4': 'чт',
  'weekday.5': 'пт',
  'weekday.6': 'сб',
  'holiday.today': 'праздник КНР: {name}',
  'tooltip.title': 'Прайм-тайм DeepSeek',
  'tooltip.prices': 'В прайм-тайм цены в 2 раза выше. Ввод с кэш-промахом за 1 млн токенов: deepseek-flash — $0.15 → $0.30; deepseek-v4-pro — $0.66 → $1.32.',
  'tooltip.schedule': 'Дорого: пн–пт 01:00–04:00 и 06:00–10:00 UTC, кроме праздников КНР. Это красные участки вашей шкалы; в остальное время действует −50%.',
  'tooltip.weekend': 'Сейчас выходной по UTC — действует дешёвый тариф.',
  'tooltip.holiday': 'Сейчас государственный праздник КНР (по календарю Китая) — действует дешёвый тариф.',
  'tooltip.calendarUnknown': 'Календарь праздников КНР заканчивается {through} — для этой даты действует обычное правило.',
  'scale.aria': 'Шкала суток по вашему местному времени ({timezone}), от 00:00 до 24:00. Сейчас {time}: {sign}.',
  'widget.aria': 'Прайм-тайм DeepSeek. {sign}. {countdown}. {timezone}.',
});

/** Официальные названия праздников для meta-строки уже на русском. */
module.exports = { RU_DICTIONARY };
    });

    __define("client.cjs", function (require, module, exports) {
'use strict';

/**
 * Клиентская половина плагина: индикатор над полем ввода на экране сессии.
 * Собирается в единый client.js скриптом build.mjs; внешний require умеет
 * только модули браузерной таблицы DSH (нам нужен react).
 */

const { getZone } = require('./schedule.cjs');
const { buildWidgetView } = require('./view.cjs');
const { RU_DICTIONARY } = require('./locales.cjs');

const NAMESPACE = 'prime-time';
const SLOT_ID = 'prime-time-deepseek';
// Полноширинный док над полем ввода: DSH рисует его и в пустой новой сессии
// (centered hero), и в обычной переписке, поэтому индикатор виден всегда.
const SLOT_NAME = 'conversation.input.dock';

const STYLES = `
.pt-root {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: none;
  width: calc(
    100% -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  max-width: calc(
    var(--dsh-composer-card-max-width, 760px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  min-width: 0;
  margin: 0 auto;
  padding: 5px 12px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  line-height: 16px;
  text-align: left;
  cursor: default;
  outline: none;
}
.pt-root:hover {
  border-color: var(--dsw-alias-border-l2);
}
.pt-root:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.pt-scale {
  position: relative;
  padding-top: 16px;
}
.pt-now-label {
  position: absolute;
  top: 0;
  left: clamp(22px, var(--pt-now, 50%), calc(100% - 22px));
  transform: translateX(-50%);
  box-sizing: border-box;
  height: 14px;
  padding: 0 5px;
  border-radius: 7px;
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-bg-base);
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  letter-spacing: 0.1px;
  white-space: nowrap;
}
.pt-now-line {
  position: absolute;
  top: 14px;
  left: var(--pt-now, 50%);
  width: 2px;
  height: 12px;
  transform: translateX(-50%);
  border-radius: 1px;
  background: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-bg-layer-1);
  pointer-events: none;
}
.pt-bar {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  height: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1);
}
.pt-seg {
  display: block;
  flex: none;
  height: 100%;
}
.pt-seg-off {
  background: var(--dsw-alias-state-success-primary);
}
.pt-seg-peak {
  background: var(--dsw-alias-state-error-primary);
}
.pt-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pt-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px 12px;
  margin-top: 0;
}
.pt-sign {
  font-size: 15px;
  font-weight: 700;
  line-height: 20px;
  letter-spacing: 0.1px;
  white-space: nowrap;
}
.pt-countdown {
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pt-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 6px;
  margin-left: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.pt-tooltip {
  position: absolute;
  z-index: 40;
  left: 50%;
  right: auto;
  bottom: calc(100% + 8px);
  width: max-content;
  max-width: min(440px, 100%);
  transform: translateX(-50%);
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-soft);
  font-size: 12px;
  font-weight: 400;
  line-height: 17px;
  white-space: normal;
  pointer-events: none;
}
.pt-tooltip-title {
  margin-bottom: 2px;
  font-weight: 700;
}
.pt-tooltip-line + .pt-tooltip-line {
  margin-top: 3px;
}
.pt-tooltip-muted {
  color: var(--dsw-alias-label-primary);
  opacity: 0.82;
}
.pt-tooltip-warning {
  color: var(--dsw-alias-state-warn-primary);
}
`;

/**
 * @param {(id: string) => unknown} externalRequire — require из загрузчика модулей DSH.
 * @returns {{inject: string[], apply: (ctx: object) => void}}
 */
function createClient(externalRequire) {
  const React = externalRequire('react');
  const h = React.createElement;

  function PrimeTimeWidget({ t }) {
    const [snapshot, setSnapshot] = React.useState(() => {
      const current = new Date();
      return { state: getZone(current) };
    });
    const [tooltipOpen, setTooltipOpen] = React.useState(false);
    const tooltipId = React.useId();

    React.useEffect(() => {
      let timer;
      let disposed = false;
      const tick = () => {
        if (disposed) return;
        const current = new Date();
        const nextState = getZone(current);
        // getZone вызывается один раз за тик; рендер берёт готовое состояние
        // из снимка, а не пересчитывает расписание повторно.
        setSnapshot({ state: nextState });
        const sinceBoundary = nextState.nextChange.getTime() - current.getTime();
        const untilNextSecond = 1000 - (((current.getTime() % 1000) + 1000) % 1000);
        // Просыпаемся на следующей секунде для отсчёта, но не позже границы
        // зоны: за 30 мс до неё ставим отдельное пробуждение сразу после неё.
        const delay = Math.max(20, Math.min(untilNextSecond + 12, sinceBoundary + 30));
        timer = setTimeout(tick, delay);
      };
      tick();
      return () => {
        disposed = true;
        clearTimeout(timer);
      };
    }, []);

    const state = snapshot.state;
    const view = buildWidgetView(t, state);
    const sign = view.sign;
    const timezone = view.timezone;
    const countdown = view.countdown;
    const localTime = view.localTime;
    const widgetLabel = view.widgetLabel;
    const scaleLabel = view.scaleLabel;
    const segments = view.segments.map((segment) => h('span', {
      key: segment.key,
      className: segment.className,
      style: { width: segment.width },
    }));
    const tooltipLines = view.tooltipLines.map((line) => h('div', {
      key: line.key,
      className: line.className,
    }, line.text));

    const tooltip = tooltipOpen ? h('div', {
      className: 'pt-tooltip',
      id: tooltipId,
      role: 'tooltip',
    },
      h('div', { className: 'pt-tooltip-title' }, t('tooltip.title')),
      tooltipLines,
    ) : null;

    const meta = view.meta.map((item) => h('span', { key: item.key }, item.text));

    return h(React.Fragment, null,
      h('style', null, STYLES),
      h('div', {
        className: 'pt-root',
        role: 'group',
        tabIndex: 0,
        'aria-label': widgetLabel,
        'aria-describedby': tooltipOpen ? tooltipId : undefined,
        'data-prime-time': state.peak ? 'peak' : 'off-peak',
        'data-prime-time-now': localTime,
        'data-prime-time-offset': state.local.offsetLabel,
        'data-prime-time-calendar-known': state.calendarKnown ? 'true' : 'false',
        'data-prime-time-calendar-through': String(state.calendarThrough),
        style: { '--pt-now': view.nowPercent },
        onMouseEnter: () => setTooltipOpen(true),
        onMouseLeave: () => setTooltipOpen(false),
        onFocus: () => setTooltipOpen(true),
        onBlur: () => setTooltipOpen(false),
        onKeyDown: (event) => {
          if (event.key === 'Escape') setTooltipOpen(false);
        },
      },
        h('div', { className: 'pt-scale', role: 'img', 'aria-label': scaleLabel },
          h('span', { className: 'pt-now-label', 'aria-hidden': true }, t('marker.now')),
          h('span', { className: 'pt-now-line', 'aria-hidden': true }),
          h('div', { className: 'pt-bar', 'aria-hidden': true }, segments),
        ),
        h('div', { className: 'pt-axis', 'aria-hidden': true },
          h('span', null, '00:00'),
          h('span', null, '06:00'),
          h('span', null, '12:00'),
          h('span', null, '18:00'),
          h('span', null, '24:00'),
        ),
        h('div', { className: 'pt-row' },
          h('span', { className: 'pt-sign', style: { color: view.signColor } }, sign),
          h('span', { className: 'pt-countdown' }, countdown),
          h('div', { className: 'pt-meta' }, meta),
        ),
        tooltip,
      ),
    );
  }

  return {
    inject: ['slots', 'locale'],
    apply(ctx) {
      // Интерфейс индикатора по ТЗ русский при любой активной локали DSH.
      // Регистрируем один словарь для ru и запасного en.
      ctx.effect(
        () => ctx.locale.register(NAMESPACE, { ru: RU_DICTIONARY, en: RU_DICTIONARY }),
        'prime-time: russian ui dictionary',
      );
      const t = ctx.locale.bind(NAMESPACE);
      ctx.slots.inject(SLOT_NAME, () => ctx.slots.register({
        name: SLOT_NAME,
        id: SLOT_ID,
        order: 30,
        label: () => t('widget.label'),
      }, (props) => h(PrimeTimeWidget, { ...props, t })));
    },
  };
}

module.exports = { createClient };
    });

    return __load('client.cjs').createClient(require);
  },
});
