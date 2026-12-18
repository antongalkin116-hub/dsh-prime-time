'use strict';

/** Контрактные тесты v1.2: праздники, календарь, неизменяемость, API. */

const test = require('node:test');
const assert = require('node:assert/strict');

const schedule = require('../src/schedule.cjs');
const {
  getZone,
  isPeak,
  getLocalDaySegments,
  localWallTimeToUtcMs,
  getLocalParts,
} = schedule;
const {
  CALENDAR_YEARS,
  CALENDAR_FIRST_YEAR,
  CALENDAR_THROUGH,
} = require('../src/holidays.cjs');

const MOSCOW = Object.freeze({ timeZone: 'Europe/Moscow' });

test('Map/объект: дата считается праздником по наличию ключа, даже если значение undefined, false, null или 0', () => {
  const instant = new Date('2026-03-13T07:30:00.000Z');
  for (const value of [undefined, false, null, 0, '']) {
    const map = new Map([['2026-03-13', value]]);
    const state = getZone(instant, map, MOSCOW);
    assert.equal(state.isHoliday, true, `Map value=${String(value)}`);
    assert.equal(state.zone, 'off-peak');
    assert.equal(state.isWorkday, false);
    assert.equal(isPeak(instant, map), false);
    assert.deepEqual(
      state.segments.map((segment) => segment.zone),
      ['off-peak'],
      'шкала целиком зелёная, как и требует праздник',
    );
    assert.equal(state.nextChange.toISOString(), '2026-03-16T01:00:00.000Z', 'следующая смена перескакивает праздничную пятницу и выходные');
    assert.deepEqual(getZone(instant).segments.map((s) => s.zone), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  }
  for (const value of [undefined, false, null, 0]) {
    const state = getZone(instant, { '2026-03-13': value }, MOSCOW);
    assert.equal(state.isHoliday, true, `object value=${String(value)}`);
    assert.equal(state.zone, 'off-peak');
    assert.equal(state.nextChange.toISOString(), '2026-03-16T01:00:00.000Z');
  }
});

test('isPeak и getLocalDaySegments используют то же членство по ключу, что и getZone', () => {
  const instant = new Date('2026-03-13T07:30:00.000Z');
  const map = new Map([['2026-03-13', undefined]]);
  assert.equal(isPeak(instant, map), false);
  assert.deepEqual(getLocalDaySegments(instant, map, MOSCOW).map((s) => s.zone), ['off-peak']);
  assert.equal(isPeak(instant, map), getZone(instant, map).peak);
});

test('дубликаты дат в массиве и Set схлопываются, поведение как у одного праздника', () => {
  const instant = new Date('2026-03-13T07:30:00.000Z');
  for (const input of [['2026-03-13', '2026-03-13'], new Set(['2026-03-13', '2026-03-13'])]) {
    const state = getZone(instant, input, MOSCOW);
    assert.equal(state.isHoliday, true);
    assert.equal(state.zone, 'off-peak');
    assert.deepEqual(state.segments.map((s) => s.zone), ['off-peak']);
  }
});

test('валидные праздники: високосные 2024-02-29 и 2028-02-29 принимаются, обычные границы дат тоже', () => {
  const date = new Date('2024-02-29T07:30:00.000Z');
  assert.equal(getZone(date, ['2024-02-29']).isHoliday, true);
  assert.equal(getZone(date, new Set(['2024-02-29'])).isHoliday, true);
  assert.equal(getZone(date, new Map([['2024-02-29', false]])).isHoliday, true);
  assert.equal(getZone(new Date('2028-02-29T07:30:00.000Z'), { '2028-02-29': undefined }).isHoliday, true);
  assert.equal(getZone(new Date('2026-04-30T07:30:00.000Z'), ['2026-04-30']).isHoliday, true);
  assert.equal(getZone(new Date('2026-12-31T07:30:00.000Z'), ['2026-12-31']).isHoliday, true);
});

test('битые и несуществующие даты праздников отвергаются с RangeError, а не игнорируются', () => {
  const bad = [
    '2026-13-99', '2026-02-29', '2026-02-30', '2026-04-31', '2026-00-10', '2026-01-00',
    '1900-02-29', '2026-1-01', '2026-01-1', '2026/01/01', '2026-01-01T00:00:00Z',
    ' 2026-01-01', '2026-01-01 ', '20260101', '', 'abcd-ef-gh', '0026-02-29x',
  ];
  for (const key of bad) {
    assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), [key]), RangeError, `массив: ${key}`);
    assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), new Set([key])), RangeError, `Set: ${key}`);
    assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), new Map([[key, false]])), RangeError, `Map: ${key}`);
    assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), { [key]: undefined }), RangeError, `объект: ${key}`);
    assert.throws(() => isPeak(new Date('2026-03-13T07:30:00Z'), [key]), RangeError, `isPeak: ${key}`);
  }
});

test('неверный тип контейнера или ключа праздника — TypeError', () => {
  const instant = new Date('2026-03-13T07:30:00Z');
  for (const container of [null, 123, '2026-03-13', new Date(), /x/, () => {}]) {
    assert.throws(() => getZone(instant, container), TypeError);
  }
  assert.throws(() => getZone(instant, new Map([[20260313, true]])), TypeError);
  assert.throws(() => getZone(instant, new Set([20260313])), TypeError);
  assert.throws(() => getZone(instant, [null]), TypeError);
  assert.throws(() => getZone(instant, [undefined]), TypeError);
  assert.throws(() => getZone(instant, new Map([[new Date(), true]])), TypeError);
  // Обычный объект без прототипа поддерживается; унаследованные ключи не считаются праздниками.
  const nullProto = Object.create(null);
  nullProto['2026-03-13'] = false;
  assert.equal(getZone(instant, nullProto).isHoliday, true);
  const inherited = Object.create({ '2026-03-13': true });
  assert.throws(() => getZone(instant, inherited), TypeError, 'объект с чужим прототипом не принимается как список дат');
});

