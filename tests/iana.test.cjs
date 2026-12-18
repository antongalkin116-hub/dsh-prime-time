'use strict';

/**
 * Сплошной перебор IANA-поясов (версия 1.2, правило «Дотошность»).
 *
 * 1. Все доступные Node IANA-пояса + UTC + Etc/GMT+12 (UTC−12) + Etc/GMT-14 (UTC+14):
 *    каждая календарная полночь 2026 и 2027 года переводится в UTC и сверяется
 *    с независимым эталоном tests/helpers/reference.cjs (longOffset + sv-SE Intl).
 * 2. Для каждого пояса находятся все реальные переходы смещения за 2026–2027:
 *    для дыры (часы вперёд) проверяются начало, середина и конец несуществующего
 *    интервала; для повтора (часы назад) — начало, середина и конец повторяемого
 *    интервала, причём выбирается первое вхождение.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { localWallTimeToUtcMs, getLocalParts, getZone } = require('../src/schedule.cjs');
const { refOffsetMinutes, refResolveWall, refLocalParts, refIsPeak } = require('./helpers/reference.cjs');

const HOUR_MS = 3600000;
const DAY_MS = 86400000;

const IANA_ZONES = [...new Set([
  ...Intl.supportedValuesOf('timeZone'),
  'UTC',
  'Etc/GMT+12',
  'Etc/GMT-14',
])];

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

function wallKey(wallMs) {
  const date = new Date(wallMs);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}`;
}

function callProduction(wallMs, timeZone) {
  const date = new Date(wallMs);
  return localWallTimeToUtcMs(
    date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds(),
    timeZone,
  );
}

function callReference(wallMs, timeZone) {
  const date = new Date(wallMs);
  return refResolveWall(
    date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds(),
    timeZone,
  );
}

/** Все переходы смещения в [fromMs, toMs), шаг обнаружения — сутки, граница уточняется до миллисекунды. */
function findTransitions(timeZone, fromMs, toMs) {
  const transitions = [];
  let previousOffset = refOffsetMinutes(fromMs, timeZone);
  for (let probe = fromMs + DAY_MS; probe <= toMs; probe += DAY_MS) {
    const offset = refOffsetMinutes(probe, timeZone);
    if (offset !== previousOffset) {
      let lo = probe - DAY_MS;
      let hi = probe;
      while (hi - lo > 1) {
        const middle = Math.floor((lo + hi) / 2);
        if (refOffsetMinutes(middle, timeZone) === previousOffset) lo = middle;
        else hi = middle;
      }
      transitions.push(hi);
      previousOffset = offset;
    }
  }
  return transitions;
}

test('ВСЕ IANA-пояса: каждая полночь 2026–2027 (все дни обоих лет) совпадает с независимым эталоном', () => {
  assert.ok(IANA_ZONES.length >= 400, `ожидалось не менее 400 поясов, получено ${IANA_ZONES.length}`);
  let checked = 0;
  let gapMidnights = 0;
  let ambiguousMidnights = 0;
  for (const timeZone of IANA_ZONES) {
    for (const year of [2026, 2027]) {
      for (let month = 1; month <= 12; month += 1) {
        const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
        for (let day = 1; day <= days; day += 1) {
          const wall = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
          const reference = callReference(wall, timeZone);
          const actual = callProduction(wall, timeZone);
          assert.equal(actual, reference.ms, `${timeZone} ${wallKey(wall)}: ожидался ${new Date(reference.ms).toISOString()} (${reference.kind}), получен ${new Date(actual).toISOString()}`);
          if (reference.kind === 'gap') gapMidnights += 1;
          if (reference.kind === 'ambiguous') ambiguousMidnights += 1;
          checked += 1;
        }
      }
    }
  }
  console.log(`[iana-midnight] зон=${IANA_ZONES.length}; проверено полночей=${checked}; из них дыр в полночь=${gapMidnights}; неоднозначных полночей=${ambiguousMidnights}`);
});

