// What a load costs today, with this partner. Four things move a price: how much of it he has, the season, the news, and that
// everybody sees us build. priceNow() is the only place that knows a price: the cart, the page and the look ahead all ask it.

import type { EventId } from '../data/events';
import { GOOD_DEFS, LOAD } from '../data/goods';
import { GAMES, LIGHT } from '../data/greatWorks';
import { FREE_PLAY_START } from '../data/modes';
import { BY_SHIP } from '../data/posts';
import { PRICES, type PriceWhy, SEASONS } from '../data/prices';
import { SILVER } from '../data/silver';
import { MONTH } from '../data/year';
import { newsPart, priceChange, priceNewsOf } from './events';
import { thanksFor } from './games';
import { priceGift } from './gods';
import { foodMonths } from './goods';
import { needsMore } from './lenders';
import { burnsForShips } from './lighthouse';
import { comesByWater, loadsAtPost, moorsAtPort } from './posts';
import { keptBack, nextBought } from './resale';
import { askMore, hasGoodName } from './silver';
import type { Town } from './town';
import { thanksOf } from './townOrder';
import { mostLoads, priceOf, saleLimit, tradeOrder } from './trade';
import type { FreePlay, Good, Partner, Stock, TradeRow } from './types';
import { runningGoods } from './works';

type Way = TradeRow['way'];
type Market = NonNullable<FreePlay['market']>;
const YEAR = 12;
const pageOf = (way: Way) => (way === 'sell' ? 'sold' : 'bought');

const emptyPage = (partners: Partner[]) =>
  Object.fromEntries(partners.map((partner) => [partner, {}])) as Record<Partner, Stock>;
export const newMarket = (partners: Partner[]): Market => ({
  sold: emptyPage(partners),
  bought: emptyPage(partners),
});
/** The book of the shelves. A town from before it, an episode and a scenario have none, and their prices stand still. */
export const marketOf = (t: Town): Market | undefined =>
  t.rules.prices ? t.state.freePlay?.market : undefined;

/** The month of the year, from 1 to 12, and the year of the calendar, of this month since the start. */
const monthOfYear = (month: number) => ((FREE_PLAY_START.month - 1 + month) % YEAR) + 1;
const yearOf = (month: number) =>
  FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + month) / YEAR);

// ---------- his shelf ----------
/** Loads that he uses of ours in a year, or that he has to sell of his own. */
export const needLoads = (t: Town, partner: Partner, good: Good, way: Way, month = t.month()) =>
  way === 'buy'
    ? loadsAtPost(t, partner, good, way, mostLoads(t, partner, good, way))
    : (saleLimit(t, partner, good) + thanksOf(t, partner, good, yearOf(month))) * needsMore(t, partner);
/** Loads a year that he takes, of a need of so many. */
export const mostToTake = (t: Town, need: number) => (marketOf(t) ? Math.floor(need * PRICES.takes) : need);

/** Units of ours that he has, or units of his that we took. */
export const shelfNow = (t: Town, partner: Partner, good: Good, way: Way) =>
  marketOf(t)?.[pageOf(way)][partner]?.[good] ?? 0;
/** The same after one more month, in which "month" begins. What is far over his need he sells on. */
export function shelfAfter(
  t: Town,
  partner: Partner,
  good: Good,
  way: Way,
  units: number,
  month: number,
): number {
  if (units <= 0) return 0;
  const need = needLoads(t, partner, good, way, month) * LOAD;
  const left = Math.min(units, need * PRICES.takes) - need / YEAR;
  return left > 1e-6 ? left : 0;
}
/** What will lie there in a later month if nothing more is sent or taken. */
export function shelfIn(t: Town, partner: Partner, good: Good, way: Way, month: number): number {
  let units = shelfNow(t, partner, good, way);
  for (let m = t.month() + 1; m <= month && units; m++) units = shelfAfter(t, partner, good, way, units, m);
  return units;
}
/** A trader was promised so many units. With a number below zero they are free again. */
export function moveShelf(t: Town, partner: Partner, way: Way, good: Good, units: number) {
  const page = marketOf(t)?.[pageOf(way)][partner];
  if (!page || !units) return;
  const now = (page[good] ?? 0) + units;
  if (now > 1e-6) page[good] = now;
  else delete page[good];
}
/** The first tick of a month: a twelfth of what everybody needs in a year is used up. */
export function stepMarket(t: Town) {
  const market = marketOf(t);
  if (!market || t.state.tick % MONTH) return;
  for (const way of ['sell', 'buy'] as const)
    for (const [partner, page] of Object.entries(market[pageOf(way)]) as [Partner, Stock][])
      for (const [good, units] of Object.entries(page) as [Good, number][]) {
        const left = shelfAfter(t, partner, good, way, units, t.month());
        if (left) page[good] = left;
        else delete page[good];
      }
}

