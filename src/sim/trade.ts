// Trade with partners in free play: the orders of the player, the yearly limits, and what the town can spare.
// The carts and the barge are in traders.ts, the merchant of the episodes in story/merchant.ts.

import { BEDS, MARKET_HALL } from '../data/bigTown';
import { CROPS } from '../data/fields';
import { OFFERING } from '../data/gods';
import { ALL_GOODS, FARM, FIRED, GOOD_DEFS, isBlock, LOAD, ROOM, SMALLEST_TRIP } from '../data/goods';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import { BRINGS, FETCHES } from '../data/making';
import { POST_EXPORTS } from '../data/posts';
import { MONTH_NAMES, TRADE_PROBLEMS, TRADE_WAITS } from '../data/text';
import { NEWS_WORDS } from '../data/text/events';
import { MARBLE, STONE } from '../data/text/stone';
import { ORDERS } from '../data/townOrder';
import {
  FOOD_KEPT_MONTHS,
  JARS,
  MOST_IN_ORDER,
  NO_TRADE,
  PARTNER_DEFS,
  partnersOf,
  STONE_TRADE,
} from '../data/trade';
import { writeYear } from './annals';
import { today } from './calendar';
import { wants } from './carts';
import { currentDeal } from './contracts';
import { buysElsewhere, isNextVisitShut, opensIn } from './events';
import { foodUnits, noRoom } from './goods';
import { clothAMonth } from './hawkers';
import { countFloors } from './homes';
import { needsMore } from './lenders';
import { favourRuns } from './offerings';
import { openPlaces, placesFor, withinReach } from './places';
import {
  guestWait,
  isGuest,
  isOpenPost,
  loadsAtPost,
  POSTS,
  postExports,
  visitOf,
  waitsForSea,
  waterPost,
} from './posts';
import { marketOf, mostToTake, moveShelf, priceNow, priceOfNext, priceWanted, waitsForPrice } from './prices';
import { comingTo } from './promises';
import { unitsBought } from './resale';
import { mintLacks, silverOrder } from './silver';
import { trouble } from './staff';
import { availableAt, has, isOpenStore, roomFor } from './stores';
import type { Town } from './town';
import { heldForOrder, thanksOf } from './townOrder';
import type {
  Bld,
  Good,
  Kind,
  Partner,
  State,
  Stock,
  TownOrder,
  Trade,
  TradeOrder,
  TradeRow,
  TradeTrip,
} from './types';
import { warOf } from './war/book';
import { isShut as gatesShut } from './war/wallLine';

const forEach = <T>(partners: Partner[], one: () => T) =>
  Object.fromEntries(partners.map((partner) => [partner, one()])) as Record<Partner, T>;
export const newTrade = (year: number, partners: Partner[]): Trade => ({
  orders: forEach(partners, () => ({})),
  year,
  done: newYear(partners),
});
const newYear = (partners: Partner[]): Trade['done'] => forEach(partners, () => ({ sold: {}, bought: {} }));

// ---------- orders ----------
type Way = TradeRow['way'];
/** The most loads a year that a partner takes or brings. */
/** Can merchants sleep in a hall of this town? */
export const hasBeds = (t: Town) =>
  t.rules.bigTown &&
  t
    .listOf('marketHall', ['marketHall'])
    .some((b) => b.work!.done >= MARKET_HALL.length && b.work!.answer === 'beds' && b.staffed);
export const mostLoads = ({ rules }: Pick<Town, 'rules'>, partner: Partner, good: Good, way: Way) =>
  good === 'stone' && rules.stone && way === 'sell' && STONE_TRADE.partners.includes(partner)
    ? STONE_TRADE.loads
    : (rules.partners[partner][way === 'sell' ? 'buys' : 'sells'][good] ?? 0);
const bedLoads = (t: Town, good: Good) => (BEDS.goods.includes(good) && hasBeds(t) ? BEDS.loads : 0);
/** The same in this town and year: who had a good order from us buys more of that good, and so does who sleeps in a hall. */
export const saleLimit = (t: Town, partner: Partner, good: Good) =>
  Math.min(
    loadsAtPost(t, partner, good, 'sell', mostLoads(t, partner, good, 'sell')),
    good === 'stone' && countFloors(t) * PEOPLE_PER_FLOOR < STONE_TRADE.people ? STONE_TRADE.small : Infinity,
  ) +
  bedLoads(t, good) +
  (mostLoads(t, partner, good, 'sell') && favourRuns(t, 'mercury') ? OFFERING.sales.each : 0);