test('ВСЕ IANA-пояса: все переходы смещения 2026–2027 — дыры и повторы проверены в начале, середине и конце', () => {
  const from = Date.UTC(2025, 11, 31, 0, 0, 0, 0);
  const to = Date.UTC(2028, 0, 2, 0, 0, 0, 0);
  let transitions = 0;
  let gapTransitions = 0;
  let foldTransitions = 0;
  let gapCases = 0;
  let foldCases = 0;
  const kinds = new Set();

  for (const timeZone of IANA_ZONES) {
    const list = findTransitions(timeZone, from, to);
    for (const transitionMs of list) {
      transitions += 1;
      const before = refLocalParts(transitionMs - 1, timeZone);
      const after = refLocalParts(transitionMs, timeZone);
      const wallBefore = Date.UTC(before.year, before.month - 1, before.day, before.hour, before.minute, before.second, 999);
      const wallAfter = Date.UTC(after.year, after.month - 1, after.day, after.hour, after.minute, after.second, after.millisecond);

      if (wallAfter > wallBefore) {
        // Прыжок вперёд: несуществующие стенные значения (wallBefore, wallAfter).
        gapTransitions += 1;
        const firstGap = wallBefore + 1;
        const lastGap = wallAfter - 1;
        const middleGap = Math.floor((firstGap + lastGap) / 2);
        for (const target of [firstGap, middleGap, lastGap]) {
          const reference = callReference(target, timeZone);
          const actual = callProduction(target, timeZone);
          const label = `${timeZone} дыра ${wallKey(target)} (${new Date(transitionMs).toISOString()}, ${before.offsetMinutes}→${after.offsetMinutes})`;
          assert.equal(reference.kind, 'gap', `${label}: эталон должен распознать дыру`);
          assert.equal(reference.ms, transitionMs, `${label}: эталонная граница`);
          assert.equal(actual, transitionMs, `${label}: первый действительный момент после разрыва`);
          assert.equal(getLocalParts(new Date(actual), timeZone).dateKey, `${pad(after.year, 4)}-${pad(after.month)}-${pad(after.day)}`, `${label}: дата после перехода`);
          gapCases += 1;
        }
      } else {
        // Прыжок назад: повторяемый интервал [wallAfter, wallBefore].
        foldTransitions += 1;
        const firstRepeated = wallAfter;
        const lastRepeated = wallBefore;
        const middleRepeated = Math.floor((firstRepeated + lastRepeated) / 2);
        for (const target of [firstRepeated, middleRepeated, lastRepeated]) {
          const reference = callReference(target, timeZone);
          const actual = callProduction(target, timeZone);
          // Первое вхождение повторяемого времени — до перехода: моменту T−1 мс
          // соответствует последнее «старое» стенное значение wallBefore.
          const expectedFirst = (transitionMs - 1) - (wallBefore - target);
          const label = `${timeZone} повтор ${wallKey(target)} (${new Date(transitionMs).toISOString()}, ${before.offsetMinutes}→${after.offsetMinutes})`;
          assert.equal(reference.kind, 'ambiguous', `${label}: эталон должен распознать повтор`);
          assert.equal(reference.ms, expectedFirst, `${label}: эталонное первое вхождение`);
          assert.equal(actual, expectedFirst, `${label}: рабочая функция должна вернуть первое вхождение`);
          const local = getLocalParts(new Date(actual), timeZone);
          assert.equal(local.offsetMinutes, before.offsetMinutes, `${label}: смещение до перехода`);
          assert.equal(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second, local.millisecond), target, `${label}: локальные поля совпадают с запрошенными`);
          foldCases += 1;
        }
      }
      if (list.length > 0) kinds.add(timeZone);

      // Заодно проверяем дневную шкалу getZone в сам момент перехода: локальные
      // поля и смещение — по эталону, сегменты непрерывно покрывают 00:00–24:00.
      const state = getZone(new Date(transitionMs), undefined, { timeZone });
      const expectedAfter = refLocalParts(transitionMs, timeZone);
      assert.equal(state.peak, refIsPeak(transitionMs), `${timeZone} ${new Date(transitionMs).toISOString()}: peak в момент перехода`);
      assert.equal(state.local.offsetMinutes, expectedAfter.offsetMinutes, `${timeZone} ${new Date(transitionMs).toISOString()}: смещение после перехода`);
      assert.equal(state.local.hour, expectedAfter.hour, `${timeZone} ${new Date(transitionMs).toISOString()}: час после перехода`);
      assert.equal(state.segments[0].startMinute, 0);
      assert.equal(state.segments[state.segments.length - 1].endMinute, 1440);
      for (let index = 1; index < state.segments.length; index += 1) {
        assert.equal(state.segments[index].startMinute, state.segments[index - 1].endMinute, `${timeZone} ${new Date(transitionMs).toISOString()}: сегменты без разрывов`);
      }
      for (const segment of state.segments) assert.ok(segment.endMinute > segment.startMinute);
    }
  }
  console.log(`[iana-transitions] зон=${IANA_ZONES.length}; переходов=${transitions}; дыры=${gapTransitions} (проверено целей=${gapCases}); повторы=${foldTransitions} (проверено целей=${foldCases}); зон с переходами=${kinds.size}`);
  assert.ok(transitions >= 100, `ожидались сотни переходов в tzdata, найдено ${transitions}`);
  assert.equal(gapTransitions + foldTransitions, transitions);
  assert.ok(gapCases >= gapTransitions * 3);
  assert.ok(foldCases >= foldTransitions * 3);
});

