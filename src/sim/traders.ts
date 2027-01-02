// The ox carts and the barge of the partners in free play. A visit is planned when it comes onto the map: from then on its
// goods, its room and its part of the yearly limit are promised. What a visit cannot do is free again at once.

import { CONTRACT } from '../data/contracts';
import { ALL_GOODS, isBlock, LOAD, SMALLEST_TRIP } from '../data/goods';
import { CARRIAGE } from '../data/hulls';
import { exportRoom, exportSpace, IN_A_BOX, OX_CART, PARTNER_DEFS, partnersOf } from '../data/trade';
import { SCHEDULE } from '../data/year';
import { roadToll } from './arch';
import { today } from './calendar';
import { note } from './coins';
import { grainReceived, winterFor } from './contracts';
import { countPaid } from './counts';
import { isOnRaft, streetStillOpen } from './crossingTraffic';
import { bargeDocks, spareTown } from './events';
import { add, countMade, countUsed } from './goods';
import { goodAtRest } from './greatWorks';
import { doorsOf, pathBetween } from './ground';
import { sailsForPortunus } from './harbour';
import { favourRuns, markUsed, withoutFavour } from './offerings';
import { wayFromAnchor } from './offshore';
import { send, setOff } from './people';
import { giveBack, nearest, placesFor, storeWithRoom } from './places';
import { duesAt, isVisitLost, visitOf, WATER_POSTS, waterPost } from './posts';
import { marketOf, plainPrice, priceNow, stepMarket, waitsForPrice } from './prices';
import { forgetPromises } from './promises';
import { roomBehind } from './quay';
import { countBought, keptBack, nextBought, rememberBought, takeBought, unitsOf } from './resale';
import { countByBoat, countFoodSent } from './scenario';
import { type FirstLoad, isSent, noteBehind, secondLoad } from './secondCart';
import { isFromBefore } from './shoreSide';
import { availableAt, has, isOpenStore, roomFor, spaceIn } from './stores';
import { merchantComes } from './story/merchant';
import type { Town } from './town';
import { checkDeliveryDay, countSent, giveVisitBack, heldForOrder, takenOrder } from './townOrder';
import {
  canPay,
  countTrade,
  goodsToTrade,
  leftThisYear,
  mayLeave,
  mayLeaveForOrder,
  openYear,
  paidUnits,
  priceOf,
  underOrder,
} from './trade';
import type { Bld, BoughtUnits, Good, Partner, Stock, TradeStop, TradeTrip, Walker } from './types';
import { helpOwnShip, ownShipArrives, sailOut } from './voyages';
import { stopsAtBridge } from './war/quarrel';
import { isShut } from './war/wallLine';
import { wayToEdge, wayUnderSail } from './water';
import { canSail } from './ways';

export function stepTrade(t: Town, tickOfMonth: number) {
  if (t.rules.trade === 'merchant' && tickOfMonth === SCHEDULE.merchant) merchantComes(t);
  if (t.rules.trade !== 'partners') return;
  if (!tickOfMonth) checkDeliveryDay(t);
  if (!tickOfMonth) stepMarket(t);
  if (tickOfMonth === SCHEDULE.taxes) openYear(t, today(t).year);
  for (const partner of partnersOf(t.map))
    if (tickOfMonth === PARTNER_DEFS[partner].comes) partnerComes(t, partner);
}

// ---------- who comes ----------
/** Where a barge moors: at the port, or else at the oldest quay that works. */
export const quayOfBarge = (t: Town) => waterPost(t);

