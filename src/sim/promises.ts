// What carts have promised. A cart that leaves for some goods, or with some goods, takes them or the room for them from
// that moment on, so that two carts never go for the same load.
// Nobody writes a promise down: it follows from the carts on the road. So it is gone as soon as a trip ends, for any
// reason, and a saved town needs no word about it.
import type { Town } from './town';
import type { Good, Stock, Walker } from './types';

export interface Promises {
  /** The id of a building -> units that are on their way to it, or that its own carts will bring. */
  coming: Map<number, Stock>;
  /** The id of a building -> units that carts will take from it. */
  going: Map<number, Stock>;
}

/** All promises, counted from the walkers. */
export function countPromises(walkers: Walker[]): Promises {
  const promises: Promises = { coming: new Map(), going: new Map() };
  const note = (list: Map<number, Stock>, id: number, good: Good, units: number) => {
    const stock = list.get(id) ?? {};
    stock[good] = (stock[good] ?? 0) + units;
    list.set(id, stock);
  };
  const { coming, going } = promises;
  for (const { job, bld, place, carry, units = 0, wanted = 0, trip } of walkers) {
    for (const stop of trip?.stops ?? [])
      note(stop.way === 'in' ? coming : going, stop.place, stop.good, stop.units);
    if (!carry || (job !== 'cart' && job !== 'hand')) continue;
    if (units) note(coming, place ?? bld, carry, units);
    else if (place !== undefined && wanted) {
      note(going, place, carry, wanted);
      note(coming, bld, carry, wanted);
    }
  }
  return promises;
}

/** The town keeps them until a walker with goods leaves, loads or arrives. */
const promisesOf = (t: Town) => {
  t.promises ??= countPromises(t.state.walkers);
  return t.promises;
};
/** Call this when the goods or the goal of a walker change. */
export const forgetPromises = (t: Town) => {
  t.promises = null;
};

export const comingTo = (t: Town, id: number, good: Good) =>
  t.rules.promises ? (promisesOf(t).coming.get(id)?.[good] ?? 0) : 0;
export const goingFrom = (t: Town, id: number, good: Good) =>
  t.rules.promises ? (promisesOf(t).going.get(id)?.[good] ?? 0) : 0;
/** All goods together. */
export const allComingTo = (t: Town, id: number) =>
  t.rules.promises
    ? Object.values(promisesOf(t).coming.get(id) ?? {}).reduce((sum, units) => sum + units, 0)
    : 0;
