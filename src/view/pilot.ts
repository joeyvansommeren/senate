// The pilot: he finds the line on which a whole hull stays over free water, and where her bow looks on each part of it. The rules only know
// tiles. A hull is longer than one, and the pictures show her from four sides only, so in a bend she needs room in two directions at once.

import { PORT } from '../data/posts';
import { DEEP } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import { breakwaterOf } from '../sim/offshore';
import { closedWater, onMapOf, shoreSide } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { type Point, SIDES } from './camera';
import { allOver, hitsPier } from './underDeck';

/** Half the length and half the width at the water. */
export type Hull = readonly [long: number, wide: number];
/** All is looked at so many times on each tile. */
export const PARTS = 8;

export interface Course {
  /** From the quay, or from the nearest end to it, out to the far end. */
  points: Point[];
  /** Tiles before and after a corner in which she turns. */
  wide: number;
  /** For each part of the way the side of the map to which her bow looks when she sails out, as in SIDES. */
  fore: number[];
  /** The same when she leaves her berth: first backwards, because she came in with her bow ahead. */
  leave: number[];
}

// ---------- what is in the way ----------
const blocked = new WeakMap<Bld[], { closed: ReadonlySet<number>; tiles: ReadonlySet<number> }>();
/** Tiles of water in which something stands: piers, the feet of a port, its breakwater, weirs and beds. */
function builtInWater(t: Town): ReadonlySet<number> {
  const ports = t.listOf('port', ['port']);
  const closed = closedWater(t);
  const old = blocked.get(ports);
  // A breakwater comes while the port stands there already.
  const walls = ports.filter((b) => hasWall(b));
  if (old?.closed === closed && !walls.length) return old.tiles;
  const tiles = new Set(closed);
  for (const b of walls) for (const tile of wallTiles(t, b)) tiles.add(tile);
  if (!walls.length) blocked.set(ports, { closed, tiles });
  return tiles;
}
export const hasWall = ({ work }: Bld) =>
  (work?.done ?? 0) >= PORT.wall || (work?.done === PORT.office && !!work.running);
function wallTiles(t: Town, b: Bld): number[] {
  const side = shoreSide(t, b);
  if (side === undefined) return [];
  return breakwaterOf(t, b).flatMap(([x, y]) =>
    [-0.5, 0.5].flatMap((dy) =>
      [-0.5, 0.5].flatMap((dx) => {
        const [a, c] = onMapOf(b, side, [x + dx, y + dy]).map(Math.floor);
        return inside(t, a, c) ? [tileAt(t, a, c)] : [];
      }),
    ),
  );
}
/** Bow and stern reach so far over the water. A low bank lies below them, but the pier of a bridge does not. */
const BOW = 0.1;
/** Is the whole hull over free water here? Beyond the edge of the map nothing is in the way. */
export function freeWater(t: Town, hull: Hull) {
  const built = builtInWater(t);
  const { size, terrain } = t.map;
  const [long, wide] = hull;
  const hasDecks = allOver(t).length > 0;
  return (x: number, y: number, alongX: boolean): boolean => {
    const [dx, dy] = alongX ? [long, wide] : [wide, long];
    const [left, right] = [Math.max(0, Math.floor(x - dx)), Math.min(size - 1, Math.floor(x + dx))];
    const [top, low] = [Math.max(0, Math.floor(y - dy)), Math.min(size - 1, Math.floor(y + dy))];
    for (let b = top; b <= low; b++)
      for (let a = left; a <= right; a++) {
        const tile = b * size + a;
        if (!DEEP.includes(terrain[tile]) || built.has(tile)) return false;
      }
    return !hasDecks || !hitsPier(t, x, y, alongX, long + BOW, wide);
  };
}

// ---------- the line ----------
/** The middle of the way around this moment. At both ends it is exactly the first or the last point. */
export function smooth(points: Point[], at: number, wide: number): Point {
  const last = points.length - 1;
  const reach = Math.min(wide, at, last - at);
  const point = (n: number): Point => {
    const i = Math.min(last, Math.max(0, Math.floor(n)));
    const next = points[Math.min(last, i + 1)];
    const part = n - i;
    return [points[i][0] + (next[0] - points[i][0]) * part, points[i][1] + (next[1] - points[i][1]) * part];
  };
  if (reach <= 0) return point(at);
  const sum: Point = [0, 0];
  const parts = 8;
  for (let k = 0; k <= parts; k++) {
    const [x, y] = point(at - reach + (2 * reach * k) / parts);
    const weight = k === 0 || k === parts ? 0.5 : 1;
    sum[0] += (x * weight) / parts;
    sum[1] += (y * weight) / parts;
  }
  return sum;
}

