import { BUILDABLE } from '../data/terrain';
import { type Back, THEATRE } from '../data/theatre';
import type { MapDef } from './types';

/** A single rise across the footprint, with a low stage opposite a high bank.
 * A lone high corner, a hollow and a cliff cannot carry the seats. */
export function theatreBack({ size, height, terrain }: MapDef, x: number, y: number): Back | undefined {
  const { side } = THEATRE;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + side > size || y + side > size)
    return;
  const levels: number[] = [];
  for (let j = y; j < y + side; j++)
    for (let i = x; i < x + side; i++) {
      const tile = j * size + i;
      if (!BUILDABLE.includes(terrain[tile])) return;
      levels.push(height[tile]);
    }
  const low = Math.min(...levels);
  const rise = Math.max(...levels) - low;
  if (!rise) return 'arches';
  if (rise !== 1) return;
  const high = (start: number, step: number) => {
    let count = 0;
    for (let i = 0; i < side; i++) count += levels[start + i * step] - low;
    return count;
  };
  const last = side - 1;
  const edges = [high(0, 1), high(last, side), high(side * last, 1), high(0, side)];
  return (['north', 'east', 'south', 'west'] as const).find(
    (_, i) => edges[i] >= side - 1 && edges[(i + 2) % 4] <= 1,
  );
}

export interface Place {
  x: number;
  y: number;
}
const slopes = new WeakMap<MapDef, Place[]>();
/** All places of this map where a hill carries the seats. The land never changes, so each map is searched once. */
export function slopesOf(map: MapDef): Place[] {
  let all = slopes.get(map);
  if (!all) {
    all = Array.from({ length: map.size ** 2 }, (_, tile) => ({
      x: tile % map.size,
      y: Math.floor(tile / map.size),
    })).filter(({ x, y }) => (theatreBack(map, x, y) ?? 'arches') !== 'arches');
    slopes.set(map, all);
  }
  return all;
}
