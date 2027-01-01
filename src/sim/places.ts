// Where goods lie and where they go: the nearest store with room, the usual ways of the carts, and what happens with
// goods that lose their place.

import { BUILDINGS } from '../data/buildings';
import { ALL_GOODS, FARM } from '../data/goods';
import { BRINGS, FETCHES } from '../data/making';
import { burnsWood } from './baths';
import { moveOld } from './fresh';
import { add, countUsed } from './goods';
import { doorsOf, isJoined, pathBetween, tilesBetween } from './ground';
import { goodOfYard } from './marble';
import { quarryBank, quarryRoad } from './quarry';
import {
  has,
  hasOrders,
  isOpenStore,
  keepersOf,
  roomFor,
  roomToReturn,
  sharedSpace,
  unitsInStores,
} from './stores';
import type { Town } from './town';
import type { Bld, Good, Kind, Walker } from './types';

// ---------- the nearest place ----------
export interface Trip {
  place: Bld;
  way: number[];
}
/** The nearest of these places along the streets, at most so many steps away. */
export function nearest(
  t: Town,
  from: number[],
  places: Bld[],
  maxSteps = Number.POSITIVE_INFINITY,
  cart = true,
): Trip | undefined {
  let place: Bld | undefined;
  let fewest = Number.POSITIVE_INFINITY;
  for (const one of places) {
    const tiles = tilesBetween(t, from, doorsOf(t, one), cart);
    if (tiles > maxSteps || tiles >= fewest) continue;
    fewest = tiles;
    place = one;
  }
  // Only the best place needs its way in full.
  return place && { place, way: pathBetween(t, from, doorsOf(t, place), cart)! };
}

/** All places that keep this good for everybody, open or not. */
export const placesFor = (t: Town, good: Good) => t.listOf(`keeps ${good}`, keepersOf(good));

/** The open places that a cart from here reaches along the streets. */
export const openPlaces = (t: Town, from: number[], good: Good) =>
  placesFor(t, good).filter((b) => isOpenStore(b) && isJoined(t, from, doorsOf(t, b), true));

/** Shares out the room of some places over all goods: what one good takes is gone for the next one. Nothing moves, it is only
 * a sum. */
export function roomPlan(t: Town, isIn: (b: Bld) => boolean) {
  const space = new Map<Bld, number>();
  const taken = new Map<string, number>();
  const roomIn = (b: Bld, good: Good) => {
    if (!space.has(b)) space.set(b, sharedSpace(t, b));
    return Math.min(space.get(b)!, roomFor(t, b, good) - (taken.get(`${b.id} ${good}`) ?? 0));
  };
  const places = (good: Good) => placesFor(t, good).filter(isIn);
  return {
    /** In this one place. */
    roomIn: (b: Bld, good: Good) => (isIn(b) ? roomIn(b, good) : 0),
    room: (good: Good) => places(good).reduce((sum, b) => sum + roomIn(b, good), 0),
    /** Gives the units that find no place. */
    take(good: Good, units: number) {
      let left = units;
      for (const b of places(good)) {
        const moved = Math.min(left, roomIn(b, good));
        left -= moved;
        space.set(b, space.get(b)! - moved);
        taken.set(`${b.id} ${good}`, (taken.get(`${b.id} ${good}`) ?? 0) + moved);
      }
      return left;
    },
  };
}

/** The nearest open store with room for this many units. Grain goes to the family house only if no granary can take it. */
export function storeWithRoom(
  t: Town,
  from: number[],
  good: Good,
  units: number,
  except?: Bld,
  cart = true,
): Trip | undefined {
  for (const kind of keepersOf(good)) {
    const places = t
      .listOf(kind, [kind])
      .filter((b) => b !== except && isOpenStore(b) && roomFor(t, b, good) >= units);
    const trip = nearest(t, from, places, undefined, cart);
    if (trip) return trip;
  }
  return undefined;
}

/** Units of this good that a cart from here can fetch now: only from open stores, and only along a street. What lies on
 * the shelves of a kiln or a shop is not for everybody, and what other carts were promised is not either. */
export const withinReach = (t: Town, from: number[], good: Good) =>
  unitsInStores(t, openPlaces(t, from, good), good);

/** Where the carts of this building usually go. It depends only on the layout, so the town keeps it: the look ahead asks
 * this for each field and each month. */
