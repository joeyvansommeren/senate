// When do traders get through? A cart that comes in time may still leave too late, so the way there and back counts.

import { isBlock } from '../data/goods';
import { VOYAGE } from '../data/hulls';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { travelTicks } from './crossingTraffic';
import { doorsOf, pathBetween } from './ground';
import { type ExpectedTrip, yearAhead } from './outlook';
import { nearest, openPlaces, placesFor, storeWithRoom } from './places';
import { visitOf } from './posts';
import { leastOf } from './secondCart';
import { availableAt, has, isOpenStore } from './stores';
import type { Town } from './town';
import { mostLoads, tradeOrder } from './trade';
import type { Bld, Good, Partner, Ship, TradeRow, Walker } from './types';
import { wayOfShip } from './voyages';
import { isShut } from './war/wallLine';
import { wayToEdge } from './water';
import { unitsOfTrip } from './wholeTrade';

const ticksOf = (t: Town, way: number[], from = 0, boat = false) => {
  let ticks = 0;
  for (let i = from; i < way.length - 1; i++) ticks += travelTicks(t, way[i], way[i + 1], boat);
  return ticks;
};
const NEVER = Number.POSITIVE_INFINITY;

/** Ticks of a visit that still comes: what the town buys is there when it is unloaded, and what it sells when it leaves the
 * map. */
function visitTicks(t: Town, partner: Partner, good: Good, way: TradeRow['way'], after: number) {
  const how = visitOf(t, partner, after);
  const quay = how?.by === 'water' ? how.post : undefined;
  if (quay && how?.ship) return voyageTicks(t, how.ship, quay, way);
  const gate = [t.map.gate];
  const open = openPlaces(t, gate, good);
  const full = open.filter((b) => has(b, good));
  const there = quay
    ? [...wayToEdge(t, quay)!].reverse()
    : nearest(t, gate, way === 'sell' && full.length ? full : open)?.way;
  if (!there) return NEVER;
  const back = way === 'sell' ? SCHEDULE.loading + ticksOf(t, [...there].reverse(), 0, !!quay) : 0;
  return ticksOf(t, there, 0, !!quay) + back;
}

/** Our own ship starts at the quay: she sells at the edge of the map, buys there, and comes home with it. */
function voyageTicks(t: Town, ship: Ship, quay: Bld, way: TradeRow['way']) {
  const out = ticksOf(t, wayOfShip(t, ship, quay) ?? [], 0, true);
  return SCHEDULE.loading + out + (way === 'buy' ? VOYAGE.away + out : 0);
}
/** A trader on the road stops at each place in turn: first he unloads all that he brings, and then he takes what he bought. "his" is all of
 * this visit, as the look ahead loads it. */
function roundTicks(t: Town, trip: ExpectedTrip, way: TradeRow['way'], his: ExpectedTrip[]) {
  const post = trip.isSecond ? undefined : visitOf(t, trip.partner, trip.after)?.post;
  let here = [t.map.gate];
  let last: number | undefined;
  let ticks = 0;
  for (const { good } of his) {
    const isSold = tradeOrder(t, trip.partner, good).kind === 'sell';
    // The same places as his own plan: see traders.ts.
    const full = (b: Bld) => isOpenStore(b) && availableAt(t, b, good) >= leastOf(good);
    const store = () =>
      isSold
        ? nearest(t, here, placesFor(t, good).filter(full))
        : storeWithRoom(t, here, good, leastOf(good));
    const place = (isBlock(good) ? undefined : post) ?? store()?.place;
    const leg = place && place.id !== last ? pathBetween(t, here, doorsOf(t, place), true) : [];
    if (!place || !leg) return NEVER;
    if (place.id !== last) {
      ticks += (last === undefined ? 0 : SCHEDULE.loading) + ticksOf(t, leg);
      here = [leg[leg.length - 1]];
      last = place.id;
    }
    if (way === 'buy' && good === trip.good) return ticks;
  }
  const back = pathBetween(t, here, [t.map.gate], true);
  return back ? ticks + SCHEDULE.loading + ticksOf(t, back) : NEVER;
}
/** Ticks from the beginning of the month in which he comes until this trip is unloaded, or paid. Endless if nobody can say it. "all" are the
 * trips of the look ahead. */
