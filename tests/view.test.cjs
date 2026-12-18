'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { getZone } = require('../src/schedule.cjs');
const { buildWidgetView } = require('../src/view.cjs');
const { RU_DICTIONARY } = require('../src/locales.cjs');

function t(key, params) {
  const template = RU_DICTIONARY[key];
  assert.notEqual(template, undefined, `в словаре нет ключа ${key}`);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

test('ARIA шкалы локальная: не содержит «Москве» и называет фактический пояс и время', () => {
  assert.equal(RU_DICTIONARY['scale.aria'].includes('Москв'), false);
  assert.equal(
    RU_DICTIONARY['scale.aria'],
    'Шкала суток по вашему местному времени ({timezone}), от 00:00 до 24:00. Сейчас {time}: {sign}.',
  );

  const india = getZone(new Date('2026-01-15T12:00:00Z'), undefined, { timeZone: 'Asia/Kolkata' });
  const indiaView = buildWidgetView(t, india);
  assert.equal(
    indiaView.scaleLabel,
    'Шкала суток по вашему местному времени (время вашего компьютера (UTC+5:30)), от 00:00 до 24:00. Сейчас 17:30: СЕЙЧАС ДЕШЕВО (−50%).',
  );
  assert.equal(indiaView.scaleLabel.includes('Москв'), false);
  assert.equal(indiaView.scaleLabel.includes('UTC+5:30'), true);
  assert.equal(indiaView.scaleLabel.includes('17:30'), true);

  const moscow = getZone(new Date('2026-01-15T12:00:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  const moscowView = buildWidgetView(t, moscow);
  assert.equal(
    moscowView.scaleLabel,
    'Шкала суток по вашему местному времени (время московское (UTC+3)), от 00:00 до 24:00. Сейчас 15:00: СЕЙЧАС ДЕШЕВО (−50%).',
  );
});

test('ARIA виджета и видимые строки согласованы со знаком, отсчётом, поясом и временем', () => {
  const state = getZone(new Date('2026-03-13T07:30:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  const view = buildWidgetView(t, state);
  assert.equal(view.sign, 'СЕЙЧАС ДОРОГО (полная цена)');
  assert.equal(view.signColor, 'var(--dsw-alias-state-error-primary)');
  assert.equal(view.timezone, 'время московское (UTC+3)');
  assert.equal(view.countdown, 'до 13:00 — 2 ч 30 мин');
  assert.equal(view.localTime, '10:30');
  assert.equal(view.nowPercent, `${((10 * 60 + 30) / 1440) * 100}%`);
  assert.equal(view.widgetLabel, 'Прайм-тайм DeepSeek. СЕЙЧАС ДОРОГО (полная цена). до 13:00 — 2 ч 30 мин. время московское (UTC+3).');

  const off = getZone(new Date('2026-03-13T11:30:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  const offView = buildWidgetView(t, off);
  assert.equal(offView.sign, 'СЕЙЧАС ДЕШЕВО (−50%)');
  assert.equal(offView.signColor, 'var(--dsw-alias-state-success-primary)');
});

test('сегменты шкалы в модели: правильные классы, доли ширины и сумма 100 %', () => {
  const moscow = buildWidgetView(t, getZone(new Date('2026-03-13T07:30:00Z'), undefined, { timeZone: 'Europe/Moscow' }));
  assert.deepEqual(moscow.segments.map((s) => s.zone), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  assert.deepEqual(moscow.segments.map((s) => s.className), [
    'pt-seg pt-seg-off', 'pt-seg pt-seg-peak', 'pt-seg pt-seg-off', 'pt-seg pt-seg-peak', 'pt-seg pt-seg-off',
  ]);
  const widths = moscow.segments.map((s) => Number.parseFloat(s.width));
  assert.ok(Math.abs(widths.reduce((a, b) => a + b, 0) - 100) < 1e-9);
  // 240, 180, 120, 240, 660 минут из 1440.
  assert.ok(widths.every((width, index) => Math.abs(width - [240, 180, 120, 240, 660][index] / 14.4) < 1e-9));

  const india = buildWidgetView(t, getZone(new Date('2026-01-15T12:00:00Z'), undefined, { timeZone: 'Asia/Kolkata' }));
  assert.deepEqual(india.segments.map((s) => s.zone), ['off-peak', 'peak', 'off-peak', 'peak', 'off-peak']);
  const indiaWidths = india.segments.map((s) => Number.parseFloat(s.width));
  assert.deepEqual(indiaWidths.map((w) => Math.round(w * 1440 / 100)), [390, 180, 120, 240, 510]);
});

test('подсказка о ценах называет модели deepseek-flash и deepseek-v4-pro и оба примера', () => {
  const view = buildWidgetView(t, getZone(new Date('2026-03-13T07:30:00Z'), undefined, { timeZone: 'Europe/Moscow' }));
  const prices = view.tooltipLines.find((line) => line.key === 'prices');
  assert.notEqual(prices, undefined);
  assert.equal(
    prices.text,
    'В прайм-тайм цены в 2 раза выше. Ввод с кэш-промахом за 1 млн токенов: deepseek-flash — $0.15 → $0.30; deepseek-v4-pro — $0.66 → $1.32.',
  );
  assert.equal(prices.text.includes('deepseek-flash'), true);
  assert.equal(prices.text.includes('deepseek-v4-pro'), true);
  assert.equal(view.tooltipLines.some((line) => line.key === 'calendar'), false, 'для 2026 предупреждения о календаре нет');
  const scheduleLine = view.tooltipLines.find((line) => line.key === 'schedule');
  assert.equal(scheduleLine.text.includes('01:00–04:00 и 06:00–10:00 UTC'), true);
  assert.equal(scheduleLine.text.includes('красные участки вашей шкалы'), true);
});

test('тултип 3 января 2028: есть строка «Календарь праздников КНР заканчивается 2027 — для этой даты действует обычное правило»', () => {
  const state = getZone(new Date('2028-01-03T09:00:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  assert.equal(state.calendarKnown, false);
  assert.equal(state.calendarThrough, 2027);
  const view = buildWidgetView(t, state);
  const warning = view.tooltipLines.find((line) => line.key === 'calendar');
  assert.notEqual(warning, undefined);
  assert.equal(warning.text, 'Календарь праздников КНР заканчивается 2027 — для этой даты действует обычное правило.');
  assert.equal(warning.className, 'pt-tooltip-line pt-tooltip-warning');
  assert.equal(view.sign, 'СЕЙЧАС ДОРОГО (полная цена)', 'обычное правило пн–пт: понедельник 09:00 UTC — peak');
  assert.equal(view.timezone, 'время московское (UTC+3)');
  // В преддверии 2028 по китайской дате предупреждение тоже появляется.
  const eve = getZone(new Date('2027-12-31T16:00:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  assert.equal(eve.calendarKnown, false);
  assert.equal(buildWidgetView(t, eve).tooltipLines.some((line) => line.key === 'calendar'), true);
  // А в течение 2027 года предупреждения нет.
  const y2027 = getZone(new Date('2027-12-31T10:00:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  assert.equal(y2027.calendarKnown, true);
  assert.equal(buildWidgetView(t, y2027).tooltipLines.some((line) => line.key === 'calendar'), false);
});

test('тултип и meta: праздник КНР и выходной UTC добавляют свои строки, не подменяя календарное предупреждение', () => {
  const holiday = getZone(new Date('2026-10-01T07:30:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  const holidayView = buildWidgetView(t, holiday);
  assert.deepEqual(holidayView.tooltipLines.map((line) => line.key), ['prices', 'schedule', 'holiday']);
  assert.equal(holidayView.tooltipLines[2].text.includes('государственный праздник КНР'), true);
  assert.equal(holidayView.meta.some((item) => item.key === 'holiday' && item.text.includes('Национальный день КНР')), true);

  const weekend = getZone(new Date('2026-03-14T08:00:00Z'), undefined, { timeZone: 'Europe/Moscow' });
  const weekendView = buildWidgetView(t, weekend);
  assert.deepEqual(weekendView.tooltipLines.map((line) => line.key), ['prices', 'schedule', 'weekend']);
  assert.equal(weekendView.meta.some((item) => item.key === 'holiday'), false);
  assert.equal(weekendView.sign, 'СЕЙЧАС ДЕШЕВО (−50%)');
});