export function usualPartner(t: Town, b: Bld): Trip | undefined {
  if (!t.partners.has(b.id)) t.partners.set(b.id, findPartner(t, b));
  return t.partners.get(b.id);
}
function findPartner(t: Town, b: Bld): Trip | undefined {
  const find = (kinds: Kind[], maxSteps?: number) =>
    nearest(
      t,
      doorsOf(t, b),
      t.listOf(kinds.join(), kinds).filter((o) => !o.site && o !== b),
      maxSteps,
      b.kind !== 'farm' && b.kind !== 'farmhouse',
    );
  const { fetch } = BUILDINGS[b.kind];
  if (fetch) return find(b.kind === 'food' && !t.isTest ? ['granary', 'family'] : ['store'], fetch);
  if (t.isTest) return undefined;
  if (b.kind === 'quarry')
    return !b.paused && (has(b, 'stone') || has(b, 'marble') || quarryBank(t, b)?.left)
      ? quarryRoad(t, doorsOf(t, b), goodOfYard(t, b))
      : undefined;
  // The large baths have a wood yard, and its carts are loud. The small ones burn a tenth of a load a month: one man with a
  // handcart disturbs nobody. And baths of a town from before the wood send nobody at all.
  if (b.kind === 'largeBaths' && burnsWood(t, b)) return find(['store']);
  if (b.work || b.kind === 'quay') return find(['store']);
  const good =
    b.kind === 'farm' || b.kind === 'farmhouse' ? FARM.good : (FETCHES[b.kind]?.[0] ?? BRINGS[b.kind]);
  if (!good) return undefined;
  for (const kind of keepersOf(good)) {
    const trip = find([kind]);
    if (trip) return trip;
  }
  return undefined;
}

/** Where goods go that somebody gives back: what keeps them for everybody, and the places "from" which they came. */
export const placesToReturn = (t: Town, good: Good, from: Bld[] = []) =>
  t.state.blds.filter(
    (b) => !b.site && (keepersOf(good).includes(b.kind) || (from.includes(b) && !hasOrders(t, b))),
  );
// ---------- goods without a place ----------
/** Goods from a cart or a building that goes away: to stores with room, or else back where they came from. "from" takes them
 * back also when its order is another one by now. */
export function giveBack(
  t: Town,
  good: Good,
  units: number,
  except?: Bld,
  from: Bld[] = [],
  basket: Bld | Walker | undefined = except,
) {
  let left = units;
  for (const place of placesToReturn(t, good, from)) {
    if (place === except) continue;
    const room = from.includes(place) ? roomToReturn(t, place, good) : roomFor(t, place, good);
    const moved = Math.min(left, room);
    if (moved) {
      if (good === 'vegetables' && basket) moveOld(basket, moved, place);
      add(place, good, moved);
    }
    left -= moved;
  }
  return left;
}

/** The player pays with goods from these stores. Gives the way back for Undo: time does not go back, so the same store may be
 * full, or gone. A late Undo brings nothing back, as when somebody takes the work down. */
export function payGoods(t: Town, good: Good, units: number, sources: { store: Bld; units: number }[]) {
  if (!units) return () => {};
  const since = t.state.tick;
  const paid: { id: number; units: number }[] = [];
  let owed = units;
  for (const source of sources) {
    const taken = Math.min(owed, source.units);
    if (!taken) continue;
    add(source.store, good, -taken);
    paid.push({ id: source.store.id, units: taken });
    owed -= taken;
  }
  countUsed(t, good, units);
  return () => {
    if (t.isLate(since)) return;
    let left = units;
    for (const payment of paid) {
      const store = t.bld(payment.id);
      if (!store) continue;
      const returned = Math.min(payment.units, roomToReturn(t, store, good));
      add(store, good, returned);
      left -= returned;
    }
    if (left) left = giveBack(t, good, left);
    countUsed(t, good, left - units);
  };
}

/** Call this before a building goes away. What no store can take stays in it. */
export function emptyBuilding(t: Town, b: Bld) {
  for (const good of ALL_GOODS) if (has(b, good)) b.stock[good] = giveBack(t, good, has(b, good), b);
}
/** What would be lost if this building went away now: its goods and those on its carts, as far as no store has room. */
export function lostWith(t: Town, b: Bld): [good: Good, units: number][] {
  const carts = t.state.walkers.filter((w) => w.bld === b.id && w.job !== 'merchant' && w.job !== 'barge');
  const plan = roomPlan(t, (o) => o !== b && !o.site);
  return ALL_GOODS.map((good): [Good, number] => {
    const loaded = carts.reduce((sum, w) => sum + (w.carry === good ? (w.units ?? 0) : 0), 0);
    // Closed jars cannot travel.
    const closed = good === 'wine' ? (b.press?.jars ?? 0) : 0;
    return [good, plan.take(good, has(b, good) + loaded) + closed];
  }).filter(([, units]) => units > 0);
}
/** What is still in a building that goes away is lost, and it comes back if the player takes that back. */
export function loseStock(t: Town, b: Bld) {
  for (const good of ALL_GOODS) if (has(b, good)) countUsed(t, good, has(b, good));
}
export function findStock(t: Town, b: Bld) {
  for (const good of ALL_GOODS) if (has(b, good)) countUsed(t, good, -has(b, good));
}
