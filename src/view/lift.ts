// The crane of a stone yard lifts the great block from the ox cart and lays it on the rollers. The rules give the time
// (UNLOADING in sim/pit.ts), and this file gives the picture of each moment: the arm, the block on its rope and the cart below it.
// The numbers are those of hewblock() and hewlift() in art/hewing.py.
import { xyOf } from '../sim/ground';
import { isAtCrane, UNLOADING } from '../sim/pit';
import type { Town } from '../sim/town';
import type { Bld, Walker } from '../sim/types';
import type { Point } from './camera';
import type { Post } from './day';
import { ARM_FRAMES, tipOf } from './quarry';

/** What "left" of the ox says while the crane works. */
const UNLOADS = 3;
/** Parts of that time: the cart rolls below the arm, they tie the block, it goes up, round, and down until 1. */
const [ROLLED, TIED, UP, ROUND] = [0.17, 0.28, 0.46, 0.78];
/** The middle of the block on its rollers, and the height of its lower side there, on the cart, and on its way, in tiles. */
const REST: Post = [0.05, -0.41];
const [LOW, ON_CART, HIGH] = [0.128, 0.393, 0.68];
/** The arm: its last picture stands over the front edge. In this one it stands over the rollers. */
const OVER_ROLLERS = 3;
/** The cart stands so far before the middle of the yard, and its load so far behind the point where it stands on the map. */
const CART_Y = -1.85;
const LOAD_BEHIND = 0.694;
/** Pixels of one tile of height. */
const TALL = 49;
/** Tiles of rope above the block, by the pictures of hewlift, and the end of the arm. */
const ROPES = [0.16, 0.28, 0.4, 0.52, 0.68];
const ARM_END = 0.83;

const partOf = (w: Walker, part = 0) => Math.min(1, Math.max(0, 1 - (w.wait - part) / UNLOADING));
const between = (from: number, to: number, now: number) =>
  Math.min(1, Math.max(0, (now - from) / (to - from)));
const soft = (n: number) => n * n * (3 - 2 * n);

/** The cart that waits at this yard, if its arm can reach it: only at the front, which looks to the south of the map. */
export function cartAtYard(t: Town, w: Walker): Bld | undefined {
  // Also in the last tick, when nothing is left to wait for: the rules put the block on the rollers only after it.
  if (w.job !== 'ox' || w.left !== UNLOADS) return undefined;
  const b = t.bld(w.bld);
  if (!b) return undefined;
  return isAtCrane(t, b, w.path[w.path.length - 1]) ? b : undefined;
}
export const oxAtYard = (t: Town, b: Bld) => t.state.walkers.find((w) => w.bld === b.id && cartAtYard(t, w));

/** The picture of the arm, 0 to 7. */
export function armOf(w: Walker) {
  const now = partOf(w);
  const last = ARM_FRAMES - 1;
  if (now < TIED) return Math.round(last * soft(between(0, TIED, now)));
  return Math.round(last - (last - OVER_ROLLERS) * soft(between(UP, ROUND, now)));
}
/** The block hangs on its rope, and no more on the cart. */
export const isLifted = (t: Town, w: Walker) => !!cartAtYard(t, w) && partOf(w) >= TIED;

/** The block on its rope: its picture, and where it hangs, measured from its place on the rollers. "up" is in pixels. */
export function hangingBlock(w: Walker): { frame: number; off: Post; up: number } {
  const now = partOf(w);
  const front = tipOf(ARM_FRAMES - 1);
  const end = tipOf(armOf(w));
  const [rises, sinks] = [soft(between(TIED, UP, now)), soft(between(ROUND, 1, now))];
  const at: Post =
    now < UP
      ? [front[0], CART_Y + (front[1] - CART_Y) * rises]
      : [end[0] + (REST[0] - end[0]) * sinks, end[1] + (REST[1] - end[1]) * sinks];
  const high = now < UP ? ON_CART + (HIGH - ON_CART) * rises : HIGH + (LOW - HIGH) * sinks;
  const rope = ROPES.filter((long) => long <= ARM_END - high).length;
  return { frame: Math.max(1, rope), off: [at[0] - REST[0], at[1] - REST[1]], up: (high - LOW) * TALL };
}

/** Where the cart goes on from its street: its load must stand below the arm. "x" and "y" are that place on the street. */
export function cartBelowArm(t: Town, w: Walker, x: number, y: number, part: number) {
  const b = cartAtYard(t, w);
  if (!b) return undefined;
  const [last, before] = [w.path[w.path.length - 1], w.path[w.path.length - 2] ?? w.path[w.path.length - 1]];
  const sign = Math.sign(xyOf(t, last)[0] - xyOf(t, before)[0]) || 1;
  const goal: Point = [b.x + 1.5 + tipOf(ARM_FRAMES - 1)[0] + sign * LOAD_BEHIND, b.y + 1.5 - CART_Y];
  const done = between(0, ROLLED, partOf(w, part));
  const off: Point = [(goal[0] - x) * done, (goal[1] - y) * done];
  const looks: Point = [sign, 0];
  return { off, looks, way: done < 1 ? Math.max(0.01, Math.hypot(...off)) : 0 };
}
/** The empty cart goes when its block lies in the yard. */
export const cartFades = (t: Town, w: Walker) => (cartAtYard(t, w) ? 1 - between(0.88, 1, partOf(w)) : 1);