export const loadsWith = (t: Town, partner: Partner, good: Good, way: Way, year = today(t).year) =>
  way !== 'sell'
    ? loadsAtPost(t, partner, good, way, mostLoads(t, partner, good, way))
    : buysElsewhere(t, partner, good, year)
      ? 0
      : mostToTake(
          t,
          (saleLimit(t, partner, good) + thanksOf(t, partner, good, year)) * needsMore(t, partner),
        );
/** What an order that was kept adds to the limit of its partner in the next year. */
export const thanksAdd = (t: Town, { partner, good }: Pick<TownOrder, 'partner' | 'good'>) => {
  const before = saleLimit(t, partner, good);
  return takes(t, partner, before + ORDERS.thanks) - takes(t, partner, before);
};
/** What beds at a market hall add to the limit of this partner, whether they stand there or not. */
export const bedsAdd = (t: Town, partner: Partner, good: Good) => {
  const before = saleLimit(t, partner, good) - bedLoads(t, good) + thanksOf(t, partner, good, today(t).year);
  return takes(t, partner, before + BEDS.loads) - takes(t, partner, before);
};
/** Loads a year of a need of so many. He needs more when he works with our coins, and takes more where prices move. */
const takes = (t: Town, partner: Partner, loads: number) => mostToTake(t, loads * needsMore(t, partner));
/** The usual price of a load. What a partner really names is priceNow() in prices.ts. */
export const priceOf = ({ rules }: Pick<Town, 'rules'>, good: Good, way: Way) =>
  (way === 'sell' ? (rules.pays[good] ?? GOOD_DEFS[good].sells) : GOOD_DEFS[good].costs) ?? 0;

export const tradeOrder = (t: Town, partner: Partner, good: Good): TradeOrder =>
  (good === 'silver' && silverOrder(t, partner)) ||
  (t.state.freePlay?.trade.orders[partner]?.[good] ?? NO_TRADE);

/** Is this good both bought and sold? That only moves coins to the partners. */
const goesInCircles = (orders: Trade['orders'], good: Good) => {
  const kinds = Object.values(orders).map((list) => list[good]?.kind);
  return kinds.includes('sell') && kinds.includes('buy');
};
export const areOrdersWhole = (t: Pick<Town, 'rules'>, orders: Trade['orders']) =>
  (Object.keys(orders) as Partner[]).every((partner) =>
    (Object.entries(orders[partner]) as [Good, TradeOrder][]).every(
      ([good, { kind }]) =>
        (kind === 'none' || mostLoads(t, partner, good, kind)) && !goesInCircles(orders, good),
    ),
  );

/** Orders for a good that this town does not know, or does not know any more: what its partners shall take and bring, what
 * they still remember of that, and what its stores keep. They go in silence. A forgotten order is no reason to refuse a town. */
export function forgetOrders(state: Pick<State, 'blds' | 'freePlay'>, goods: Good[]) {
  const drop = (orders: Partial<Record<Good, unknown>> | undefined) => {
    for (const good of Object.keys(orders ?? {}) as Good[])
      if (ALL_GOODS.includes(good) && !goods.includes(good)) delete orders![good];
  };
  const { trade } = state.freePlay ?? {};
  drop(trade?.bought);
  for (const goods of Object.values(trade?.behind ?? {})) drop(goods);
  for (const orders of Object.values(trade?.orders ?? {})) drop(orders);
  if (Array.isArray(trade?.before)) {
    trade.before = trade.before.filter((one) => !ALL_GOODS.includes(one?.good) || goods.includes(one.good));
    if (!trade.before.length) delete trade.before;
  }
  for (const b of [...(state.blds ?? []), ...(state.freePlay?.ruins ?? [])]) {
    if (!b?.orders) continue;
    const had = Object.keys(b.orders).length;
    drop(b.orders);
    if (had && !Object.keys(b.orders).length) delete b.orders;
  }
}
/** Gives the reason if this order is not possible, else an empty text. */
export function setTrade(t: Town, partner: Partner, good: Good, { kind, loads, when }: TradeOrder): string {
  const { freePlay } = t.state;
  const comes = partnersOf(t.map).includes(partner);
  if (
    !freePlay ||
    !comes ||
    good === 'vegetables' ||
    !t.rules.goods.includes(good) ||
    (kind !== 'none' && !mostLoads(t, partner, good, kind))
  )
    return TRADE_PROBLEMS.none(good);
  if (kind === 'sell' && good === 'grain' && currentDeal(t)) return TRADE_PROBLEMS.both(good);
  const opposite = kind === 'sell' ? 'buy' : 'sell';
  if (kind !== 'none' && partnersOf(t.map).some((other) => tradeOrder(t, other, good).kind === opposite))
    return TRADE_PROBLEMS.both(good);
  const most = Math.min(MOST_IN_ORDER, Math.max(0, Math.round(loads)));
  const waits = when && kind !== 'none' && marketOf(t) ? { when } : {};
  freePlay.trade.orders[partner][good] = { kind, loads: most, ...waits };
  if (kind !== 'buy') delete freePlay.trade.behind?.[partner]?.[good];
  return '';
}
/** The goods with this order, the dearest first: a cart has room for only some of them. What the town sells goes by the price
 * of this partner today. */