function partnerComes(t: Town, partner: Partner) {
  spareTown(t);
  if (isVisitLost(t, partner)) giveVisitBack(t, partner);
  const visit = visitOf(t, partner);
  // The road is closed, or his place here is shut: no new cart. Who is in the town already goes home.
  // While the gates are shut nobody sets out by road.
  if (!visit || (visit.by === 'land' && isShut(t))) return;
  const { by, post, ship } = visit;
  const isBoat = by === 'water';
  /** An empty boat never leaves, and then Portunus did nothing. */
  const sails = () => {
    if (isBoat && sailsForPortunus(t, partner)) markUsed(t, 'portunus');
  };
  if (ship) {
    // She chooses first, at the end of her way, and only then his cart sets out: see ownShipArrives().
    if (sailOut(t, ship, post!, partner)) sails();
    else sendSecond(t, { partner, stops: [] }, isBoat);
    return;
  }
  const trip: TradeTrip = { partner, year: today(t).year, month: today(t).month, stops: [], load: {} };
  const start = isBoat ? [...wayFor(t, partner, post!)].reverse() : [t.map.gate];
  // The trip is on the map before it is planned, so that each stop is a promise for the next one.
  const trader = send(t, isBoat ? 'barge' : 'merchant', isBoat ? post!.id : 0, start, { trip, units: 0 });
  planBuying(t, trip, visit.room, post);
  const bought = { partner, stops: [...trip.stops] };
  planSelling(t, trip, visit.room, post);
  if (!trip.stops.length || !goOn(t, trader)) removeTrader(t, trader);
  else {
    trader.wait = 0;
    sails();
  }
  sendSecond(t, bought, isBoat);
}
/** One more load, straight to its store, after the first cart or boat has chosen: see secondCart.ts. */
export function sendSecond(t: Town, first: FirstLoad, isBoat: boolean) {
  noteBehind(t, first, isBoat);
  const load = secondLoad(t, first, isBoat);
  if (!load) return;
  const { partner } = first;
  const { good, units, place } = load;
  const trip: TradeTrip = { partner, year: today(t).year, stops: [], load: {} };
  const trader = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
  const price = priceNow(t, partner, good, 'buy');
  addStop(t, trip, {
    ...{ place: place.id, good, units, way: 'in' },
    ...(price !== priceOf(t, good, 'buy') && { price }),
  });
  if (!goOn(t, trader)) {
    removeTrader(t, trader);
    return;
  }
  trader.wait = 0;
  isSent(t, partner, good);
}
/** A grain ship is too deep for the pier, and lies at anchor. Boats bring the sacks in. At a port from before plan 38 she stops
 * so many tiles before it, and only the picture shows her farther out. */
const ANCHOR = 4;
function wayFor(t: Town, partner: Partner, post: Bld): number[] {
  const { vessel } = PARTNER_DEFS[partner];
  const isShip = vessel === 'coaster' || vessel === 'grainship';
  const way = (isShip && wayUnderSail(t, post, vessel)) || wayToEdge(t, post)!;
  if (vessel !== 'grainship') return way;
  return (
    (!isFromBefore(t, post) && wayFromAnchor(t, post)) || (way.length > 2 * ANCHOR ? way.slice(ANCHOR) : way)
  );
}

