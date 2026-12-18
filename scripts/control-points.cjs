'use strict';

/**
 * Наглядная таблица контрольных точек и состояние «сейчас».
 * Контрольные точки напечатаны в московском времени (UTC+3) для наглядности:
 * это те же абсолютные мгновения, что и официальные UTC-окна 01:00–04:00 и
 * 06:00–10:00. Само состояние «сейчас» выводится в локальном поясе процесса.
 *
 * Запуск: node scripts/control-points.cjs
 */

const { localWallTimeToUtcMs, getZone } = require('../src/schedule.cjs');
const { formatCountdown, formatTimeZoneLabel } = require('../src/format.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');
const { HOLIDAY_DATES, ADJUSTED_WORKING_WEEKENDS } = require('../src/holidays.cjs');

const MOSCOW = Object.freeze({ timeZone: 'Europe/Moscow' });
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function moscowDate(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0) {
  return new Date(localWallTimeToUtcMs(year, month, day, hour, minute, second, millisecond, 'Europe/Moscow'));
}

function t(key, params) {
  if (RU_DICTIONARY[key] === undefined) return key;
  if (!params) return RU_DICTIONARY[key];
  return RU_DICTIONARY[key].replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function stamp(parts) {
  return `${pad(parts.day)}.${pad(parts.month)}.${parts.year} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)} ${WEEKDAYS[parts.weekday]}`;
}

function minuteLabel(minute) {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

function row(title, date, expected) {
  const state = getZone(date, undefined, MOSCOW);
  const actual = state.zone === 'peak' ? 'peak' : 'off-peak';
  const ok = actual === expected ? 'OK' : 'FAIL';
  const sign = state.zone === 'peak' ? 'ДОРОГО' : 'ДЕШЕВО';
  console.log(`${ok}  ${title.padEnd(47)} ${stamp(state.local)} МСК  →  ${actual.padEnd(8)} ${sign}`);
  if (ok !== 'OK') process.exitCode = 1;
}

function main() {
  console.log('Контрольные точки для Москвы (UTC+3); тарифное правило задано в UTC: 01:00–04:00 и 06:00–10:00.');
  console.log('Праздники: официальный календарь КНР 2026–2027; праздничная дата определяется по UTC+8.');
  console.log('');
  row('пятница 10:30', moscowDate(2026, 3, 13, 10, 30), 'peak');
  row('пятница 13:30', moscowDate(2026, 3, 13, 13, 30), 'off-peak');
  row('четверг 08:00', moscowDate(2026, 3, 12, 8, 0), 'off-peak');
  row('четверг 09:30', moscowDate(2026, 3, 12, 9, 30), 'peak');
  row('понедельник 04:30', moscowDate(2026, 3, 16, 4, 30), 'peak');
  row('понедельник 07:30', moscowDate(2026, 3, 16, 7, 30), 'off-peak');

  let weekendOk = true;
  for (const key of [[2026, 3, 14], [2026, 3, 15]]) {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const minute of [0, 30]) {
        if (getZone(moscowDate(key[0], key[1], key[2], hour, minute), undefined, MOSCOW).zone !== 'off-peak') weekendOk = false;
      }
    }
  }
  console.log(`${weekendOk ? 'OK' : 'FAIL'}  выходные по Москве 14–15.03.2026, все 24 часа (96 проверок) →  off-peak`);
  if (!weekendOk) process.exitCode = 1;

  row('четверг 01.10.2026, Национальный день КНР', moscowDate(2026, 10, 1, 10, 30), 'off-peak');
  row('ровно 04:00', moscowDate(2026, 3, 12, 4, 0), 'peak');
  row('ровно 07:00', moscowDate(2026, 3, 12, 7, 0), 'off-peak');
  row('ровно 09:00', moscowDate(2026, 3, 12, 9, 0), 'peak');
  row('ровно 13:00', moscowDate(2026, 3, 12, 13, 0), 'off-peak');
  row('за 1 мс до 13:00 (12:59:59.999)', moscowDate(2026, 3, 12, 12, 59, 59, 999), 'peak');

  const adjustedOk = ADJUSTED_WORKING_WEEKENDS.every((key) => {
    const [year, month, day] = key.split('-').map(Number);
    // 10:30 МСК = 07:30 UTC — внутри окна 06:00–10:00.
    return getZone(moscowDate(year, month, day, 10, 30), undefined, MOSCOW).zone === 'off-peak';
  });
  console.log(`${adjustedOk ? 'OK' : 'FAIL'}  рабочие субботы/воскресенья КНР (11 переносов) остаются off-peak`);
  if (!adjustedOk) process.exitCode = 1;
  console.log(`OK  в зашитом календаре: ${HOLIDAY_DATES.length} праздничных дат за 2026–2027`);

  console.log('');
  const now = new Date();
  const state = getZone(now);
  const timezone = formatTimeZoneLabel(t, state.local);
  console.log('Сейчас (системные часы этой машины; локальный пояс браузера/ОС):');
  console.log(`  UTC:       ${now.toISOString()}`);
  console.log(`  Локально:  ${stamp(state.local)} (${state.local.offsetLabel}; ${state.local.timeZone})`);
  console.log(`  Подпись:   ${timezone}`);
  console.log(`  Зона:      ${state.zone} — ${state.peak ? 'ДОРОГО (полная цена)' : 'ДЕШЕВО (−50%)'}`);
  console.log(`  Шкала:     ${state.segments.map((s) => `${s.zone === 'peak' ? 'красный' : 'зелёный'} ${minuteLabel(s.startMinute)}–${minuteLabel(s.endMinute)}`).join(', ')}`);
  console.log(`  Отсчёт:    ${formatCountdown(t, state)}`);
  console.log(`  Смена:     ${stamp(state.nextChangeLocal)} (${state.nextChange.toISOString()} UTC)`);
  console.log(`  Китай:     ${state.china.dateKey} ${pad(state.china.hour)}:${pad(state.china.minute)} UTC+8; праздник: ${state.isHoliday ? state.holiday.nameRu : 'нет'}`);
}

main();
