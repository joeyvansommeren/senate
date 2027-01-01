// The second cart of a partner. His first one, or his boat, loads as it always did: the winter grain, one load for a work that stands still,
// and then the cheapest first, so food before all else. A large order for grain fills it each month. So beside it he may send one ox cart
// a month with one load: the good that was ordered and found no room for the longest time, or a great block. It takes no coins of food that
// comes, and no place in a store that somebody was promised. The real cart and the look ahead both ask here.
import { CONTRACT } from '../data/contracts';
import { GOOD_DEFS, isBlock, LOAD, SMALLEST_TRIP } from '../data/goods';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { dateAt } from './calendar';
import { winterFor } from './contracts';
import { mealsOfHouses } from './elite';
import { isRoadShut } from './events';
import { goodAtRest } from './greatWorks';
import { doorsOf, isJoined } from './ground';
import { countFloors } from './homes';
import { billsAhead } from './money';
import { nearest, placesFor, roomPlan } from './places';
import { innOf, visitOf, waterPosts } from './posts';
import { priceNow, shelfNow, waitsForPrice } from './prices';
import { comingTo } from './promises';
import { has, isOpenStore, mostKept } from './stores';
import type { Town } from './town';
import { canPay, goodsToTrade, lacksOf, leftThisYear, loadsWith, tradeOrder, underOrder } from './trade';
import type { Bld, Good, Partner, TradeTrip } from './types';
import { isShut } from './war/wallLine';

export const leastOf = (good: Good) => (isBlock(good) ? LOAD : SMALLEST_TRIP);

// ---------- who waits ----------
/** What his first cart, his boat or our ship has loaded. */
export type FirstLoad = Pick<TradeTrip, 'partner' | 'stops'>;
export type Behind = Partial<Record<Good, number>>;
/** The goods that wait after a visit, each with its first month. "isFull": something came, so the rest found no room. A block that no boat
 * carries waits from the day on which the boat comes. */
export function stillBehind(
  before: Behind,
  goods: Good[],
  month: number,
  visit: {
    isLoaded: (good: Good) => boolean;
    isShort: (good: Good) => boolean;
    isFull: boolean;
    isBoat: boolean;
  },
): Behind {
  const now: Behind = {};
  for (const good of goods) {
    if (visit.isLoaded(good) || !visit.isShort(good)) continue;
    const isLeft = visit.isFull || (visit.isBoat && isBlock(good) && good !== 'marble');
    const since = before[good] ?? (isLeft ? month : undefined);
    if (since !== undefined) now[good] = since;
  }
  return now;
}
/** Who waits longest goes first, and then what is cheap. */
export const byWait = (goods: Good[], behind: Behind) =>
  goods.filter((good) => behind[good] !== undefined).sort((a, b) => behind[a]! - behind[b]!);

function setBehind(t: Town, partner: Partner, now: Behind) {
  const { trade } = t.state.freePlay!;
  const { [partner]: _old, ...others } = trade.behind ?? {};
  const all = Object.keys(now).length ? { ...others, [partner]: now } : others;
  if (Object.keys(all).length) trade.behind = all;
  else delete trade.behind;
}
/** His cart, his boat or our ship is loaded. */
export function noteBehind(t: Town, { partner, stops }: FirstLoad, isBoat: boolean) {
  if (!t.rules.secondCart) return;
  const comes = stops.filter(({ way }) => way === 'in');
  const now = stillBehind(
    t.state.freePlay!.trade.behind?.[partner] ?? {},
    goodsToTrade(t, partner, 'buy').reverse(),
    t.month(),
    {
      isLoaded: (good) => comes.some((stop) => stop.good === good),
      isShort: (good) =>
        Math.min(underOrder(t, partner, good), leftThisYear(t, partner, 'buy', good)) >= leastOf(good),
      ...{ isFull: comes.length > 0, isBoat },
    },
  );
  setBehind(t, partner, now);
}

// ---------- the coins of the food ----------
/** At most so many coins go to the food that comes with the visits of this month and the next one, and to what is loaded before it. Until then
 * people eat, so what the town has now is not what it has on that day. "isAhead": does he still come in this month? */
