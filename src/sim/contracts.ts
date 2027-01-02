// The grain seller can have the same order next March. The town buys winter grain on his last
// two visits before the roads close. The usual credit, storage, travel and import limits still apply.
import { CONTRACT } from '../data/contracts';
import { BARGAIN } from '../data/text/contracts';
import { ORDERS } from '../data/townOrder';
import { grainSellerOf, partnersOf } from '../data/trade';
import { today } from './calendar';
import { canRestoreNewsAnswer } from './events';
import type { Town } from './town';
import { canAnswer, endOf, orderOfYear, promisedForOrder } from './townOrder';
import type { Partner, TownOrder, TradeStop, WinterDeal } from './types';

const YEAR = 12;
export function currentDeal(t: Town): WinterDeal | undefined {
  const book = t.state.freePlay?.contracts;
  const deal = book?.deal;
  if (!book || !deal || (book.broken ?? -1) >= deal.firstDue || (book.kept ?? -1) >= deal.firstDue) return;
  return deal;
}

export function canSign(t: Town): boolean {
  const free = t.state.freePlay;
  const order = orderOfYear(t);
  return !!(
    free?.contracts &&
    free.news &&
    !free.scenario &&
    order &&
    canAnswer(t) &&
    order.due >= CONTRACT.firstDue &&
    order.due === t.month() + ORDERS.dueIn - today(t).month &&
    order.partner === grainSellerOf(t.map) &&
    !currentDeal(t) &&
    !partnersOf(t.map).some((p) => free.trade.orders[p].grain?.kind === 'sell') &&
    (free.contracts.broken === undefined || order.due - free.contracts.broken > CONTRACT.wait)
  );
}

export function signContract(t: Town) {
  if (!canSign(t)) return;
  const order = orderOfYear(t)!;
  const book = t.state.freePlay!.contracts!;
  const { partner, good, units, due: firstDue, state } = order;
  const old = book.deal;
  const month = t.month();
  order.state = 'taken';
  book.deal = { partner, good, units, firstDue, received: [0, 0] };
  t.revision++;
  // Give the player this month, until a trader reserves the first load.
  t.remember(
    () => {
      order.state = state;
      if (old) book.deal = old;
      else delete book.deal;
      t.revision++;
    },
    () =>
      t.month() !== month ||
      order.state !== 'taken' ||
      order.sent ||
      promisedForOrder(t, order) ||
      !canRestoreNewsAnswer(t),
  );
}

/** Only a kept first order earns the second. It needs no new answer or quiet day. */
export function renewedOrder(t: Town, at: number, forecastLeft = Infinity): TownOrder | undefined {
  const deal = currentDeal(t);
  const old = orderOfYear(t);
  if (!deal || !old || old.due !== deal.firstDue) return;
  if (at !== deal.firstDue + YEAR + ORDERS.asksIn - ORDERS.dueIn) return;
  if (old.state !== 'done' && !(old.state === 'taken' && forecastLeft <= ORDERS.forgives)) return;
  const { partner, good, units } = deal;
  return {
    partner,
    good,
    units,
    due: deal.firstDue + YEAR,
    sent: 0,
    state: 'taken',
    thanks: { partner, good },
  };
}
export function renewOrder(t: Town): boolean {
  const at = t.month();
  const order = renewedOrder(t, at);
  if (!order) return false;
  const { partner, good } = order;
  const free = t.state.freePlay!;
  free.order = order;
  free.news!.events.order = { partner, good, at, until: at, cycle: today(t).year, state: 'said' };
  t.revision++;
  return true;
}

/** A cart loaded on the last day can still be on the road. Wait for the yearly receipt. */
export function settleContract(t: Town) {
  const deal = currentDeal(t);
  const order = orderOfYear(t);
  if (!deal || !order || t.month() < endOf(order)) return;
  const book = t.state.freePlay!.contracts!;
  if (order.state === 'late') book.broken = order.due;
  else if (order.state === 'done' && order.due === deal.firstDue + YEAR) book.kept = order.due;
  else return;
  t.revision++;
}

/** The December for which this visit brings grain, including in the forecast. */
export function winterFor(t: Town, partner: Partner, month: number): number | undefined {
  const deal = currentDeal(t);
  if (!deal || partner !== deal.partner) return;
  const due = month < deal.firstDue ? deal.firstDue : deal.firstDue + YEAR;
  if (due - month === 2 || due - month === 1) return due;
}

export function grainReceived(t: Town, stop: TradeStop, units: number) {
  const deal = t.state.freePlay?.contracts?.deal;
  if (!deal || stop.winter === undefined) return;
  if (stop.winter === deal.firstDue) deal.received[0] += units;
  if (stop.winter === deal.firstDue + YEAR) deal.received[1] += units;
}

/** The receipt stays on the trade page after the promise ends, until a fresh order replaces it. */
export function dealFor(t: Town, order: TownOrder) {
  const deal = t.state.freePlay?.contracts?.deal;
  if (!deal || order.partner !== deal.partner || order.good !== deal.good) return;
  if (order.due === deal.firstDue) return deal;
  if (order.due === deal.firstDue + YEAR && t.state.freePlay!.contracts!.broken !== deal.firstDue)
    return deal;
}

/** One letter in the usual place. Only the grain seller remembers these two winters. */
export function contractLine(t: Town, order: TownOrder, what: 'asked' | 'done' | 'late') {
  const book = t.state.freePlay?.contracts;
  if (!book || order.partner !== grainSellerOf(t.map)) return;
  if (what === 'asked') {
    if (book.kept === undefined && book.broken === undefined) return;
    return BARGAIN.remembers(order, (book.kept ?? -1) > (book.broken ?? -1));
  }
  const deal = dealFor(t, order);
  if (!deal) return;
  if (what === 'late') return BARGAIN.late(order);
  if (order.due > deal.firstDue) return BARGAIN.kept(order);
}
