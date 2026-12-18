'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  localWallTimeToUtcMs,
  getLocalParts,
  getUtcParts,
  getChinaParts,
  getZone,
  isPeak,
  formatUtcOffset,
} = require('../src/schedule.cjs');
const {
  OFFICIAL_NOTICES,
  HOLIDAY_RANGES,
  HOLIDAY_DATES,
  HOLIDAYS_BY_DATE,
  ADJUSTED_WORKING_WEEKENDS,
  CALENDAR_YEARS,
  CALENDAR_FIRST_YEAR,
  CALENDAR_THROUGH,
} = require('../src/holidays.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');

const RU_WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MOSCOW = Object.freeze({ timeZone: 'Europe/Moscow' });

/** Московские настенные часы для современных дат (через публичный конвертер, без жёсткого +3). */
function moscowDate(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0) {
  return new Date(localWallTimeToUtcMs(year, month, day, hour, minute, second, millisecond, 'Europe/Moscow'));
}

function moscowParts(date) {
  return getLocalParts(date, 'Europe/Moscow');
}

function assertZone(date, expectedZone, message) {
  const state = getZone(date);
  assert.equal(state.zone, expectedZone, message);
  assert.equal(state.peak, expectedZone === 'peak', `${message}: peak согласован с zone`);
  assert.equal(isPeak(date), expectedZone === 'peak', `${message}: isPeak согласован с getZone`);
  return state;
}

// ───────────────────────── Контрольные точки (Москва = UTC+3) ─────────────────────────

test('пятница 10:30 (МСК) → peak', () => {
  const date = moscowDate(2026, 3, 13, 10, 30);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'пятница');
  assertZone(date, 'peak', 'пятница 10:30');
});

test('пятница 13:30 (МСК) → off-peak', () => {
  const date = moscowDate(2026, 3, 13, 13, 30);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'пятница');
  assertZone(date, 'off-peak', 'пятница 13:30');
});

test('четверг 08:00 (МСК) → off-peak', () => {
  const date = moscowDate(2026, 3, 12, 8, 0);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'четверг');
  assertZone(date, 'off-peak', 'четверг 08:00');
});

test('четверг 09:30 (МСК) → peak', () => {
  const date = moscowDate(2026, 3, 12, 9, 30);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'четверг');
  assertZone(date, 'peak', 'четверг 09:30');
});

test('понедельник 04:30 (МСК) → peak', () => {
  const date = moscowDate(2026, 3, 16, 4, 30);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'понедельник');
  assertZone(date, 'peak', 'понедельник 04:30');
});

test('понедельник 07:30 (МСК) → off-peak', () => {
  const date = moscowDate(2026, 3, 16, 7, 30);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'понедельник');
  assertZone(date, 'off-peak', 'понедельник 07:30');
});

test('суббота по Москве — в каждый час :00 и :30 → off-peak', () => {
  const date = moscowDate(2026, 3, 14, 0, 0);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'суббота');
  for (let hour = 0; hour < 24; hour += 1) {
    for (const minute of [0, 30]) {
      const state = assertZone(moscowDate(2026, 3, 14, hour, minute), 'off-peak', `суббота ${hour}:${minute}`);
      // Поздним вечером пятницы по UTC в Москве уже суббота, но зона всё равно
      // off-peak: окна peak (01–04 и 06–10 UTC) к этому времени закончились.
      if (hour >= 3) assert.equal(state.isWeekend, true);
    }
  }
});

test('воскресенье по Москве — в каждый час :00 и :30 → off-peak', () => {
  const date = moscowDate(2026, 3, 15, 0, 0);
  assert.equal(RU_WEEKDAYS[moscowParts(date).weekday], 'воскресенье');
  for (let hour = 0; hour < 24; hour += 1) {
    for (const minute of [0, 30]) {
      const state = assertZone(moscowDate(2026, 3, 15, hour, minute), 'off-peak', `воскресенье ${hour}:${minute}`);
      if (hour >= 3) assert.equal(state.isWeekend, true);
    }
  }
});

