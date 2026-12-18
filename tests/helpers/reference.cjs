'use strict';

/**
 * НЕЗАВИСИМАЯ эталонная реализация только для тестов.
 *
 * Не импортирует src/schedule.cjs и не использует его функции. Тарифное
 * правило считается напрямую по UTC-полям Date, китайская дата — сдвигом
 * мгновения на +8 часов. Смещение IANA-пояса читается из
 * Intl.DateTimeFormat(..., timeZoneName: 'longOffset') — другого канала, чем
 * арифметика formatToParts в рабочем коде. Перебор кандидатов denser: каждые
 * 6 часов на интервале ±36 часов.
 */

const { HOLIDAY_DATES } = require('../../src/holidays.cjs');

const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const CHINA_MS = 8 * HOUR_MS;
const REF_HOLIDAYS = new Set(HOLIDAY_DATES);

const offsetFormatters = new Map();
const partsFormatters = new Map();

function getOffsetFormatter(timeZone) {
  let formatter = offsetFormatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    offsetFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function getPartsFormatter(timeZone) {
  let formatter = partsFormatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Смещение в минутах (местное − UTC) через longOffset, например GMT+05:30. */
function refOffsetMinutes(epochMs, timeZone) {
  const parts = getOffsetFormatter(timeZone).formatToParts(new Date(epochMs));
  const zoneName = parts.find((part) => part.type === 'timeZoneName').value;
  if (zoneName === 'GMT' || zoneName === 'UTC') return 0;
  const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(zoneName);
  if (match === null) throw new Error(`Не удалось разобрать смещение «${zoneName}» для ${timeZone}.`);
  const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
  return match[1] === '-' ? -minutes : minutes;
}

/** Локальные поля через отдельный Intl-форматтер (sv-SE, нумерация ISO-подобная). */
function refLocalParts(epochMs, timeZone) {
  const parts = getPartsFormatter(timeZone).formatToParts(new Date(epochMs));
  const get = (type) => parts.find((part) => part.type === type).value;
  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const second = Number(get('second'));
  const millisecond = ((epochMs % 1000) + 1000) % 1000;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
    dateKey: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    offsetMinutes: refOffsetMinutes(epochMs, timeZone),
  };
}

function refWallMs(epochMs, timeZone) {
  const p = refLocalParts(epochMs, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, p.millisecond);
}

/**
 * Независимое разрешение локальной стенной даты в UTC.
 * Возвращает { ms, kind: 'exact' | 'ambiguous' | 'gap' }.
 * ambiguous → earliest UTC (первое вхождение); gap → первый момент после разрыва.
 */
function refResolveWall(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0, timeZone) {
  const target = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const offsets = new Set();
  for (let h = -36; h <= 36; h += 6) offsets.add(refOffsetMinutes(target + h * HOUR_MS, timeZone));
  const candidates = Array.from(offsets, (offset) => target - offset * MINUTE_MS).sort((a, b) => a - b);
  const valid = candidates.filter((epochMs) => refWallMs(epochMs, timeZone) === target);
  if (valid.length > 0) {
    return { ms: valid[0], kind: valid.length > 1 ? 'ambiguous' : 'exact' };
  }
  let lo = null;
  let hi = null;
  for (const candidate of candidates) {
    const wall = refWallMs(candidate, timeZone);
    if (wall < target && (lo === null || candidate > lo)) lo = candidate;
    if (wall > target && (hi === null || candidate < hi)) hi = candidate;
  }
  if (lo === null || hi === null || hi <= lo) throw new Error(`reference: не разрешено ${target} в ${timeZone}`);
  while (hi - lo > 1) {
    const middle = Math.floor((lo + hi) / 2);
    if (refWallMs(middle, timeZone) >= target) hi = middle;
    else lo = middle;
  }
  return { ms: hi, kind: 'gap' };
}

/** Независимое тарифное правило по UTC (пн–пт 01–04, 06–10 UTC; праздник — по UTC+8). */
function refIsPeak(epochMs, holidaySet = REF_HOLIDAYS) {
  const date = new Date(epochMs);
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60 + date.getUTCMilliseconds() / 60000;
  const inWindow = (minutes >= 60 && minutes < 240) || (minutes >= 360 && minutes < 600);
  if (!inWindow) return false;
  const china = new Date(epochMs + CHINA_MS);
  const chinaKey = `${String(china.getUTCFullYear()).padStart(4, '0')}-${String(china.getUTCMonth() + 1).padStart(2, '0')}-${String(china.getUTCDate()).padStart(2, '0')}`;
  return !holidaySet.has(chinaKey);
}

module.exports = {
  REF_HOLIDAYS,
  refOffsetMinutes,
  refLocalParts,
  refWallMs,
  refResolveWall,
  refIsPeak,
};