test('календарь: calendarKnown/calendarThrough описывают официальный охват 2026–2027', () => {
  assert.deepEqual(CALENDAR_YEARS, [2026, 2027]);
  assert.equal(CALENDAR_FIRST_YEAR, 2026);
  assert.equal(CALENDAR_THROUGH, 2027);
  const inRange = getZone(new Date('2026-03-13T07:30:00Z'));
  assert.equal(inRange.calendarKnown, true);
  assert.equal(inRange.calendarThrough, 2027);
  assert.equal(getZone(new Date('2027-12-31T10:00:00Z')).calendarKnown, true);

  // По китайской дате уже 1 января 2028 (16:00 UTC 31.12.2027) — календарь кончился.
  const china2028 = getZone(new Date('2027-12-31T16:00:00Z'));
  assert.equal(china2028.china.dateKey, '2028-01-01');
  assert.equal(china2028.calendarKnown, false);
  assert.equal(china2028.calendarThrough, 2027);
});

test('3 января 2028: календарь неизвестен, но обычное правило пн–пт UTC работает', () => {
  const state = getZone(new Date('2028-01-03T09:00:00.000Z'), undefined, MOSCOW);
  assert.equal(state.utc.dateKey, '2028-01-03');
  assert.equal(state.utc.weekday, 1, 'понедельник UTC');
  assert.equal(state.china.dateKey, '2028-01-03');
  assert.equal(state.zone, 'peak', '09:00 UTC в понедельник — окно 06:00–10:00');
  assert.equal(state.isHoliday, false, 'праздники 2028 не зашиты — обычный будний день');
  assert.equal(state.calendarKnown, false);
  assert.equal(state.calendarThrough, 2027);
  assert.equal(state.holiday, null);
  assert.equal(isPeak(new Date('2028-01-03T09:00:00.000Z')), true);
});

test('результат и вложенные части заморожены; Date-поля — новые копии, их мутация не меняет состояние', () => {
  const state = getZone(new Date('2026-03-13T07:30:00.000Z'), undefined, MOSCOW);
  assert.equal(Object.isFrozen(state), true);
  assert.equal(Object.isFrozen(state.utc), true);
  assert.equal(Object.isFrozen(state.china), true);
  assert.equal(Object.isFrozen(state.local), true);
  assert.equal(Object.isFrozen(state.segments), true);
  assert.equal(Object.isFrozen(state.segments[0]), true);
  assert.equal(Object.isFrozen(state.nextChangeUtc), true);
  assert.equal(Object.isFrozen(state.nextChangeLocal), true);
  assert.throws(() => { state.zone = 'peak'; }, TypeError);
  assert.throws(() => { state.local.hour = 0; }, TypeError);
  assert.throws(() => { state.nextChange = new Date(0); }, TypeError);

  const originalNow = state.now.getTime();
  const originalNext = state.nextChange.getTime();
  const nowCopy = state.now;
  const nextCopy = state.nextChange;
  assert.notEqual(nowCopy, state.now, 'каждое обращение к now возвращает новую копию');
  assert.notEqual(nextCopy, state.nextChange, 'каждое обращение к nextChange возвращает новую копию');
  nowCopy.setTime(0);
  nextCopy.setTime(0);
  assert.equal(state.now.getTime(), originalNow);
  assert.equal(state.nextChange.getTime(), originalNext);
});

test('устаревшие жёстко-московские экспорты и CHINA_OFFSET_MS удалены из публичного API', () => {
  assert.equal('mskDate' in schedule, false);
  assert.equal('getMoscowParts' in schedule, false);
  assert.equal('CHINA_OFFSET_MS' in schedule, false);
  assert.equal('CHINA_OFFSET_MINUTES' in schedule, true);
});

test('isPeak — облегчённая проверка: не обращается к Intl/локальному форматированию', () => {
  const original = Intl.DateTimeFormat;
  let calls = 0;
  Intl.DateTimeFormat = function throwingDateTimeFormat() {
    calls += 1;
    throw new Error('isPeak не должен вызывать Intl.DateTimeFormat');
  };
  try {
    assert.equal(isPeak(new Date('2026-03-13T07:30:00.000Z')), true);
    assert.equal(isPeak(new Date('2026-03-13T05:30:00.000Z')), false);
    assert.equal(calls, 0);
  } finally {
    Intl.DateTimeFormat = original;
  }
});

test('localWallTimeToUtcMs проверяет диапазоны компонент и сообщает о несуществующем локальном времени понятно', () => {
  assert.throws(() => localWallTimeToUtcMs(2026, 13, 1, 0, 0, 0, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 2, 29, 0, 0, 0, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 1, 1, 24, 0, 0, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 1, 1, 0, 60, 0, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 1, 1, 0, 0, 60, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 1, 1, 0, 0, 0, 1000, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026.5, 1, 1, 0, 0, 0, 0, 'UTC'), RangeError);
  assert.throws(() => localWallTimeToUtcMs(2026, 1, 1, 0, 0, 0, 0, 'Not/AZone'), RangeError);
  // 2024-02-29 — реальный високосный день.
  assert.equal(new Date(localWallTimeToUtcMs(2024, 2, 29, 0, 0, 0, 0, 'UTC')).toISOString(), '2024-02-29T00:00:00.000Z');
  assert.equal(getLocalParts(new Date(localWallTimeToUtcMs(2024, 2, 29, 12, 34, 56, 789, 'UTC')), 'UTC').hour, 12);
});