test('четверг 1 октября 2026 (Национальный день КНР) → off-peak в часы обычного peak', () => {
  for (const [hour, minute] of [[4, 30], [6, 59], [9, 30], [12, 59]]) {
    const state = assertZone(moscowDate(2026, 10, 1, hour, minute), 'off-peak', `1 октября ${hour}:${minute}`);
    assert.equal(state.isHoliday, true);
    assert.equal(state.isWeekend, false, 'праздник выпал на будний день');
    assert.equal(state.isWorkday, false);
    assert.equal(state.holiday.nameRu, 'Национальный день КНР');
    assert.equal(state.holiday.dateKey, '2026-10-01');
  }
});

test('ровно 04:00 (МСК) → peak; 03:59:59.999 → off-peak', () => {
  assertZone(moscowDate(2026, 3, 12, 4, 0, 0, 0), 'peak', '04:00:00.000');
  assertZone(moscowDate(2026, 3, 12, 3, 59, 59, 999), 'off-peak', '03:59:59.999');
});

test('ровно 07:00 (МСК) → off-peak; 06:59:59.999 → peak', () => {
  assertZone(moscowDate(2026, 3, 12, 7, 0, 0, 0), 'off-peak', '07:00:00.000');
  assertZone(moscowDate(2026, 3, 12, 6, 59, 59, 999), 'peak', '06:59:59.999');
});

test('ровно 09:00 (МСК) → peak; 08:59:59.999 → off-peak', () => {
  assertZone(moscowDate(2026, 3, 12, 9, 0, 0, 0), 'peak', '09:00:00.000');
  assertZone(moscowDate(2026, 3, 12, 8, 59, 59, 999), 'off-peak', '08:59:59.999');
});

test('ровно 13:00 (МСК) → off-peak; 12:59:59.999 → peak', () => {
  assertZone(moscowDate(2026, 3, 12, 13, 0, 0, 0), 'off-peak', '13:00:00.000');
  assertZone(moscowDate(2026, 3, 12, 12, 59, 59, 999), 'peak', '12:59:59.999');
});

// ───────────────────────── Официальное правило прямо в UTC ─────────────────────────

test('UTC-окна четверга: 01:00–04:00 и 06:00–10:00, границы с точностью до миллисекунд', () => {
  const checks = [
    ['2026-03-12T00:59:59.999Z', 'off-peak'],
    ['2026-03-12T01:00:00.000Z', 'peak'],
    ['2026-03-12T03:59:59.999Z', 'peak'],
    ['2026-03-12T04:00:00.000Z', 'off-peak'],
    ['2026-03-12T05:59:59.999Z', 'off-peak'],
    ['2026-03-12T06:00:00.000Z', 'peak'],
    ['2026-03-12T09:59:59.999Z', 'peak'],
    ['2026-03-12T10:00:00.000Z', 'off-peak'],
    ['2026-03-12T23:59:59.999Z', 'off-peak'],
  ];
  for (const [iso, expected] of checks) assertZone(new Date(iso), expected, iso);
});

test('будни определяются по UTC: суббота и воскресенье UTC целиком off-peak', () => {
  for (const iso of ['2026-03-14T02:00:00Z', '2026-03-14T08:00:00Z', '2026-03-15T02:00:00Z', '2026-03-15T08:00:00Z']) {
    const state = assertZone(new Date(iso), 'off-peak', iso);
    assert.equal(state.isWeekend, true);
    assert.equal(state.isWorkday, false);
  }
});

