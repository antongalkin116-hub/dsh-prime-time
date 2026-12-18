'use strict';

/**
 * Печатает одну и ту же логику в разных часовых поясах (явный IANA-пояс).
 * Запуск: node scripts/timezone-matrix.cjs
 */

const { getZone } = require('../src/schedule.cjs');
const { formatCountdown, formatTimeZoneLabel } = require('../src/format.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');

function t(key, params) {
  if (RU_DICTIONARY[key] === undefined) return key;
  if (!params) return RU_DICTIONARY[key];
  return RU_DICTIONARY[key].replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function hhmm(minute) {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

function row(iso, timeZone) {
  const state = getZone(new Date(iso), undefined, { timeZone });
  const local = state.local;
  const label = formatTimeZoneLabel(t, local);
  const segments = state.segments.map((s) => `${s.zone === 'peak' ? 'P' : 'O'}:${hhmm(s.startMinute)}–${hhmm(s.endMinute)}`).join(' ');
  console.log(`${timeZone.padEnd(18)} ${local.dateKey} ${pad(local.hour)}:${pad(local.minute)} ${local.offsetLabel.padEnd(8)} ${state.zone.padEnd(8)} | ${label}`);
  console.log(`${''.padEnd(18)} шкала: ${segments}`);
  console.log(`${''.padEnd(18)} отсчёт: ${formatCountdown(t, state)}`);
}

console.log('Один момент UTC: 2026-01-15T08:00:00Z (четверг, внутри окна 06:00–10:00 UTC)');
console.log('');
row('2026-01-15T08:00:00Z', 'UTC');
row('2026-01-15T08:00:00Z', 'Europe/Moscow');
row('2026-01-15T08:00:00Z', 'America/New_York');
row('2026-01-15T08:00:00Z', 'Asia/Kolkata');

console.log('');
console.log('Один момент UTC: 2026-07-15T07:00:00Z (среда, внутри окна 06:00–10:00 UTC; в Нью-Йорке летнее время)');
console.log('');
row('2026-07-15T07:00:00Z', 'UTC');
row('2026-07-15T07:00:00Z', 'Europe/Moscow');
row('2026-07-15T07:00:00Z', 'America/New_York');
row('2026-07-15T07:00:00Z', 'Asia/Kolkata');
