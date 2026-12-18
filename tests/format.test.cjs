'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { localWallTimeToUtcMs, getZone } = require('../src/schedule.cjs');
const { getCountdownParts, formatCountdown, formatTimeZoneLabel } = require('../src/format.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');

const MOSCOW = Object.freeze({ timeZone: 'Europe/Moscow' });
const NEW_YORK = Object.freeze({ timeZone: 'America/New_York' });
const KOLKATA = Object.freeze({ timeZone: 'Asia/Kolkata' });

function moscowDate(year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0) {
  return new Date(localWallTimeToUtcMs(year, month, day, hour, minute, second, millisecond, 'Europe/Moscow'));
}

function t(key, params) {
  const template = RU_DICTIONARY[key];
  assert.notEqual(template, undefined, `в словаре нет ключа ${key}`);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

function at(iso, options) {
  return getZone(new Date(iso), undefined, options);
}

test('Москва: пятница 11:20 → «до 13:00 — 1 ч 40 мин» (пример из ТЗ)', () => {
  const state = getZone(moscowDate(2026, 3, 13, 11, 20), undefined, MOSCOW);
  assert.equal(state.zone, 'peak');
  assert.deepEqual(getCountdownParts(state), {
    remainingMs: 100 * 60 * 1000,
    totalMinutes: 100,
    days: 0,
    hours: 1,
    minutes: 40,
    time: '13:00',
    sameDay: true,
    weekday: 5,
    targetDateKey: '2026-03-13',
  });
  assert.equal(formatCountdown(t, state), 'до 13:00 — 1 ч 40 мин');
});

test('Москва: пятница 13:00 → «до 04:00 (пн) — 2 дн 15 ч 00 мин»', () => {
  const state = getCountdownParts(getZone(moscowDate(2026, 3, 13, 13, 0), undefined, MOSCOW));
  assert.equal(state.days, 2);
  assert.equal(state.hours, 15);
  assert.equal(state.minutes, 0);
  assert.equal(state.time, '04:00');
  assert.equal(state.sameDay, false);
  assert.equal(state.weekday, 1);
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 13, 13, 0), undefined, MOSCOW)), 'до 04:00 (пн) — 2 дн 15 ч 00 мин');
});

test('Москва: четверг 08:00 → «до 09:00 — 1 ч 00 мин»', () => {
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 12, 8, 0), undefined, MOSCOW)), 'до 09:00 — 1 ч 00 мин');
});

test('Москва: понедельник 04:30 → «до 07:00 — 2 ч 30 мин»; 07:30 → «до 09:00 — 1 ч 30 мин»', () => {
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 16, 4, 30), undefined, MOSCOW)), 'до 07:00 — 2 ч 30 мин');
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 16, 7, 30), undefined, MOSCOW)), 'до 09:00 — 1 ч 30 мин');
});

test('Москва: 12:59:59.999 → «до 13:00 — 1 мин»; в 13:00:00.000 отсчёт уже до понедельника', () => {
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 13, 12, 59, 59, 999), undefined, MOSCOW)), 'до 13:00 — 1 мин');
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 13, 13, 0, 0, 0), undefined, MOSCOW)), 'до 04:00 (пн) — 2 дн 15 ч 00 мин');
});

test('Москва: пятница 10:00 → «до 13:00 — 3 ч 00 мин»; праздничный вечер 30.09 → отсчёт до 8 октября', () => {
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 3, 13, 10, 0), undefined, MOSCOW)), 'до 13:00 — 3 ч 00 мин');
  assert.equal(formatCountdown(t, getZone(moscowDate(2026, 9, 30, 13, 30), undefined, MOSCOW)), 'до 04:00 (чт) — 7 дн 14 ч 30 мин');
});

test('Индия +5:30: четверг 11:40 IST в peak → «до 15:30 — 3 ч 50 мин»', () => {
  const state = at('2026-01-15T06:10:00.000Z', KOLKATA);
  assert.equal(state.zone, 'peak');
  assert.equal(state.local.hour, 11);
  assert.equal(state.local.minute, 40);
  const parts = getCountdownParts(state);
  assert.equal(parts.time, '15:30');
  assert.equal(parts.sameDay, true);
  assert.equal(parts.hours, 3);
  assert.equal(parts.minutes, 50);
  assert.equal(parts.weekday, 4);
  assert.equal(formatCountdown(t, state), 'до 15:30 — 3 ч 50 мин');
});

test('Индия +5:30: 10:30 IST вне окна → «до 11:30 — 1 ч 00 мин»; 15:30 IST после окна → до следующего утра', () => {
  assert.equal(formatCountdown(t, at('2026-01-15T05:00:00.000Z', KOLKATA)), 'до 11:30 — 1 ч 00 мин');
  assert.equal(formatCountdown(t, at('2026-01-15T07:00:00.000Z', KOLKATA)), 'до 15:30 — 3 ч 00 мин');
  assert.equal(formatCountdown(t, at('2026-01-15T10:00:00.000Z', KOLKATA)), 'до 06:30 (пт) — 15 ч 00 мин');
});