test('UTC-вход даёт те же границы: 01:00Z → peak, 04:00Z → off, 06:00Z → peak, 10:00Z → off', () => {
  assertZone(new Date('2026-03-13T01:00:00.000Z'), 'peak', '01:00Z = 04:00 МСК');
  assertZone(new Date('2026-03-13T04:00:00.000Z'), 'off-peak', '04:00Z = 07:00 МСК');
  assertZone(new Date('2026-03-13T06:00:00.000Z'), 'peak', '06:00Z = 09:00 МСК');
  assertZone(new Date('2026-03-13T10:00:00.000Z'), 'off-peak', '10:00Z = 13:00 МСК');
});

// ───────────────────────── Праздник определяется по китайской дате (UTC+8) ─────────────────────────

test('китайская дата переключается в 16:00 UTC предыдущего дня (UTC+8)', () => {
  const before = getChinaParts(new Date('2026-09-30T15:59:59.999Z'));
  assert.equal(before.dateKey, '2026-09-30');
  assert.equal(before.hour, 23);
  const at = getChinaParts(new Date('2026-09-30T16:00:00.000Z'));
  assert.equal(at.dateKey, '2026-10-01');
  assert.equal(at.hour, 0);
  assert.equal(at.offsetLabel, 'UTC+8');
});

test('праздник КНР наступает по китайской дате, даже когда в Москве и Нью-Йорке ещё 30 сентября', () => {
  const instant = new Date('2026-09-30T16:30:00.000Z');
  const moscow = getZone(instant, undefined, MOSCOW);
  assert.equal(moscow.local.dateKey, '2026-09-30');
  assert.equal(moscow.local.hour, 19);
  assert.equal(moscow.isHoliday, true, 'в Китае уже 1 октября 00:30');
  assert.equal(moscow.holiday.dateKey, '2026-10-01');
  assert.equal(moscow.holiday.nameRu, 'Национальный день КНР');

  const newYork = getZone(instant, undefined, { timeZone: 'America/New_York' });
  assert.equal(newYork.local.dateKey, '2026-09-30');
  assert.equal(newYork.local.hour, 12);
  assert.equal(newYork.isHoliday, true, 'праздник всё равно по Китаю, а не по локальной дате');
});

test('праздничный день заканчивается по китайской дате: 7 октября 16:30 UTC — уже 8 октября в Китае, не праздник', () => {
  const moscow = getZone(new Date('2026-10-07T16:30:00.000Z'), undefined, MOSCOW);
  assert.equal(moscow.local.dateKey, '2026-10-07');
  assert.equal(moscow.local.hour, 19);
  assert.equal(moscow.isHoliday, false);
  assert.equal(moscow.isWorkday, true);
  assert.equal(moscow.isWeekend, false);
});

test('внутри рабочих окон 01:00–10:00 UTC китайская дата совпадает с UTC: 1 октября 07:30 UTC — праздник', () => {
  const state = getZone(new Date('2026-10-01T07:30:00.000Z'));
  assert.equal(state.utc.dateKey, '2026-10-01');
  assert.equal(state.china.dateKey, '2026-10-01');
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.isHoliday, true);
});

test('канун 1 октября 2026 в 15:59:59 UTC — ещё не праздник; в 16:00 UTC — уже праздник', () => {
  const before = getZone(new Date('2026-09-30T15:59:59.999Z'));
  assert.equal(before.isHoliday, false);
  assert.equal(before.isWorkday, true);
  const after = getZone(new Date('2026-09-30T16:00:00.000Z'));
  assert.equal(after.isHoliday, true);
  assert.equal(after.isWorkday, false);
});

// ───────────────────────── Москва: локальные поля и совместимость ─────────────────────────

