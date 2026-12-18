'use strict';

/**
 * Клиентская половина плагина: индикатор над полем ввода на экране сессии.
 * Собирается в единый client.js скриптом build.mjs; внешний require умеет
 * только модули браузерной таблицы DSH (нам нужен react).
 */

const { getZone } = require('./schedule.cjs');
const { buildWidgetView } = require('./view.cjs');
const { RU_DICTIONARY } = require('./locales.cjs');

const NAMESPACE = 'prime-time';
const SLOT_ID = 'prime-time-deepseek';
// Полноширинный док над полем ввода: DSH рисует его и в пустой новой сессии
// (centered hero), и в обычной переписке, поэтому индикатор виден всегда.
const SLOT_NAME = 'conversation.input.dock';

const STYLES = `
.pt-root {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: none;
  width: calc(
    100% -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  max-width: calc(
    var(--dsh-composer-card-max-width, 760px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  min-width: 0;
  margin: 0 auto;
  padding: 5px 12px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  line-height: 16px;
  text-align: left;
  cursor: default;
  outline: none;
}
.pt-root:hover {
  border-color: var(--dsw-alias-border-l2);
}
.pt-root:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.pt-scale {
  position: relative;
  padding-top: 16px;
}
.pt-now-label {
  position: absolute;
  top: 0;
  left: clamp(22px, var(--pt-now, 50%), calc(100% - 22px));
  transform: translateX(-50%);
  box-sizing: border-box;
  height: 14px;
  padding: 0 5px;
  border-radius: 7px;
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-bg-base);
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  letter-spacing: 0.1px;
  white-space: nowrap;
}
.pt-now-line {
  position: absolute;
  top: 14px;
  left: var(--pt-now, 50%);
  width: 2px;
  height: 12px;
  transform: translateX(-50%);
  border-radius: 1px;
  background: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-bg-layer-1);
  pointer-events: none;
}
.pt-bar {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  height: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1);
}
.pt-seg {
  display: block;
  flex: none;
  height: 100%;
}
.pt-seg-off {
  background: var(--dsw-alias-state-success-primary);
}
.pt-seg-peak {
  background: var(--dsw-alias-state-error-primary);
}
.pt-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pt-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px 12px;
  margin-top: 0;
}
.pt-sign {
  font-size: 15px;
  font-weight: 700;
  line-height: 20px;
  letter-spacing: 0.1px;
  white-space: nowrap;
}
.pt-countdown {
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pt-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 6px;
  margin-left: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.pt-tooltip {
  position: absolute;
  z-index: 40;
  left: 50%;
  right: auto;
  bottom: calc(100% + 8px);
  width: max-content;
  max-width: min(440px, 100%);
  transform: translateX(-50%);
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-soft);
  font-size: 12px;
  font-weight: 400;
  line-height: 17px;
  white-space: normal;
  pointer-events: none;
}
.pt-tooltip-title {
  margin-bottom: 2px;
  font-weight: 700;
}
.pt-tooltip-line + .pt-tooltip-line {
  margin-top: 3px;
}
.pt-tooltip-muted {
  color: var(--dsw-alias-label-primary);
  opacity: 0.82;
}
.pt-tooltip-warning {
  color: var(--dsw-alias-state-warn-primary);
}
`;

/**
 * @param {(id: string) => unknown} externalRequire — require из загрузчика модулей DSH.
 * @returns {{inject: string[], apply: (ctx: object) => void}}
 */
