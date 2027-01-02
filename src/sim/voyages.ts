// Our own ships at sea. On the day on which a partner would send his barge, our ship takes his place: she loads what the quay has ready,
// sails out, sells, buys, and comes home. So the town pays nobody for the way. She is a trader as the others are, see traders.ts, and
// only the two halves of her trip stand the other way round.

import { isBlock, LOAD } from '../data/goods';
import { CARRIAGE, HULLS, hasMast, VOYAGE } from '../data/hulls';
import { SHIP_WORDS } from '../data/text/ships';
import { SCHEDULE } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { countUsed } from './goods';
import { tileAt } from './ground';
import { burnsForShips } from './lighthouse';
import { send, setOff } from './people';
import { hasBreakwater, roomOfShip } from './posts';
import { forgetPromises } from './promises';
import { unitsOf } from './resale';
import { isOnStocks, isSound, ownShips, shipsOf } from './ships';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { countTrade } from './trade';
import { dropStop, payForLoad, planBuying, planSelling, sendSecond, showLoad, trade } from './traders';
import type { Bld, Good, Partner, Ship, TradeTrip, Walker } from './types';
import { wayToEdge, wayUnderSail } from './water';

export const isAway = (t: Town, ship: Ship) => t.state.walkers.some(({ trip }) => trip?.own === ship.id);
const monthAfter = (t: Town, after: number) => ((today(t).month - 1 + after) % 12) + 1;
/** Does she sail so many months from now? For this month she must lie at her place. */
const sails = (t: Town, ship: Ship, after: number) =>
  isSound(t, ship) &&
  (ship.october || monthAfter(t, after) !== VOYAGE.stormMonth) &&
  (after > 0 || (!isAway(t, ship) && !isOnStocks(t, ship)));

/** The largest of our ships that would go from this quay. */
export function shipFor(t: Town, quay: Bld | undefined, after = 0): Ship | undefined {
  const own = ownShips(t);
  if (!own.length || !quay) return undefined;
  return own
    .filter((ship) => ship.home === quay.id && sails(t, ship, after) && wayOfShip(t, ship, quay))
    .sort((a, b) => HULLS[b.kind].loads - HULLS[a.kind].loads || a.id - b.id)[0];
}
export const shipOf = (t: Town, trip: TradeTrip | undefined) =>
  trip?.own === undefined ? undefined : shipsOf(t).find(({ id }) => id === trip.own);
/** A coaster needs a way without a timber bridge over it. */
export const wayOfShip = (t: Town, { kind }: Ship, quay: Bld) =>
  hasMast(kind) ? wayUnderSail(t, quay, 'coaster') : wayToEdge(t, quay);
/** She loads and leaves. False, and nothing happens, if there is nothing to sell and nothing to fetch. */
export function sailOut(t: Town, ship: Ship, quay: Bld, partner: Partner): boolean {
  const way = wayOfShip(t, ship, quay)!;
  const trip: TradeTrip = {
    partner,
    year: today(t).year,
    month: today(t).month,
    stops: [],
    load: {},
    own: ship.id,
  };
  const w = send(t, 'barge', quay.id, way, { trip, units: 0 });
  // What she would bring is planned once now, only to know if the way is worth it.
  const room = roomOfShip(ship, quay);
  planBuying(t, trip, room, quay);
  const brings = trip.stops.length > 0;
  for (const stop of trip.stops) dropStop(t, trip, stop);
  planSelling(t, trip, room, quay);
  if (!trip.stops.length && !brings) {
    t.state.walkers = t.state.walkers.filter((one) => one !== w);
    forgetPromises(t);
    return false;
  }
  for (const stop of trip.stops) trade(t, trip, stop, quay);
  w.wait = SCHEDULE.loading;
  showLoad(w);
  return true;
}

const save = (t: Town, units: number) => {
  const coins = (units * CARRIAGE) / LOAD;
  t.state.money += coins;
  note(t, 'sold', coins);
};
const sum = (list: number[]) => list.reduce((all, one) => all + one, 0);

