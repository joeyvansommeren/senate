// A tree is felled, in a town that cuts its stone from the land: it goes over, lies, loses its boughs, and an ox drags the trunk
// home. The rules know how far the work is (treeAtWork in sim/trees.ts). This file says where the man, his ox and the tree are.
// Older towns keep the stump and the man with a log on his shoulder.
import { ON_FOOT, TREES } from '../data/land';
import { TILE_TICKS } from '../data/year';
import { tileAt, xyOf } from '../sim/ground';
import { hasPits, isPit } from '../sim/pitLand';
import type { Town } from '../sim/town';
import { isGrown, treeAtWork } from '../sim/trees';
import type { Walker } from '../sim/types';
import type { Point } from './camera';

/** From this part of the felling on this file draws the tree itself, so that the stump is there before the tree goes over. */
const TAKES_OVER = 0.8;
/** Trees that somebody fells, and that the scenery shows as fallen already. */
const lying = new WeakMap<Town, { tick: number; tiles: ReadonlySet<number> }>();
export function lyingTrees(t: Town): ReadonlySet<number> {
  let now = lying.get(t);
  if (now?.tick !== t.state.tick) {
    const tiles = !hasPits(t)
      ? []
      : t.state.walkers.flatMap((w) => {
          const work = treeAtWork(w);
          return work && (work.does !== 'fells' || work.part > TAKES_OVER) ? [work.tree] : [];
        });
    now = { tick: t.state.tick, tiles: new Set(tiles) };
    lying.set(t, now);
  }
  return now.tiles;
}