test('Москва = UTC+3: 07:40Z — это пятница 10:40 по Москве', () => {
  const parts = moscowParts(new Date('2026-03-13T07:40:00.000Z'));
  assert.equal(parts.dateKey, '2026-03-13');
  assert.equal(parts.weekday, 5);
  assert.equal(parts.hour, 10);
  assert.equal(parts.minute, 40);
  const local = getZone(new Date('2026-03-13T07:40:00.000Z'), undefined, MOSCOW).local;
  assert.equal(local.dateKey, '2026-03-13');
  assert.equal(local.offsetMinutes, 180);
  assert.equal(local.offsetLabel, 'UTC+3');
  assert.equal(local.timeZone, 'Europe/Moscow');
  const crossing = moscowParts(new Date('2026-03-12T22:30:00.000Z'));
  assert.equal(crossing.dateKey, '2026-03-13');
  assert.equal(crossing.hour, 1);
  assert.equal(crossing.weekday, 5);
});

test('пятница 10:30: следующая смена — сегодня 13:00 МСК', () => {
  const state = getZone(moscowDate(2026, 3, 13, 10, 30), undefined, MOSCOW);
  assert.equal(state.nextChange.getTime(), moscowDate(2026, 3, 13, 13, 0).getTime());
  assert.equal(state.nextChangeLocal.dateKey, '2026-03-13');
  assert.equal(state.nextChangeLocal.hour, 13);
  assert.equal(state.nextChange.toISOString(), '2026-03-13T10:00:00.000Z');
  assert.equal(state.nextChangeUtc.dateKey, '2026-03-13');
  assert.equal(state.nextChangeUtc.hour, 10);
});

test('пятница 12:59:59.999 → ещё peak и смена в 13:00; в 13:00:00.000 → уже off-peak и смена в понедельник 04:00', () => {
  const before = getZone(moscowDate(2026, 3, 13, 12, 59, 59, 999), undefined, MOSCOW);
  assert.equal(before.zone, 'peak');
  assert.equal(before.nextChange.getTime(), moscowDate(2026, 3, 13, 13, 0).getTime());
  const after = getZone(moscowDate(2026, 3, 13, 13, 0, 0, 0), undefined, MOSCOW);
  assert.equal(after.zone, 'off-peak');
  assert.equal(after.nextChange.getTime(), moscowDate(2026, 3, 16, 4, 0).getTime());
  assert.equal(after.nextChangeLocal.dateKey, '2026-03-16');
  assert.equal(after.nextChangeLocal.hour, 4);
  assert.equal(after.nextChangeLocal.weekday, 1);
});

test('четверг 08:00 → следующая смена сегодня 09:00; понедельник 07:30 → сегодня 09:00', () => {
  const thursday = getZone(moscowDate(2026, 3, 12, 8, 0), undefined, MOSCOW);
  assert.equal(thursday.nextChange.getTime(), moscowDate(2026, 3, 12, 9, 0).getTime());
  const monday = getZone(moscowDate(2026, 3, 16, 7, 30), undefined, MOSCOW);
  assert.equal(monday.nextChange.getTime(), moscowDate(2026, 3, 16, 9, 0).getTime());
});

test('в середине длинных праздников КНР следующая смена перескакивает все праздничные дни', () => {
  const during = getZone(moscowDate(2026, 10, 1, 10, 30), undefined, MOSCOW);
  assert.equal(during.zone, 'off-peak');
  assert.equal(during.nextChange.getTime(), moscowDate(2026, 10, 8, 4, 0).getTime());
  assert.equal(during.nextChangeLocal.dateKey, '2026-10-08');

  const eve = getZone(moscowDate(2026, 9, 30, 13, 30), undefined, MOSCOW);
  assert.equal(eve.zone, 'off-peak');
  assert.equal(eve.nextChange.getTime(), moscowDate(2026, 10, 8, 4, 0).getTime());
});

test('Дуаньу 2027 (среда 9 июня) — off-peak, следующий peak в четверг 10 июня 04:00 МСК', () => {
  const state = getZone(moscowDate(2027, 6, 9, 10, 30), undefined, MOSCOW);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.isHoliday, true);
  assert.equal(state.nextChange.getTime(), moscowDate(2027, 6, 10, 4, 0).getTime());
});

