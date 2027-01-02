// One order a year in free play. In March a partner asks for one good that this town makes, and the size comes from the
// same look ahead that the panels use. Nobody loses anything by a "no", or by an order that comes late.
import { NEWS, type Outcome } from '../data/events';
import { FIRED, GOOD_DEFS, LOAD, POTTERY_MONTHS } from '../data/goods';
import { BEST_QUALITY, MAX_FLOORS } from '../data/homes';
import { MADE } from '../data/making';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { RANKS } from '../data/rank';
import { DONE_LINES, ORDER_LINES, shortLine } from '../data/text/townOrder';
import { BUYERS, type Need, ORDERS, OWN_REASONS, REASONS } from '../data/townOrder';
import { BARGE, homePartnersOf, OX_CART, PARTNER_DEFS, partnersOf } from '../data/trade';
import { MOST_MONTHS_BACK } from '../data/war/rules';
import { MONTH } from '../data/year';
import { startOf, today } from './calendar';
import { note } from './coins';
import { contractLine, renewOrder, settleContract } from './contracts';
import { buysElsewhere, canBearLoss, isRoadShut, newsOf, stepNews } from './events';
import { lastBurnt } from './fire';
import { flow, onTheWay, stockOf } from './goods';
import { isHidden, mayOthersAsk, othersAsked } from './hidden';
import { countFloors, countPeople } from './homes';
import { OTHER_FOOD } from './meals';
import { yearAhead } from './outlook';
import { withinReach } from './places';
import { rankOf } from './rank';
import { keptBack, nextBought } from './resale';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { keptFromOrder, mostExports, mostLoads, onQuays, ownGoods, priceOf, tradeOrder } from './trade';
import { quayOfBarge } from './traders';
import type { Good, Partner, TownEvent, TownOrder, TradeTrip } from './types';

const YEAR = 12;
export const orderOfYear = (t: Town): TownOrder | undefined => t.state.freePlay?.order;
/** The order that the town works for now. */
export function takenOrder(t: Town, partner?: Partner): TownOrder | undefined {
  const order = orderOfYear(t);
  return order?.state === 'taken' && (!partner || order.partner === partner) ? order : undefined;
}
/** The year in which this month since the start lies. */
const yearOf = (month: number) =>
  FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + month) / YEAR);

// ---------- how far it is ----------
type Wish = Pick<TownOrder, 'partner' | 'good' | 'due' | 'more'>;
/** The month in which it ends: later than he said if boats stood before the coast. */
export const endOf = ({ due, more = 0 }: Pick<TownOrder, 'due' | 'more'>) => due + more;
// In a bargain both years have the same buyer and goods. A slow November cart belongs to just one.
const servesOrder = (t: Town, trip: TradeTrip, order: Wish) =>
  trip.partner === order.partner &&
  (!(t.state.freePlay?.contracts || t.state.freePlay?.visits) ||
    (trip.year >= yearOf(order.due) && trip.year <= yearOf(endOf(order))));

/** Units already loaded. A cart on its way to a store is still empty. */
export function onCarts(t: Town, order: Wish): number {
  let units = 0;
  for (const { trip } of t.state.walkers) {
    if (trip?.ordered?.good === order.good && servesOrder(t, trip, order)) units += trip.ordered.units;
  }
  return units;
}
/** Keep what has been promised out of the next visit, even before it is loaded. */
export function promisedForOrder(t: Town, order: Wish) {
  let units = onCarts(t, order);
  for (const { trip } of t.state.walkers) {
    if (!trip || !servesOrder(t, trip, order)) continue;
    for (const stop of trip.stops) if (stop.forOrder && stop.good === order.good) units += stop.units;
  }
  return units;
}
const notLoaded = (t: Town, order: TownOrder) => Math.max(0, order.units - order.sent - onCarts(t, order));
/** Units that no cart has come for yet. */
export const leftOfOrder = (t: Town, order: TownOrder) =>
  Math.max(0, order.units - order.sent - promisedForOrder(t, order));