export const goodsToTrade = (t: Town, partner: Partner, way: Way) =>
  t.rules.goods
    .filter(
      (good) =>
        mostLoads(t, partner, good, way) &&
        tradeOrder(t, partner, good).kind === way &&
        !(way === 'sell' && good === 'grain' && currentDeal(t)),
    )
    .sort(
      (a, b) =>
        (way === 'sell' && marketOf(t)
          ? priceOfNext(t, partner, b, way) - priceOfNext(t, partner, a, way)
          : priceOf(t, b, way) - priceOf(t, a, way)) || (marketOf(t) ? Number(a > b) - Number(a < b) : 0),
    );

// ---------- the limits of a year ----------
const listOf = (way: Way) => (way === 'sell' ? 'sold' : 'bought');

/** Limits begin again on 1 January. A trip that left in December stays in the old year. */
export function openYear(t: Town, year: number) {
  const { trade } = t.state.freePlay!;
  if (trade.year === year) return;
  writeYear(t, trade.year);
  trade.year = year;
  trade.paid = 0;
  trade.done = newYear(partnersOf(t.map));
}
/** Units that partners paid for since 1 January. In a save from before this count: what was promised, less what is still on
 * its way. */
export function paidUnits(t: Town): number {
  const { trade } = t.state.freePlay!;
  if (trade.paid !== undefined) return trade.paid;
  let units = 0;
  for (const { sold } of Object.values(trade.done)) for (const some of Object.values(sold)) units += some;
  for (const { trip } of t.state.walkers) {
    if (trip?.year !== trade.year) continue;
    for (const { way, units: some } of trip.stops) if (way === 'out') units -= some;
    for (const some of Object.values(trip.load)) units -= some;
  }
  return Math.max(0, units);
}
/** Units count when they are promised to a trader. With a number below zero they are free again. */
export function countTrade(t: Town, { partner, year }: TradeTrip, way: Way, good: Good, units: number) {
  moveShelf(t, partner, way, good, units);
  const { trade } = t.state.freePlay!;
  if (year !== trade.year) return;
  const list = trade.done[partner][listOf(way)];
  list[good] = (list[good] ?? 0) + units;
}
/** On the first tick of January the book of the old year is still open, and its limits are over. */
function doneIn(t: Town): Trade['done'] {
  const { trade } = t.state.freePlay!;
  return trade.year === today(t).year ? trade.done : newYear(partnersOf(t.map));
}
const doneThisYear = (t: Town, partner: Partner, way: Way, good: Good) =>
  doneIn(t)[partner][listOf(way)][good] ?? 0;
/** Loads a year that a town of this size may sell. */
export function mostExports(t: Town): number {
  return exportsAt(t, countFloors(t) * PEOPLE_PER_FLOOR);
}
const exportsAt = (t: Town, people: number) =>
  Math.max(...t.rules.exports.map((step) => (people >= step.people ? step.loads : 0))) +
  (hasBeds(t) ? BEDS.loads * BEDS.goods.length * partnersOf(t.map).length : 0) +
  (favourRuns(t, 'mercury') ? OFFERING.sales.all : 0) +
  postExports(t, people);