export function ticksUntil(t: Town, trip: ExpectedTrip, way: TradeRow['way'], all: ExpectedTrip[]): number {
  const isByRoad = trip.isSecond || visitOf(t, trip.partner, trip.after)?.by === 'land';
  const his = all.filter(
    (one) => one.partner === trip.partner && one.after === trip.after && one.isSecond === trip.isSecond,
  );
  // His second cart waits until our ship has bought.
  const { ship, post } = (trip.isSecond && visitOf(t, trip.partner, trip.after)) || {};
  const ticks = isByRoad
    ? roundTicks(t, trip, way, his) + (ship && post ? voyageTicks(t, ship, post, 'sell') : 0)
    : visitTicks(t, trip.partner, trip.good, way, trip.after);
  return PARTNER_DEFS[trip.partner].comes + ticks;
}
/** Months from now in which this trip is unloaded, or paid. Undefined if nobody can say it. */
export function monthsUntil(
  t: Town,
  trip: ExpectedTrip,
  way: TradeRow['way'],
  all: ExpectedTrip[],
): number | undefined {
  const ticks = ticksUntil(t, trip, way, all);
  return Number.isFinite(ticks) ? trip.after + Math.floor(ticks / MONTH) : undefined;
}
/** The gates are shut, so nobody knows when a cart is through. */
export const waitsAtGates = (t: Town, w: Walker) => isShut(t) && w.job === 'merchant';
/** The same for who is in the town already. */
export const monthsLeft = (t: Town, w: Walker, way: TradeRow['way'], good: Good) =>
  Math.floor(((t.state.tick % MONTH) + ticksLeft(t, w, way, good)) / MONTH);

/** Ticks until this trader leaves the map, or until he unloads what he brings. */
export function ticksLeft(t: Town, w: Walker, way: TradeRow['way'], good: Good) {
  let ticks = w.wait - w.t + ticksOf(t, w.path, w.i, w.job === 'barge');
  if (w.place === undefined) return ticks;
  if (w.job === 'barge')
    return way === 'buy' ? ticks : ticks + SCHEDULE.loading + ticksOf(t, [...w.path].reverse(), 0, true);
  let here = [w.path[w.path.length - 1]];
  let last = w.place;
  const go = (goal: number[]) => {
    const next = pathBetween(t, here, goal, true);
    if (!next) return;
    ticks += SCHEDULE.loading + ticksOf(t, next);
    here = [next[next.length - 1]];
  };
  for (const { place, good: brings } of w.trip!.stops) {
    const store = t.bld(place);
    if (place !== last && store) go(doorsOf(t, store));
    last = place;
    if (way === 'buy' && brings === good) return ticks;
  }
  if (way === 'sell') go([t.map.gate]);
  return ticks;
}

/** Units on his next trips that get through within so many ticks. */
function unitsAhead(t: Town, partner: Partner, good: Good, way: TradeRow['way'], time: number) {
  const passed = t.state.tick % MONTH;
  let units = 0;
  for (const trip of yearAhead(t).trips) {
    if (trip.partner !== partner || trip.good !== good) continue;
    const comes = trip.after * MONTH - passed + PARTNER_DEFS[partner].comes;
    if (comes < time && comes + visitTicks(t, partner, good, way, trip.after) < time) units += trip.units;
  }
  return units;
}
/** Units of this good that leave the map with any partner within so many ticks, those on a cart too. */
export function unitsToGo(t: Town, good: Good, time: number) {
  let units = 0;
  for (const w of t.state.walkers)
    if (w.trip && ticksLeft(t, w, 'sell', good) < time) units += unitsOfTrip(w.trip, 'sell', good);
  for (const partner of partnersOf(t.map))
    if (tradeOrder(t, partner, good).kind === 'sell') units += unitsAhead(t, partner, good, 'sell', time);
  return units;
}

/** Units of this good that get through with this partner before the first day of "month" (13 = the end of the year), and
 * what comes too late or not at all: "6 loads by October, 2 late". What went through this year already counts, and what a
 * trader still carries counts only if he gets through in time. */
export function inTime(t: Town, partner: Partner, good: Good, units: number, month = 13) {
  const way: TradeRow['way'] = mostLoads(t, partner, good, 'sell') ? 'sell' : 'buy';
  const { trade } = t.state.freePlay!;
  const now = today(t).month;
  const passed = t.state.tick % MONTH;
  const time = (month - now) * MONTH - passed;
  let through = trade.done[partner][way === 'sell' ? 'sold' : 'bought'][good] ?? 0;
  for (const w of t.state.walkers) {
    if (w.trip?.partner !== partner || w.trip.year !== trade.year) continue;
    if (ticksLeft(t, w, way, good) >= time) through -= unitsOfTrip(w.trip, way, good);
  }
  through += unitsAhead(t, partner, good, way, time);
  const reached = Math.min(units, Math.round(through));
  return { inTime: reached, late: units - reached };
}