/** Units of this good that nobody else may have. */
export function heldForOrder(t: Town, good: Good): number {
  const order = takenOrder(t);
  if (order && t.state.freePlay?.visits && t.month() >= endOf(order)) return 0;
  return order?.good === good ? leftOfOrder(t, order) : 0;
}
/** Everything left in time, also if the last cart is still on the road. */
export const isSentInTime = (t: Town, order: TownOrder) =>
  order.state === 'done' || (order.state === 'taken' && notLoaded(t, order) <= ORDERS.forgives);
/** Boats before the coast kept him at home, so he waits a month longer for the rest. */
export function giveVisitBack(t: Town, partner: Partner) {
  const order = takenOrder(t, partner);
  if (order && !isSentInTime(t, order)) order.more = Math.min(MOST_MONTHS_BACK, (order.more ?? 0) + 1);
}
/** Units that will be on his carts in time, if the town goes on like this. */
export function sentInTime(t: Town, order: TownOrder): number {
  const months = Math.max(0, endOf(order) - t.month());
  const later = yearAhead(t, countFloors(t), months, order).trips;
  const units = later.reduce(
    (sum, trip) => sum + (trip.forOrder && trip.after < months ? trip.units : 0),
    order.sent + (months ? promisedForOrder(t, order) : onCarts(t, order)),
  );
  return Math.min(order.units, Math.round(units));
}

// ---------- the thanks ----------
/** For which good who buys more in this year. */
export function thanksIn(order: TownOrder | undefined, year: number): TownOrder['thanks'] {
  if (!order) return undefined;
  if (order.state === 'done' && yearOf(order.due) === year - 1) return order;
  return yearOf(order.due) === year ? order.thanks : undefined;
}
/** Loads more that this partner buys in this year. */
export function thanksOf(t: Town, partner: Partner, good: Good, year: number): number {
  const thanks = thanksIn(orderOfYear(t), year);
  return thanks?.partner === partner && thanks.good === good ? ORDERS.thanks : 0;
}
/** Only free play without a scenario has this order, so its prices are the usual ones. */
const USUAL = { rules: MODES.freePlay };
export const coinsOfOrder = ({ good, units }: TownOrder) => (units / LOAD) * priceOf(USUAL, good, 'sell');
export const bonusOf = (order: TownOrder) =>
  order.smaller ? 0 : Math.round(coinsOfOrder(order) * ORDERS.bonus);
/** The receipt: coins for what left the town, and the bonus when all of it is there. */
export const paidFor = (order: TownOrder) =>
  coinsOfOrder({ ...order, units: order.sent }) -
  (order.less ?? 0) +
  (order.state === 'done' ? bonusOf(order) : 0);
/** Coins that come off this order if it leaves now: the town had bought some of it. */
export const lessForOrder = (t: Town, { good, units }: Pick<TownOrder, 'good' | 'units'>) =>
  Math.round(keptBack(nextBought(t.state.freePlay?.trade.bought, good, units, t.month()), 0));

// ---------- what he asks ----------
const FULL = MAX_FLOORS[2];
const isBought = (t: Town, good: Good) =>
  partnersOf(t.map).some((partner) => tradeOrder(t, partner, good).kind === 'buy');
/** A loom takes all the wool, and a bakery all the grain that is left. */
const isWovenHere = (t: Town, good: Good) => t.state.blds.some((b) => MADE[b.kind]?.from === good);
/** Units in stores and on quays that nobody here needs now. */
const spareNow = (t: Town, good: Good) =>
  Math.max(0, withinReach(t, [t.map.gate], good) + onQuays(t, good) - keptFromOrder(t, good));
/** Units that would leave on his carts before so many months from now, if the town sold this good to nobody else. */
function sentWithin(t: Town, { partner, good, due }: Wish, floors: number, months: number) {
  const all = { partner, good, units: Number.MAX_SAFE_INTEGER, sent: 0, due };
  return yearAhead(t, floors, due - t.month(), all).trips.reduce(
    (sum, trip) => sum + (trip.forOrder && trip.after < months ? trip.units : 0),
    0,
  );
}
/** Units of a workshop good that will be there by the pace of the last twelve months. The look ahead sees that all shops work on
 * this day, and not that the hands of a small town leave the loom for the fields each spring. A young town had no such year. */