// ---------- the plan ----------
/** Where he is after his last stop. */
function endOf(t: Town, { stops }: TradeTrip) {
  const last = t.bld(stops.at(-1)?.place);
  return last ? doorsOf(t, last) : [t.map.gate];
}
/** The order of the year stands outside the limits. */
function countStop(t: Town, trip: TradeTrip, { good, way, forOrder }: TradeStop, units: number) {
  if (!forOrder) countTrade(t, trip, way === 'in' ? 'buy' : 'sell', good, units);
}
export function addStop(t: Town, trip: TradeTrip, stop: TradeStop) {
  trip.stops.push(stop);
  countStop(t, trip, stop, stop.units);
  forgetPromises(t);
}
/** The town buys. The dearest goods go last here: food comes first, and that is the cheapest. */
export function planBuying(t: Town, trip: TradeTrip, room: number, quay?: Bld) {
  let free = room;
  let coins = 0;
  const behind = quay && roomBehind(t, quay);
  const isBoat = !!quay && WATER_POSTS.includes(quay.kind);
  const hasBlock = () => trip.stops.some((stop) => stop.way === 'in' && isBlock(stop.good));
  // All else is cheaper and goes first, so a place on a boat stays free for the one block that the town can have of him.
  const isBlockDue =
    isBoat &&
    Math.min(
      underOrder(t, trip.partner, 'marble'),
      leftThisYear(t, trip.partner, 'buy', 'marble'),
      canPay(t, 'marble', priceNow(t, trip.partner, 'marble', 'buy')),
      behind!.room('marble'),
    ) >= LOAD &&
    !waitsForPrice(t, trip.partner, 'marble', 'buy');
  const buy = (good: Good, winter?: number, most = Number.POSITIVE_INFINITY) => {
    const asked = winter !== undefined ? CONTRACT.price : priceNow(t, trip.partner, good, 'buy');
    const price = asked / LOAD;
    const paid = Math.floor(coins / price);
    // One block fills the whole cart. Marble comes by boat too, one block with other things. Nobody brings two.
    if (isBlock(good) && (isBoat ? good !== 'marble' : free < OX_CART)) return;
    if (isBlock(good) && hasBlock()) return;
    // No inn has a crane: a block goes on to the store.
    const post = isBlock(good) && !isBoat ? undefined : quay;
    const keeps = isBlockDue && winter === undefined && !hasBlock() ? LOAD : 0;
    const room = () =>
      IN_A_BOX.includes(good)
        ? Number.POSITIVE_INFINITY
        : isBlock(good)
          ? Math.min(LOAD, free)
          : Math.max(0, free - keeps);
    let units = Math.min(
      room(),
      most,
      winter !== undefined ? CONTRACT.perVisit : underOrder(t, trip.partner, good),
      leftThisYear(t, trip.partner, 'buy', good),
      canPay(t, good, asked) - paid,
      (post && behind?.room(good)) ?? Number.POSITIVE_INFINITY,
    );
    const least = isBlock(good) ? LOAD : SMALLEST_TRIP;
    while (units >= least) {
      const place = post ?? storeWithRoom(t, endOf(t, trip), good, least)?.place;
      const some = place ? Math.min(units, roomFor(t, place, good)) : 0;
      if (!place || some < least) break;
      // He keeps his word: this is the price when he unloads.
      const other = asked !== priceOf(t, good, 'buy') && { price: asked };
      addStop(t, trip, {
        place: place.id,
        good,
        units: some,
        way: 'in',
        ...other,
        ...(winter !== undefined && { winter }),
      });
      if (post) behind?.take(good, some);
      units -= some;
      if (isBlock(good) && !isBoat) free -= OX_CART;
      else if (!IN_A_BOX.includes(good)) free -= some;
      coins += some * price;
    }
  };
  const winter = winterFor(t, trip.partner, t.month());
  if (winter !== undefined) buy('grain', winter);
  // A town that buys all its grain would never see a bar of bronze. So one load has room for the work that waits for it.
  const waited = goodAtRest(t);
  if (waited && !waitsForPrice(t, trip.partner, waited, 'buy')) buy(waited, undefined, LOAD);
  for (const good of goodsToTrade(t, trip.partner, 'buy').reverse())
    if (!waitsForPrice(t, trip.partner, good, 'buy')) buy(good);
}

