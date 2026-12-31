import { TOWN_ORDER } from '../data/text';
import { BARGAIN } from '../data/text/contracts';
import { partnersOf } from '../data/trade';
import { canSign, currentDeal, dealFor } from '../sim/contracts';
import type { Town } from '../sim/town';
import { bonusOf, coinsOfOrder, smallerPledge } from '../sim/townOrder';
import type { TownOrder } from '../sim/types';
import { html } from './dom';

/** One forecast decides between a smaller pledge and a second year. */
export function orderChoices(town: Town, order: TownOrder) {
  const less = smallerPledge(town, order);
  return { less, two: !less && canSign(town) };
}

/** Both surfaces show the same three lines: one for each answer, and what the second one costs. */
export function terms(town: Town, order: TownOrder, warning = '') {
  const other = partnersOf(town.map).find((partner) => partner !== order.partner)!;
  const note = [order.state === 'refused' && TOWN_ORDER.refused, warning].filter(Boolean).join(' ');
  return html(
    note && `<p${warning ? ' class="warn"' : ''}>${note}</p>`,
    `<p><b>${BARGAIN.one}</b> ${BARGAIN.pay(order, coinsOfOrder(order) + bonusOf(order))}</p>`,
    `<p><b>${BARGAIN.two}</b> ${BARGAIN.repeat}</p>`,
    `<p>${BARGAIN.risk(other)}</p>`,
  );
}

export function winterReceipt(town: Town, order: TownOrder): string {
  const deal = dealFor(town, order);
  if (!deal) return '';
  const second = order.due > deal.firstDue;
  const open = currentDeal(town);
  const heading = open
    ? second
      ? BARGAIN.second
      : order.state === 'done'
        ? BARGAIN.earned
        : BARGAIN.first
    : order.state === 'late'
      ? BARGAIN.broken
      : BARGAIN.keptBoth;
  const [one, two] = deal.received;
  return html(
    `<p><b>${heading}</b></p>`,
    open && !(second ? two : one) && `<p>${BARGAIN.waits}</p>`,
    one + two > 0 && `<p>${BARGAIN.received(one + two)}</p>`,
  );
}