function madeUntil(t: Town, good: Good, months: number) {
  const isFromShop = good === FIRED || Object.values(MADE).some((made) => made?.good === good && made.from);
  if (!isFromShop || t.month() < ORDERS.settledAfter) return Number.POSITIVE_INFINITY;
  return spareNow(t, good) + (flow(t, good).made * months) / YEAR;
}
/** Where baths stand, Decent homes become Comfortable, and each of them takes its first cloth. */
const firstCloth = (t: Town) =>
  t.state.blds.some((b) => b.kind === 'baths' || b.kind === 'largeBaths')
    ? t.state.blds.reduce(
        (sum, b) => sum + (b.live && b.q === BEST_QUALITY - 1 && !b.cloth ? b.floors : 0),
        0,
      )
    : 0;
/** The same until the day, with a careful look at what homes will take. */
function mostToSend(t: Town, wish: Wish, grows: boolean) {
  const { good, due } = wish;
  const months = due - t.month();
  // In a town that grows each home gets the floors of a Decent one. Sooner or later all of them want plates.
  const floors = t.state.blds.reduce(
    (sum, b) => sum + (b.live && b.kind === 'plot' ? Math.max(b.floors, grows ? FULL : 0) : 0),
    0,
  );
  const units = Math.min(sentWithin(t, wish, floors, months), madeUntil(t, good, months));
  if (good === 'beans') return units * ORDERS.eatenBeans;
  if (OTHER_FOOD.includes(good)) return units * ORDERS.eaten;
  if (good === 'cloth') return units - firstCloth(t);
  if (good !== FIRED) return units;
  const withPlates = t.state.blds.reduce((sum, b) => sum + (b.got.goods > 0 ? b.floors : 0), 0);
  return units - (Math.max(0, floors - withPlates) * months) / POTTERY_MONTHS;
}
/** Units that his first visits can carry. */
const carried = (t: Town, { partner }: Wish) =>
  (PARTNER_DEFS[partner].hasBarge && quayOfBarge(t) ? BARGE : OX_CART) * (ORDERS.takesMonths - 1);
/** The most units that could be gone after his first visits: also what lies in workshops and on carts, and what is made in
 * these months, as far as his carts can carry it. */
function goneSoon(t: Town, wish: Wish) {
  const { good } = wish;
  const made = (flow(t, good).made / YEAR) * (ORDERS.takesMonths - 1);
  const there = stockOf(t, good) + onTheWay(t, good) + made - keptFromOrder(t, good);
  return Math.min(there, carried(t, wish));
}
interface Try {
  wish: Wish;
  /** Leaves enough for homes that are not there yet. */
  grows: boolean;
  /** Surely no matter of weeks, or only by the look ahead. */
  isSure: boolean;
  /** The most that he asks, as a part of what the town could send. */
  share: number;
}
/** Loads that he asks for, or none: an order must be possible, but it is no wish if it is gone in a few weeks. */
function sizeOf(t: Town, { wish, grows, isSure, share }: Try): number | undefined {
  const last = orderOfYear(t);
  const part = !last || last.state === 'late' ? ORDERS.careful : 1;
  const able = mostToSend(t, wish, grows) / LOAD;
  const most = Math.min(ORDERS.most, able * Math.max(ORDERS.share, share * part));
  const least = isSure ? ORDERS.least : ORDERS.leastUnsure;
  if (most < least) return undefined;
  // Is it surely no matter of weeks? If no good is sure, the look ahead has to do, with a load to spare.
  const soon = isSure
    ? goneSoon(t, wish) + ORDERS.margin
    : Math.max(
        sentWithin(t, wish, countFloors(t), ORDERS.takesMonths - 1) + LOAD,
        Math.min(spareNow(t, wish.good), carried(t, wish)),
      );
  const slowest = Math.floor(soon / LOAD) + 1;
  if (slowest > most) return undefined;
  const usual = Math.min(able * ORDERS.share * part, mostExports(t) * ORDERS.mostOfExports);
  const fewest = Math.max(least, slowest);
  return possible(t, wish, Math.floor(usual), fewest);
}
/** The most loads up to this number that can leave in time, with a month to spare. The panel looks ahead with the order
 * itself, so it never says on the first day that he asks too much. */
