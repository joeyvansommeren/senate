// Who carries: a cart, or a man when the load is small. Only the picture and the words ask this. For the rules both are a
// cart: the same way, the same time, the same goods and the same busy street. So nothing about it is saved.
import { CARRIERS, PORTER_UNITS, SMALL_SENDERS } from '../data/porters';
import type { Town } from './town';
import type { Walker } from './types';

/** A cart sets out for so many units. On the way home it is empty, and nothing else says what it was. */
export function setOutFor(t: Town, cart: Walker, units: number) {
  // Those that are home are not asked about again.
  if (t.loads.size > 2 * t.state.walkers.length + 50) {
    const there = new Set(t.state.walkers.map(({ id }) => id));
    for (const id of t.loads.keys()) if (!there.has(id)) t.loads.delete(id);
  }
  t.loads.set(cart.id, units);
}
/** The same for a cart on the road in a town that was just opened. Ask before it unloads. */
export function knowLoad(t: Town, cart: Walker) {
  const units = Math.max(cart.units ?? 0, cart.wanted ?? 0);
  if (units && !t.loads.has(cart.id)) t.loads.set(cart.id, units);
}
/** Is this trip a man? In a town that was just opened, one who is empty on his way home stays a cart. */
export function isPorter(t: Town, w: Walker): boolean {
  if (!t.rules.porters || w.job !== 'cart' || !w.carry || !CARRIERS[w.carry]) return false;
  const units = t.loads.get(w.id) ?? Math.max(w.units ?? 0, w.wanted ?? 0);
  return units > 0 && units <= PORTER_UNITS;
}
/** It has wheels. */
export const hasWheels = (t: Town, w: Walker) =>
  w.job === 'merchant' || (w.job === 'cart' && !isPorter(t, w));
/** The busy streets with wheels on them. On the others only men go. */
export function wheelStreets(t: Town): Uint8Array {
  const wheels = t.busy.slice();
  if (!t.rules.porters) return wheels;
  const sendsMen = (id: number) => SMALL_SENDERS.includes(t.bld(id)!.kind);
  for (const [id, way] of t.carts) if (sendsMen(id)) for (const tile of way) wheels[tile] = 0;
  for (const [id, way] of t.carts) if (!sendsMen(id)) for (const tile of way) wheels[tile] = t.busy[tile];
  return wheels;
}