// ---------- the price ----------
export interface PricePart {
  why: PriceWhy;
  /** A part of the usual price, below zero if it makes the load cheaper. */
  part: number;
}
function shelfPart(t: Town, partner: Partner, good: Good, way: Way, month: number, units: number) {
  if (PRICES.noShelf.includes(good)) return 0;
  const need = needLoads(t, partner, good, way, month) * LOAD;
  const part = need ? Math.min(1, Math.max(0, units) / need) : 0;
  return way === 'sell'
    ? PRICES.empty + (PRICES.full - PRICES.empty) * part
    : PRICES.plenty + (PRICES.sparse - PRICES.plenty) * part;
}
/** Thin coins make everything dearer that we buy. A good name helps both ways, a little. */
function coinPart(t: Town, way: Way) {
  if (hasGoodName(t)) return way === 'sell' ? SILVER.name : -SILVER.name;
  return way === 'buy' ? askMore(t) : 0;
}
/** A fire on the shore: fewer ships are lost, and they pay more for our goods. They ask no less for theirs: who buys and sells the same load
 * again must not earn by it. */
const lightPart = (t: Town, partner: Partner, way: Way, after: number) =>
  way === 'sell' && burnsForShips(t) && comesByWater(t, partner, after) ? LIGHT.price : 0;
/** What the great works of the town do to a price. Every town has these, also one from before the prices moved. */
const workParts = (t: Town, partner: Partner, way: Way, after: number): PricePart[] => [
  { why: 'guests', part: way === 'sell' && thanksFor(t, partner, after) ? GAMES.thanks.part : 0 },
  { why: 'light', part: lightPart(t, partner, way, after) },
];
const sumOf = (parts: PricePart[]) => parts.reduce((all, { part }) => all + part, 0);
/** A partner pays these only for what the town made itself. */
const EXTRAS: PriceWhy[] = ['ship', 'coin', 'guests', 'light'];
/** All that moves this price in this month since the start. "shelf" is what lies there then, for who looks ahead with trips of
 * his own. "isBought": the town sells what it bought itself. */
export function priceParts(
  t: Town,
  partner: Partner,
  good: Good,
  way: Way,
  month = t.month(),
  shelf = shelfIn(t, partner, good, way, month),
  isBought = false,
): PricePart[] {
  const usual = priceOf(t, good, way);
  const news =
    newsPart(t, partner, good, way, month) +
    (way === 'buy' && usual ? priceChange(t, partner, good, month) / usual : 0);
  const parts: PricePart[] = [
    { why: 'shelf', part: shelfPart(t, partner, good, way, month, shelf) },
    { why: 'season', part: (SEASONS[good]?.[monthOfYear(month) - 1] ?? 0) / 100 },
    { why: 'news', part: news },
    { why: 'building', part: way === 'buy' && runningGoods(t, month).has(good) ? PRICES.building : 0 },
    { why: 'ship', part: way === 'sell' && moorsAtPort(t, partner, month - t.month()) ? BY_SHIP : 0 },
    ...workParts(t, partner, way, month - t.month()),
    { why: 'coin', part: coinPart(t, way) },
  ];
  return parts.filter(({ why, part }) => Math.abs(part) > 1e-9 && !(isBought && EXTRAS.includes(why)));
}
/** Coins for a load with this partner in this month since the start. In whole coins, as he says it. The order of the year and the
 * winter contract have their price in writing, and never ask here. */