function possible(t: Town, wish: Wish, most: number, least: number): number | undefined {
  const due = wish.due - ORDERS.toSpare;
  for (let loads = Math.max(least, most); loads >= least; loads--)
    if (sentInTime(t, { ...wish, due, units: loads * LOAD, sent: 0, state: 'taken' }) >= loads * LOAD)
      return loads;
  return undefined;
}
const isEaten = (good: Good) => GOOD_DEFS[good].family !== undefined;
/** Nobody asked in the year before, and the town is no longer new. */
function wasSilent(t: Town) {
  const last = orderOfYear(t);
  return last ? t.month() - last.due > YEAR : t.month() >= ORDERS.settledAfter;
}
/** A few loads, or none. A small town has no more. A large one needs its goods while it still climbs, so before the last rank
 * he asks only after a year in which nobody asked, and not for the cloth that its homes wait for. Nobody asks it for food. */
function fewLoads(t: Town, wish: Wish): number | undefined {
  const { people, least, most } = ORDERS.small;
  const isLarge = countPeople(t) >= people;
  const climbs = rankOf(t) < RANKS.length;
  if (isLarge && isEaten(wish.good)) return undefined;
  if (isLarge && climbs && (wish.good === 'cloth' || !wasSilent(t))) return undefined;
  // Before the first rank even a single visit is worth an order. A young village that has reached
  // that rank must allow for new families, just as a larger town does.
  const grows = !isLarge && rankOf(t) > 0 && t.month() < ORDERS.settledAfter;
  const loads = Math.min(most, Math.floor((mostToSend(t, wish, grows) / LOAD) * ORDERS.mostShare));
  if (grows && goneSoon(t, wish) >= loads * LOAD) return undefined;
  return loads < least ? undefined : possible(t, wish, loads, least);
}

/** The next order, or none if this town cannot send enough of anything. */
export function nextOrder(t: Town): TownOrder | undefined {
  const last = orderOfYear(t);
  const { month, year } = today(t);
  const due = t.month() + ORDERS.dueIn - month;
  // Who was let down last year has no order for us now.
  const asking = homePartnersOf(t.map).filter(
    (partner) => !t.rules.goods.some((good) => buysElsewhere(t, partner, good)),
  );
  const isWanted = (good: Good) => asking.some((partner) => mostLoads(t, partner, good, 'sell') > 0);
  // The goods take turns, never the same twice if there is another one, and then the partners do.
  const goods = ownGoods(t).filter(
    (good) =>
      REASONS[good] && isWanted(good) && !isBought(t, good) && !(good === 'wool' && isWovenHere(t, good)),
  );
  const from = goods.indexOf(last?.good as Good) + 1;
  const partners = asking.sort((a, b) => Number(a === last?.partner) - Number(b === last?.partner));
  const inTurn = [...goods.slice(from), ...goods.slice(0, from)];
  // After some years a small town that never grew is simply small.
  const looks = t.month() < ORDERS.settledAfter ? [true] : [true, false];
  const others = inTurn.filter((good) => good !== last?.good);
  const wishesFor = (some: Good[]) =>
    some.flatMap((good) =>
      partners
        .filter((partner) => mostLoads(t, partner, good, 'sell'))
        .map((partner): Wish => ({ partner, good, due })),
    );
  const triesOf = (share: number) =>
    [others, inTurn].flatMap((some) =>
      [true, false].flatMap((isSure) =>
        looks.flatMap((grows) => wishesFor(some).map((wish): Try => ({ wish, grows, isSure, share }))),
      ),
    );
  const ask = (wish: Wish, loads: number): TownOrder => {
    const thanks = thanksIn(last, year);
    return {
      ...wish,
      units: loads * LOAD,
      sent: 0,
      state: 'asked',
      ...(thanks && { thanks: { partner: thanks.partner, good: thanks.good } }),
    };
  };
  for (const one of [...triesOf(ORDERS.mostShare), ...triesOf(ORDERS.hardShare)]) {
    const loads = sizeOf(t, one);
    if (loads) return ask(one.wish, loads);
  }
  for (const wish of [...wishesFor(others), ...wishesFor(inTurn)]) {
    const loads = fewLoads(t, wish);
    if (loads) return ask(wish, loads);
  }
  return undefined;
}
/** Why he asks. His own reason and those of the good take turns. */
export function needOf({ partner, good, due }: Pick<TownOrder, 'partner' | 'good' | 'due'>): Need {
  const reasons = [...(OWN_REASONS[partner] ?? []), ...REASONS[good]!];
  return reasons[Math.floor(due / YEAR) % reasons.length];
}