export function nextExportStep(t: Town) {
  const people = countFloors(t) * PEOPLE_PER_FLOOR;
  const now = exportsAt(t, people);
  // The land has its steps, and an inn or a port has its own.
  const [next] = [...t.rules.exports, ...Object.values(POST_EXPORTS).flat()]
    .map((step) => ({ people: step.people, loads: exportsAt(t, step.people) }))
    .filter((step) => step.people > people && step.loads > now)
    .sort((a, b) => a.people - b.people);
  return next as { people: number; loads: number } | undefined;
}
/** Units that count for the limit of the town. Jars have places of their own. */
export const countedFor = (sold: Stock) =>
  Object.entries(sold).reduce((sum, [good, units]) => sum + (JARS.includes(good as Good) ? 0 : units), 0);
/** Units that may still be sold to all partners together, without the jars. */
export const exportsLeft = (t: Town) =>
  Math.max(
    0,
    mostExports(t) * LOAD -
      partnersOf(t.map).reduce((all, partner) => all + countedFor(doneIn(t)[partner].sold), 0),
  );
export const leftThisYear = (t: Town, partner: Partner, way: Way, good: Good) => {
  const left = loadsWith(t, partner, good, way) * LOAD - doneThisYear(t, partner, way, good);
  return Math.max(0, way === 'sell' && !JARS.includes(good) ? Math.min(left, exportsLeft(t)) : left);
};

// ---------- what the town can spare, and what it lacks ----------
/** Goods that come from the buildings of this town, those that are still being built included. Without clay there is no
 * pottery. */
export function ownGoods(t: Town): Good[] {
  const hasClay = t.state.blds.some((b) => b.kind === 'claypit' || has(b, 'clay') > 0 || has(b, FIRED) > 0);
  const made = new Set([
    ...t.state.blds.map((b) => (b.kind === 'farm' ? FARM.good : BRINGS[b.kind])),
    ...Object.values(t.state.freePlay?.fields ?? {}).map(({ crop }) => CROPS[crop].good),
  ]);
  return t.rules.goods.filter((good) => made.has(good) && (good !== FIRED || hasClay));
}
export const isWorkingQuay = (b: Bld) =>
  (b.kind === 'quay' || (b.kind === 'port' && isOpenPost(b))) && !b.site && b.staffed && !b.paused;
export const onQuays = (t: Town, good: Good) =>
  t.listOf('posts', POSTS).reduce((sum, b) => sum + has(b, good) + comingTo(t, b.id, good), 0);

/** A shop sells what it has a shelf for. */
const hasShelf = (kind: Kind, good: Good) => ROOM[kind]?.[good] !== undefined;
/** Does this building use up the good itself? A hall feeds the same homes as a food shop.
 * Their meals are counted below, once for the town. */
const uses = (t: Town, b: Bld, good: Good) =>
  b.kind === 'mint'
    ? !b.paused && mintLacks(t, b).some(([lacking]) => lacking === good)
    : b.work
      ? !b.paused && !(t.state.freePlay?.visits && b.kind === 'marketHall' && GOOD_DEFS[good].family)
      : b.kind === 'goods'
        ? hasShelf(b.kind, good) && !trouble(t, b)
        : (b.kind === 'food' && hasShelf(b.kind, good) && !GOOD_DEFS[good].family && !trouble(t, b)) ||
          (b.staffed && !!FETCHES[b.kind]?.includes(good));

/** Food that traders carry or were promised. It is still in the town, but nobody here will eat it. */
export const foodLeaving = (t: Town) => {
  const isFood = (good: Good) => !!GOOD_DEFS[good].family;
  let units = 0;
  for (const { trip } of t.state.walkers) {
    if (!trip) continue;
    for (const { good, way, units: some } of trip.stops) if (way === 'out' && isFood(good)) units += some;
    for (const [good, some] of Object.entries(trip.load)) if (isFood(good as Good)) units += some;
  }
  return units;
};

/** Units that stay here: what shops, workshops and running works still want, and food for some months. */
export function keptAtHome(t: Town, good: Good): number {
  let kept = 0;
  for (const b of t.state.blds)
    if (!b.site && b.kind !== 'plot' && uses(t, b, good))
      kept += Math.max(0, wants(t, b, good) - comingTo(t, b.id, good));
  if (!GOOD_DEFS[good].family) return kept;
  const otherFood = foodUnits(t) - foodLeaving(t) - withinReach(t, [t.map.gate], good);
  return kept + Math.max(0, countFloors(t) * FOOD_KEPT_MONTHS - otherFood);
}
/** The only place that says what may leave the town: units over the line of the player and over what stays at home. For a
 * barge the goods on its quay count too. They are not sold yet, so they still help to fill what must stay. */