/** How much of this he still takes, and what he pays for it where prices move. */
const offerOf = (t: Town, partner: Partner, good: Good) => ({
  left: leftThisYear(t, partner, 'sell', good),
  price: marketOf(t) && priceNow(t, partner, good, 'sell'),
});
/** The town sells: first for the order of the year, then the dearest goods. A barge takes only what its quay has ready. */
export function planSelling(t: Town, trip: TradeTrip, room: number, quay?: Bld) {
  let free = room;
  const load = (good: Good, most: number, forOrder?: true) => {
    let units = Math.min(
      exportRoom(good, free),
      most,
      quay ? availableAt(t, quay, good) : Number.POSITIVE_INFINITY,
    );
    // The last few units of an order are worth a stop too.
    const least = isBlock(good)
      ? LOAD
      : forOrder
        ? Math.min(SMALLEST_TRIP, Math.max(1, heldForOrder(t, good)))
        : SMALLEST_TRIP;
    if (units < least) return;
    // The minimum is for the trip. A promised load may be spread over several small shelves.
    const gather = forOrder && !quay && t.state.freePlay?.visits;
    while (gather ? units > 0 : units >= least) {
      const sources = quay ? [quay] : placesFor(t, good).filter(isOpenStore);
      const full = sources.filter((b) => availableAt(t, b, good) >= least);
      const from = endOf(t, trip);
      let place = quay ?? nearest(t, from, full)?.place;
      if (!place && gather) {
        const small = sources.filter((b) => availableAt(t, b, good) > 0);
        place = nearest(t, from, small)?.place;
      }
      if (!place) break;
      const some = Math.min(units, availableAt(t, place, good));
      addStop(t, trip, { place: place.id, good, units: some, way: 'out', ...(forOrder && { forOrder }) });
      units -= some;
      free -= exportSpace(good, some);
    }
  };
  const order = takenOrder(t, trip.partner);
  if (order) load(order.good, mayLeaveForOrder(t, order.good, quay), true);
  for (const good of goodsToTrade(t, trip.partner, 'sell')) {
    if (waitsForPrice(t, trip.partner, good, 'sell')) continue;
    // One price for all that he takes today: the next cart sees a fuller shelf.
    const price = marketOf(t) && priceNow(t, trip.partner, good, 'sell');
    const plain = marketOf(t) && plainPrice(t, trip.partner, good);
    const before = trip.stops.length;
    const usual = favourRuns(t, 'mercury') && withoutFavour(t, () => offerOf(t, trip.partner, good));
    load(good, Math.min(mayLeave(t, trip.partner, good, quay), leftThisYear(t, trip.partner, 'sell', good)));
    const sold = trip.stops.slice(before).reduce((sum, { units }) => sum + units, 0);
    // A load that he takes each year, at the price of each year, asks nothing of Mercury.
    if (usual && sold && (sold > usual.left || price !== usual.price)) markUsed(t, 'mercury');
    if (price === undefined || trip.stops.length === before) continue;
    trip.pays = { ...trip.pays, [good]: price };
    if (plain !== undefined && plain !== price) trip.plain = { ...trip.plain, [good]: plain };
  }
}

// ---------- on the way ----------
const loadOf = (load: Stock) => Object.values(load).reduce((sum, units) => sum + units, 0);
/** What the picture shows on his cart: what he brings to the next place, or else what he took. */
export function showLoad(w: Walker) {
  const { stops, load, ordered } = w.trip!;
  const brings = stops.filter((stop) => stop.way === 'in');
  const took = ALL_GOODS.filter((good) => load[good]).sort((a, b) => load[b]! - load[a]!);
  // Everybody may see that the order of the year leaves the town.
  w.carry = brings[0]?.good ?? ordered?.good ?? took[0];
  w.units = brings.length ? brings.reduce((sum, { units }) => sum + units, 0) : loadOf(load);
}

/** He gives a stop up, and what it was promised is free for others. */
export function dropStop(t: Town, trip: TradeTrip, stop: TradeStop) {
  trip.stops = trip.stops.filter((one) => one !== stop);
  countStop(t, trip, stop, -stop.units);
  forgetPromises(t);
}

/** To the next stop, or home. False if no way leads out of the town. */
function goOn(t: Town, w: Walker): boolean {
  const { stops } = w.trip!;
  const here = [w.path[w.i]];
  if (w.job === 'barge') {
    // Its only stop is the quay. A new bridge can cut the return trip too.
    if (!stops.length) setOff(w, w.path.slice(0, w.i + 1).reverse(), SCHEDULE.loading);
    w.place = stops[0]?.place;
    showLoad(w);
    return true;
  }
  while (stops.length && w.trip!.stops.length) {
    const [next] = w.trip!.stops;
    const place = t.bld(next.place);
    const way = place && pathBetween(t, here, doorsOf(t, place), true);
    if (way) {
      setOff(w, way, SCHEDULE.loading);
      Object.assign(w, { place: next.place, bld: next.place });
      showLoad(w);
      return true;
    }
    dropStop(t, w.trip!, next);
  }
  const way = pathBetween(t, here, [t.map.gate], true);
  if (!way) return false;
  setOff(w, way, SCHEDULE.loading);
  w.place = undefined;
  showLoad(w);
  return true;
}

/** He has all that he came for, and stands in the town because the gates were shut. His way does not end at the end of the map. */
const isShutIn = (t: Town, w: Walker) =>
  w.job === 'merchant' && w.place === undefined && w.path.at(-1) !== t.map.gate;
