'use strict';

/**
 * Чистая модель представления индикатора: из состояния getZone и переводчика t
 * получает все видимые строки, ARIA-подписи, сегменты и строки подсказки.
 * Не зависит от React/DOM, поэтому проверяется обычными модульными тестами.
 */

const { formatCountdown, formatTimeZoneLabel } = require('./format.cjs');

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * @param {(key:string, params?:Record<string, unknown>)=>string} t
 * @param {object} state — результат getZone(date).
 */
function buildWidgetView(t, state) {
  const sign = state.peak ? t('sign.peak') : t('sign.offPeak');
  const signColor = state.peak
    ? 'var(--dsw-alias-state-error-primary)'
    : 'var(--dsw-alias-state-success-primary)';
  const timezone = formatTimeZoneLabel(t, state.local);
  const countdown = formatCountdown(t, state);
  const localTime = `${pad2(state.local.hour)}:${pad2(state.local.minute)}`;
  const nowPercent = `${(state.local.minutesSinceMidnight / 1440) * 100}%`;
  const widgetLabel = t('widget.aria', { sign, countdown, timezone });
  const scaleLabel = t('scale.aria', { time: localTime, sign, timezone });

  const segments = state.segments.map((segment, index) => ({
    key: index,
    zone: segment.zone,
    className: `pt-seg ${segment.zone === 'peak' ? 'pt-seg-peak' : 'pt-seg-off'}`,
    width: `${((segment.endMinute - segment.startMinute) / 1440) * 100}%`,
  }));

  const tooltipLines = [
    { key: 'prices', className: 'pt-tooltip-line', text: t('tooltip.prices') },
    { key: 'schedule', className: 'pt-tooltip-line pt-tooltip-muted', text: t('tooltip.schedule') },
  ];
  if (state.isHoliday) {
    tooltipLines.push({ key: 'holiday', className: 'pt-tooltip-line', text: t('tooltip.holiday') });
  } else if (state.isWeekend) {
    tooltipLines.push({ key: 'weekend', className: 'pt-tooltip-line', text: t('tooltip.weekend') });
  }
  if (!state.calendarKnown) {
    tooltipLines.push({
      key: 'calendar',
      className: 'pt-tooltip-line pt-tooltip-warning',
      text: t('tooltip.calendarUnknown', { through: state.calendarThrough }),
    });
  }

  const meta = [{ key: 'timezone', text: timezone }];
  if (state.isHoliday && state.holiday && state.holiday.nameRu) {
    meta.push({ key: 'holiday', text: `· ${t('holiday.today', { name: state.holiday.nameRu })}` });
  }

  return Object.freeze({
    sign,
    signColor,
    timezone,
    countdown,
    localTime,
    nowPercent,
    widgetLabel,
    scaleLabel,
    segments: Object.freeze(segments.map((segment) => Object.freeze(segment))),
    tooltipLines: Object.freeze(tooltipLines.map((line) => Object.freeze(line))),
    meta: Object.freeze(meta.map((item) => Object.freeze(item))),
  });
}

module.exports = { buildWidgetView };
