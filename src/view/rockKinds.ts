// Which of the four rocks a map has, and their numbers in the names of the pictures: see art/stone.py.
import { type Rock, rockNumber } from '../data/stone';
import { rockAt } from '../sim/stoneLand';
import type { Town } from '../sim/town';
import type { Good, MapDef } from '../sim/types';

export { rockNumber };

const known = new WeakMap<MapDef, Rock[]>();
/** The rocks of this map. The most common one comes first: blocks in a store and on a cart look like it, because the rules
 * keep all stone together. */
export function rocksOf(map: MapDef): Rock[] {
  let rocks = known.get(map);
  if (!rocks) {
    const count = new Map<Rock, number>();
    for (let tile = 0; tile < map.terrain.length; tile++) {
      const rock = rockAt(map, tile);
      if (rock) count.set(rock, (count.get(rock) ?? 0) + 1);
    }
    rocks = [...count].sort((a, b) => b[1] - a[1]).map(([rock]) => rock);
    known.set(map, rocks);
  }
  return rocks;
}
/** Marble blocks look like marble, wherever they come from. */
export const blocksOf = (good: Good | undefined, stone: number) =>
  good === 'marble' ? rockNumber('marble') : good === 'stone' ? stone : undefined;
/** Of what stone the blocks of this town are. */
export const stoneOf = ({ map }: Pick<Town, 'map'>) => rockNumber(rocksOf(map)[0] ?? 'limestone');