test('после 13:00 в четверг 31 декабря 2026 следующая смена перескакивает Новый год 2027 до понедельника 4 января 04:00 МСК', () => {
  const state = getZone(moscowDate(2026, 12, 31, 13, 30), undefined, MOSCOW);
  assert.equal(state.zone, 'off-peak');
  // 1 января 2027 — пятница, праздник; 2–3 января — выходные; 4 января — понедельник.
  assert.equal(state.nextChange.getTime(), moscowDate(2027, 1, 4, 4, 0).getTime());
});

test('шкала обычного буднего дня в Москве: красные [04,07), [09,13), остальное зелёное', () => {
  const state = getZone(moscowDate(2026, 3, 13, 10, 30), undefined, MOSCOW);
  assert.deepEqual(
    state.segments.map((s) => ({ zone: s.zone, start: s.start, end: s.end })),
    [
      { zone: 'off-peak', start: 0, end: 4 },
      { zone: 'peak', start: 4, end: 7 },
      { zone: 'off-peak', start: 7, end: 9 },
      { zone: 'peak', start: 9, end: 13 },
      { zone: 'off-peak', start: 13, end: 24 },
    ],
  );
  const covered = state.segments.reduce((sum, s) => sum + (s.endMinute - s.startMinute), 0);
  assert.equal(covered, 1440);
});

test('шкала выходного и праздничного дня в Москве целиком зелёная: 00:00–24:00 off-peak', () => {
  for (const date of [moscowDate(2026, 3, 14, 10, 30), moscowDate(2026, 10, 1, 10, 30)]) {
    const state = getZone(date, undefined, MOSCOW);
    assert.deepEqual(
      state.segments.map((s) => ({ zone: s.zone, start: s.start, end: s.end })),
      [{ zone: 'off-peak', start: 0, end: 24 }],
    );
  }
});

// ───────────────────────── Праздники: источник и полнота ─────────────────────────

test('официальный календарь: 62 даты за 2026–2027, без дублей', () => {
  assert.equal(HOLIDAY_DATES.length, 62);
  assert.equal(new Set(HOLIDAY_DATES).size, 62);
  assert.equal(HOLIDAY_RANGES.length, 14);
  assert.equal(Object.keys(HOLIDAYS_BY_DATE).length, 62);
  assert.equal(HOLIDAY_DATES[0], '2026-01-01');
  assert.equal(HOLIDAY_DATES[HOLIDAY_DATES.length - 1], '2027-10-07');
});

test('метаданные источников: официальные номера, даты публикации и ссылки gov.cn', () => {
  assert.equal(OFFICIAL_NOTICES[2026].number, '国办发明电〔2025〕7号');
  assert.equal(OFFICIAL_NOTICES[2026].published, '2025-11-04');
  assert.equal(OFFICIAL_NOTICES[2026].url, 'https://www.gov.cn/zhengce/content/202511/content_7047090.htm');
  assert.equal(OFFICIAL_NOTICES[2027].number, '国办发明电〔2026〕10号');
  assert.equal(OFFICIAL_NOTICES[2027].published, '2026-11-05');
  assert.equal(OFFICIAL_NOTICES[2027].url, 'https://www.gov.cn/zhengce/content/202611/content_7085101.htm');
});