function createClient(externalRequire) {
  const React = externalRequire('react');
  const h = React.createElement;

  function PrimeTimeWidget({ t }) {
    const [snapshot, setSnapshot] = React.useState(() => {
      const current = new Date();
      return { state: getZone(current) };
    });
    const [tooltipOpen, setTooltipOpen] = React.useState(false);
    const tooltipId = React.useId();

    React.useEffect(() => {
      let timer;
      let disposed = false;
      const tick = () => {
        if (disposed) return;
        const current = new Date();
        const nextState = getZone(current);
        // getZone вызывается один раз за тик; рендер берёт готовое состояние
        // из снимка, а не пересчитывает расписание повторно.
        setSnapshot({ state: nextState });
        const sinceBoundary = nextState.nextChange.getTime() - current.getTime();
        const untilNextSecond = 1000 - (((current.getTime() % 1000) + 1000) % 1000);
        // Просыпаемся на следующей секунде для отсчёта, но не позже границы
        // зоны: за 30 мс до неё ставим отдельное пробуждение сразу после неё.
        const delay = Math.max(20, Math.min(untilNextSecond + 12, sinceBoundary + 30));
        timer = setTimeout(tick, delay);
      };
      tick();
      return () => {
        disposed = true;
        clearTimeout(timer);
      };
    }, []);

    const state = snapshot.state;
    const view = buildWidgetView(t, state);
    const sign = view.sign;
    const timezone = view.timezone;
    const countdown = view.countdown;
    const localTime = view.localTime;
    const widgetLabel = view.widgetLabel;
    const scaleLabel = view.scaleLabel;
    const segments = view.segments.map((segment) => h('span', {
      key: segment.key,
      className: segment.className,
      style: { width: segment.width },
    }));
    const tooltipLines = view.tooltipLines.map((line) => h('div', {
      key: line.key,
      className: line.className,
    }, line.text));

    const tooltip = tooltipOpen ? h('div', {
      className: 'pt-tooltip',
      id: tooltipId,
      role: 'tooltip',
    },
      h('div', { className: 'pt-tooltip-title' }, t('tooltip.title')),
      tooltipLines,
    ) : null;

    const meta = view.meta.map((item) => h('span', { key: item.key }, item.text));

    return h(React.Fragment, null,
      h('style', null, STYLES),
      h('div', {
        className: 'pt-root',
        role: 'group',
        tabIndex: 0,
        'aria-label': widgetLabel,
        'aria-describedby': tooltipOpen ? tooltipId : undefined,
        'data-prime-time': state.peak ? 'peak' : 'off-peak',
        'data-prime-time-now': localTime,
        'data-prime-time-offset': state.local.offsetLabel,
        'data-prime-time-calendar-known': state.calendarKnown ? 'true' : 'false',
        'data-prime-time-calendar-through': String(state.calendarThrough),
        style: { '--pt-now': view.nowPercent },
        onMouseEnter: () => setTooltipOpen(true),
        onMouseLeave: () => setTooltipOpen(false),
        onFocus: () => setTooltipOpen(true),
        onBlur: () => setTooltipOpen(false),
        onKeyDown: (event) => {
          if (event.key === 'Escape') setTooltipOpen(false);
        },
      },
        h('div', { className: 'pt-scale', role: 'img', 'aria-label': scaleLabel },
          h('span', { className: 'pt-now-label', 'aria-hidden': true }, t('marker.now')),
          h('span', { className: 'pt-now-line', 'aria-hidden': true }),
          h('div', { className: 'pt-bar', 'aria-hidden': true }, segments),
        ),
        h('div', { className: 'pt-axis', 'aria-hidden': true },
          h('span', null, '00:00'),
          h('span', null, '06:00'),
          h('span', null, '12:00'),
          h('span', null, '18:00'),
          h('span', null, '24:00'),
        ),
        h('div', { className: 'pt-row' },
          h('span', { className: 'pt-sign', style: { color: view.signColor } }, sign),
          h('span', { className: 'pt-countdown' }, countdown),
          h('div', { className: 'pt-meta' }, meta),
        ),
        tooltip,
      ),
    );
  }

  return {
    inject: ['slots', 'locale'],
    apply(ctx) {
      // Интерфейс индикатора по ТЗ русский при любой активной локали DSH.
      // Регистрируем один словарь для ru и запасного en.
      ctx.effect(
        () => ctx.locale.register(NAMESPACE, { ru: RU_DICTIONARY, en: RU_DICTIONARY }),
        'prime-time: russian ui dictionary',
      );
      const t = ctx.locale.bind(NAMESPACE);
      ctx.slots.inject(SLOT_NAME, () => ctx.slots.register({
        name: SLOT_NAME,
        id: SLOT_ID,
        order: 30,
        label: () => t('widget.label'),
      }, (props) => h(PrimeTimeWidget, { ...props, t })));
    },
  };
}

module.exports = { createClient };