/** At the edge of the map she sells and buys, and at the quay she is home. True if she is. */
export function ownShipArrives(t: Town, w: Walker): boolean {
  const trip = w.trip!;
  const quay = t.bld(w.bld);
  if (w.left !== 1) {
    // Nobody saves the way of a load that was bought.
    const bought = Object.values(trip.resold ?? {}).map(unitsOf);
    save(t, sum(Object.values(trip.load)) - sum(bought));
    payForLoad(t, w);
    const ship = shipOf(t, trip);
    if (quay && ship) planBuying(t, trip, roomOfShip(ship, quay), quay);
    // What she left has his cart.
    sendSecond(t, { partner: trip.partner, stops: [...trip.stops] }, true);
    w.left = 1;
    setOff(w, [...w.path].reverse(), VOYAGE.away);
    comesHome(w);
    return false;
  }
  for (const stop of [...trip.stops]) {
    if (!quay) dropStop(t, trip, stop);
    else save(t, trade(t, trip, stop, quay));
  }
  return true;
}
function comesHome(w: Walker) {
  const [next] = w.trip!.stops;
  if (next) w.place = next.place;
  else delete w.place;
  showLoad(w);
}
/** After a change of the layout. Her quay may be gone: she comes back all the same, and brings nothing. */
export function helpOwnShip(w: Walker) {
  if (w.left === 1) comesHome(w);
}

/** Half of it, and a block of marble as a whole. */
const overSide = (good: Good, units: number) => (isBlock(good) ? units : Math.floor(units * VOYAGE.loses));
/** Behind the breakwater nobody loses anything. And who sees the fire on the shore comes home before the worst of it. */
export const isSafeAtSea = (t: Town) => hasBreakwater(t) || burnsForShips(t);
/** The storm finds her at sea: half of the cargo goes over the side, and the sail is gone. Everybody comes home. */
export function stormAtSea(t: Town) {
  if (isSafeAtSea(t)) return;
  for (const w of t.state.walkers) {
    const ship = shipOf(t, w.trip);
    // Who still loads at the quay does not go now.
    if (!ship || (w.left !== 1 && !w.i)) continue;
    const trip = w.trip!;
    for (const [good, units] of Object.entries(trip.load) as [Good, number][]) {
      const lost = overSide(good, units);
      trip.load[good] = units - lost;
      // Of what was bought the same part is lost.
      for (const one of trip.resold?.[good] ?? [])
        for (const what of ['units', 'coins'] as const) one[what] *= 1 - lost / units;
      countUsed(t, good, lost);
      // What he never gets is not sold. The order of the year stands outside the limits, and its goods are the last to go.
      const ordered = trip.ordered?.good === good ? trip.ordered.units : 0;
      countTrade(t, trip, 'sell', good, -Math.min(lost, Math.max(0, units - ordered)));
    }
    // What she bought far away is not counted as ours before she is home.
    for (const stop of trip.stops) {
      const lost = overSide(stop.good, stop.units);
      stop.units -= lost;
      countTrade(t, trip, stop.way === 'in' ? 'buy' : 'sell', stop.good, -lost);
    }
    const { ordered } = trip;
    if (ordered) ordered.units = Math.min(ordered.units, trip.load[ordered.good] ?? 0);
    showLoad(w);
    if (hasMast(ship.kind)) ship.torn = true;
    forgetPromises(t);
    const quay = t.bld(w.bld);
    addNotice(
      t,
      t.state.freePlay!,
      'news',
      `ship-storm-${ship.id}-${t.month()}`,
      SHIP_WORDS.news.storm,
      quay && tileAt(t, quay.x, quay.y),
    );
  }
}

/** The player lets her sail in October too, or not. */
export function setOctober(t: Town, id: number, on: boolean) {
  const ship = shipsOf(t).find((one) => one.id === id);
  if (!ship || !!ship.october === on) return;
  const set = (now: boolean) => {
    if (now) ship.october = true;
    else delete ship.october;
    t.revision++;
  };
  set(on);
  t.remember(() => set(!on));
}
