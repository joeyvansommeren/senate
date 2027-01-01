// For the landing in the hand: the water that has fish, and the nearest bank from which a boat reaches it.
import { BUILDINGS } from '../data/buildings';
import { BUILDABLE } from '../data/terrain';
import { layoutOf } from './buildSites';
import { inside, neighbours, placeProblem, tileAt, tilesIn, xyOf } from './ground';
import { fisheryAt, fishGrounds } from './landing';
import { streetWays } from './spots';
import type { Town } from './town';

/** All tiles where fish swim. */
export const fishTiles = (t: Town): number[] => fishGrounds(t).flatMap(({ tiles }) => tiles);

/** A street or coins may still be missing: the bank is right. */
const CAN_COME = [undefined, 'street', 'money'];
const known = new WeakMap<Town, { key: string; banks: number[] }>();
/** Each place where a landing can stand, by its first tile. A bank that no street can reach is none: nobody could work there. */
export function goodBanks(t: Town): number[] {
  const key = layoutOf(t);
  const old = known.get(t);
  if (old?.key === key) return old.banks;
  const { size } = BUILDINGS.landing;
  const ways = streetWays(t).tiles;
  // Only what touches water from which a boat comes to the fish.
  const tries = new Set<number>();
  for (const ground of fishGrounds(t))
    for (const water of ground.ways.keys()) {
      const [x, y] = xyOf(t, water);
      for (let dy = -size; dy <= 1; dy++)
        for (let dx = -size; dx <= 1; dx++)
          if (inside(t, x + dx, y + dy) && inside(t, x + dx + size - 1, y + dy + size - 1))
            tries.add(tileAt(t, x + dx, y + dy));
    }
  const isBank = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    const own = tilesIn(t, x, y, size);
    return (
      own.every((one) => BUILDABLE.includes(t.map.terrain[one])) &&
      CAN_COME.includes(placeProblem(t, 'landing', x, y)) &&
      !!fisheryAt(t, { id: 0, kind: 'landing', x, y }) &&
      own.some((one) => neighbours(t, one).some((next) => ways.has(next)))
    );
  };
  const banks = [...tries].filter(isBank).sort((a, b) => a - b);
  known.set(t, { key, banks });
  return banks;
}
/** The good bank that is nearest to this place, and how many tiles away it is. Of two as near, the one with a street. */
export function nearestBank(t: Town, x: number, y: number) {
  let best: { tile: number; tiles: number; worth: number } | undefined;
  for (const tile of goodBanks(t)) {
    const [a, b] = xyOf(t, tile);
    const tiles = Math.hypot(a - x, b - y);
    const worth = tiles + (placeProblem(t, 'landing', a, b) === 'street' ? 0.5 : 0);
    if (!best || worth < best.worth) best = { tile, tiles, worth };
  }
  return best && { tile: best.tile, tiles: Math.max(1, Math.round(best.tiles)) };
}
