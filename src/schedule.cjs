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
