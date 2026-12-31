// Both visitors take the shortest road. Only the wolf has a limit on its length.
import { doorsOf, pathBetween } from './ground';
import type { Town } from './town';
import type { Bld } from './types';

interface Way {
  key: string;
  tiles?: number[];
}
/** Asked many times in a month, and the same until somebody builds. */
const ways = new WeakMap<Town, Way>();
/** The street from the gate to this door, by the shortest street. */
export function visitRoad(t: Town, b: Bld): number[] | undefined {
  const key = `${b.id} ${t.revision}`;
  const known = ways.get(t);
  if (known?.key === key) return known.tiles;
  const tiles = pathBetween(t, [t.map.gate], doorsOf(t, b)) ?? undefined;
  const way = { key, tiles: tiles && tiles.length > 1 ? tiles : undefined };
  ways.set(t, way);
  return way.tiles;
}
