// One picking lasts for its own month and the next. Only the older part of a basket needs a mark.
// The mark travels with the vegetables, even when a cart turns back or the owner pulls a store down.
import { countUsed } from './goods';
import { countMonths } from './meals';
import { forgetPromises } from './promises';
import type { Town } from './town';
import type { Bld, Walker } from './types';

type Basket = Bld | Walker;
function mark(basket: Basket, old: number) {
  if (old) basket.oldVegetables = old;
  else delete basket.oldVegetables;
}

/** Take the oldest first. An absent destination is the cooking pot. */
export function moveOld(from: Basket, units: number, to?: Basket) {
  if (!from.oldVegetables) return;
  const old = Math.min(from.oldVegetables, units);
  mark(from, from.oldVegetables - old);
  if (to) mark(to, (to.oldVegetables ?? 0) + old);
}

/** Also for a building restored after time has passed. A sale at a door has already entered the books. */
export function ageBasket(b: Bld, elapsed: number) {
  const home = b.kind === 'plot';
  const basket = home ? b.pantry : b.stock;
  if (!elapsed || !basket?.vegetables) return 0;
  const lost = elapsed > 1 ? basket.vegetables : (b.oldVegetables ?? 0);
  basket.vegetables -= lost;
  mark(b, basket.vegetables);
  if (home && lost && b.got.food > 0) countMonths(b);
  return home ? 0 : lost;
}

export function ageVegetables(t: Town) {
  let lost = 0;
  for (const b of t.state.blds) lost += ageBasket(b, 1);
  // An empty cart can no longer claim spoiled goods. Share what remains in the order the carts left.
  const unclaimed = new Map<number, number>();
  for (const w of t.state.walkers) {
    // Also the sack of a farmer on his way to the granary.
    if ((w.job !== 'cart' && w.job !== 'hand') || w.carry !== 'vegetables') continue;
    if (w.units) {
      lost += w.oldVegetables ?? 0;
      w.units -= w.oldVegetables ?? 0;
      mark(w, w.units);
      // An empty delivery must not pick up a new load at the other end.
      if (!w.units) w.wanted = 0;
    } else if (w.place !== undefined && w.wanted) {
      const left = unclaimed.get(w.place) ?? t.bld(w.place)?.stock.vegetables ?? 0;
      w.wanted = Math.min(left, w.wanted);
      unclaimed.set(w.place, left - w.wanted);
    }
  }
  forgetPromises(t);
  if (lost) countUsed(t, 'vegetables', lost);
}