/** He is at a store, at the quay or at the end of the map. True if he leaves. */
export function traderArrives(t: Town, w: Walker): boolean {
  const trip = w.trip!;
  if (trip.own !== undefined) return ownShipArrives(t, w);
  if (w.place === undefined && !isShutIn(t, w)) {
    payForLoad(t, w);
    return true;
  }
  const place = t.bld(w.place);
  // Only as far as the next place: first he unloads everywhere, so that his cart never carries more than it can.
  for (let [stop] = trip.stops; stop && stop.place === w.place; [stop] = trip.stops)
    if (place) trade(t, trip, stop, place);
    else dropStop(t, trip, stop);
  if (w.job === 'barge' && place) bargeDocks(t, place);
  if (goOn(t, w)) return false;
  // The gates are shut, so he stays with his cart where he is, and asks again.
  if (isShut(t)) {
    w.place = undefined;
    w.wait = SCHEDULE.loading;
    showLoad(w);
    return false;
  }
  loseLoad(t, w);
  return true;
}

/** Coins that he pays less for these, which the town had bought. The order of the year has its price in writing, without extras. */
function lessFor(t: Town, trip: TradeTrip, good: Good, lots: BoughtUnits[]): number {
  const ordered = trip.ordered?.good === good ? trip.ordered.units : 0;
  const extras = priceNamed(t, trip, good) - plainNamed(t, trip, good);
  return keptBack(lots, extras) - (Math.min(unitsOf(lots), ordered) * extras) / LOAD;
}
export function trade(t: Town, trip: TradeTrip, stop: TradeStop, place: Bld): number {
  const { good, units, way, price = priceOf(t, good, 'buy') } = stop;
  const fits =
    way === 'in'
      ? Math.min(units, spaceIn(t, place, good), canPay(t, good, price))
      : Math.min(units, has(place, good));
  // Nobody saws a block in two. He takes it home, and the town may order it again.
  const some = way === 'in' && isBlock(good) && fits < LOAD ? 0 : fits;
  // Portunus asks each boat for something, whichever way the load goes, and the town where somebody counts for it. On the road the
  // arch does.
  const isByRoad = !WATER_POSTS.includes(place.kind);
  const toll = duesAt(t, place) + (isByRoad ? roadToll(t) : 0);
  let paysToll = some;
  if (way === 'in') {
    const saved = trip.own === undefined ? 0 : CARRIAGE;
    rememberBought(t, good, some, (some * (toll + saved)) / LOAD);
    add(place, good, some);
    countMade(t, good, some);
    if (stop.winter !== undefined) grainReceived(t, stop, some);
    const coins = (some * price) / LOAD;
    t.state.money -= coins;
    note(t, 'bought', -coins);
  } else {
    add(place, good, -some);
    trip.load[good] = (trip.load[good] ?? 0) + some;
    trip.from = [...new Set([...(trip.from ?? []), place.id])];
    const taken = takeBought(t.state.freePlay!.trade.bought, good, some, t.month());
    if (taken.length) trip.resold ??= {};
    for (const one of taken) countBought(trip.resold!, good, one);
    paysToll -= unitsOf(taken);
    if (stop.forOrder) trip.ordered = { good, units: (trip.ordered?.units ?? 0) + some };
  }
  const dues = (paysToll * toll) / LOAD;
  t.state.money += dues;
  note(t, 'sold', dues);
  if (way === 'out' && dues) trip.dues = (trip.dues ?? 0) + dues;
  trip.stops = trip.stops.filter((one) => one !== stop);
  countStop(t, trip, stop, some - units);
  forgetPromises(t);
  return some;
}

/** Coins for a load of this trip: as he named it when he set out. Where prices stand still he pays what counts today, and that is
 * the usual price or Mercury's. */
export const priceNamed = (t: Town, { partner, pays }: TradeTrip, good: Good) =>
  pays?.[good] ?? priceNow(t, partner, good, 'sell');
/** The same for a load that the town had bought. */
export const plainNamed = (t: Town, trip: TradeTrip, good: Good) =>
  trip.plain?.[good] ?? trip.pays?.[good] ?? plainPrice(t, trip.partner, good);
/** Coins for a load on its way out. The part for the order of the year has its price in writing. For what the town had bought he
 * pays less. */