test('2026: точные диапазоны и число дней по каждому празднику', () => {
  const expected = [
    ['Новый год', '2026-01-01', '2026-01-03', 3],
    ['Праздник весны', '2026-02-15', '2026-02-23', 9],
    ['Цинмин', '2026-04-04', '2026-04-06', 3],
    ['День труда', '2026-05-01', '2026-05-05', 5],
    ['Дуаньу', '2026-06-19', '2026-06-21', 3],
    ['Праздник середины осени', '2026-09-25', '2026-09-27', 3],
    ['Национальный день КНР', '2026-10-01', '2026-10-07', 7],
  ];
  const ranges2026 = HOLIDAY_RANGES.filter((r) => r.year === 2026);
  assert.equal(ranges2026.length, 7);
  ranges2026.forEach((range, index) => {
    const [nameRu, from, to, length] = expected[index];
    assert.equal(range.nameRu, nameRu);
    assert.equal(range.from, from);
    assert.equal(range.to, to);
    assert.equal(HOLIDAY_DATES.filter((d) => d >= from && d <= to).length, length);
    assert.equal(HOLIDAYS_BY_DATE[from].nameRu, nameRu);
    assert.equal(HOLIDAYS_BY_DATE[to].nameRu, nameRu);
  });
  assert.equal(HOLIDAYS_BY_DATE['2026-09-24'], undefined);
  assert.equal(HOLIDAYS_BY_DATE['2026-10-08'], undefined);
});

test('2027: точные диапазоны и число дней по каждому празднику', () => {
  const expected = [
    ['Новый год', '2027-01-01', '2027-01-03', 3],
    ['Праздник весны', '2027-02-05', '2027-02-13', 9],
    ['Цинмин', '2027-04-03', '2027-04-05', 3],
    ['День труда', '2027-05-01', '2027-05-05', 5],
    ['Дуаньу', '2027-06-09', '2027-06-09', 1],
    ['Праздник середины осени', '2027-09-15', '2027-09-15', 1],
    ['Национальный день КНР', '2027-10-01', '2027-10-07', 7],
  ];
  const ranges2027 = HOLIDAY_RANGES.filter((r) => r.year === 2027);
  assert.equal(ranges2027.length, 7);
  ranges2027.forEach((range, index) => {
    const [nameRu, from, to, length] = expected[index];
    assert.equal(range.nameRu, nameRu);
    assert.equal(range.from, from);
    assert.equal(range.to, to);
    assert.equal(HOLIDAY_DATES.filter((d) => d >= from && d <= to).length, length);
    assert.equal(HOLIDAYS_BY_DATE[from].nameRu, nameRu);
    assert.equal(HOLIDAYS_BY_DATE[to].nameRu, nameRu);
  });
  assert.equal(HOLIDAYS_BY_DATE['2027-02-04'], undefined);
  assert.equal(HOLIDAYS_BY_DATE['2027-02-14'], undefined);
});

test('рабочие субботы и воскресенья КНР не становятся peak: все 11 переносов остаются off-peak', () => {
  assert.equal(ADJUSTED_WORKING_WEEKENDS.length, 11);
  for (const key of ADJUSTED_WORKING_WEEKENDS) {
    const [year, month, day] = key.split('-').map(Number);
    for (const utcHour of [1, 3, 6, 9]) {
      // В Москве это +3 часа; важна тарифная зона, а не локальное имя дня.
      const state = getZone(moscowDate(year, month, day, utcHour + 3, 30), undefined, MOSCOW);
      assert.equal(state.zone, 'off-peak', `${key} ${utcHour}:30 UTC — выходной по UTC, несмотря на перенос`);
      assert.equal(state.isHoliday, false, `${key} не является праздничной датой`);
    }
  }
});

test('для даты вне календаря (2028) действует обычное правило пн–пт без праздников', () => {
  // 2028-03-15 — среда UTC; календаря на 2028 год в зашитом списке нет.
  assert.equal(getUtcParts(new Date('2028-03-15T10:30:00Z')).weekday, 3);
  assertZone(new Date('2028-03-15T01:30:00Z'), 'peak', '2028 среда 01:30 UTC');
  assertZone(new Date('2028-03-15T04:30:00Z'), 'off-peak', '2028 среда 04:30 UTC');
  assertZone(new Date('2028-03-15T06:30:00Z'), 'peak', '2028 среда 06:30 UTC');
  assertZone(new Date('2028-03-15T10:30:00Z'), 'off-peak', '2028 среда 10:30 UTC');
  assertZone(new Date('2028-03-18T08:30:00Z'), 'off-peak', '2028 суббота 08:30 UTC');
  const state = getZone(new Date('2028-03-15T08:30:00Z'));
  assert.equal(state.isHoliday, false);
});

