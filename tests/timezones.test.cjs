'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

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

// Системный путь getZone(new Date()) без options проверяется в НАСТОЯЩИХ дочерних
// процессах с TZ=...: внутрипроцессная запись process.env.TZ на Windows и части
// версий Node может не примениться к уже созданным Date-аксессорам. stdio:'inherit'
// выбран намеренно: дочерний вывод виден в отчёте, а статус выхода проверяется здесь.
const TZ_PROBE = join(__dirname, 'helpers', 'tz-probe.cjs');
for (const zone of ['Europe/Moscow', 'America/New_York', 'Asia/Kolkata', 'Pacific/Kiritimati', 'Etc/GMT+12', 'UTC']) {
  test(`дочерний процесс TZ=${zone}: getZone без options даёт местный час, смещение, подпись и шкалу`, () => {
    const result = spawnSync(process.execPath, [TZ_PROBE], {
      env: { ...process.env, TZ: zone },
      stdio: 'inherit',
    });
    assert.equal(result.error, undefined, `не удалось запустить дочерний процесс: ${result.error}`);
    assert.equal(result.status, 0, `дочерний процесс TZ=${zone} завершился со статусом ${result.status}`);
  });
}

// ───────────────────────── v1.2: DST-дыры и повторяющийся час ─────────────────────────

test('Santiago 06.09.2026: полночь не существует → первый действительный момент после разрыва, 04:00Z (01:00 −03)', () => {
  const ms = localWallTimeToUtcMs(2026, 9, 6, 0, 0, 0, 0, 'America/Santiago');
  assert.equal(new Date(ms).toISOString(), '2026-09-06T04:00:00.000Z');
  const local = getLocalParts(new Date(ms), 'America/Santiago');
  assert.deepEqual([local.dateKey, local.hour, local.minute, local.offsetMinutes], ['2026-09-06', 1, 0, -180]);
  // Первый момент после разрыва — это и есть запрошенная локальная полночь по правилу «первый валидный после дыры».
  assert.equal(new Date(ms - 1).getTime(), Date.parse('2026-09-06T03:59:59.999Z'));
  const before = getLocalParts(new Date(ms - 1), 'America/Santiago');
  assert.deepEqual([before.dateKey, before.hour, before.minute, before.offsetMinutes], ['2026-09-05', 23, 59, -240]);
  // Ровно 01:00 уже существует и даёт тот же момент.
  assert.equal(localWallTimeToUtcMs(2026, 9, 6, 1, 0, 0, 0, 'America/Santiago'), ms);
  // Середина несуществующего часа 00:30 → тот же первый валидный момент после разрыва.
  assert.equal(localWallTimeToUtcMs(2026, 9, 6, 0, 30, 0, 0, 'America/Santiago'), ms);
});

test('Santiago 06.09.2026: локальные сутки начинаются в 04:00Z, длятся 23 часа и не захватывают 23:00 предыдущего дня', () => {
  const start = localWallTimeToUtcMs(2026, 9, 6, 0, 0, 0, 0, 'America/Santiago');
  const end = localWallTimeToUtcMs(2026, 9, 7, 0, 0, 0, 0, 'America/Santiago');
  assert.equal(new Date(start).toISOString(), '2026-09-06T04:00:00.000Z');
  assert.equal(new Date(end).toISOString(), '2026-09-07T03:00:00.000Z');
  assert.equal((end - start) / 3600000, 23);
  const state = getZone(new Date('2026-09-06T12:00:00Z'), undefined, { timeZone: 'America/Santiago' });
  assert.equal(state.local.dateKey, '2026-09-06');
  assert.equal(state.local.offsetMinutes, -180);
  const bounds = boundaryMinutes(state);
  assert.deepEqual(bounds, [0, 1320, 1440]);
  assert.deepEqual(segmentZones(state), ['off-peak', 'peak']);
  // Красный вечерний участок 22:00–24:00 — это понедельник 01–04 UTC, уже после перехода.
  assert.equal(new Date(start).toISOString() < new Date('2026-09-06T04:00:00Z').toISOString(), false);
});

