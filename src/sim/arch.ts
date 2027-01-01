// The arch over the street. Its two piers take the ground. The two tiles between them stay what they are: a street goes through from
// the first day of the work to the last, so no cart ever waits for it.

import { sizeOf, spanOf } from '../data/footprint';
import { GREAT_ARCH } from '../data/greatWorks';
import { isFinished } from './greatWorks';
import { isJoined, pathBetween, tileAt, tilesOf, xyOf } from './ground';
import type { Town } from './town';
import type { Bld } from './types';

type Site = Pick<Bld, 'x' | 'y' | 'front'>;
/** The two ways between the piers, each with the tile before it and the tile behind it. */
function waysOf(t: Town, { x, y, front }: Site): number[][] {
  const [wide] = spanOf(sizeOf({ kind: 'greatArch', front }));
  // It is four tiles broad and two deep, and people walk through the depth.
  const isAlongY = wide === 4;
  return [1, 2].map((side) =>
    [-1, 0, 1, 2].map((far) => {
      const [i, j] = isAlongY ? [x + side, y + far] : [x + far, y + side];
      return i < 0 || j < 0 || i >= t.map.size || j >= t.map.size ? -1 : tileAt(t, i, j);
    }),
  );
}
/** The tiles of street that go below an arch at this place. Undefined: no street goes through. One of the two ways is enough, and then
 * grass lies in the other one. */
export function streetBelow(t: Town, site: Site): number[] | undefined {
  const below: number[] = [];
  for (const way of waysOf(t, site)) {
    const isStreet = way.map((tile) => t.state.roads[tile] > 0);
    // A street that ends below it, or one that only crosses, would be closed by it.
    if (isStreet.every(Boolean)) below.push(way[1], way[2]);
    else if (isStreet[1] || isStreet[2]) return undefined;
  }
  return below.length ? below : undefined;
}
/** The gate of the town and its stone have this ground. */
export function isAtGate(t: Town, tiles: number[]): boolean {
  const [x, y] = xyOf(t, t.map.gate);
  return tiles.some((tile) => {
    const [i, j] = xyOf(t, tile);
    return Math.max(Math.abs(i - x), Math.abs(j - y)) < GATE_ROOM;
  });
}
const GATE_ROOM = 3;
const known = new WeakMap<Bld[], ReadonlySet<number>>();
/** All street below the arch of this town. */
export function archStreet(t: Town): ReadonlySet<number> {
  const arches = t.listOf('greatArch', ['greatArch']);
  let tiles = known.get(arches);
  if (!tiles) {
    tiles = new Set(arches.flatMap((b) => tilesOf(t, b).filter((tile) => t.state.roads[tile])));
    known.set(arches, tiles);
  }
  return tiles;
}

/** The arch of this town, if a street leads from the gate to it. */
function openArch(t: Town): Bld | undefined {
  const [arch] = t.listOf('greatArch', ['greatArch']);
  return arch && isJoined(t, [t.map.gate], [...archStreet(t)], true) ? arch : undefined;
}
/** Who moves here goes to see the arch first, as soon as its vault is closed: from the gate below it, and then home. */
export function wayBelowArch(t: Town, doors: number[]): number[] | undefined {
  const arch = openArch(t);
  if (!arch || arch.work!.done < GREAT_ARCH.from) return undefined;
  const there = pathBetween(t, [t.map.gate], [...archStreet(t)]);
  const home = there && pathBetween(t, [there.at(-1)!], doors);
  return home ? [...there, ...home.slice(1)] : undefined;
}
export function passesArch(t: Town, way: number[]): boolean {
  const [arch] = t.listOf('greatArch', ['greatArch']);
  if (!arch || arch.work!.done < GREAT_ARCH.from) return false;
  const below = archStreet(t);
  return way.some((tile) => below.has(tile));
}
/** Coins that a trader pays for each load by road. It is written on the arch. */
export function roadToll(t: Town): number {
  const arch = openArch(t);
  return arch && isFinished(arch) ? GREAT_ARCH.toll : 0;
}
/** The street that the player points at tells how the arch must stand: 0 or 1. */
export function archTurn(t: Town, tile: number): 0 | 1 | undefined {
  const [x, y] = xyOf(t, tile);
  const isStreet = (i: number, j: number) =>
    i >= 0 && j >= 0 && i < t.map.size && j < t.map.size && t.state.roads[tileAt(t, i, j)] > 0;
  if (!isStreet(x, y)) return undefined;
  const alongX = Number(isStreet(x - 1, y)) + Number(isStreet(x + 1, y));
  const alongY = Number(isStreet(x, y - 1)) + Number(isStreet(x, y + 1));
  return alongX === alongY ? undefined : alongY > alongX ? 0 : 1;
}
