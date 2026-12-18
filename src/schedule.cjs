'use strict';

/**
 * Чистое расписание «прайм-тайма» DeepSeek.
 *
 * Тарифное правило (v1.1, ТЗ от 18.12.2026):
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
 * в локальном времени компьютера/браузера. Функция getZone лишь вычисляет
 * локальные поля через системные Date-аксессоры (или через явно переданный
 * IANA-пояс для тестов). Смещение берётся на конкретное мгновение, поэтому
 * летнее время и получасовые пояса учитываются автоматически.
 */

const {
  HOLIDAY_DATES,
  HOLIDAYS_BY_DATE,
} = require('./holidays.cjs');

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const CHINA_OFFSET_MINUTES = 8 * 60;
const CHINA_OFFSET_MS = CHINA_OFFSET_MINUTES * MINUTE_MS;

/** Окна peak в минутах от UTC-полуночи; левая граница входит, правая — нет. */
const PEAK_WINDOWS_UTC = Object.freeze([
  Object.freeze({ from: 1 * 60, to: 4 * 60 }),
  Object.freeze({ from: 6 * 60, to: 10 * 60 }),
]);

/** Часы UTC, когда зона меняется в будний не-праздничный день. */
const BOUNDARY_HOURS_UTC = Object.freeze([1, 4, 6, 10]);
const MAX_SCAN_DAYS = 10000;
const MINUS = '\u2212';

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
    const offsetMinutes = -date.getTimezoneOffset();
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

/**
 * Московские поля для обратной совместимости с API 1.0 (не зависят от пояса
 * машины). Основной код версии 1.1 использует getLocalParts/getZone.local.
 */
function getMoscowParts(date) {
  return buildParts(readInstantMs(date), 3 * 60, 'Europe/Moscow');
}

/** Мгновение по московским настенным часам — удобно для старых тестов и примеров. */
function mskDate(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour - 3, minute, second, millisecond));
}

function normalizeHolidays(holidays) {
  if (holidays instanceof Map) {
    return new Map(Array.from(holidays.entries(), ([key, value]) => [String(key), value]));
  }
  if (holidays instanceof Set) {
    return new Map(Array.from(holidays, (key) => [String(key), true]));
  }
  if (Array.isArray(holidays)) {
    return new Map(holidays.map((key) => [String(key), true]));
  }
  if (holidays !== null && typeof holidays === 'object') {
    return new Map(Object.entries(holidays));
  }
  throw new TypeError('Список праздников должен быть массивом, Set, Map или объектом дат.');
}

function isWithinPeakWindow(utcMinutesSinceMidnight) {
  return PEAK_WINDOWS_UTC.some((window) => utcMinutesSinceMidnight >= window.from && utcMinutesSinceMidnight < window.to);
}