test('Beirut 29.03.2026: полуночная дыра → 22:00Z 28 марта (01:00 +03), а не полночь по старому смещению', () => {
  const ms = localWallTimeToUtcMs(2026, 3, 29, 0, 0, 0, 0, 'Asia/Beirut');
  assert.equal(new Date(ms).toISOString(), '2026-03-28T22:00:00.000Z');
  const local = getLocalParts(new Date(ms), 'Asia/Beirut');
  assert.deepEqual([local.dateKey, local.hour, local.minute, local.offsetMinutes], ['2026-03-29', 1, 0, 180]);
  const before = getLocalParts(new Date(ms - 1), 'Asia/Beirut');
  assert.deepEqual([before.dateKey, before.hour, before.minute, before.offsetMinutes], ['2026-03-28', 23, 59, 120]);
  assert.equal(localWallTimeToUtcMs(2026, 3, 29, 0, 30, 0, 0, 'Asia/Beirut'), ms);
  assert.equal(localWallTimeToUtcMs(2026, 3, 29, 1, 0, 0, 0, 'Asia/Beirut'), ms);
});

test('Cairo 24.04.2026: полуночная дыра → 22:00Z 23 апреля (01:00 +03)', () => {
  const ms = localWallTimeToUtcMs(2026, 4, 24, 0, 0, 0, 0, 'Africa/Cairo');
  assert.equal(new Date(ms).toISOString(), '2026-04-23T22:00:00.000Z');
  const local = getLocalParts(new Date(ms), 'Africa/Cairo');
  assert.deepEqual([local.dateKey, local.hour, local.minute, local.offsetMinutes], ['2026-04-24', 1, 0, 180]);
  const before = getLocalParts(new Date(ms - 1), 'Africa/Cairo');
  assert.deepEqual([before.dateKey, before.hour, before.minute, before.offsetMinutes], ['2026-04-23', 23, 59, 120]);
  assert.equal(localWallTimeToUtcMs(2026, 4, 24, 0, 15, 0, 0, 'Africa/Cairo'), ms);
});

test('New York 08.03.2026 02:30 не существует → первый валидный после дыры: 07:00Z (03:00 EDT), а не 01:30', () => {
  const ms = localWallTimeToUtcMs(2026, 3, 8, 2, 30, 0, 0, 'America/New_York');
  assert.equal(new Date(ms).toISOString(), '2026-03-08T07:00:00.000Z');
  const local = getLocalParts(new Date(ms), 'America/New_York');
  assert.deepEqual([local.dateKey, local.hour, local.minute, local.offsetMinutes], ['2026-03-08', 3, 0, -240]);
  const before = getLocalParts(new Date(ms - 1), 'America/New_York');
  assert.deepEqual([before.hour, before.minute, before.second, before.offsetMinutes], [1, 59, 59, -300]);
  // Любое время внутри дыры 02:00–02:59:59.999 отображается на первый момент после разрыва.
  for (const [h, m, s, milli] of [[2, 0, 0, 0], [2, 0, 0, 1], [2, 30, 0, 0], [2, 59, 59, 999]]) {
    assert.equal(localWallTimeToUtcMs(2026, 3, 8, h, m, s, milli, 'America/New_York'), ms, `${h}:${m}:${s}.${milli}`);
  }
  // 01:59:59.999 и 03:00:00.000 — уже существующие моменты по разные стороны.
  assert.equal(new Date(localWallTimeToUtcMs(2026, 3, 8, 1, 59, 59, 999, 'America/New_York')).toISOString(), '2026-03-08T06:59:59.999Z');
  assert.equal(new Date(localWallTimeToUtcMs(2026, 3, 8, 3, 0, 0, 0, 'America/New_York')).toISOString(), '2026-03-08T07:00:00.000Z');
});