export function mayLeave(t: Town, partner: Partner, good: Good, quay?: Bld): number {
  const { kind, loads } = tradeOrder(t, partner, good);
  // Undo can restore a sale set before the bargain. No grain may go round in circles.
  if (kind !== 'sell' || (good === 'grain' && currentDeal(t))) return 0;
  const there = thereFor(t, good, quay) - heldForOrder(t, good);
  return Math.max(0, there - Math.max(loads * LOAD, keptAtHome(t, good)));
}
const thereFor = (t: Town, good: Good, quay?: Bld) =>
  withinReach(t, [t.map.gate], good) + (quay ? availableAt(t, quay, good) + comingTo(t, quay.id, good) : 0);
/** What stays when he comes for the order of the year: homes, workshops and works go first. */
export const keptFromOrder = (t: Town, good: Good) =>
  Math.ceil(keptAtHome(t, good) + (good === 'cloth' ? clothAMonth(t) * ORDERS.clothKept : 0));
/** Units that may leave for the order of the year. What lies ready on the quay for it stays there: the plates that homes miss
 * go up and down within a month, and the same cart would carry the order to the quay and back until the last barge is gone. */
export const mayLeaveForOrder = (t: Town, good: Good, quay?: Bld) => {
  const free = Math.max(0, thereFor(t, good, quay) - keptFromOrder(t, good));
  return Math.min(heldForOrder(t, good), Math.max(free, quay ? availableAt(t, quay, good) : 0));
};
/** Units that a "Buy when under" order still wants. What is on its way here counts as here, and what no street reaches
 * does not. If they find a place is another question. */
export const underOrder = (t: Town, partner: Partner, good: Good) =>
  tradeOrder(t, partner, good).kind === 'buy' ? Math.max(0, lacksOf(t, partner, good)) : 0;
/** The same, and below zero if the town has more than it asked for. */
export function lacksOf(t: Town, partner: Partner, good: Good): number {
  const there = openPlaces(t, [t.map.gate], good).reduce(
    (sum, b) => sum + has(b, good) + comingTo(t, b.id, good),
    onQuays(t, good),
  );
  return tradeOrder(t, partner, good).loads * LOAD - there;
}
/** Units that the coins of now pay for, after any earlier stops in the forecast. */
export const canPay = (t: Town, good: Good, price = priceOf(t, good, 'buy'), spent = 0) =>
  Math.floor((Math.max(0, t.state.money - spent - t.creditLimit) / price) * LOAD);

// ---------- the page ----------
/** Every good that a partner buys or sells, in the order of the page. Empty in the story. */
export function tradeRows(t: Town): TradeRow[] {
  if (!t.state.freePlay) return [];
  return partnersOf(t.map).flatMap((partner) =>
    (['sell', 'buy'] as const).flatMap((way) =>
      t.rules.goods
        .filter((good) => mostLoads(t, partner, good, way))
        .map((good) => ({
          partner,
          good,
          way,
          order: tradeOrder(t, partner, good),
          price: priceNow(t, partner, good, way),
          ...resoldNow(t, partner, good, way),
          done: doneThisYear(t, partner, way, good),
          most: loadsWith(t, partner, good, way) * LOAD,
          stock: withinReach(t, [t.map.gate], good) + onQuays(t, good),
          kept: keptAtHome(t, good),
          why: whyNoTrade(t, partner, good),
          ...(waitsForPrice(t, partner, good, way) && { waitsFor: priceWanted(t, partner, good, way) }),
          ...(isShut(t, partner, good, way) && { isShut: true as const }),
        })),
    ),
  );
}

function resoldNow(t: Town, partner: Partner, good: Good, way: Way): Pick<TradeRow, 'resold'> {
  const units = way === 'sell' ? unitsBought(t.state.freePlay!.trade.bought, good, t.month()) : 0;
  if (!units) return {};
  return { resold: { units, less: priceNow(t, partner, good, way) - priceOfNext(t, partner, good, way) } };
}
/** His next cart does not come, or he buys this good from somebody else in this year. */
const isShut = (t: Town, partner: Partner, good: Good, way: Way) =>
  isNextVisitShut(t, partner, hasQuay(t)) || (way === 'sell' && buysElsewhere(t, partner, good));
const hasQuay = (t: Town) => !!waterPost(t);