export function coinsForFood(
  t: Town,
  { month, tick }: { month: number; tick: number },
  isAhead: (partner: Partner) => boolean,
  supply: {
    /** Units that the order of this partner lacks now. Below zero if more is here. */
    lacks: (partner: Partner, good: Good) => number;
    /** What he may still bring in this year. */
    left: (partner: Partner, good: Good) => number;
    /** Units for which a store has a place now. */
    room: (good: Good) => number;
    price: (partner: Partner, good: Good, month: number) => number;
    waits: (partner: Partner, good: Good) => boolean;
  },
) {
  const eaters = countFloors(t) + mealsOfHouses(t);
  const isTaken = (good: Good) => placesFor(t, good).some((b) => isOpenStore(b) && mostKept(t, b, good) > 0);
  const bills = new Map<Good, { units: number; price: number }>();
  const waited = goodAtRest(t);
  let winter = 0;
  for (const partner of partnersOf(t.map)) {
    const { comes } = PARTNER_DEFS[partner];
    let free = 0;
    let eaten = 0;
    let isNewYear = false;
    const months: number[] = [];
    for (const at of isAhead(partner) ? [month, month + 1] : [month + 1]) {
      const visit = visitOf(t, partner, at - t.month());
      if (!visit) continue;
      months.push(at);
      free += visit.room;
      eaten = Math.max(0, eaters * (at - month + (comes - tick) / MONTH));
      isNewYear ||= at > month && dateAt(t, at).month === 1;
      if (winterFor(t, partner, at) !== undefined)
        winter += (Math.min(CONTRACT.perVisit, supply.room('grain') + eaten) * CONTRACT.price) / LOAD;
    }
    // Nobody knows what they will eat, so the dearest food has the first place here, and the coins are enough for all.
    // What goes on his cart before some of the food is paid before it: all that is cheaper, and what a great work waits for.
    const goods = goodsToTrade(t, partner, 'buy').filter(
      (good) => isTaken(good) && !supply.waits(partner, good),
    );
    const dearest = goods.findIndex((good) => GOOD_DEFS[good].family);
    if (!months.length || dearest < 0) continue;
    for (const [i, good] of goods.entries()) {
      if (i < dearest && good !== waited) continue;
      const left = supply.left(partner, good) + (isNewYear ? loadsWith(t, partner, good, 'buy') * LOAD : 0);
      const most = tradeOrder(t, partner, good).loads * LOAD * months.length;
      const wants = GOOD_DEFS[good].family
        ? Math.min(most, Math.min(supply.lacks(partner, good), supply.room(good)) + eaten)
        : most;
      const units = Math.max(0, Math.min(free, left, wants));
      free -= units;
      // A load of this month makes the next one dearer. Two partners can bring it, and the town needs it once.
      const price = Math.max(...months.map((at) => supply.price(partner, good, at)));
      const bill = bills.get(good) ?? { units: 0, price: 0 };
      bills.set(good, {
        units: Math.max(bill.units, Math.min(bill.units + units, wants)),
        price: Math.max(bill.price, price),
      });
    }
  }
  return [...bills.values()].reduce((sum, { units, price }) => sum + (units * price) / LOAD, winter);
}

// ---------- the cart ----------
export const maySendSecond = (t: Town, partner: Partner, month = t.month()) =>
  !!t.rules.secondCart &&
  !PARTNER_DEFS[partner].guest &&
  !t.rules.partners[partner].onlyBoat &&
  !isRoadShut(t, partner, month) &&
  !(month === t.month() && isShut(t));

/** The room of each store, less what lies on a quay or at the inn, or is on its way there. */
function freeRoom(t: Town) {
  const plan = roomPlan(t, (b) => isOpenStore(b) && isJoined(t, [t.map.gate], doorsOf(t, b), true));
  for (const post of [...waterPosts(t), innOf(t)])
    if (post) for (const good of t.rules.goods) plan.take(good, has(post, good) + comingTo(t, post.id, good));
  return plan;
}
/** One store takes it, and has the place for it after all that lies on a quay. */
export function hasPlace(t: Town, good: Good) {
  const plan = freeRoom(t);
  return placesFor(t, good).some((b) => plan.roomIn(b, good) >= leastOf(good));
}
/** All that somebody brings already, the bills of the town, and the food that comes next: the second cart leaves these coins in the chest. */
export function coinsKept(t: Town, plan = freeRoom(t)) {
  let coins = 0;
  for (const { trip } of t.state.walkers)
    for (const { way, good, units, price } of trip?.stops ?? [])
      if (way === 'in') coins += (units * (price ?? GOOD_DEFS[good].costs ?? 0)) / LOAD;
  const isOut = (partner: Partner) =>
    t.state.walkers.some(
      ({ trip, left }) => trip?.own !== undefined && trip.partner === partner && left !== 1,
    );
  return (
    coins +
    billsAhead(t) +
    coinsForFood(
      t,
      { month: t.month(), tick: t.state.tick % MONTH },
      (partner) => t.state.tick % MONTH < PARTNER_DEFS[partner].comes || isOut(partner),
      {
        lacks: (partner, one) => lacksOf(t, partner, one),
        left: (partner, one) => leftThisYear(t, partner, 'buy', one),
        room: (one) => plan.room(one),
        price: (partner, one, at) => priceNow(t, partner, one, 'buy', at, shelfNow(t, partner, one, 'buy')),
        waits: (partner, one) => waitsForPrice(t, partner, one, 'buy'),
      },
    )
  );
}
/** What goes on his second cart today, and the one store that has a place for it. */
export function secondLoad(
  t: Town,
  { partner, stops }: FirstLoad,
  isBoat: boolean,
): { good: Good; units: number; place: Bld } | undefined {
  const goods = byWait(
    goodsToTrade(t, partner, 'buy').reverse(),
    t.state.freePlay?.trade.behind?.[partner] ?? {},
  );
  if (!goods.length || !maySendSecond(t, partner)) return undefined;
  const hasBlock = stops.some(({ way, good }) => way === 'in' && isBlock(good));
  const plan = freeRoom(t);
  const kept = coinsKept(t, plan);
  for (const good of goods) {
    // He brings one block in a month, and marble has its place on the boat.
    if (isBlock(good) && (hasBlock || (isBoat && good === 'marble'))) continue;
    if (waitsForPrice(t, partner, good, 'buy')) continue;
    const units = Math.min(
      LOAD,
      underOrder(t, partner, good),
      leftThisYear(t, partner, 'buy', good),
      canPay(t, good, priceNow(t, partner, good, 'buy'), kept),
    );
    if (units < leastOf(good)) continue;
    const places = placesFor(t, good).filter((b) => plan.roomIn(b, good) >= leastOf(good));
    const place = nearest(t, [t.map.gate], places)?.place;
    if (place) return { good, units: Math.min(units, plan.roomIn(place, good)), place };
  }
  return undefined;
}
export function isSent(t: Town, partner: Partner, good: Good) {
  const { [good]: _gone, ...left } = t.state.freePlay!.trade.behind?.[partner] ?? {};
  setBehind(t, partner, left);
}
