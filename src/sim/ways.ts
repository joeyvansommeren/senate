// Ways that need no street: on foot over open land, and over deep water.

import { crossingStops } from '../data/crossings';
import { sizeOf } from '../data/footprint';
import { ON_FOOT } from '../data/land';
import { DEEP } from '../data/terrain';
import { crossingAt, crossingsOf, onFerry, streetStep, stride, widthOf } from './crossingLine';
import { soilAt } from './ditches';
import { cutAt, dug } from './ditchLine';
import { isStaked } from './greatWorks';
import { neighbours, tileAt, tilesIn } from './ground';
import { closedWater } from './shoreSide';
import type { Town } from './town';
import type { Kind } from './types';

/** A building that stands somewhere, or that would stand there. */
export interface Place {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  front?: number;
}
/** The nearest tiles first. "before" is the tile before this one on the way, or the tile itself at the start. */
export type Ways = Map<number, { before: number; steps: number }>;

/** Walks from the start tiles in all directions, at most so many steps. */
function spread(t: Town, start: number[], most: number, isOpen: (from: number, to: number) => boolean): Ways {
  const sides: number[] = [];
  const ways: Ways = new Map();
  for (const tile of start) ways.set(tile, { before: tile, steps: 0 });
  // A Map also visits what joins it on the way.
  for (const [tile, { steps }] of ways) {
    if (steps >= most) continue;
    for (const next of neighbours(t, tile, sides))
      if (!ways.has(next) && isOpen(tile, next)) ways.set(next, { before: tile, steps: steps + 1 });
  }
  return ways;
}
/** All tiles from the start up to and including this one. */
export function wayAlong(ways: Ways, to: number): number[] {
  const tiles = [to];
  for (let at = ways.get(to)!.before; at !== tiles[tiles.length - 1]; at = ways.get(at)!.before)
    tiles.push(at);
  return tiles.reverse();
}

const NOTHING: ReadonlySet<number> = new Set();
/** Stakes and a cord keep nobody out. */
const isStakedTile = (t: Town, tile: number) => {
  const b = t.bld(t.buildingAt[tile]);
  return !!b && isStaked(b);
};
/** Can somebody walk here? "taken" holds tiles where something would be built. */
export const isOnFoot = (t: Town, tile: number, taken: ReadonlySet<number> = NOTHING) =>
  (!t.buildingAt[tile] || isStakedTile(t, tile)) &&
  !taken.has(tile) &&
  (dug(t, tile) ? !!t.state.roads[tile] : ON_FOOT.includes(soilAt(t, tile)));

const besides = (t: Town, { kind, x, y, front }: Place) => {
  const own = tilesIn(t, x, y, sizeOf({ kind, front }));
  return [...new Set(own.flatMap((tile) => neighbours(t, tile)))].filter((tile) => !own.includes(tile));
};
/** The same from one tile of open land or street. */
export function waysFrom(t: Town, tile: number, most: number, taken = NOTHING): Ways {
  return isOnFoot(t, tile, taken) ? walk(t, [tile], most, taken) : new Map();
}
/** For work that nobody goes to by ferry. The ferrymen are the same hands as those who would cross: each would wait for the
 * other. "taken" is what else is in the way. */
export function withoutFerries(t: Town, taken = NOTHING): ReadonlySet<number> {
  const ferries = crossingsOf(t).filter(({ kind }) => kind === 'ferry');
  if (!ferries.length) return taken;
  const closed = new Set(taken);
  for (const { from, to } of ferries) {
    const step = stride(t.map, from, to);
    for (let tile = from + step; tile !== to; tile += step) closed.add(tile);
  }
  return closed;
}
/** Every place around a building that people reach on foot. */
export function waysOnFoot(t: Town, place: Place, most: number, taken = NOTHING): Ways {
  const { height } = t.map;
  const isClimb = (a: number, b: number) => Math.abs(height[a] - height[b]) > 1;
  const level = tileAt(t, place.x, place.y);
  return walk(
    t,
    besides(t, place).filter((tile) => isOnFoot(t, tile, taken) && !cutAt(t, tile) && !isClimb(level, tile)),
    most,
    taken,
  );
}
function walk(t: Town, start: number[], most: number, taken: ReadonlySet<number>): Ways {
  const { height } = t.map;
  const isClimb = (a: number, b: number) => Math.abs(height[a] - height[b]) > 1;
  if (!crossingsOf(t).length && !t.state.freePlay?.irrigation?.ditches.length)
    return spread(t, start, most, (from, to) => isOnFoot(t, to, taken) && !isClimb(from, to));
  // A woodman or a herder can join a crossing only from land, never halfway along it.
  const ways: Ways = new Map();
  const sides: number[] = [];
  const rings = [start.map((tile) => ({ tile, before: tile }))];
  for (let steps = 0; steps < rings.length; steps++)
    for (const { tile, before } of rings[steps] ?? []) {
      if (ways.has(tile)) continue;
      ways.set(tile, { before, steps });
      const after = steps + (onFerry(t, tile) ? 2 : 1);
      if (after > most) continue;
      rings[after] ??= [];
      for (const to of neighbours(t, tile, sides)) {
        if (ways.has(to) || taken.has(to) || !streetStep(t, tile, to)) continue;
        if (isOnFoot(t, to, taken) || crossingAt(t, to)?.water) rings[after].push({ tile: to, before: tile });
      }
    }
  return ways;
}

const isDeep = (t: Town, tile: number) => DEEP.includes(t.map.terrain[tile]);
/** Deep water that touches this building. */
export const watersAt = (t: Town, place: Place) => besides(t, place).filter((tile) => isDeep(t, tile));
/** Piles stop a boat as soon as work begins. A closed bridge still stands. */
export function canSail(t: Town, tile: number, mast = false) {
  if (!isDeep(t, tile) || closedWater(t).has(tile)) return false;
  const part = crossingAt(t, tile);
  if (!part?.water) return true;
  const stops = crossingStops(part.crossing.kind, widthOf(t, part.crossing));
  return stops === 'none' || (!mast && stops === 'ships');
}

/** Include the starting berths in the check. A new bridge may stand over the old berth itself. */
export function waysOverWater(
  t: Town,
  start: number[],
  most = Number.POSITIVE_INFINITY,
  blocked = NOTHING,
  mast = false,
  /** What else a large ship asks of a tile. */
  fits?: (tile: number) => boolean,
) {
  const floats = (tile: number) => !blocked.has(tile) && canSail(t, tile, mast) && (!fits || fits(tile));
  // A brook falls into a lake, and no boat goes up there.
  const { height } = t.map;
  return spread(t, start.filter(floats), most, (from, to) => floats(to) && height[from] === height[to]);
}

/** The map alone is enough only while no crossing stands on it. */
export function waterKey(t: Town): object {
  const all = crossingsOf(t);
  const key = all.some((c) => crossingStops(c.kind, widthOf(t, c)) !== 'none') ? all : t.map;
  const closed = closedWater(t);
  if (!closed.size) return key;
  // One object for each pair of the two.
  const pairs = both.get(key) ?? new WeakMap<object, object>();
  both.set(key, pairs);
  const pair = pairs.get(closed) ?? {};
  pairs.set(closed, pair);
  return pair;
}
const both = new WeakMap<object, WeakMap<object, object>>();
export const isWayOpen = (t: Town, path: number[], boat = false) =>
  path.every((tile) =>
    boat
      ? canSail(t, tile)
      : isOnFoot(t, tile, NOTHING) || (!!t.state.roads[tile] && !!crossingAt(t, tile)?.water),
  );