/** So far from the middle of the stream he may go, to each side. The second list is for narrow water. */
const ASIDE = [
  [0, -0.4, 0.4],
  [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9],
];
/** For the worst bends, where two tiles of water are just as wide as she is long: every quarter of a tile of the map. */
const QUARTERS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => n / 4);
type Spots = (middle: Point) => Point[];
const SPOTS: Spots[] = [
  ...ASIDE.map(
    (aside): Spots =>
      ([x, y]) =>
        aside.flatMap((dx) => aside.map((dy): Point => [x + dx, y + dy])),
  ),
  ([x, y]) => {
    const [a, b] = [Math.round(x * 4) / 4, Math.round(y * 4) / 4];
    return QUARTERS.flatMap((dx) => QUARTERS.map((dy): Point => [a + dx, b + dy]));
  },
];
/** What he does not like, in tiles of detour: to leave the middle, to sway, to go sideways, and to turn. */
const COSTS = { aside: 0.5, sways: 0.6, sideways: 1, turns: 1.6 };
const CORNERS = [1.6, 1, 0.5, 0.25, 0];
const SPARE = 0.04;
/** So many times on each tile he looks if she is free. */
const LOOKS = 16;

interface State {
  at: Point;
  alongX: boolean;
  aside: number;
}
/** How closely he looks, from a quick look to every quarter of a tile. */
export const CARES = SPOTS.map((_, care) => care);
/** The cheapest line near these points, or the number of the point where he is stuck. With "lies" she begins at a berth and looks along it. */
export function steer(
  t: Town,
  middle: Point[],
  hull: Hull,
  care: number,
  lies?: { at: Point; alongX: boolean },
): Course | number {
  // He looks only so many times on each tile, so he keeps a hand of water free between two looks.
  const isFree = freeWater(t, [hull[0] + SPARE, hull[1] + SPARE]);
  if (lies && !isFree(...lies.at, lies.alongX)) return 0;
  const isOnMap = ([x, y]: Point) => inside(t, Math.floor(x), Math.floor(y));
  const line = cheapest(middle, SPOTS[care], isFree, isOnMap, lies);
  if (typeof line === 'number') return line;
  const points = line.map(({ at }) => at);
  // The side of a step is that of the state at its end, so a turn happens on a point.
  const axes = line.slice(1).map(({ alongX }) => alongX);
  const wide = CORNERS.find((one) => isWholeWay(points, axes, one, isFree));
  return wide === undefined ? 0 : { points, wide, ...bowsOn(points, axes, wide, isFree) };
}
function cheapest(
  middle: Point[],
  spots: Spots,
  isFree: ReturnType<typeof freeWater>,
  isOnMap: (at: Point) => boolean,
  lies?: { at: Point; alongX: boolean },
): State[] | number {
  const statesAt = (i: number): State[] => {
    if (!i && lies) return [{ ...lies, aside: 0 }];
    const [x, y] = middle[i];
    return spots([x, y]).flatMap((at) =>
      [true, false]
        .filter((alongX) => isOnMap(at) && isFree(...at, alongX))
        .map((alongX) => ({ at, alongX, aside: Math.hypot(at[0] - x, at[1] - y) })),
    );
  };
  let now = statesAt(0).map((state) => ({
    state,
    cost: state.aside * COSTS.aside,
    before: undefined as Step | undefined,
  }));
  for (let i = 1; i < middle.length; i++) {
    // The cheapest first: what costs more than a line that is found needs no look.
    now.sort((a, b) => a.cost - b.cost);
    const next: Step[] = [];
    for (const state of statesAt(i)) {
      let best: Step | undefined;
      for (const one of now) {
        if (best && one.cost >= best.cost) break;
        const cost = one.cost + costOf(one.state, state, middle[i - 1], middle[i]);
        if (best && cost >= best.cost) continue;
        // She turns on the point where the step begins.
        if (one.state.alongX !== state.alongX && !isFree(...one.state.at, state.alongX)) continue;
        if (isFreeStep(one.state.at, state, isFree)) best = { state, cost, before: one };
      }
      if (best) next.push(best);
    }
    if (!next.length) return i;
    now = next;
  }
  let best: Step | undefined = now.reduce((a, b) => (b.cost < a.cost ? b : a));
  const line: State[] = [];
  while (best) {
    line.push(best.state);
    best = best.before;
  }
  return line.reverse();
}
interface Step {
  state: State;
  cost: number;
  before: Step | undefined;
}
function costOf(from: State, to: State, before: Point, now: Point): number {
  const [dx, dy] = [to.at[0] - from.at[0], to.at[1] - from.at[1]];
  const sway = Math.abs(dx - (now[0] - before[0])) + Math.abs(dy - (now[1] - before[1]));
  const sideways = to.alongX ? Math.abs(dy) : Math.abs(dx);
  return (
    to.aside * COSTS.aside +
    sway * COSTS.sways +
    sideways * COSTS.sideways +
    (from.alongX === to.alongX ? 0 : COSTS.turns)
  );
}
function isFreeStep(from: Point, { at: to, alongX }: State, isFree: ReturnType<typeof freeWater>) {
  for (let k = 1; k <= LOOKS; k++) {
    const part = k / LOOKS;
    if (!isFree(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part, alongX)) return false;
  }
  return true;
}
/** The step to which a part of the way belongs. */
const stepOf = (k: number, steps: number) => Math.min(steps - 1, Math.floor(k / PARTS));
function isWholeWay(points: Point[], axes: boolean[], wide: number, isFree: ReturnType<typeof freeWater>) {
  for (let k = 0; k <= axes.length * LOOKS; k++) {
    const at = smooth(points, k / LOOKS, wide);
    const step = Math.min(axes.length - 1, Math.floor(k / LOOKS));
    if (!isFree(...at, axes[step])) return false;
    // Where she turns both sides of her need room.
    if (step && k === step * LOOKS && axes[step] !== axes[step - 1] && !isFree(...at, axes[step - 1]))
      return false;
  }
  return true;
}