test('Нью-Йорк зимой −5: 03:00 EST в peak → «до 05:00 — 2 ч 00 мин»', () => {
  const state = at('2026-01-15T08:00:00.000Z', NEW_YORK);
  assert.equal(state.zone, 'peak');
  assert.equal(state.local.hour, 3);
  const parts = getCountdownParts(state);
  assert.equal(parts.time, '05:00');
  assert.equal(parts.sameDay, true);
  assert.equal(parts.hours, 2);
  assert.equal(parts.minutes, 0);
  assert.equal(formatCountdown(t, state), 'до 05:00 — 2 ч 00 мин');
});

test('Нью-Йорк зимой −5: 07:00 EST вне окна → «до 20:00 — 13 ч 00 мин» (вечерний peak от следующей UTC-даты)', () => {
  const state = at('2026-01-15T12:00:00.000Z', NEW_YORK);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.local.hour, 7);
  assert.equal(state.nextChange.toISOString(), '2026-01-16T01:00:00.000Z');
  assert.equal(state.nextChangeLocal.hour, 20);
  assert.equal(formatCountdown(t, state), 'до 20:00 — 13 ч 00 мин');
});

test('Нью-Йорк зимой −5: пятница 13:00 EST → следующая смена в воскресенье 20:00 EST, «до 20:00 (вс) — 2 дн 7 ч 00 мин»', () => {
  const state = at('2026-01-16T18:00:00.000Z', NEW_YORK);
  assert.equal(state.local.dateKey, '2026-01-16');
  assert.equal(state.local.hour, 13);
  assert.equal(state.zone, 'off-peak');
  assert.equal(state.nextChange.toISOString(), '2026-01-19T01:00:00.000Z');
  assert.equal(state.nextChangeLocal.dateKey, '2026-01-18');
  assert.equal(state.nextChangeLocal.weekday, 0);
  assert.equal(state.nextChangeLocal.hour, 20);
  assert.equal(formatCountdown(t, state), 'до 20:00 (вс) — 2 дн 7 ч 00 мин');
});

test('Нью-Йорк летом −4: 03:00 EDT в peak → «до 06:00 — 3 ч 00 мин»; 07:00 EDT → «до 21:00 — 14 ч 00 мин»', () => {
  const peakState = at('2026-07-15T07:00:00.000Z', NEW_YORK);
  assert.equal(peakState.zone, 'peak');
  assert.equal(peakState.local.hour, 3);
  assert.equal(formatCountdown(t, peakState), 'до 06:00 — 3 ч 00 мин');

  const offState = at('2026-07-15T11:00:00.000Z', NEW_YORK);
  assert.equal(offState.zone, 'off-peak');
  assert.equal(offState.local.hour, 7);
  assert.equal(offState.nextChangeLocal.hour, 21);
  assert.equal(formatCountdown(t, offState), 'до 21:00 — 14 ч 00 мин');
});

test('Нью-Йорк летом −4: вечерний peak 21:00–24:00 → в 21:00 отсчёт «до 00:00 (чт) — 3 ч 00 мин»', () => {
  const state = at('2026-07-16T01:00:00.000Z', NEW_YORK);
  assert.equal(state.zone, 'peak');
  assert.equal(state.local.dateKey, '2026-07-15');
  assert.equal(state.local.hour, 21);
  assert.equal(state.nextChangeLocal.hour, 0);
  assert.equal(state.nextChangeLocal.minute, 0);
  assert.equal(state.nextChangeLocal.dateKey, '2026-07-16');
  assert.equal(state.nextChangeLocal.weekday, 4);
  assert.equal(formatCountdown(t, state), 'до 00:00 (чт) — 3 ч 00 мин');
});

test('подпись пояса динамическая: Москва, Нью-Йорк зимой/летом, Индия, UTC', () => {
  assert.equal(formatTimeZoneLabel(t, at('2026-01-15T12:00:00.000Z', MOSCOW).local), 'время московское (UTC+3)');
  assert.equal(formatTimeZoneLabel(t, at('2026-01-15T12:00:00.000Z', NEW_YORK).local), 'время вашего компьютера (UTC\u22125)');
  assert.equal(formatTimeZoneLabel(t, at('2026-07-15T12:00:00.000Z', NEW_YORK).local), 'время вашего компьютера (UTC\u22124)');
  assert.equal(formatTimeZoneLabel(t, at('2026-01-15T12:00:00.000Z', KOLKATA).local), 'время вашего компьютера (UTC+5:30)');
  assert.equal(formatTimeZoneLabel(t, at('2026-01-15T12:00:00.000Z', { timeZone: 'UTC' }).local), 'время вашего компьютера (UTC+0)');
});

test('подсказка о ценах называет обе модели: deepseek-flash 0.15 → 0.30 и deepseek-v4-pro 0.66 → 1.32', () => {
  assert.equal(
    RU_DICTIONARY['tooltip.prices'],
    'В прайм-тайм цены в 2 раза выше. Ввод с кэш-промахом за 1 млн токенов: deepseek-flash — $0.15 → $0.30; deepseek-v4-pro — $0.66 → $1.32.',
  );
});
