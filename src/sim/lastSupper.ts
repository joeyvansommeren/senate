import { BUILDINGS } from '../data/buildings';
import { MONTH } from '../data/year';
import { doorShop } from './doorShop';
import { foodRoad } from './foodRoad';
import { doorsOf, tilesBetween } from './ground';
import { onSale, sellsFood } from './market';
import { FOODS } from './meals';
import { mealWatch } from './mealWatch';
import { has, isOpenStore } from './stores';
import type { Town } from './town';
import type { Bld, Good, Walker } from './types';

type Stop =
  | { at: 'round' | 'closed' | 'empty' }
  | { at: 'seller'; left: number }
  | { at: 'shop'; units: number }
  | { at: 'road'; tiles: number; short: number }
  | { at: 'sale'; good: Good; units: number; order: boolean }
  | { at: 'cart'; good: Good; reserved: number; carried: number; store?: Bld['kind'] };

export type MissedSupper = { tick: number; portions: number; floors: number; stop: Stop };
const last = new WeakMap<Bld, MissedSupper>();
const visits = new WeakMap<Bld, { shop: number; tick: number; left: number }>();
const orders = new WeakMap<Walker, { store: Bld['kind']; units: number }>();

/** One scheduled supper, even if a seller arrives late and feeds the family that night. */
export function lastSupper(t: Town, home: Bld) {
  const note = last.get(home);
  if (note && home.live && home.hungry >= 0 && t.state.tick - note.tick < MONTH) return note;
}

export function watchSuppers(t: Town) {
  if (!t.rules.meals || !t.state.freePlay || t.state.freePlay.scenario) return;
  mealWatch.set(t, {
    missed(home, portions) {
      // The family can still eat from its bags. The count changes later in the month.
      if (home.hungry < 0) return;
      last.set(home, { tick: t.state.tick, portions, floors: home.floors, stop: stoppedAt(t, home) });
    },
    visited(home, shop, left) {
      if (!sellsFood(shop)) return;
      if (left < home.floors) visits.set(home, { shop: shop.id, tick: t.state.tick, left });
      else visits.delete(home);
    },
    reserved(cart, store, units) {
      if (cart.carry && FOODS.includes(cart.carry)) orders.set(cart, { store: store.kind, units });
    },
  });
}

function stoppedAt(t: Town, home: Bld): Stop {
  const seller = doorShop(t, home);
  if (!seller) return { at: 'round' };
  const { shop, units } = seller;
  const visit = visits.get(home);
  if (visit?.shop === shop.id && t.state.tick - visit.tick < MONTH) return { at: 'seller', left: visit.left };
  if (shop.site || shop.paused || !shop.staffed) return { at: 'closed' };
  if (units) return { at: 'shop', units };

  // A hawker's picture is not a load. Use one real fetch and freeze both numbers before it gets back.
  const cart = t.state.walkers.find(
    (w) =>
      w.job === 'cart' &&
      w.bld === shop.id &&
      w.carry &&
      FOODS.includes(w.carry) &&
      w.wanted &&
      !(w.units && w.place !== undefined) &&
      onSale(shop, w.carry),
  );
  if (cart) {
    const order = orders.get(cart);
    return {
      at: 'cart',
      good: cart.carry!,
      reserved: order?.units ?? cart.wanted!,
      carried: cart.units ?? 0,
      store: order?.store ?? t.bld(cart.place)?.kind,
    };
  }
  const trip = foodRoad(t, shop);
  if (!trip || trip.short) {
    const sale = reservedForSale(t, shop);
    if (sale) return sale;
    if (trip) return { at: 'road', tiles: trip.tiles, short: trip.short };
  }
  return { at: 'empty' };
}

/** A trade setting alone proves nothing. Look for an actual collection within the shop's reach. */
function reservedForSale(t: Town, shop: Bld): Stop | undefined {
  if (!t.rules.promises || shop.kind !== 'food') return;
  for (const w of t.state.walkers) {
    for (const stop of w.trip?.stops ?? []) {
      if (stop.way !== 'out' || !FOODS.includes(stop.good)) continue;
      const store = t.bld(stop.place);
      if (!store || !isOpenStore(store) || has(store, stop.good) < stop.units) continue;
      if (tilesBetween(t, doorsOf(t, shop), doorsOf(t, store), true) > BUILDINGS.food.fetch!) continue;
      return { at: 'sale', good: stop.good, units: stop.units, order: !!stop.forOrder };
    }
  }
}
