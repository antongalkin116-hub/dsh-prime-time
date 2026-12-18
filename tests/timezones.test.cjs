'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getZone,
  getLocalParts,
  localWallTimeToUtcMs,
} = require('../src/schedule.cjs');
const { formatTimeZoneLabel } = require('../src/format.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');

const MOSCOW = Object.freeze({ timeZone: 'Europe/Moscow' });
const NEW_YORK = Object.freeze({ timeZone: 'America/New_York' });
const KOLKATA = Object.freeze({ timeZone: 'Asia/Kolkata' });
const UTC = Object.freeze({ timeZone: 'UTC' });

function ruT(key, params) {
  const template = RU_DICTIONARY[key];
  assert.notEqual(template, undefined, `в словаре нет ключа ${key}`);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

function boundaryMinutes(state) {
  return [state.segments[0].startMinute, ...state.segments.map((segment) => segment.endMinute)];
}

function segmentZones(state) {
  return state.segments.map((segment) => segment.zone);
}

test('UTC: локальные поля совпадают с UTC, шкала четверга 00–01 off, 01–04 peak, 04–06 off, 06–10 peak, 10–24 off', () => {
  const state = getZone(new Date('2026-03-12T12:00:00.000Z'), undefined, UTC);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.local.dateKey, '2026-03-12');
  assert.equal(state.local.hour, 12);
  assert.equal(state.local.weekday, 4);
  assert.equal(state.local.offsetMinutes, 0);
  assert.equal(state.local.offsetLabel, 'UTC+0');
  assert.equal(state.local.timeZone, 'UTC');
  assert.deepEqual(boundaryMinutes(state), [0, 60, 240, 360, 600, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC+0)');
});

test('UTC: суббота целиком зелёная, подпись пояса UTC+0', () => {
  const state = getZone(new Date('2026-03-14T08:00:00.000Z'), undefined, UTC);
  assert.equal(state.zone, 'off-peak');
  assert.deepEqual(boundaryMinutes(state), [0, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak']);
});

test('Москва +3: 07:00Z — это 10:00 четверга; шкала 04–07 и 09–13, подпись «время московское (UTC+3)»', () => {
  const state = getZone(new Date('2026-03-12T07:00:00.000Z'), undefined, MOSCOW);
  assert.equal(state.zone, 'peak');
  assert.equal(state.local.dateKey, '2026-03-12');
  assert.equal(state.local.hour, 10);
  assert.equal(state.local.minute, 0);
  assert.equal(state.local.weekday, 4);
  assert.equal(state.local.offsetMinutes, 180);
  assert.equal(state.local.offsetLabel, 'UTC+3');
  assert.deepEqual(boundaryMinutes(state), [0, 240, 420, 540, 780, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время московское (UTC+3)');
});

test('Нью-Йорк зимой −5: 12:00Z — это 07:00 EST; шкала 01–05 и 20–23', () => {
  const state = getZone(new Date('2026-01-15T12:00:00.000Z'), undefined, NEW_YORK);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.local.dateKey, '2026-01-15');
  assert.equal(state.local.hour, 7);
  assert.equal(state.local.weekday, 4);
  assert.equal(state.local.offsetMinutes, -300);
  assert.equal(state.local.offsetLabel, 'UTC\u22125');
  assert.equal(state.local.timeZone, 'America/New_York');
  assert.deepEqual(boundaryMinutes(state), [0, 60, 300, 1200, 1380, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC\u22125)');
});

test('Нью-Йорк летом −4: 12:00Z — это 08:00 EDT; шкала 02–06 и 21–24', () => {
  const state = getZone(new Date('2026-07-15T12:00:00.000Z'), undefined, NEW_YORK);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.local.dateKey, '2026-07-15');
  assert.equal(state.local.hour, 8);
  assert.equal(state.local.weekday, 3);
  assert.equal(state.local.offsetMinutes, -240);
  assert.equal(state.local.offsetLabel, 'UTC\u22124');
  assert.deepEqual(boundaryMinutes(state), [0, 120, 360, 1260, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak', 'peak']);
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC\u22124)');
});

test('один и тот же час UTC зимой и летом даёт разные смещение и шкалу Нью-Йорка (DST)', () => {
  const winter = getZone(new Date('2026-01-15T12:00:00.000Z'), undefined, NEW_YORK);
  const summer = getZone(new Date('2026-07-15T12:00:00.000Z'), undefined, NEW_YORK);
  assert.equal(winter.local.offsetMinutes, -300);
  assert.equal(summer.local.offsetMinutes, -240);
  assert.equal(winter.local.hour, 7);
  assert.equal(summer.local.hour, 8);
  assert.notDeepEqual(boundaryMinutes(winter), boundaryMinutes(summer));
});

test('Нью-Йорк зимой: локальные границы peak 01:00 и 20:00, 05:00 и 23:00 — уже off-peak', () => {
  const checks = [
    ['2026-01-15T05:59:59.999Z', 'off-peak', 0, 59],
    ['2026-01-15T06:00:00.000Z', 'peak', 1, 0],
    ['2026-01-15T09:59:59.999Z', 'peak', 4, 59],
    ['2026-01-15T10:00:00.000Z', 'off-peak', 5, 0],
    ['2026-01-16T00:59:59.999Z', 'off-peak', 19, 59],
    ['2026-01-16T01:00:00.000Z', 'peak', 20, 0],
    ['2026-01-16T03:59:59.999Z', 'peak', 22, 59],
    ['2026-01-16T04:00:00.000Z', 'off-peak', 23, 0],
  ];
  for (const [iso, expectedZone, hour, minute] of checks) {
    const state = getZone(new Date(iso), undefined, NEW_YORK);
    assert.equal(state.zone, expectedZone, iso);
    assert.equal(state.local.hour, hour, iso);
    assert.equal(state.local.minute, minute, iso);
  }
});

test('Нью-Йорк летом: локальные границы peak 02:00–06:00 и 21:00–24:00', () => {
  const checks = [
    ['2026-07-15T05:59:59.999Z', 'off-peak', 1, 59],
    ['2026-07-15T06:00:00.000Z', 'peak', 2, 0],
    ['2026-07-15T09:59:59.999Z', 'peak', 5, 59],
    ['2026-07-15T10:00:00.000Z', 'off-peak', 6, 0],
    ['2026-07-16T00:59:59.999Z', 'off-peak', 20, 59],
    ['2026-07-16T01:00:00.000Z', 'peak', 21, 0],
    ['2026-07-16T03:59:59.999Z', 'peak', 23, 59],
    ['2026-07-16T04:00:00.000Z', 'off-peak', 0, 0],
  ];
  for (const [iso, expectedZone, hour, minute] of checks) {
    const state = getZone(new Date(iso), undefined, NEW_YORK);
    assert.equal(state.zone, expectedZone, iso);
    assert.equal(state.local.hour, hour, iso);
    assert.equal(state.local.minute, minute, iso);
  }
});

test('Нью-Йорк: вечер воскресенья может быть peak, потому что по UTC уже понедельник', () => {
  const state = getZone(new Date('2026-01-19T01:30:00.000Z'), undefined, NEW_YORK);
  assert.equal(state.utc.dateKey, '2026-01-19');
  assert.equal(state.utc.weekday, 1, 'понедельник по UTC');
  assert.equal(state.local.dateKey, '2026-01-18');
  assert.equal(state.local.weekday, 0, 'воскресенье в Нью-Йорке');
  assert.equal(state.local.hour, 20);
  assert.equal(state.local.minute, 30);
  assert.equal(state.zone, 'peak');
  assert.equal(state.isWeekend, false, 'тарифный выходной определяется по UTC-дню');
  assert.deepEqual(boundaryMinutes(state), [0, 1200, 1380, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak']);
});

test('Нью-Йорк: летний вечер воскресенья 21:30 EDT — тоже peak понедельника UTC', () => {
  const state = getZone(new Date('2026-07-20T01:30:00.000Z'), undefined, NEW_YORK);
  assert.equal(state.utc.weekday, 1);
  assert.equal(state.local.weekday, 0);
  assert.equal(state.local.dateKey, '2026-07-19');
  assert.equal(state.local.hour, 21);
  assert.equal(state.local.minute, 30);
  assert.equal(state.zone, 'peak');
  assert.deepEqual(boundaryMinutes(state), [0, 1260, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak']);
});

test('Индия +5:30: 12:00Z — это 17:30 IST; шкала 06:30–09:30 и 11:30–15:30', () => {
  const state = getZone(new Date('2026-01-15T12:00:00.000Z'), undefined, KOLKATA);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.local.dateKey, '2026-01-15');
  assert.equal(state.local.hour, 17);
  assert.equal(state.local.minute, 30);
  assert.equal(state.local.weekday, 4);
  assert.equal(state.local.offsetMinutes, 330);
  assert.equal(state.local.offsetLabel, 'UTC+5:30');
  assert.deepEqual(boundaryMinutes(state), [0, 390, 570, 690, 930, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC+5:30)');
});

test('Индия +5:30: границы peak приходятся на :30 — 06:30, 09:30, 11:30, 15:30 IST', () => {
  const checks = [
    ['2026-01-15T00:59:59.999Z', 'off-peak', 6, 29],
    ['2026-01-15T01:00:00.000Z', 'peak', 6, 30],
    ['2026-01-15T03:59:59.999Z', 'peak', 9, 29],
    ['2026-01-15T04:00:00.000Z', 'off-peak', 9, 30],
    ['2026-01-15T05:59:59.999Z', 'off-peak', 11, 29],
    ['2026-01-15T06:00:00.000Z', 'peak', 11, 30],
    ['2026-01-15T09:59:59.999Z', 'peak', 15, 29],
    ['2026-01-15T10:00:00.000Z', 'off-peak', 15, 30],
  ];
  for (const [iso, expectedZone, hour, minute] of checks) {
    const state = getZone(new Date(iso), undefined, KOLKATA);
    assert.equal(state.zone, expectedZone, iso);
    assert.equal(state.local.hour, hour, iso);
    assert.equal(state.local.minute, minute, iso);
  }
});

test('Индия +5:30: после 19:00 UTC локальная дата уже следующая', () => {
  const local = getLocalParts(new Date('2026-01-15T19:00:00.000Z'), 'Asia/Kolkata');
  assert.equal(local.dateKey, '2026-01-16');
  assert.equal(local.hour, 0);
  assert.equal(local.minute, 30);
  assert.equal(local.weekday, 5);
});

test('Нью-Йорк: сутки перехода на летнее время длятся 23 часа, перехода на зимнее — 25 часов', () => {
  const springStart = localWallTimeToUtcMs(2026, 3, 8, 0, 0, 0, 0, 'America/New_York');
  const springEnd = localWallTimeToUtcMs(2026, 3, 9, 0, 0, 0, 0, 'America/New_York');
  assert.equal(new Date(springStart).toISOString(), '2026-03-08T05:00:00.000Z');
  assert.equal(new Date(springEnd).toISOString(), '2026-03-09T04:00:00.000Z');
  assert.equal((springEnd - springStart) / 3600000, 23);

  const fallStart = localWallTimeToUtcMs(2026, 11, 1, 0, 0, 0, 0, 'America/New_York');
  const fallEnd = localWallTimeToUtcMs(2026, 11, 2, 0, 0, 0, 0, 'America/New_York');
  assert.equal(new Date(fallStart).toISOString(), '2026-11-01T04:00:00.000Z');
  assert.equal(new Date(fallEnd).toISOString(), '2026-11-02T05:00:00.000Z');
  assert.equal((fallEnd - fallStart) / 3600000, 25);
});

test('смещение берётся на текущее мгновение: в Нью-Йорке оно меняется в момент перехода DST', () => {
  const beforeSpring = getZone(new Date('2026-03-08T06:59:59.000Z'), undefined, NEW_YORK);
  const afterSpring = getZone(new Date('2026-03-08T07:00:00.000Z'), undefined, NEW_YORK);
  assert.equal(beforeSpring.local.offsetMinutes, -300);
  assert.equal(beforeSpring.local.hour, 1);
  assert.equal(beforeSpring.local.minute, 59);
  assert.equal(afterSpring.local.offsetMinutes, -240);
  assert.equal(afterSpring.local.hour, 3);
  assert.equal(afterSpring.local.minute, 0);

  const beforeFall = getZone(new Date('2026-11-01T05:30:00.000Z'), undefined, NEW_YORK);
  const afterFall = getZone(new Date('2026-11-01T06:30:00.000Z'), undefined, NEW_YORK);
  assert.equal(beforeFall.local.offsetMinutes, -240);
  assert.equal(beforeFall.local.hour, 1);
  assert.equal(beforeFall.local.minute, 30);
  assert.equal(afterFall.local.offsetMinutes, -300);
  assert.equal(afterFall.local.hour, 1);
  assert.equal(afterFall.local.minute, 30);
});

test('без options getZone использует системные Date-аксессоры: смена TZ меняет час, смещение, подпись и шкалу', () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = 'Europe/Moscow';
    let state = getZone(new Date('2026-01-15T12:00:00.000Z'));
    assert.equal(state.local.offsetMinutes, 180);
    assert.equal(state.local.hour, 15);
    assert.equal(formatTimeZoneLabel(ruT, state.local), 'время московское (UTC+3)');
    assert.deepEqual(boundaryMinutes(state), [0, 240, 420, 540, 780, 1440]);

    process.env.TZ = 'America/New_York';
    state = getZone(new Date('2026-01-15T12:00:00.000Z'));
    assert.equal(state.local.offsetMinutes, -300);
    assert.equal(state.local.hour, 7);
    assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC\u22125)');
    assert.deepEqual(boundaryMinutes(state), [0, 60, 300, 1200, 1380, 1440]);

    state = getZone(new Date('2026-07-15T12:00:00.000Z'));
    assert.equal(state.local.offsetMinutes, -240);
    assert.equal(state.local.hour, 8);
    assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC\u22124)');
    assert.deepEqual(boundaryMinutes(state), [0, 120, 360, 1260, 1440]);

    process.env.TZ = 'Asia/Kolkata';
    state = getZone(new Date('2026-01-15T12:00:00.000Z'));
    assert.equal(state.local.offsetMinutes, 330);
    assert.equal(state.local.hour, 17);
    assert.equal(state.local.minute, 30);
    assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC+5:30)');
    assert.deepEqual(boundaryMinutes(state), [0, 390, 570, 690, 930, 1440]);
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test('подпись «время московское» не подставляется в другой зоне с тем же смещением +3', () => {
  const state = getZone(new Date('2026-01-15T12:00:00.000Z'), undefined, { timeZone: 'Africa/Nairobi' });
  assert.equal(state.local.offsetMinutes, 180);
  assert.equal(state.local.offsetLabel, 'UTC+3');
  assert.equal(state.local.timeZone, 'Africa/Nairobi');
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC+3)');
});
