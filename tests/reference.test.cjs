'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { getZone, isPeak, localWallTimeToUtcMs } = require('../src/schedule.cjs');
const {
  REF_HOLIDAYS,
  refLocalParts,
  refResolveWall,
  refIsPeak,
} = require('./helpers/reference.cjs');

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('независимый эталон тарифа: КАЖДАЯ минута 2026–2027 (1 051 200 случаев) совпадает с isPeak', () => {
  const start = Date.UTC(2026, 0, 1, 0, 0, 0, 0);
  const end = Date.UTC(2028, 0, 1, 0, 0, 0, 0);
  let count = 0;
  let mismatches = 0;
  let firstMismatch = null;
  for (let ms = start; ms < end; ms += 60000) {
    const actual = isPeak(new Date(ms));
    const expected = refIsPeak(ms, REF_HOLIDAYS);
    count += 1;
    if (actual !== expected) {
      mismatches += 1;
      if (firstMismatch === null) firstMismatch = { iso: new Date(ms).toISOString(), actual, expected };
    }
  }
  assert.equal(mismatches, 0, `первое расхождение: ${JSON.stringify(firstMismatch)}`);
  assert.equal(count, 1051200);
});

test('независимый эталон: 2500 случайных мгновений 2024–2029 во всех поясах — getZone согласован по зоне, датам, поясу и сегментам', () => {
  const zones = [...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC', 'Etc/GMT+12', 'Etc/GMT-14'])];
  const random = makeRandom(0x12002026);
  const from = Date.UTC(2024, 0, 1);
  const to = Date.UTC(2030, 0, 1);
  for (let index = 0; index < 2500; index += 1) {
    const epoch = from + Math.floor(random() * (to - from));
    const timeZone = zones[Math.floor(random() * zones.length)];
    const state = getZone(new Date(epoch), undefined, { timeZone });
    const expectedPeak = refIsPeak(epoch, REF_HOLIDAYS);
    const ref = refLocalParts(epoch, timeZone);
    const utc = new Date(epoch);
    const china = new Date(epoch + 8 * 3600000);
    const chinaKey = china.toISOString().slice(0, 10);
    const utcKey = utc.toISOString().slice(0, 10);
    const label = `${new Date(epoch).toISOString()} ${timeZone}`;
    assert.equal(state.peak, expectedPeak, `${label}: peak`);
    assert.equal(state.zone, expectedPeak ? 'peak' : 'off-peak', `${label}: zone`);
    assert.equal(state.isHoliday, REF_HOLIDAYS.has(chinaKey), `${label}: isHoliday`);
    assert.equal(state.isWeekend, utc.getUTCDay() === 0 || utc.getUTCDay() === 6, `${label}: isWeekend`);
    assert.equal(state.isWorkday, !state.isWeekend && !state.isHoliday, `${label}: isWorkday`);
    assert.equal(state.utc.dateKey, utcKey, `${label}: utc.dateKey`);
    assert.equal(state.china.dateKey, chinaKey, `${label}: china.dateKey`);
    assert.equal(state.calendarKnown, china.getUTCFullYear() >= 2026 && china.getUTCFullYear() <= 2027, `${label}: calendarKnown`);
    assert.equal(state.calendarThrough, 2027, `${label}: calendarThrough`);
    assert.equal(state.local.dateKey, ref.dateKey, `${label}: local.dateKey`);
    assert.equal(state.local.hour, ref.hour, `${label}: local.hour`);
    assert.equal(state.local.minute, ref.minute, `${label}: local.minute`);
    assert.equal(state.local.second, ref.second, `${label}: local.second`);
    assert.equal(state.local.millisecond, ref.millisecond, `${label}: local.millisecond`);
    assert.equal(state.local.offsetMinutes, ref.offsetMinutes, `${label}: offsetMinutes`);
    assert.ok(state.segments.length >= 1 && state.segments.length <= 5, `${label}: число сегментов`);
    assert.equal(state.segments[0].startMinute, 0, `${label}: шкала начинается с 00:00`);
    assert.equal(state.segments[state.segments.length - 1].endMinute, 1440, `${label}: шкала заканчивается 24:00`);
    for (let segmentIndex = 0; segmentIndex < state.segments.length; segmentIndex += 1) {
      const segment = state.segments[segmentIndex];
      assert.ok(segment.endMinute > segment.startMinute, `${label}: непустой сегмент ${segmentIndex}`);
      if (segmentIndex > 0) assert.equal(segment.startMinute, state.segments[segmentIndex - 1].endMinute, `${label}: сегменты без разрывов`);
      assert.equal(segment.zone, segment.zone === 'peak' ? 'peak' : 'off-peak');
    }
    assert.ok(state.nextChange.getTime() > epoch, `${label}: nextChange в будущем`);
    assert.equal(isPeak(state.nextChange), !state.peak, `${label}: в момент nextChange зона уже другая`);
  }
});

test('независимый эталон разрешения стенных дат: контрольные дыры, повторы и обычные значения', () => {
  const cases = [
    ['America/Santiago', 2026, 9, 6, 0, 0, 0, 0, '2026-09-06T04:00:00.000Z', 'gap'],
    ['America/Santiago', 2026, 9, 6, 1, 0, 0, 0, '2026-09-06T04:00:00.000Z', 'exact'],
    ['Asia/Beirut', 2026, 3, 29, 0, 0, 0, 0, '2026-03-28T22:00:00.000Z', 'gap'],
    ['Africa/Cairo', 2026, 4, 24, 0, 0, 0, 0, '2026-04-23T22:00:00.000Z', 'gap'],
    ['America/New_York', 2026, 3, 8, 2, 30, 0, 0, '2026-03-08T07:00:00.000Z', 'gap'],
    ['America/New_York', 2026, 11, 1, 1, 30, 0, 0, '2026-11-01T05:30:00.000Z', 'ambiguous'],
    ['America/New_York', 2026, 11, 1, 2, 0, 0, 0, '2026-11-01T07:00:00.000Z', 'exact'],
    ['America/New_York', 2026, 7, 15, 12, 0, 0, 0, '2026-07-15T16:00:00.000Z', 'exact'],
    ['Pacific/Kiritimati', 2026, 1, 16, 0, 0, 0, 0, '2026-01-15T10:00:00.000Z', 'exact'],
    ['Etc/GMT+12', 2026, 1, 15, 0, 0, 0, 0, '2026-01-15T12:00:00.000Z', 'exact'],
    ['Europe/Moscow', 2026, 3, 13, 10, 30, 0, 0, '2026-03-13T07:30:00.000Z', 'exact'],
    ['Asia/Kolkata', 2026, 1, 15, 17, 30, 0, 0, '2026-01-15T12:00:00.000Z', 'exact'],
  ];
  for (const [timeZone, y, mo, d, h, mi, se, ms, expectedIso, expectedKind] of cases) {
    const reference = refResolveWall(y, mo, d, h, mi, se, ms, timeZone);
    assert.equal(new Date(reference.ms).toISOString(), expectedIso, `${timeZone} ${expectedIso}: эталон`);
    assert.equal(reference.kind, expectedKind, `${timeZone} ${expectedIso}: вид`);
    const actual = localWallTimeToUtcMs(y, mo, d, h, mi, se, ms, timeZone);
    assert.equal(new Date(actual).toISOString(), expectedIso, `${timeZone} ${expectedIso}: рабочая функция`);
  }
});

test('независимый эталон разрешения стенных дат: 3000 случайных дат и времён суток во всех поясах', () => {
  const zones = [...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC', 'Etc/GMT+12', 'Etc/GMT-14'])];
  const random = makeRandom(0x1200cafe);
  const startDay = Date.UTC(2025, 0, 1);
  for (let index = 0; index < 3000; index += 1) {
    const dayMs = startDay + Math.floor(random() * (365 * 5)) * 86400000;
    const date = new Date(dayMs);
    const hour = Math.floor(random() * 24);
    const minute = Math.floor(random() * 60);
    const second = Math.floor(random() * 60);
    const ms = Math.floor(random() * 1000);
    const timeZone = zones[Math.floor(random() * zones.length)];
    const reference = refResolveWall(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, minute, second, ms, timeZone);
    const actual = localWallTimeToUtcMs(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, minute, second, ms, timeZone);
    const label = `${timeZone} ${date.toISOString().slice(0, 10)} ${hour}:${minute}:${second}.${ms} (${reference.kind})`;
    assert.equal(actual, reference.ms, label);
    if (reference.kind !== 'gap') {
      const local = refLocalParts(actual, timeZone);
      assert.equal(local.hour, hour, `${label}: час`);
      assert.equal(local.minute, minute, `${label}: минута`);
      assert.equal(local.second, second, `${label}: секунда`);
      assert.equal(local.millisecond, ms, `${label}: миллисекунда`);
    }
  }
});
