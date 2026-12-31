// When do traders get through? A cart that comes in time may still leave too late, so the way there and back counts.
import { PARTNER_DEFS } from '../data/trade';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { travelTicks } from './crossingTraffic';
import { doorsOf, pathBetween } from './ground';
import { bargeSails } from './harbour';
import { yearAhead } from './outlook';
import { nearest, openPlaces } from './places';
import { has } from './stores';
import type { Town } from './town';
import { mostLoads } from './trade';
import { quayOfBarge } from './traders';
import type { Good, Partner, TradeRow, Walker } from './types';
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
  const quay = PARTNER_DEFS[partner].hasBarge && bargeSails(t, after) ? quayOfBarge(t) : undefined;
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

/** Ticks until this trader leaves the map, or until he unloads what he brings. */
function ticksLeft(t: Town, w: Walker, way: TradeRow['way']) {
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
  for (const { place, way: stopWay } of w.trip!.stops) {
    // All that he brings is unloaded before he takes anything.
    if (way === 'buy' && stopWay === 'out') break;
    const store = t.bld(place);
    if (place !== last && store) go(doorsOf(t, store));
    last = place;
  }
  if (way === 'sell') go([t.map.gate]);
  return ticks;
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
    if (ticksLeft(t, w, way) >= time) through -= unitsOfTrip(w.trip, way, good);
  }
  for (const trip of yearAhead(t).trips) {
    if (trip.partner !== partner || trip.good !== good) continue;
    const comes = trip.after * MONTH - passed + PARTNER_DEFS[partner].comes;
    if (comes < time && comes + visitTicks(t, partner, good, way, trip.after) < time) through += trip.units;
  }
  const reached = Math.min(units, Math.round(through));
  return { inTime: reached, late: units - reached };
}
