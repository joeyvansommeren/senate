// The ground of a great work. Most want level land. A temple on its terrace may also stand on a slope of one step: the terrace is as
// high as two, so one step of it still looks over the high side. Its stairs go down to the low one.
import { type Fronted, sidesOf } from '../data/footprint';
import { GIANTS, GREAT, type Great, isGiant, isGreat } from '../data/greatWorks';
import type { Town } from './town';
import type { Bld, MapDef } from './types';

type Place = Fronted & { x: number; y: number };
/** The level of its floor. For a building on level ground that is the level of every tile. */
export function lowestUnder({ size, height }: MapDef, b: Place): number {
  const [wide, deep] = sidesOf(b);
  let low = Number.POSITIVE_INFINITY;
  for (let y = b.y; y < b.y + deep; y++)
    for (let x = b.x; x < b.x + wide; x++) low = Math.min(low, height[y * size + x]);
  return low;
}
/** Sides of the map on which all of its edge lies on the low ground: +y, -x, -y, +x, as "front" in data/footprint.ts. */
export function lowSides({ size, height }: MapDef, b: Place): number[] {
  const [wide, deep] = sidesOf(b);
  const low = lowestUnder({ size, height } as MapDef, b);
  const isLow = (x: number, y: number) => height[y * size + x] === low;
  const row = (length: number, at: (i: number) => [x: number, y: number]) =>
    Array.from({ length }, (_, i) => at(i)).every(([x, y]) => isLow(x, y));
  const edges = [
    row(wide, (i) => [b.x + i, b.y + deep - 1]),
    row(deep, (i) => [b.x, b.y + i]),
    row(wide, (i) => [b.x + i, b.y]),
    row(deep, (i) => [b.x + wide - 1, b.y + i]),
  ];
  return [0, 1, 2, 3].filter((side) => edges[side]);
}
/** One rise of one step, with a whole side on the low ground. A hollow and a hill in the middle have no such side. */
export function carriesOnSlope(map: MapDef, b: Place): boolean {
  if (!isGreat(b.kind) || !GREAT[b.kind].onSlope) return false;
  const [wide, deep] = sidesOf(b);
  const low = lowestUnder(map, b);
  for (let y = b.y; y < b.y + deep; y++)
    for (let x = b.x; x < b.x + wide; x++) if (map.height[y * map.size + x] > low + 1) return false;
  // A giant has no stairs that must go down to a low side.
  return isGiant(b.kind) || lowSides(map, b).length > 0;
}
/** Does its ground rise at all? */
export const isOnSlope = (map: MapDef, b: Place) => {
  const [wide, deep] = sidesOf(b);
  const low = lowestUnder(map, b);
  for (let y = b.y; y < b.y + deep; y++)
    for (let x = b.x; x < b.x + wide; x++) if (map.height[y * map.size + x] !== low) return true;
  return false;
};
/** The works of this kind in the town. A small one and the giant that grows round it are one work, so a town never has both. */
export function worksLike(t: Pick<Town, 'listOf'>, kind: Great): Bld[] {
  const pair = (Object.entries(GIANTS) as [Great, Great][]).find((one) => one.includes(kind));
  return pair ? t.listOf(`${pair[0]} or its giant`, pair) : t.listOf(kind, [kind]);
}