/** The guide needs only the offer, in page order for equal prices. No stock or trip need be counted. */
export function goodsWithBuyers(t: Town, own: Good[]): Good[] {
  const goods = new Set<Good>();
  if (t.state.freePlay)
    for (const partner of partnersOf(t.map))
      for (const good of own)
        if (mostLoads(t, partner, good, 'sell') && !isShut(t, partner, good, 'sell')) goods.add(good);
  // Only buying prices vary with the partner.
  return [...goods].sort((a, b) => priceOf(t, b, 'sell') - priceOf(t, a, 'sell'));
}

/** Does a row of the ledger have this order, even while the road is shut? */
export const hasOrder = (t: Town, good: Good, way: Way) =>
  t.rules.goods.includes(good) &&
  partnersOf(t.map).some(
    (partner) =>
      tradeOrder(t, partner, good).kind === way &&
      (mostLoads(t, partner, good, 'sell') || mostLoads(t, partner, good, 'buy')),
  );

/** The same without those whose road is closed: for whoever gives advice. */
export const openRows = (t: Town) => tradeRows(t).filter((row) => !row.isShut);

/** The gates are shut, and he comes by road. A boat comes all the same, but not with a stone. */
const isBarred = (t: Town, partner: Partner, good: Good, way: Way) =>
  gatesShut(t) &&
  (visitOf(t, partner)?.by !== 'water' || (way === 'buy' && isBlock(good) && good !== 'marble'));
/** The last month in which boats stand in the way, from 0 on. */
const monthOfDue = (t: Town) => (today(t).month - 1 + warOf(t)!.coming!.due - t.month()) % 12;
/** Half a load is the least that is worth a trip. */
function whyNoTrade(t: Town, partner: Partner, good: Good): string {
  const { kind, loads } = tradeOrder(t, partner, good);
  if (kind === 'none') return '';
  const least = isBlock(good) ? LOAD : SMALLEST_TRIP;
  if (waitsForSea(t, partner)) return TRADE_WAITS.boats(MONTH_NAMES[monthOfDue(t)]);
  if (kind === 'sell' && buysElsewhere(t, partner, good)) return NEWS_WORDS.elsewhere(partner);
  if (isGuest(partner) && isNextVisitShut(t, partner, true)) return guestWait(t, partner);
  if (t.rules.partners[partner].onlyBoat && isNextVisitShut(t, partner, hasQuay(t)))
    return hasQuay(t) ? TRADE_WAITS.winter : TRADE_WAITS.quay;
  if (isNextVisitShut(t, partner, hasQuay(t))) return NEWS_WORDS.shut(partner, opensIn(t, partner));
  if (loadsWith(t, partner, good, kind) * LOAD - doneThisYear(t, partner, kind, good) < least)
    return TRADE_WAITS.year;
  const open = openPlaces(t, [t.map.gate], good);
  if (!open.length && placesFor(t, good).some(isOpenStore)) return TRADE_WAITS.street;
  if (isBarred(t, partner, good, kind)) return TRADE_WAITS.gates;
  if (waitsForPrice(t, partner, good, kind)) {
    const room = Math.floor(open.reduce((sum, b) => sum + roomFor(t, b, good), 0) / LOAD);
    return TRADE_WAITS.price(priceWanted(t, partner, good, kind), kind === 'sell' ? room : undefined);
  }
  if (kind === 'sell') {
    if (!JARS.includes(good) && exportsLeft(t) < least) return TRADE_WAITS.exports(mostExports(t));
    // In the winter he comes by road, and passes the quay.
    const visit = visitOf(t, partner);
    const quay = visit ? visit.post : PARTNER_DEFS[partner].hasBarge ? waterPost(t) : undefined;
    if (mayLeave(t, partner, good, quay) >= least) {
      if (quay || open.some((b) => availableAt(t, b, good) >= least)) return '';
      return isBlock(good) ? (good === 'marble' ? MARBLE : STONE).block : TRADE_WAITS.spread;
    }
    if (heldForOrder(t, good)) return TRADE_WAITS.order;
    return keptAtHome(t, good) > loads * LOAD && withinReach(t, [t.map.gate], good) >= least
      ? TRADE_WAITS.needed
      : TRADE_WAITS.over(loads);
  }
  if (underOrder(t, partner, good) < least) return TRADE_WAITS.enough;
  if (!open.some((b) => roomFor(t, b, good) >= least)) return noRoom(t, good);
  return canPay(t, good, priceNow(t, partner, good, 'buy')) < least ? TRADE_WAITS.coins : '';
}
