// A street that the player pulls over water: which part of the line is a crossing, and which part is street.
import { CROSSINGS } from '../data/crossings';
import { DEEP } from '../data/terrain';
import { crossingAt, isBank, stride } from './crossingLine';
import { canPave } from './ground';
import type { Town } from './town';

export interface CrossingDrag {
  from: number;
  to: number;
  /** The tiles on land before and after it, up to the next water. */
  street: number[];
}
const isOpenWater = (t: Town, tile: number) => DEEP.includes(t.map.terrain[tile]) && !crossingAt(t, tile);

/** The first water on this line of tiles. "over" is there when the line reaches the other bank in one straight way.
 * Undefined if there is no water on it, or if it begins in the water. */
export function waterOn(
  t: Town,
  tiles: number[],
): { from: number; step: number; over?: CrossingDrag } | undefined {
  const wet = tiles.findIndex((tile) => isOpenWater(t, tile));
  if (wet < 1) return undefined;
  const from = tiles[wet - 1];
  const step = tiles[wet] - from;
  let at = wet;
  while (at < tiles.length && isOpenWater(t, tiles[at])) at++;
  const to = tiles[at];
  if (to === undefined || to !== from + step * (at - wet + 1)) return { from, step };
  const rest = tiles.slice(at + 1);
  const next = rest.findIndex((tile) => isOpenWater(t, tile));
  const street = [...tiles.slice(0, wet - 1), ...(next < 0 ? rest : rest.slice(0, next))];
  return { from, step, over: { from, to, street } };
}

/** Tiles of water straight ahead, up to a bank. 0 if there is none that something can reach. */
function widthFrom(t: Town, from: number, step: number) {
  for (let i = 1; i <= CROSSINGS.ferry.max + 1; i++) {
    const tile = from + i * step;
    if (stride(t.map, from, tile) !== step) return 0;
    if (!isOpenWater(t, tile)) return isBank(t.map, tile) ? i - 1 : 0;
  }
  return 0;
}
/** Is there a bank straight ahead that something can reach? */
export const hasFarBank = (t: Town, from: number, step: number) => widthFrom(t, from, step) > 0;

/** So many tiles along the bank he looks for a narrower place. */
const LOOKS = 16;
/** The nearest place beside this one where something can go over in the same direction: all its tiles, with both banks. */
export function narrowNear(t: Town, from: number, step: number): number[] | undefined {
  const { size, terrain } = t.map;
  const across = Math.abs(step) === 1 ? size : 1;
  const isLand = (tile: number) => isBank(t.map, tile) && !t.buildingAt[tile];
  for (let far = 1; far <= LOOKS; far++)
    for (const side of [across, -across]) {
      const beside = from + far * side;
      if (stride(t.map, from, beside) !== side) continue;
      // The bank is no straight line, so it may lie some tiles before or behind.
      for (let back = 0; back <= LOOKS; back++)
        for (const way of back ? [1, -1] : [1]) {
          const bank = beside + back * way * step;
          if (back && stride(t.map, beside, bank) !== way * step) continue;
          if (!isLand(bank) || !DEEP.includes(terrain[bank + step] ?? -1)) continue;
          const width = widthFrom(t, bank, step);
          if (width && isLand(bank + (width + 1) * step))
            return Array.from({ length: width + 2 }, (_, i) => bank + i * step);
        }
    }
  return undefined;
}

// ---------- for the guide ----------
/** All tiles that a street could reach from here. */
function landAround(t: Town, start: Iterable<number>) {
  const { size } = t.map;
  const land = new Set(start);
  // The list grows while we walk.
  for (const tile of land)
    for (const step of [-size, 1, size, -1]) {
      const next = tile + step;
      if (land.has(next) || stride(t.map, tile, next) !== step) continue;
      if (Math.abs(t.map.height[next] - t.map.height[tile]) > 1) continue;
      if (t.state.roads[next] ? !isOpenWater(t, next) : canPave(t, next)) land.add(next);
    }
  return land;
}
/** No street on land leads from the gate to these tiles, but a crossing could. Gives the bank on the side of the gate where
 * the water is narrowest. */
export function bankToward(t: Town, goal: Iterable<number>): number | undefined {
  if (!t.rules.crossings) return undefined;
  const { size } = t.map;
  const far = landAround(t, goal);
  const near = landAround(t, [t.map.gate]);
  let best: { from: number; width: number } | undefined;
  for (const from of near) {
    if (!isBank(t.map, from)) continue;
    for (const step of [-size, 1, size, -1]) {
      const width = widthFrom(t, from, step);
      if (!width || !far.has(from + (width + 1) * step)) continue;
      if (!best || width < best.width) best = { from, width };
    }
  }
  return best?.from;
}