// ---------- the answer ----------
/** Also after a "not this year", as long as he has not asked somebody else. */
export function canAnswer(t: Town): boolean {
  const order = orderOfYear(t);
  const isOpen = order?.state === 'asked' || order?.state === 'refused';
  return isOpen && order.due - t.month() > ORDERS.dueIn - ORDERS.answerUntil;
}
export function stillOrdering(t: Town, key: string) {
  const order = orderOfYear(t);
  return order?.state === 'asked' && canAnswer(t) && key === `order-asked-${yearOf(order.due)}`;
}
export function smallerPledge(t: Town, order: TownOrder) {
  const units = Math.round((order.units / LOAD) * ORDERS.pledge) * LOAD;
  if (units < LOAD || units >= order.units || !canAnswer(t)) return;
  const inTime = sentInTime(t, order);
  if (inTime + ORDERS.forgives >= order.units) return;
  return { inTime, pledge: { ...order, units, smaller: true as const } };
}

export function answerOrder(t: Town, isTaken: boolean, smaller = false) {
  if (!canAnswer(t)) return;
  const order = orderOfYear(t)!;
  if (isTaken && smaller) {
    const offer = smallerPledge(t, order);
    if (!offer) return;
    order.units = offer.pledge.units;
    order.smaller = true;
  }
  order.state = isTaken ? 'taken' : 'refused';
  t.revision++;
}

// ---------- the year ----------
/** Units left the map on a cart of this partner, and he paid for them. */
export function countSent(
  t: Town,
  { partner, year }: Pick<TradeTrip, 'partner' | 'year'>,
  { good, units }: { good: Good; units: number },
  less = 0,
) {
  const order = orderOfYear(t);
  if (order?.partner !== partner || order.good !== good) return;
  if (year < yearOf(order.due) || year > yearOf(endOf(order))) return;
  const isTaken = order.state === 'taken';
  // What left too late for his thanks still stands on the receipt.
  if (!isTaken && !(order.state === 'late' && newsOf(t))) return;
  order.sent = Math.min(order.units, order.sent + units);
  if (less) order.less = (order.less ?? 0) + less;
  if (isTaken && order.sent >= order.units) finish(t, order);
}
function finish(t: Town, order: TownOrder) {
  order.state = 'done';
  t.revision++;
  const bonus = bonusOf(order);
  t.state.money += bonus;
  note(t, 'rewards', bonus);
  say(t, order, 'done');
  t.news.push({ what: 'goal', id: 0, key: 'townOrder' });
}
/** Nobody hears the same words twice. A buyer with the same reason as last year only says what he wants, and each thanks has its own words,
 * until there are none left. */
function lineOf(t: Town, order: TownOrder, what: 'asked' | 'done' | 'late') {
  const full = ORDER_LINES[what]({ ...order, need: needOf(order) });
  if (what === 'late') return full;
  const short = shortLine(what, order);
  if (what === 'asked') {
    const reason = full.slice(short.length);
    return t.state.freePlay!.wall.some(({ text }) => text.endsWith(reason)) ? short : full;
  }
  const words = DONE_LINES[yearOf(order.due) - startOf(t).year]?.(BUYERS[order.partner]);
  return words ? `${short} ${words}` : short;
}
function say(t: Town, order: TownOrder, what: 'asked' | 'done' | 'late') {
  const line = contractLine(t, order, what) ?? lineOf(t, order, what);
  addNotice(t, t.state.freePlay!, 'important', `order-${what}-${yearOf(order.due)}`, line);
}

