import { BUILDINGS } from '../data/buildings';
import { BANKS, QUARRY, type Rock } from '../data/stone';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import type { MapDef } from './types';

/** Tiles between a face and the slope that it belongs to. */
const NEAR = 3;

/** A boulder in an open field is no quarry. The rock of a hill shows where the land steps up or down, or at a mountain. */
function isFace({ size, terrain, height }: MapDef, tile: number) {
  const [x, y] = [tile % size, Math.floor(tile / size)];
  for (let j = Math.max(0, y - NEAR); j <= Math.min(size - 1, y + NEAR); j++)
    for (let i = Math.max(0, x - NEAR); i <= Math.min(size - 1, x + NEAR); i++) {
      const other = j * size + i;
      if (height[other] !== height[tile] || terrain[other] === TERRAIN.mountain) return true;
    }
  return false;
}

/** The rock, not the corner of the site, owns the reserve. Moving the sheds cannot refill it. */
export function rockAt(map: MapDef, tile: number): Rock | undefined {
  if (map.terrain[tile] !== TERRAIN.rock || !map.height[tile] || !isFace(map, tile)) return;
  if (map.key === 'arretium-open') return 'tufa';
  if (map.key === 'river-mouth') return 'sandstone';
  if (map.key === 'comum') return map.height[tile] >= QUARRY.marbleLevel ? 'marble' : 'limestone';
}

/** The first exposed face under the yard. All nine tiles must be dry, level and clear of trees. */
export function bankAt(map: MapDef, x: number, y: number) {
  const { size, terrain, height } = map;
  const side = BUILDINGS.quarry.size;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + side > size || y + side > size)
    return;
  const first = y * size + x;
  let bank: { tile: number; rock: Rock; loads: number; perYear: number } | undefined;
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const tile = first + j * size + i;
      if (height[tile] !== height[first]) return;
      if (BUILDABLE.includes(terrain[tile])) continue;
      const rock = rockAt(map, tile);
      if (!rock) return;
      bank ??= { tile, rock, ...BANKS[rock] };
    }
  return bank;
}
