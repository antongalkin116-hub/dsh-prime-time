'use strict';

/**
 * Дочерний зонд для проверки настоящего системного пути Date() с заданным TZ.
 * Запускается только тестом timezones.test.cjs:
 *   TZ=America/New_York node tests/helpers/tz-probe.cjs
 * Проверяет getZone(new Date(...)) БЕЗ параметра timeZone и печатает итог.
 */

const assert = require('node:assert/strict');
const { getZone } = require('../../src/schedule.cjs');
const { formatTimeZoneLabel, formatCountdown } = require('../../src/format.cjs');
const { RU_DICTIONARY } = require('../../src/locales.cjs');

function t(key, params) {
  const template = RU_DICTIONARY[key];
  assert.notEqual(template, undefined, `в словаре нет ключа ${key}`);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

const BOUND_MOSCOW = [0, 240, 420, 540, 780, 1440];
const BOUND_NY_WINTER = [0, 60, 300, 1200, 1380, 1440];
const BOUND_NY_SUMMER = [0, 120, 360, 1260, 1440];
const BOUND_INDIA = [0, 390, 570, 690, 930, 1440];
const BOUND_MINUS12 = [0, 780, 960, 1080, 1320, 1440];
const BOUND_PLUS14 = [0, 900, 1080, 1200, 1440];

const CASES = {
  'Europe/Moscow': [
    {
      iso: '2026-01-15T12:00:00Z', offsetMinutes: 180, offsetLabel: 'UTC+3', hour: 15, minute: 0,
      label: 'время московское (UTC+3)', bounds: BOUND_MOSCOW, countdown: 'до 04:00 (пт) — 13 ч 00 мин',
    },
  ],
  'America/New_York': [
    {
      iso: '2026-01-15T12:00:00Z', offsetMinutes: -300, offsetLabel: 'UTC\u22125', hour: 7, minute: 0,
      label: 'время вашего компьютера (UTC\u22125)', bounds: BOUND_NY_WINTER, countdown: 'до 20:00 — 13 ч 00 мин',
    },
    {
      iso: '2026-07-15T12:00:00Z', offsetMinutes: -240, offsetLabel: 'UTC\u22124', hour: 8, minute: 0,
      label: 'время вашего компьютера (UTC\u22124)', bounds: BOUND_NY_SUMMER, countdown: 'до 21:00 — 13 ч 00 мин',
    },
  ],
  'Asia/Kolkata': [
    {
      iso: '2026-01-15T12:00:00Z', offsetMinutes: 330, offsetLabel: 'UTC+5:30', hour: 17, minute: 30,
      label: 'время вашего компьютера (UTC+5:30)', bounds: BOUND_INDIA, countdown: 'до 06:30 (пт) — 13 ч 00 мин',
    },
  ],
  'Pacific/Kiritimati': [
    {
      iso: '2026-01-15T12:00:00Z', offsetMinutes: 840, offsetLabel: 'UTC+14', hour: 2, minute: 0,
      label: 'время вашего компьютера (UTC+14)', bounds: BOUND_PLUS14, countdown: 'до 15:00 — 13 ч 00 мин',
    },
  ],
  'Etc/GMT+12': [
    {
      iso: '2026-01-15T12:00:00Z', offsetMinutes: -720, offsetLabel: 'UTC\u221212', hour: 0, minute: 0,
      label: 'время вашего компьютера (UTC\u221212)', bounds: BOUND_MINUS12, countdown: 'до 13:00 — 13 ч 00 мин',
    },
  ],
  'UTC': [
    {
      iso: '2026-01-15T08:00:00Z', offsetMinutes: 0, offsetLabel: 'UTC+0', hour: 8, minute: 0,
      label: 'время вашего компьютера (UTC+0)', bounds: [0, 60, 240, 360, 600, 1440], countdown: 'до 10:00 — 2 ч 00 мин',
    },
  ],
};

const zone = process.env.TZ;
const expectedList = CASES[zone];
assert.notEqual(expectedList, undefined, `неизвестный TZ для зонда: ${String(zone)}`);

for (const expected of expectedList) {
  const state = getZone(new Date(expected.iso));
  const actualBounds = [state.segments[0].startMinute, ...state.segments.map((segment) => segment.endMinute)];
  assert.equal(state.local.offsetMinutes, expected.offsetMinutes, `${zone}: offsetMinutes`);
  assert.equal(state.local.offsetLabel, expected.offsetLabel, `${zone}: offsetLabel`);
  assert.equal(state.local.hour, expected.hour, `${zone}: hour`);
  assert.equal(state.local.minute, expected.minute, `${zone}: minute`);
  assert.deepEqual(actualBounds, expected.bounds, `${zone}: границы шкалы`);
  assert.equal(formatTimeZoneLabel(t, state.local), expected.label, `${zone}: подпись`);
  assert.equal(formatCountdown(t, state), expected.countdown, `${zone}: отсчёт`);
  console.log(`  [${zone}] ${expected.iso} -> ${state.local.dateKey} ${String(state.local.hour).padStart(2, '0')}:${String(state.local.minute).padStart(2, '0')} ${expected.offsetLabel}; ${expected.label}; ${expected.countdown}`);
}
console.log(`  [${zone}] OK (${expectedList.length} проверок в дочернем процессе, pid ${process.pid})`);