const WAYS: Point[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** Where a tree falls. "side" 0 to 3 is to the east, south, west or north of the map. It is also the side of the picture while
 * the map is not turned, see README.md of art/. */
interface Falls {
  side: number;
  way: Point;
  /** He works on this side of the trunk: 1 or -1, see "lateral". */
  aside: number;
  /** It falls to where he came from, so his ox has to step aside. */
  isToOx: boolean;
}
const chosen = new WeakMap<Walker, { tree: number; falls: Falls }>();
/** A woodman lets a tree fall where it is easy to work and to drag away: to the open side, and not into the wood. He keeps to
 * what he has chosen. */
export function fallsTo(t: Town, w: Walker): Falls {
  const old = chosen.get(w);
  if (old?.tree === w.place) return old!.falls;
  const [x, y] = xyOf(t, w.place!);
  const [a, b] = xyOf(t, w.path[w.path.length - 1]);
  const from: Point = [Math.sign(a - x), Math.sign(b - y)];
  const costs = WAYS.map((way) => {
    const isToOx = way[0] === from[0] && way[1] === from[1];
    const room = isToOx
      ? OX_COMES + troubleAt(t, a - way[1] * oxSide(t, w, way), b + way[0] * oxSide(t, w, way))
      : 0;
    const [side1, side2] = [
      troubleAt(t, x + way[0] - way[1], y + way[1] + way[0]),
      troubleAt(t, x + way[0] + way[1], y + way[1] - way[0]),
    ];
    // Trees beside it hide it.
    const hidden = Math.min(side1, HIDDEN) + Math.min(side2, HIDDEN);
    return (
      troubleAt(t, x + way[0], y + way[1]) + troubleAt(t, x + way[0] * 2, y + way[1] * 2) / 2 + hidden + room
    );
  });
  const side = costs.indexOf(Math.min(...costs));
  const way = WAYS[side];
  const falls = { side, way, aside: -oxSide(t, w, way), isToOx: way[0] === from[0] && way[1] === from[1] };
  chosen.set(w, { tree: w.place!, falls });
  return falls;
}
/** People keep right. He works on the side of the trunk on which he came, and his ox waits on the other: that side, 1 or -1. */
function oxSide(t: Town, w: Walker, way: Point) {
  const [x, y] = xyOf(t, w.place!);
  const [a, b] = xyOf(t, w.path[w.path.length - 1]);
  const [dx, dy] = [a - x, b - y];
  // Across the trunk he came from one side. Along it, his lane decides.
  const across = dy * way[0] - dx * way[1];
  return across ? -Math.sign(across) : dx * way[0] + dy * way[1] > 0 ? 1 : -1;
}
/** How bad it is when a tree falls on this tile. */
const [OX_COMES, HIDDEN, ON_TREE, ON_STREET, ON_STEP, NEVER] = [1.5, 1, 4, 6, 12, 40];
function troubleAt(t: Town, x: number, y: number) {
  const { size, terrain, height } = t.map;
  if (x < 0 || y < 0 || x >= size || y >= size) return NEVER;
  const tile = tileAt(t, x, y);
  if (t.buildingAt[tile] || !ON_FOOT.includes(terrain[tile]) || isPit(t, tile)) return NEVER;
  const step = isBesideStep(t, x, y, height[tile]) ? ON_STEP : 0;
  return step + (isGrown(t, tile) ? ON_TREE : t.state.roads[tile] ? ON_STREET : 0);
}
const isBesideStep = (t: Town, x: number, y: number, high: number) =>
  WAYS.some(([dx, dy]) => {
    const [a, b] = [x + dx, y + dy];
    return a >= 0 && b >= 0 && a < t.map.size && b < t.map.size && t.map.height[tileAt(t, a, b)] !== high;
  });

export interface Fallen {
  /** The number in the name of the picture: 1 stands, 2 to 5 go over, 6 lies, 7 has lost most boughs, 8 is ready. */
  frame: number;
  side: number;
  way: Point;
  tile: number;
}
/** It begins slowly and lands hard. */
const GOES_OVER = [0.34, 0.6, 0.8, 0.92];
/** Boughs come off while he works. */
const TRIMMED = [0.36, 0.72];
export function fallenTree(t: Town, w: Walker): Fallen | undefined {
  const work = hasPits(t) ? treeAtWork(w) : undefined;
  if (!work || (work.does === 'fells' && work.part <= TAKES_OVER)) return undefined;
  const steps = (limits: number[]) => limits.filter((from) => work.part >= from).length;
  const frame = work.does === 'fells' ? 1 : work.does === 'falls' ? 2 + steps(GOES_OVER) : 6 + steps(TRIMMED);
  const { side, way } = fallsTo(t, w);
  return { frame, side, way, tile: work.tree };
}

// ---------- the man ----------
/** Tiles from the trunk while he fells it, and beside it while he trims it. */
const TO_TRUNK = 0.32;
const BESIDE = 0.44;
/** Along the trunk: where he begins to trim, and where he ends. */
const TRIMS = [1.18, 0.72];
/** Ticks for a tile: he walks over rough ground. */
const PACE = TILE_TICKS * 1.4;
export interface AtWork {
  /** Tiles from the place where the street leaves him. */
  off: Point;
  looks: Point;
  /** Tiles that he has walked, 0 = he stands. */
  way: number;
  /** He uses his axe. */
  isChopping: boolean;
}
/** Where he is while the rules let him wait on the tile before his tree. "x" and "y" are that place on the street. */
export function manAtTree(t: Town, w: Walker, x: number, y: number): AtWork | undefined {
  const work = hasPits(t) ? treeAtWork(w) : undefined;
  if (!work) return undefined;
  const [treeX, treeY] = xyOf(t, work.tree);
  const { way, aside, isToOx } = fallsTo(t, w);
  /** From the trunk: so far along the way in which it falls, and so far to the side. */
  const at = (along: number, by: number): Point => [
    treeX + 0.5 + way[0] * along - way[1] * by * aside - x,
    treeY + 0.5 + way[1] * along + way[0] * by * aside - y,
  ];
  const near = at(-TO_TRUNK, 0);
  const [far, back] = TRIMS.map((along) => at(along, BESIDE));
  const since = TREES.chopping + (work.does === 'trims' ? TREES.trimming : 0) - w.wait;
  const across: Point = [way[1] * aside, -way[0] * aside];
  // To the far side of a tree that falls to where he came from.
  const round = isToOx ? [at(0, BESIDE)] : [];
  // Each way with the moment at which he leaves, and what he looks at when he is there.
  const steps: { from: number; goes: Point[]; looks: Point }[] = [
    { from: 0, goes: [[0, 0], ...round, near], looks: way },
    { from: TREES.chopping + 14, goes: [near, at(-0.1, BESIDE), far], looks: across },
    { from: TREES.chopping + TREES.trimming * TRIMMED[0], goes: [far, back], looks: across },
  ];
  const home = [back, at(-0.1, BESIDE), [0, 0] as Point];
  steps.push({ from: TREES.chopping + TREES.trimming - lengthOf(home) * PACE, goes: home, looks: [0, 0] });
  const { from, goes, looks } = steps.filter((step) => since >= step.from).at(-1) ?? steps[0];
  const walked = (since - from) / PACE;
  const spot = along(goes, walked);
  if (spot) return { ...spot, way: Math.max(0.01, walked), isChopping: false };
  return { off: goes[goes.length - 1], looks, way: 0, isChopping: work.does !== 'falls' };
}
const far = ([a, b]: Point, [c, d]: Point) => Math.hypot(c - a, d - b);
const lengthOf = (goes: Point[]) => goes.slice(1).reduce((sum, point, i) => sum + far(goes[i], point), 0);
/** Undefined when he has arrived. */
function along(goes: Point[], walked: number): { off: Point; looks: Point } | undefined {
  let left = walked;
  for (let i = 1; i < goes.length; i++) {
    const [from, to] = [goes[i - 1], goes[i]];
    const long = far(from, to);
    if (left < long) {
      const part = left / long;
      return {
        off: [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part],
        looks: [to[0] - from[0], to[1] - from[1]],
      };
    }
    left -= long;
  }
  return undefined;
}

// ---------- his ox ----------
/** It stands beside the way, and looks home already. */
const OX_ASIDE = 0.3;
/** So far from the way while the tree comes down there. */
const OX_AWAY = 1.05;
export function waitingOx(t: Town, w: Walker): { at: Point; looks: Point; way: number } | undefined {
  const work = hasPits(t) ? treeAtWork(w) : undefined;
  if (!work) return undefined;
  const [x, y] = xyOf(t, w.path[w.path.length - 1]);
  const [backX, backY] = w.path.length > 1 ? xyOf(t, w.path[w.path.length - 2]) : [x, y];
  const { way, aside, isToOx } = fallsTo(t, w);
  const home: Point = backX === x && backY === y ? [-way[0], -way[1]] : [backX - x, backY - y];
  if (!isToOx)
    return { at: [x + 0.5 - home[1] * OX_ASIDE, y + 0.5 + home[0] * OX_ASIDE], looks: home, way: 0 };
  // Out of the way before the tree falls, and back when the trunk is ready.
  const out: Point = [way[1] * aside, -way[0] * aside];
  const since = TREES.chopping + (work.does === 'trims' ? TREES.trimming : 0) - w.wait;
  const left = TREES.chopping + TREES.trimming - since;
  const far = OX_AWAY - OX_ASIDE;
  const gone = Math.min(far, since / PACE, left / PACE);
  const isGoing = gone < far;
  const isBack = left < since;
  const looks: Point = !isGoing ? home : isBack ? [-out[0], -out[1]] : out;
  return {
    at: [x + 0.5 + out[0] * (OX_ASIDE + gone), y + 0.5 + out[1] * (OX_ASIDE + gone)],
    looks,
    way: isGoing ? gone : 0,
  };
}