function dateKeyFromUtcDate(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/**
 * Перевод локальных «настенных» часов в абсолютное UTC-мгновение.
 * Итеративно подбирает смещение, действующее в этот момент (важно для суток
 * с переходом на летнее/зимнее время). Без timeZone работает с системным
 * поясом браузера/ОС, с ним — с указанным IANA-поясом.
 */
function localWallTimeToUtcMs(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0, timeZone = undefined) {
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  let guess = wallAsUtc;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const offsetMinutes = getLocalParts(new Date(guess), timeZone).offsetMinutes;
    const target = wallAsUtc - offsetMinutes * MINUTE_MS;
    if (target === guess) return guess;
    guess = target;
  }
  return guess;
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
 * @returns {ReadonlyArray<{zone:'peak'|'off-peak', start:number, end:number, startMinute:number, endMinute:number}>}
 */
function buildLocalDaySegments(ms, local, holidayMap, timeZone) {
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
    if (holidayMap.has(dateKeyFromUtcDate(utcDay))) continue;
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
    let startMinute = toWallMinutes(part.start, false);
    let endMinute = toWallMinutes(part.end, true);
    // В редкий час перевода часов «назад» отображение по стенным минутам может
    // оказаться немонотонным; для шкалы 00–24 такой вырожденный отрезок
    // схлопываем, чтобы не получить отрицательную ширину.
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
  const ms = readInstantMs(date);
  const { timeZone } = normalizeOptions(options);
  const local = getLocalParts(date, timeZone);
  return buildLocalDaySegments(ms, local, normalizeHolidays(holidays), timeZone);
}

/**
 * Чистая функция зоны.
 *
 * @param {Date} date — абсолютное мгновение (Date хранит UTC-мгновение).
 * @param {string[]|Set<string>|Map<string, unknown>|Record<string, unknown>} [holidays]
 *        список праздников КНР «ГГГГ-ММ-ДД» по китайскому календарю; по умолчанию 2026–2027.
 * @param {{timeZone?: string}} [options] — необязательный IANA-пояс для отображения;
 *        без него используется локальный пояс браузера/системы.
 * @returns {Readonly<object>} тарифная зона, локальные поля, китайская дата,
 *          сегменты локальной шкалы и мгновение следующей смены.
 */
function getZone(date, holidays = HOLIDAY_DATES, options = {}) {
  const ms = readInstantMs(date);
  const { timeZone } = normalizeOptions(options);
  const utc = getUtcParts(date);
  const china = getChinaParts(date);
  const local = getLocalParts(date, timeZone);
  const holidayMap = normalizeHolidays(holidays);
  const holidayValue = holidayMap.get(china.dateKey);
  const isHoliday = holidayValue !== undefined;
  const isWeekend = utc.weekday === 0 || utc.weekday === 6;
  const isWorkday = !isWeekend && !isHoliday;
  const peak = isWorkday && isWithinPeakWindow(utc.minutesSinceMidnight);
  const segments = buildLocalDaySegments(ms, local, holidayMap, timeZone);

  // Следующая смена ищется по UTC-календарю: окна 01–04 и 06–10 UTC.
  const dayAnchorMs = Date.UTC(utc.year, utc.month - 1, utc.day);
  let nextChangeMs;
  for (let offset = 0; offset <= MAX_SCAN_DAYS && nextChangeMs === undefined; offset += 1) {
    const anchor = dayAnchorMs + offset * DAY_MS;
    const dayDate = new Date(anchor);
    const weekday = dayDate.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    // Границы 01:00–10:00 UTC лежат в той же календарной дате Китая (UTC+8).
    if (holidayMap.has(dateKeyFromUtcDate(dayDate))) continue;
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
      nameRu: known?.nameRu
        ?? (typeof holidayValue === 'string' ? holidayValue : holidayValue?.nameRu ?? holidayValue?.name ?? null),
    });
  }

  const nextDate = new Date(nextChangeMs);
  return Object.freeze({
    zone: peak ? 'peak' : 'off-peak',
    peak,
    discountPercent: peak ? 0 : 50,
    isWorkday,
    isWeekend,
    isHoliday,
    holiday,
    now: new Date(ms),
    utc: Object.freeze(utc),
    china: Object.freeze(china),
    local: Object.freeze(local),
    segments,
    nextChange: nextDate,
    nextChangeUtc: Object.freeze(getUtcParts(nextDate)),
    nextChangeLocal: Object.freeze(getLocalParts(nextDate, timeZone)),
  });
}

/** Короткая обёртка: true, если в этот момент действует peak. */
function isPeak(date, holidays = HOLIDAY_DATES) {
  return getZone(date, holidays).peak;
}

module.exports = {
  PEAK_WINDOWS_UTC,
  BOUNDARY_HOURS_UTC,
  CHINA_OFFSET_MINUTES,
  CHINA_OFFSET_MS,
  formatUtcOffset,
  getUtcParts,
  getChinaParts,
  getLocalParts,
  getMoscowParts,
  mskDate,
  getLocalDaySegments,
  getZone,
  isPeak,
  localWallTimeToUtcMs,
};