export function priceNow(
  t: Town,
  partner: Partner,
  good: Good,
  way: Way,
  month = t.month(),
  shelf?: number,
  isBought = false,
): number {
  const usual = priceOf(t, good, way);
  // Under the roof of Mercury partners pay more and ask less. He comes last, on top of all other reasons and outside their limits.
  const gift = isBought ? 1 : priceGift(t, way);
  if (!marketOf(t)) {
    const change = way === 'buy' ? priceChange(t, partner, good, month) : 0;
    const more = (1 + (isBought ? 0 : sumOf(workParts(t, partner, way, month - t.month())))) * gift;
    return (more === 1 ? usual : Math.round(usual * more)) + change;
  }
  const sum = sumOf(priceParts(t, partner, good, way, month, shelf, isBought));
  return Math.round(usual * (1 + Math.min(PRICES.highest, Math.max(PRICES.lowest, sum))) * gift);
}

/** What he pays today for a load that the town had bought: without extras, and before the coins of that day come off. */
export const plainPrice = (t: Town, partner: Partner, good: Good) =>
  priceNow(t, partner, good, 'sell', undefined, undefined, true);
/** Coins that the next load brings or costs in that month, all in all. The panel, the order of loading and the look ahead ask this. A
 * wish for a price goes by what he names, or our own loads would wait behind one that we bought. "shelf" and "book" are for who looks ahead: what lies with the partner then, and what the town will have bought. */
export function priceOfNext(
  t: Town,
  partner: Partner,
  good: Good,
  way: Way,
  month = t.month(),
  shelf?: number,
  book = t.state.freePlay?.trade.bought,
): number {
  const own = priceNow(t, partner, good, way, month, shelf);
  const lots = way === 'sell' ? nextBought(book, good, LOAD, month) : [];
  if (!lots.length) return own;
  return Math.round(own - keptBack(lots, own - priceNow(t, partner, good, way, month, shelf, true)));
}

// ---------- at which price ----------
/** Coins for a load at which an order with this wish begins to trade. */
export function priceWanted(t: Town, partner: Partner, good: Good, way: Way): number {
  const usual = priceOf(t, good, way);
  if (tradeOrder(t, partner, good).when !== 'best') return usual;
  return Math.round(usual * (way === 'sell' ? 1 + PRICES.best : 1 - PRICES.best));
}
/** The order of the player waits for a better price than this one. Nobody waits for food in a town that is short of it. The look
 * ahead asks with its own price and its own food. */
export function waitsForPrice(
  t: Town,
  partner: Partner,
  good: Good,
  way: Way,
  price = priceNow(t, partner, good, way),
  months?: number,
): boolean {
  const { kind, when } = tradeOrder(t, partner, good);
  if (!when || kind !== way || !marketOf(t)) return false;
  const wanted = priceWanted(t, partner, good, way);
  if (way === 'sell' ? price >= wanted : price <= wanted) return false;
  return way === 'sell' || !GOOD_DEFS[good].family || (months ?? foodMonths(t)) >= PRICES.hungry;
}

// ---------- for the page ----------
/** Twelve months of prices from this one on, if the town sends and takes nothing more. */
export const priceYear = (t: Town, partner: Partner, good: Good, way: Way) =>
  Array.from({ length: YEAR }, (_, i) => ({
    month: monthOfYear(t.month() + i),
    price: priceNow(t, partner, good, way, t.month() + i),
  }));
export interface PriceReason extends PricePart {
  /** Whole loads of ours on his shelf, or loads that we took of his. */
  loads: number;
  /** The last month of the year in which this part is on the same side of the usual price. */
  until?: number;
  /** The news that it comes from. */
  event?: EventId;
}
/** The strongest reasons for the price of today, at most so many. */
export function priceReasons(t: Town, partner: Partner, good: Good, way: Way, most = 2): PriceReason[] {
  const now = t.month();
  const loads = Math.round(shelfNow(t, partner, good, way) / LOAD);
  const gift = priceGift(t, way) - 1;
  const mercury: PricePart[] = gift ? [{ why: 'mercury', part: gift }] : [];
  return [...priceParts(t, partner, good, way), ...mercury]
    .sort((a, b) => Math.abs(b.part) - Math.abs(a.part))
    .slice(0, most)
    .map((one) => {
      if (one.why === 'season') {
        let last = now;
        while (Math.sign(SEASONS[good]![monthOfYear(last + 1) - 1]) === Math.sign(one.part)) last++;
        return { ...one, loads, until: monthOfYear(last) };
      }
      return { ...one, loads, ...(one.why === 'news' && { event: priceNewsOf(t, partner, good, way) }) };
    });
}