test('праздники можно передать своему вызову: список параметра не мутируется и переопределяет встроенный', () => {
  const customHolidays = Object.freeze(['2026-03-13']);
  const state = getZone(new Date('2026-03-13T07:30:00Z'), customHolidays);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.isHoliday, true);
  assert.equal(state.china.dateKey, '2026-03-13');
  assert.deepEqual(customHolidays, ['2026-03-13']);
  // По умолчанию та же пятница — рабочая и дорогая.
  assert.equal(getZone(new Date('2026-03-13T07:30:00Z')).zone, 'peak');
});

test('чистота: входной Date не меняется, результат детерминирован', () => {
  const input = moscowDate(2026, 10, 1, 10, 30);
  const before = input.getTime();
  const first = getZone(input, undefined, MOSCOW);
  const second = getZone(input, undefined, MOSCOW);
  assert.equal(input.getTime(), before);
  assert.equal(first.zone, second.zone);
  assert.equal(first.now.getTime(), second.now.getTime());
  assert.equal(first.nextChange.getTime(), second.nextChange.getTime());
  assert.deepEqual(first.local, second.local);
  assert.deepEqual(first.segments, second.segments);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.segments), true);
  assert.equal(Object.isFrozen(first.segments[0]), true);
});

test('ошибки входа: некорректная дата, список праздников или часовой пояс', () => {
  assert.throws(() => getZone(new Date('not a date')), RangeError);
  assert.throws(() => getZone('2026-03-13'), TypeError);
  assert.throws(() => getZone(null), TypeError);
  assert.throws(() => getZone(moscowDate(2026, 3, 13, 10, 30), '2026-03-13'), TypeError);
  assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), undefined, { timeZone: 'Not/AZone' }), RangeError);
  assert.throws(() => getZone(new Date('2026-03-13T07:30:00Z'), undefined, { timeZone: '' }), RangeError);
});

test('formatUtcOffset: плюс, типографский минус, получасовые и четвертные пояса', () => {
  assert.equal(formatUtcOffset(0), 'UTC+0');
  assert.equal(formatUtcOffset(180), 'UTC+3');
  assert.equal(formatUtcOffset(330), 'UTC+5:30');
  assert.equal(formatUtcOffset(345), 'UTC+5:45');
  assert.equal(formatUtcOffset(-300), 'UTC\u22125');
  assert.equal(formatUtcOffset(-240), 'UTC\u22124');
  assert.equal(formatUtcOffset(-210), 'UTC\u22123:30');
  assert.equal(formatUtcOffset(480), 'UTC+8');
});

test('тексты знака и подсказки в словаре обновлены под локальное время', () => {
  assert.equal(RU_DICTIONARY['sign.peak'], 'СЕЙЧАС ДОРОГО (полная цена)');
  assert.equal(RU_DICTIONARY['sign.offPeak'], 'СЕЙЧАС ДЕШЕВО (−50%)');
  assert.equal(RU_DICTIONARY['sign.offPeak'].includes('\u2212'), true, 'знак минуса — U+2212');
  assert.equal(RU_DICTIONARY['timezone.local'], 'время вашего компьютера ({offset})');
  assert.equal(RU_DICTIONARY['timezone.moscow'], 'время московское ({offset})');
  assert.equal(RU_DICTIONARY['timezone'] === undefined, true, 'старой статичной подписи Москвы нет');
  assert.equal(RU_DICTIONARY['tooltip.prices'].includes('$0.15 → $0.30'), true);
  assert.equal(RU_DICTIONARY['tooltip.schedule'].includes('01:00–04:00 и 06:00–10:00 UTC'), true);
  assert.equal(RU_DICTIONARY['tooltip.schedule'].includes('красные участки вашей шкалы'), true);
});
