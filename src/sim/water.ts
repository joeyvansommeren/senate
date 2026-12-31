// The way of a barge, from a quay to the edge of the map.
import { xyOf } from './ground';
import type { Town } from './town';
import type { Bld } from './types';
import { waterKey, watersAt, wayAlong, waysOverWater } from './ways';

/** A quay keeps its way until the set of crossings changes. */
const known = new WeakMap<ReturnType<typeof waterKey>, Map<number, number[] | null>>();

/** A quay, or a place for one. */
type Site = Pick<Bld, 'id' | 'x' | 'y'>;
/** Tiles of water from the quay to the edge, both ends included. Null if no barge can come. */
export function wayToEdge(t: Town, quay: Site): number[] | null {
  const ways = known.get(waterKey(t)) ?? new Map<number, number[] | null>();
  known.set(waterKey(t), ways);
  const at = quay.y * t.map.size + quay.x;
  let way = ways.get(at);
  if (way === undefined) {
    way = findEdge(t, quay);
    ways.set(at, way);
  }
  return way;
}
function findEdge(t: Town, { id, x, y }: Site, blocked?: ReadonlySet<number>) {
  const last = t.map.size - 1;
  const reached = waysOverWater(t, watersAt(t, { id, kind: 'quay', x, y }), undefined, blocked);
  // The nearest tiles stand first.
  for (const tile of reached.keys())
    if (xyOf(t, tile).some((n) => n === 0 || n === last)) return wayAlong(reached, tile);
  return null;
}

/** Only quays that lose their last way to the edge. A longer way still keeps the trade open. */
export function quaysCutOff(t: Town, water: number[]) {
  const blocked = new Set(water);
  return t.listOf('quay', ['quay']).filter((quay) => {
    const way = wayToEdge(t, quay);
    return way?.some((tile) => blocked.has(tile)) && !findEdge(t, quay, blocked);
  });
}