// ---------- the bow ----------
const sideOf = (alongX: boolean, sign: number) =>
  SIDES.findIndex(([x, y]) => (alongX ? x === sign : y === sign));
/** She leaves backwards for at least so many parts, and then lies across for so many before she turns her bow ahead. */
const BACKWARDS = PARTS;
const ACROSS = PARTS - 1;
/** Farther than this nobody rows backwards. */
const TOO_FAR = 5 * PARTS;
function bowsOn(points: Point[], axes: boolean[], wide: number, isFree: ReturnType<typeof freeWater>) {
  const all = axes.length * PARTS;
  const at = Array.from({ length: all + 1 }, (_, k) => smooth(points, k / PARTS, wide));
  const axisAt = (k: number) => axes[stepOf(k, axes.length)];
  const fore: number[] = new Array(all + 1).fill(-1);
  for (let from = 0; from <= all; ) {
    let to = from;
    while (to < all && axisAt(to + 1) === axisAt(from)) to++;
    const axis = axisAt(from) ? 0 : 1;
    const far = at[Math.min(all, to + 1)][axis] - at[from][axis];
    // Who only slides aside keeps her bow.
    const sign = Math.sign(far) || 1;
    fore.fill(sideOf(axisAt(from), sign), from, to + 1);
    from = to + 1;
  }
  const leave = [...fore];
  const ahead = fore[0];
  const astern = (ahead + 2) % 4;
  let turn = fore.findIndex((bow) => bow !== ahead);
  if (turn < 0 || turn > TOO_FAR) {
    const isAcross = (k: number) => {
      for (let n = k; n <= k + ACROSS + 1; n++) if (n > all || !isFree(...at[n], !axisAt(n))) return false;
      return true;
    };
    turn = -1;
    for (let k = BACKWARDS; k <= TOO_FAR && turn < 0; k++) if (isAcross(k)) turn = k;
    if (turn >= 0) for (let n = turn; n <= turn + ACROSS; n++) leave[n] = (ahead + 1) % 4;
    else turn = Math.min(all, BACKWARDS);
  }
  for (let k = 0; k < turn; k++) leave[k] = astern;
  return { fore, leave };
}
