// The merchant from Pisae in the episodes. In free play there are partners instead: see trade.ts. On the first day of each month he comes through the gate with an ox cart. He sells
// grain if the town asks for it, buys pottery from the stores, and pays for it when he is back at the gate.
import { EPISODES } from '../../data/episodes';
import { HUNGRY_TOWN, LOAD } from '../../data/goods';
import { SCHEDULE } from '../../data/year';
import { platesFor } from '../carts';
import { note } from '../coins';
import { add, countMade, countUsed, foodMonths } from '../goods';
import { pathBetween } from '../ground';
import { send, setOff } from '../people';
import { giveBack, nearest, storeWithRoom, withinReach } from '../places';
import { trouble } from '../staff';
import { has, isOpenStore, roomFor } from '../stores';
import { onSale } from '../story';
import type { Town } from '../town';
import type { Bld, Walker } from '../types';
import { lackedByWorks } from '../works';

/** What he buys and sells in this episode. */
export const merchantOf = (t: Town) => EPISODES[t.state.story?.episode ?? 1].start.merchant;

/** Units of grain on his cart, for a town with food for so many months. */
export const grainOnCart = (t: Town, food: number) =>
  (food < HUNGRY_TOWN.months ? HUNGRY_TOWN.loads : merchantOf(t).grainLoads) * LOAD;

/** The first day of the month. */
export function merchantComes(t: Town) {
  const gate = [t.map.gate];
  const food = foodMonths(t);
  const granary = food < t.state.policy.buyBelow ? storeWithRoom(t, gate, 'grain', 1) : undefined;
  if (granary) {
    const units = Math.min(grainOnCart(t, food), roomFor(t, granary.place, 'grain'));
    send(t, 'merchant', granary.place.id, granary.way, { place: granary.place.id, carry: 'grain', units });
    return;
  }
  // He also comes to an empty store: he is an optimist.
  const store = nextStore(t, gate) ?? nearest(t, gate, t.state.blds.filter(isTradeStore));
  if (store)
    send(t, 'merchant', store.place.id, store.way, { place: store.place.id, carry: 'pottery', units: 0 });
}

const isTradeStore = (b: Bld) => b.kind === 'store' && isOpenStore(b);
/** Units that he may still take from all stores together. What a great work waits for stays here. A closed store, or
 * one without a street, helps no work, so its plates do not count. */
function forSale(t: Town) {
  const all = withinReach(t, [t.map.gate], 'pottery');
  const kept = t.state.policy.keepPottery * LOAD;
  return Math.max(0, all - Math.max(kept, forShops(t)) - lackedByWorks(t, 'pottery'));
}
/** Plates that the pottery shops still want for the homes on their rounds. Those homes come before Pisae. */
function forShops(t: Town) {
  const coming = (shop: Bld) =>
    t.state.walkers.reduce((sum, w) => sum + (w.job === 'cart' && w.bld === shop.id ? (w.units ?? 0) : 0), 0);
  return t.state.blds
    .filter((b) => b.kind === 'goods' && !trouble(t, b))
    .reduce((sum, shop) => sum + Math.max(0, platesFor(t, shop) - coming(shop)), 0);
}

function nextStore(t: Town, from: number[]) {
  if (!forSale(t)) return undefined;
  return nearest(
    t,
    from,
    t.state.blds.filter((b) => isTradeStore(b) && has(b, 'pottery')),
  );
}

/** He is at a store, a granary or the gate. True if he leaves the map. */
export function merchantArrives(t: Town, w: Walker): boolean {
  if (w.place === undefined) {
    payAtGate(t, w);
    return true;
  }
  const place = t.bld(w.place);
  if (w.carry === 'grain') {
    if (place) sellGrain(t, place, w.units ?? 0);
    w.carry = 'pottery';
    w.units = 0;
  } else if (place && isTradeStore(place)) {
    const room = merchantOf(t).potteryLoads * LOAD - (w.units ?? 0);
    const units = Math.min(room, has(place, 'pottery'), forSale(t));
    add(place, 'pottery', -units);
    w.units = (w.units ?? 0) + units;
  }
  return !sendMerchantOn(t, w);
}

function sellGrain(t: Town, place: Bld, units: number) {
  const price = merchantOf(t).grainPrice / LOAD;
  const canPay = Math.floor(Math.max(0, t.state.money - t.creditLimit) / price);
  const sold = Math.min(units, roomFor(t, place, 'grain'), canPay);
  add(place, 'grain', sold);
  countMade(t, 'grain', sold);
  t.state.money -= sold * price;
  note(t, 'bought', -sold * price);
}

function payAtGate(t: Town, w: Walker) {
  const units = w.units ?? 0;
  if (!units) return;
  const coins = (units * merchantOf(t).potteryPrice) / LOAD;
  t.state.money += coins;
  note(t, 'sold', coins);
  countUsed(t, 'pottery', units);
  onSale(t, units);
  t.news.push({ what: 'coin', id: w.bld });
}

/** To the next store with pottery while there is room on the cart, else home. If no street leads there, he leaves
 * his plates behind: then this is false. */
export function sendMerchantOn(t: Town, w: Walker): boolean {
  const here = [w.path[w.i]];
  const isFull = (w.units ?? 0) >= merchantOf(t).potteryLoads * LOAD;
  const next = isFull ? undefined : nextStore(t, here);
  const way = next?.way ?? pathBetween(t, here, [t.map.gate]);
  if (!way) {
    leavePlates(t, w);
    return false;
  }
  setOff(w, way, SCHEDULE.loading);
  w.place = next?.place.id;
  if (next) w.bld = next.place.id;
  return true;
}

function leavePlates(t: Town, w: Walker) {
  const units = w.units ?? 0;
  countUsed(t, 'pottery', giveBack(t, 'pottery', units));
  w.units = 0;
}

/** The street or the store that he was walking to is gone. False if he cannot go on. */
export function helpMerchant(t: Town, w: Walker): boolean {
  if (w.carry === 'grain') {
    w.carry = 'pottery';
    w.units = 0;
  }
  if (t.state.roads[w.path[w.i]]) return sendMerchantOn(t, w);
  leavePlates(t, w);
  return false;
}