test('New York fall-back 01.11.2026 01:30 повторяется → выбирается ПЕРВОЕ вхождение (EDT, 05:30Z)', () => {
  const ms = localWallTimeToUtcMs(2026, 11, 1, 1, 30, 0, 0, 'America/New_York');
  assert.equal(new Date(ms).toISOString(), '2026-11-01T05:30:00.000Z');
  const first = getLocalParts(new Date(ms), 'America/New_York');
  const second = getLocalParts(new Date(ms + 3600000), 'America/New_York');
  assert.deepEqual([first.dateKey, first.hour, first.minute, first.offsetMinutes], ['2026-11-01', 1, 30, -240]);
  assert.deepEqual([second.dateKey, second.hour, second.minute, second.offsetMinutes], ['2026-11-01', 1, 30, -300]);
  assert.equal(new Date(ms - 1).getTime(), Date.parse('2026-11-01T05:29:59.999Z'));
  const before = getLocalParts(new Date(ms - 1), 'America/New_York');
  assert.deepEqual([before.hour, before.minute, before.second, before.offsetMinutes], [1, 29, 59, -240]);
  // Граница повтора: 01:00 и 01:59:59.999 выбирают первое вхождение, 02:00 — уже однозначное ESТ.
  assert.equal(new Date(localWallTimeToUtcMs(2026, 11, 1, 1, 0, 0, 0, 'America/New_York')).toISOString(), '2026-11-01T05:00:00.000Z');
  assert.equal(new Date(localWallTimeToUtcMs(2026, 11, 1, 1, 59, 59, 999, 'America/New_York')).toISOString(), '2026-11-01T05:59:59.999Z');
  assert.equal(new Date(localWallTimeToUtcMs(2026, 11, 1, 2, 0, 0, 0, 'America/New_York')).toISOString(), '2026-11-01T07:00:00.000Z');
  // Сутки fall-back длятся 25 часов и начинаются в 04:00Z (00:00 EDT — первое вхождение).
  const start = localWallTimeToUtcMs(2026, 11, 1, 0, 0, 0, 0, 'America/New_York');
  const end = localWallTimeToUtcMs(2026, 11, 2, 0, 0, 0, 0, 'America/New_York');
  assert.equal(new Date(start).toISOString(), '2026-11-01T04:00:00.000Z');
  assert.equal(new Date(end).toISOString(), '2026-11-02T05:00:00.000Z');
  assert.equal((end - start) / 3600000, 25);
});

test('UTC+14 (Pacific/Kiritimati) и UTC−12 (Etc/GMT+12): местные сутки, шкала и подпись на краях диапазона', () => {
  const plus14 = getZone(new Date('2026-01-15T12:00:00Z'), undefined, { timeZone: 'Pacific/Kiritimati' });
  assert.equal(plus14.local.dateKey, '2026-01-16');
  assert.equal(plus14.local.hour, 2);
  assert.equal(plus14.local.offsetMinutes, 840);
  assert.equal(plus14.local.offsetLabel, 'UTC+14');
  assert.equal(formatTimeZoneLabel(ruT, plus14.local), 'время вашего компьютера (UTC+14)');
  assert.deepEqual(boundaryMinutes(plus14), [0, 900, 1080, 1200, 1440]);
  const plus14midnight = new Date(localWallTimeToUtcMs(2026, 1, 16, 0, 0, 0, 0, 'Pacific/Kiritimati'));
  assert.equal(plus14midnight.toISOString(), '2026-01-15T10:00:00.000Z');

  const minus12 = getZone(new Date('2026-01-15T12:00:00Z'), undefined, { timeZone: 'Etc/GMT+12' });
  assert.equal(minus12.local.dateKey, '2026-01-15');
  assert.equal(minus12.local.hour, 0);
  assert.equal(minus12.local.offsetMinutes, -720);
  assert.equal(minus12.local.offsetLabel, 'UTC\u221212');
  assert.equal(formatTimeZoneLabel(ruT, minus12.local), 'время вашего компьютера (UTC\u221212)');
  assert.deepEqual(boundaryMinutes(minus12), [0, 780, 960, 1080, 1320, 1440]);
  const minus12midnight = new Date(localWallTimeToUtcMs(2026, 1, 15, 0, 0, 0, 0, 'Etc/GMT+12'));
  assert.equal(minus12midnight.toISOString(), '2026-01-15T12:00:00.000Z');
});

test('подпись «время московское» не подставляется в другой зоне с тем же смещением +3', () => {
  const state = getZone(new Date('2026-01-15T12:00:00.000Z'), undefined, { timeZone: 'Africa/Nairobi' });
  assert.equal(state.local.offsetMinutes, 180);
  assert.equal(state.local.offsetLabel, 'UTC+3');
  assert.equal(state.local.timeZone, 'Africa/Nairobi');
  assert.equal(formatTimeZoneLabel(ruT, state.local), 'время вашего компьютера (UTC+3)');
});
