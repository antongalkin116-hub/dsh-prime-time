'use strict';

/**
 * Официальные нерабочие праздничные дни КНР на 2026 и 2027 годы.
 *
 * Источник — только официальные уведомления Канцелярии Госсовета КНР
 * (中国政府网, www.gov.cn):
 *
 * 2026: 国办发明电〔2025〕7号 от 04.11.2025
 *       https://www.gov.cn/zhengce/content/202511/content_7047090.htm
 * 2027: 国办发明电〔2026〕10号 от 05.11.2026
 *       https://www.gov.cn/zhengce/content/202611/content_7085101.htm
 *
 * Обе публикации получены и сверены 18.12.2026.
 *
 * В HOLIDAY_RANGES перечислены все даты, которые уведомление называет
 * выходными («放假» / «放假调休»). Выходные дни внутри диапазонов тоже
 * присутствуют в списке; на ответ это не влияет, потому что суббота и
 * воскресенье и без того всегда off-peak.
 *
 * ADJUSTED_WORKING_WEEKENDS — субботы и воскресенья, которые уведомление
 * объявляет рабочими («上班»). По условию задачи peak бывает только с
 * понедельника по пятницу, поэтому эти даты намеренно НЕ считаются буднями.
 * Список хранится для сверки и тестов.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const OFFICIAL_NOTICES = Object.freeze({
  2026: Object.freeze({
    titleZh: '国务院办公厅关于2026年部分节假日安排的通知',
    number: '国办发明电〔2025〕7号',
    published: '2025-11-04',
    url: 'https://www.gov.cn/zhengce/content/202511/content_7047090.htm',
    accessed: '2026-12-18',
  }),
  2027: Object.freeze({
    titleZh: '国务院办公厅关于2027年部分节假日安排的通知',
    number: '国办发明电〔2026〕10号',
    published: '2026-11-05',
    url: 'https://www.gov.cn/zhengce/content/202611/content_7085101.htm',
    accessed: '2026-12-18',
  }),
});

const HOLIDAY_RANGES = Object.freeze([
  // 2026, пункты 1–7 уведомления 国办发明电〔2025〕7号.
  Object.freeze({ year: 2026, nameZh: '元旦', nameRu: 'Новый год', from: '2026-01-01', to: '2026-01-03' }),
  Object.freeze({ year: 2026, nameZh: '春节', nameRu: 'Праздник весны', from: '2026-02-15', to: '2026-02-23' }),
  Object.freeze({ year: 2026, nameZh: '清明节', nameRu: 'Цинмин', from: '2026-04-04', to: '2026-04-06' }),
  Object.freeze({ year: 2026, nameZh: '劳动节', nameRu: 'День труда', from: '2026-05-01', to: '2026-05-05' }),
  Object.freeze({ year: 2026, nameZh: '端午节', nameRu: 'Дуаньу', from: '2026-06-19', to: '2026-06-21' }),
  Object.freeze({ year: 2026, nameZh: '中秋节', nameRu: 'Праздник середины осени', from: '2026-09-25', to: '2026-09-27' }),
  Object.freeze({ year: 2026, nameZh: '国庆节', nameRu: 'Национальный день КНР', from: '2026-10-01', to: '2026-10-07' }),

  // 2027, пункты 1–7 уведомления 国办发明电〔2026〕10号.
  Object.freeze({ year: 2027, nameZh: '元旦', nameRu: 'Новый год', from: '2027-01-01', to: '2027-01-03' }),
  Object.freeze({ year: 2027, nameZh: '春节', nameRu: 'Праздник весны', from: '2027-02-05', to: '2027-02-13' }),
  Object.freeze({ year: 2027, nameZh: '清明节', nameRu: 'Цинмин', from: '2027-04-03', to: '2027-04-05' }),
  Object.freeze({ year: 2027, nameZh: '劳动节', nameRu: 'День труда', from: '2027-05-01', to: '2027-05-05' }),
  Object.freeze({ year: 2027, nameZh: '端午节', nameRu: 'Дуаньу', from: '2027-06-09', to: '2027-06-09' }),
  Object.freeze({ year: 2027, nameZh: '中秋节', nameRu: 'Праздник середины осени', from: '2027-09-15', to: '2027-09-15' }),
  Object.freeze({ year: 2027, nameZh: '国庆节', nameRu: 'Национальный день КНР', from: '2027-10-01', to: '2027-10-07' }),
]);

/**
 * Субботы и воскресенья, объявленные в уведомлениях рабочими днями (переносы).
 * Они перечислены только для сверки: peak по условию бывает лишь пн–пт.
 */
const ADJUSTED_WORKING_WEEKENDS = Object.freeze([
  // 2026
  '2026-01-04', '2026-02-14', '2026-02-28', '2026-05-09', '2026-09-20', '2026-10-10',
  // 2027
  '2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09',
]);

function pad2(value) {
  return String(value).padStart(2, '0');
}

function parseKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) throw new Error(`Некорректная дата праздника: ${key}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function keyFromUtcMs(ms) {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function expandRange(range) {
  const from = parseKey(range.from);
  const to = parseKey(range.to);
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  if (end < start) throw new Error(`Пустой диапазон праздника: ${range.from}..${range.to}`);
  const dates = [];
  for (let cursor = start; cursor <= end; cursor += DAY_MS) dates.push(keyFromUtcMs(cursor));
  return dates;
}

const entries = [];
for (const range of HOLIDAY_RANGES) {
  for (const date of expandRange(range)) {
    entries.push(Object.freeze({ date, year: range.year, nameZh: range.nameZh, nameRu: range.nameRu }));
  }
}
entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

const byDate = {};
for (const entry of entries) {
  if (Object.prototype.hasOwnProperty.call(byDate, entry.date)) {
    throw new Error(`Дата праздника задвоена: ${entry.date}`);
  }
  byDate[entry.date] = entry;
}

/** Отсортированный список дат «ГГГГ-ММ-ДД» (все выходные из уведомлений 2026–2027). */
const HOLIDAY_DATES = Object.freeze(entries.map((entry) => entry.date));

/** Справочник дата → { date, year, nameZh, nameRu }. */
const HOLIDAYS_BY_DATE = Object.freeze(byDate);

/** Годы, для которых в зашитом официальном календаре есть праздничные даты. */
const CALENDAR_YEARS = Object.freeze(
  Array.from(new Set(HOLIDAY_RANGES.map((range) => range.year))).sort((a, b) => a - b),
);
const CALENDAR_FIRST_YEAR = CALENDAR_YEARS[0];
const CALENDAR_THROUGH = CALENDAR_YEARS[CALENDAR_YEARS.length - 1];

module.exports = {
  OFFICIAL_NOTICES,
  HOLIDAY_RANGES,
  ADJUSTED_WORKING_WEEKENDS,
  HOLIDAY_DATES,
  HOLIDAYS_BY_DATE,
  CALENDAR_YEARS,
  CALENDAR_FIRST_YEAR,
  CALENDAR_THROUGH,
};
