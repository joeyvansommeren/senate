// The way of a barge, from a quay to the edge of the map.

import { xyOf } from './ground';
import { berthOf } from './shoreSide';
import type { Town } from './town';
import type { Bld } from './types';
import { waterKey, watersAt, wayAlong, waysOverWater } from './ways';

/** A quay keeps its way until the set of crossings changes. */
const known = new WeakMap<ReturnType<typeof waterKey>, Map<number, number[] | null>>();

/** A quay or a port, or a place for one. */
type Site = Pick<Bld, 'id' | 'x' | 'y'> & { kind?: Bld['kind'] };
/** Tiles of water from the quay to the edge, both ends included. Null if no barge can come. With a mast a ship passes under no timber
 * bridge. */
export function wayToEdge(t: Town, quay: Site, mast = false): number[] | null {
  const ways = known.get(waterKey(t)) ?? new Map<number, number[] | null>();
  known.set(waterKey(t), ways);
  const at = quay.y * t.map.size + quay.x;
  // A ship at the pier of a port begins on another tile than a barge at a quay in the same corner.
  const key = 4 * at + (mast ? 1 : 0) + (quay.kind === 'port' ? 2 : 0);
  let way = ways.get(key);
  if (way === undefined) {
    way = findEdge(t, quay, undefined, mast);
    ways.set(key, way);
  }
  return way;
}
function findEdge(t: Town, { id, x, y, kind }: Site, blocked?: ReadonlySet<number>, mast = false) {
  const last = t.map.size - 1;
  const berth = kind === 'port' ? berthOf(t, { kind, x, y })?.tile : undefined;
  const start =
    kind === 'port' ? (berth === undefined ? [] : [berth]) : watersAt(t, { id, kind: 'quay', x, y });
  const reached = waysOverWater(t, start, undefined, blocked, mast);
  // The nearest tiles stand first.
  for (const tile of reached.keys())
    if (xyOf(t, tile).some((n) => n === 0 || n === last)) return wayAlong(reached, tile);
  return null;
}

/** Only quays and ports that lose their last way to the edge. A longer way still keeps the trade open. With "mast" those that lose it for
 * ships with a sail. */
export function quaysCutOff(t: Town, water: number[], mast = false) {
  const blocked = new Set(water);
  return t.listOf('quays and ports', ['port', 'quay']).filter((quay) => {
    const way = wayToEdge(t, quay, mast);
    return way?.some((tile) => blocked.has(tile)) && !findEdge(t, quay, blocked, mast);
  });
}
