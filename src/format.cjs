'use strict';

/**
 * Подготовка числовых частей обратного отсчёта, подпись локального пояса и
 * сборка русской строки через переданный переводчик t (словарь локали клиента).
 */

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * @param {object} state — результат getZone(date).
 * @returns {{remainingMs:number,totalMinutes:number,days:number,hours:number,minutes:number,time:string,sameDay:boolean,weekday:number,targetDateKey:string}}
 */
function getCountdownParts(state) {
  const remainingMs = Math.max(0, state.nextChange.getTime() - state.now.getTime());
  // Пока зона не сменилась, показываем минимум «1 мин»: округление вверх.
  // Так в 12:59:59 ещё видно «1 мин», а в 13:00:00 состояние уже off-peak.
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const target = state.nextChangeLocal;
  return {
    remainingMs,
    totalMinutes,
    days,
    hours,
    minutes,
    time: `${pad2(target.hour)}:${pad2(target.minute)}`,
    sameDay: target.dateKey === state.local.dateKey,
    weekday: target.weekday,
    targetDateKey: target.dateKey,
  };
}

/**
 * Динамическая подпись пояса по локальным полям state.local.
 * Для зоны Europe/Moscow со смещением +3 разрешено «время московское (UTC+3)»,
 * для всех остальных — «время вашего компьютера (UTC+…)».
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} local — state.local из getZone.
 */
function formatTimeZoneLabel(t, local) {
  const offset = local.offsetLabel;
  const isMoscow = local.timeZone === 'Europe/Moscow' && local.offsetMinutes === 180;
  return isMoscow
    ? t('timezone.moscow', { offset })
    : t('timezone.local', { offset });
}

/**
 * Строка вида «до 13:00 — 1 ч 40 мин» или «до 04:00 (пн) — 15 ч 00 мин».
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} state — результат getZone(date).
 */
function formatCountdown(t, state) {
  const parts = getCountdownParts(state);
  const chunks = [];
  if (parts.days > 0) chunks.push(t('duration.days', { n: parts.days }));
  if (parts.days > 0 || parts.hours > 0) chunks.push(t('duration.hours', { n: parts.hours }));
  // Когда показаны часы (или сутки), минуты дополняем нулём: «1 ч 00 мин».
  const minuteText = parts.days > 0 || parts.hours > 0 ? pad2(parts.minutes) : parts.minutes;
  chunks.push(t('duration.minutes', { n: minuteText }));
  const duration = chunks.join(' ');
  if (parts.sameDay) return t('countdown.sameDay', { time: parts.time, duration });
  return t('countdown.otherDay', { time: parts.time, weekday: t(`weekday.${parts.weekday}`), duration });
}

module.exports = { getCountdownParts, formatTimeZoneLabel, formatCountdown };
