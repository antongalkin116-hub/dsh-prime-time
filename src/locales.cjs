'use strict';

/**
 * Тексты интерфейса плагина. По условию ТЗ интерфейс индикатора всегда
 * русский, поэтому один и тот же словарь регистрируется для активной
 * русской и английской локали (английская — запасная цепочка Locale).
 * Все видимые строки компонента берутся отсюда через t(), кроме имён
 * праздников из официального календаря.
 */

const RU_DICTIONARY = Object.freeze({
  'widget.label': 'Прайм-тайм DeepSeek',
  'sign.peak': 'СЕЙЧАС ДОРОГО (полная цена)',
  'sign.offPeak': 'СЕЙЧАС ДЕШЕВО (−50%)',
  'timezone.local': 'время вашего компьютера ({offset})',
  'timezone.moscow': 'время московское ({offset})',
  'marker.now': 'сейчас',
  'countdown.sameDay': 'до {time} — {duration}',
  'countdown.otherDay': 'до {time} ({weekday}) — {duration}',
  'duration.days': '{n} дн',
  'duration.hours': '{n} ч',
  'duration.minutes': '{n} мин',
  'weekday.0': 'вс',
  'weekday.1': 'пн',
  'weekday.2': 'вт',
  'weekday.3': 'ср',
  'weekday.4': 'чт',
  'weekday.5': 'пт',
  'weekday.6': 'сб',
  'holiday.today': 'праздник КНР: {name}',
  'tooltip.title': 'Прайм-тайм DeepSeek',
  'tooltip.prices': 'В прайм-тайм цены в 2 раза выше. Ввод с кэш-промахом за 1 млн токенов: deepseek-flash — $0.15 → $0.30; deepseek-v4-pro — $0.66 → $1.32.',
  'tooltip.schedule': 'Дорого: пн–пт 01:00–04:00 и 06:00–10:00 UTC, кроме праздников КНР. Это красные участки вашей шкалы; в остальное время действует −50%.',
  'tooltip.weekend': 'Сейчас выходной по UTC — действует дешёвый тариф.',
  'tooltip.holiday': 'Сейчас государственный праздник КНР (по календарю Китая) — действует дешёвый тариф.',
  'tooltip.calendarUnknown': 'Календарь праздников КНР заканчивается {through} — для этой даты действует обычное правило.',
  'scale.aria': 'Шкала суток по вашему местному времени ({timezone}), от 00:00 до 24:00. Сейчас {time}: {sign}.',
  'widget.aria': 'Прайм-тайм DeepSeek. {sign}. {countdown}. {timezone}.',
});

/** Официальные названия праздников для meta-строки уже на русском. */
module.exports = { RU_DICTIONARY };