test('ВСЕ IANA-пояса: getZone в январе и июле 2026 (842 случая) — смещение, местные поля и зона по независимому эталону', () => {
  let checked = 0;
  for (const timeZone of IANA_ZONES) {
    for (const iso of ['2026-01-15T12:00:00.000Z', '2026-07-15T12:00:00.000Z']) {
      const epoch = Date.parse(iso);
      const state = getZone(new Date(epoch), undefined, { timeZone });
      const reference = refLocalParts(epoch, timeZone);
      const label = `${timeZone} ${iso}`;
      assert.equal(state.local.offsetMinutes, reference.offsetMinutes, `${label}: offsetMinutes`);
      assert.equal(state.local.offsetLabel, `UTC${reference.offsetMinutes < 0 ? '\u2212' : '+'}${Math.floor(Math.abs(reference.offsetMinutes) / 60)}${Math.abs(reference.offsetMinutes) % 60 === 0 ? '' : `:${pad(Math.abs(reference.offsetMinutes) % 60)}`}`, `${label}: offsetLabel`);
      assert.equal(state.local.dateKey, reference.dateKey, `${label}: дата`);
      assert.equal(state.local.hour, reference.hour, `${label}: час`);
      assert.equal(state.local.minute, reference.minute, `${label}: минута`);
      assert.equal(state.peak, refIsPeak(epoch), `${label}: peak`);
      assert.equal(state.segments[0].startMinute, 0, `${label}: начало шкалы`);
      assert.equal(state.segments[state.segments.length - 1].endMinute, 1440, `${label}: конец шкалы`);
      let previousEnd = 0;
      for (const segment of state.segments) {
        assert.equal(segment.startMinute, previousEnd, `${label}: непрерывность шкалы`);
        assert.ok(segment.endMinute > segment.startMinute, `${label}: ненулевой сегмент`);
        assert.ok(segment.zone === 'peak' || segment.zone === 'off-peak', `${label}: допустимая зона сегмента`);
        previousEnd = segment.endMinute;
      }
      checked += 1;
    }
  }
  console.log(`[iana-getZone] проверено случаев=${checked} по всем ${IANA_ZONES.length} поясам`);
  assert.equal(checked, IANA_ZONES.length * 2);
});