/** In towns with the boatman, take the count before the first cart can load in December.
 * A November cart still gets paid for a late load. Older towns keep the sign writer's count. */
export function checkDeliveryDay(t: Town) {
  const order = orderOfYear(t);
  if (!t.state.freePlay?.visits || !order || endOf(order) !== t.month()) return;
  settleOrder(t);
  // A late order cannot have an open bargain, even for one tick. The sign writer
  // still records a kept second winter at his usual time.
  if (order.state === 'late') settleContract(t);
}

/** Called at each look of the sign writer. All of it happens on the first day of a month. In a town with news the scheduler of
 * events.ts says when he may ask. */
export function stepOrder(t: Town) {
  const { freePlay } = t.state;
  if (!freePlay || t.state.tick % MONTH !== ORDERS.asksAt) return;
  settleOrder(t);
  settleContract(t);
  if (freePlay.news) stepNews(t, { ended: howItEnded, ask: askOrder, renew: renewOrder });
  else if (today(t).month === ORDERS.asksIn) askOrder(t);
}
/** The end of an order, or of the time in which the town could answer. */
function settleOrder(t: Town) {
  const order = orderOfYear(t);
  // A loaded cart can still be on its way to the gate.
  if (order?.state === 'taken' && t.month() >= endOf(order)) {
    const left = notLoaded(t, order);
    if (left > ORDERS.forgives) {
      order.state = 'late';
      t.revision++;
      say(t, order, 'late');
    } else {
      // A late cart still pays for its last few units. Forgive only what nobody came for.
      order.units -= t.state.freePlay?.visits ? leftOfOrder(t, order) : left;
      if (order.sent >= order.units) finish(t, order);
    }
  }
  // A barge over a long lake is still on its way in March. All of it is on board, so he can ask for the next one.
  if (order?.state === 'taken' && t.month() > endOf(order) && today(t).month === ORDERS.asksIn) {
    order.sent = order.units;
    finish(t, order);
  }
  if (order?.state === 'asked' && !canAnswer(t)) order.state = 'refused';
}
function askOrder(t: Town): TownOrder | undefined {
  if (t.month() < ORDERS.notBefore || takenOrder(t)) return undefined;
  if (isHidden(t, 'orders') || !mayOthersAsk(t)) return undefined;
  const next = nextOrder(t);
  if (!next) return undefined;
  t.state.freePlay!.order = next;
  othersAsked(t);
  t.revision++;
  say(t, next, 'asked');
  return next;
}
function howItEnded(t: Town, { at }: TownEvent): Outcome | undefined {
  const order = orderOfYear(t);
  if (!order || order.state === 'done') return 'done';
  if (order.state === 'late') {
    // The receipt stays when the event is long over.
    if (isLetDown(t, order, at)) order.letDown = true;
    return order.letDown ? 'letDown' : 'late';
  }
  return order.state === 'refused' && !canAnswer(t) ? 'refused' : undefined;
}
/** Less than half came, and it was our choice. Nobody blames a town for a fire, or for a road that others closed. */
function isLetDown(t: Town, order: TownOrder, since: number): boolean {
  const { level } = t.state.freePlay!;
  // What his cart has come for is on its way, also if it is not loaded yet.
  if (level === 'calm' || order.sent + promisedForOrder(t, order) >= order.units * NEWS.half) return false;
  if ((lastBurnt(t) ?? -1) >= since) return false;
  const months = Array.from({ length: Math.max(0, t.month() - since) }, (_, i) => since + i);
  // He finds somebody else only if the town can live without him.
  return (
    !months.some((month) => isRoadShut(t, order.partner, month)) && canBearLoss(t, order.partner, order.good)
  );
}
