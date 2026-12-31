// Where the water ends. The map knows water only as whole tiles; here that becomes a soft line that cuts across them, so
// that a bend has no steps and a lake has a natural shore. Everything is told in tiles from the bank: more than 0 lies
// in the water.
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { isWet, type Moods } from './moods';

interface Waters {
  wet: Uint8Array;
  /** 1 for water that is only one tile wide. */
  narrow: Uint8Array;
}
const known = new WeakMap<MapDef, Waters>();
function watersOf(map: MapDef): Waters {
  let waters = known.get(map);
  if (waters) return waters;
  const { size, terrain } = map;
  const wet = Uint8Array.from(terrain, (kind) => (isWet(kind) ? 1 : 0));
  const narrow = new Uint8Array(wet.length);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : wet[y * size + x]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!at(x, y)) continue;
      const isWide = [-1, 0].some((dy) =>
        [-1, 0].some(
          (dx) =>
            at(x + dx, y + dy) &&
            at(x + dx + 1, y + dy) &&
            at(x + dx, y + dy + 1) &&
            at(x + dx + 1, y + dy + 1),
        ),
      );
      narrow[y * size + x] = isWide ? 0 : 1;
    }
  waters = { wet, narrow };
  known.set(map, waters);
  return waters;
}

/** Does the line of the bank cross this tile? Then it is drawn as water, also when the rules call it land. */
export function isBank(t: Town, x: number, y: number) {
  const { wet } = watersOf(t.map);
  const own = tileAt(t, x, y);
  if (wet[own]) return true;
  const { height } = t.map;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!inside(t, x + dx, y + dy)) continue;
      const tile = tileAt(t, x + dx, y + dy);
      if (wet[tile] && height[tile] === height[own]) return true;
    }
  return false;
}

const part = (n: number, k: number) => (k < 0 ? 0.5 * (1 - n) * (1 - n) : k ? 0.5 * n * n : 0.5 + n - n * n);

/** Tiles from the bank at a point of the map. "tx" and "ty" name the tile that asks: it may be one that only touches
 * this point. */
export function fromBank(map: MapDef, moods: Moods, x: number, y: number, tx: number, ty: number) {
  const { size, height } = map;
  const { wet, narrow } = watersOf(map);
  const own = ty * size + tx;
  const [fx, fy] = [Math.min(1, Math.max(0, x - tx)), Math.min(1, Math.max(0, y - ty))];
  let much = 0;
  let thin = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const nx = Math.min(size - 1, Math.max(0, tx + i));
      const ny = Math.min(size - 1, Math.max(0, ty + j));
      const tile = ny * size + nx;
      // A cliff has no bank: the water stands up to the rock. And land knows only the water of its own level.
      const isDeep = wet[own]
        ? wet[tile] || height[tile] > height[own]
        : wet[tile] && height[tile] === height[own];
      if (!isDeep) continue;
      const share = part(fx, i) * part(fy, j);
      much += share;
      if (narrow[tile]) thin += share;
    }
  // Exact for a straight bank, up to one tile away from it.
  const near = 1 - Math.sqrt(2 * (1 - Math.min(1, much)));
  if (near < 0) return near;
  const wide = size + 1;
  const at = ty * wide + tx;
  const { water } = moods;
  const far =
    (water[at] * (1 - fx) + water[at + 1] * fx) * (1 - fy) +
    (water[at + wide] * (1 - fx) + water[at + wide + 1] * fx) * fy;
  // A brook is deep enough to be seen.
  const brook = near * (1 + 1.15 * (thin / Math.max(much, 0.01)));
  return Math.max(brook, much > 0.97 ? far : 0);
}