export const coinsForLoad = (t: Town, trip: TradeTrip) =>
  (Object.entries(trip.load) as [Good, number][]).reduce((sum, [good, units]) => {
    const [usual, now] = [priceOf(t, good, 'sell'), priceNamed(t, trip, good)];
    const written = trip.ordered?.good === good && now !== usual ? Math.min(units, trip.ordered.units) : 0;
    return (
      sum +
      (written * usual + (units - written) * now) / LOAD -
      lessFor(t, trip, good, trip.resold?.[good] ?? [])
    );
  }, 0);

/** At the edge of the map he pays for what he took. */
export function payForLoad(t: Town, w: Walker) {
  const { load, ordered } = w.trip!;
  const { trade } = t.state.freePlay!;
  const units = loadOf(load);
  if (units) {
    trade.paid = paidUnits(t) + units;
    countPaid(t, w.trip!.partner, units);
  }
  const coins = coinsForLoad(t, w.trip!);
  // The order was loaded first, and what was bought goes first.
  const less = ordered && keptBack(nextBought(w.trip!.resold, ordered.good, ordered.units, 0), 0);
  for (const [good, units] of Object.entries(load) as [Good, number][]) {
    countUsed(t, good, units);
    countFoodSent(t, good, units);
    if (w.job === 'barge') countByBoat(t, good, units);
  }
  w.trip!.load = {};
  delete w.trip!.ordered;
  delete w.trip!.resold;
  delete w.trip!.dues;
  if (!coins) return;
  t.state.money += coins;
  note(t, 'sold', coins);
  stopsAtBridge(t, coins);
  t.news.push({ what: 'coin', id: w.bld });
  if (ordered) countSent(t, w.trip!, ordered, less);
}

// ---------- when the town changes under him ----------
/** What he took goes back to where it was, or to other stores with room, and the limits are free again. */
function loseLoad(t: Town, w: Walker) {
  const trip = w.trip!;
  for (const stop of trip.stops) dropStop(t, trip, stop);
  const from = (trip.from ?? []).flatMap((id) => t.bld(id) ?? []);
  for (const [good, units] of Object.entries(trip.load) as [Good, number][]) {
    countUsed(t, good, giveBack(t, good, units, undefined, from));
    const forOrder = trip.ordered?.good === good ? trip.ordered.units : 0;
    countTrade(t, trip, 'sell', good, forOrder - units);
  }
  for (const [good, lots] of Object.entries(trip.resold ?? {}) as [Good, BoughtUnits[]][])
    for (const { month, units, coins } of lots) rememberBought(t, good, units, coins, month);
  if (trip.dues) {
    t.state.money -= trip.dues;
    note(t, 'sold', -trip.dues);
  }
  trip.load = {};
  delete trip.ordered;
  delete trip.dues;
  delete trip.resold;
}
function removeTrader(t: Town, w: Walker) {
  loseLoad(t, w);
  t.state.walkers = t.state.walkers.filter((one) => one !== w);
  forgetPromises(t);
}

/** After a change of the layout. False if he cannot go on, and is gone. */
export function helpTrader(t: Town, w: Walker): boolean {
  const trip = w.trip!;
  for (const stop of trip.stops) if (!t.bld(stop.place)) dropStop(t, trip, stop);
  if (w.job === 'barge') {
    if (!w.path.every((tile) => canSail(t, tile))) {
      loseLoad(t, w);
      return false;
    }
    if (trip.own !== undefined) helpOwnShip(w);
    else if (w.place !== undefined && !trip.stops.length) goOn(t, w);
    return true;
  }
  if (isOnRaft(t, w)) {
    // Release a lost stop now, even if the player saves before the ferry lands.
    // The path must still carry him to the far bank before he can turn round.
    w.place = trip.stops[0]?.place;
    if (w.place !== undefined || !t.bld(w.bld)) w.bld = w.place ?? 0;
    showLoad(w);
    return true;
  }
  const place = t.bld(w.place);
  const end = w.path.at(-1)!;
  const reaches = w.place === undefined ? end === t.map.gate : place && doorsOf(t, place).includes(end);
  if (reaches && streetStillOpen(t, w)) return true;
  if (isShut(t) && isShutIn(t, w) && t.state.roads[w.path[w.i]]) return true;
  if (t.state.roads[w.path[w.i]] && goOn(t, w)) return true;
  loseLoad(t, w);
  return false;
}
