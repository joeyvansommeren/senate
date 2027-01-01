// The lighthouse. It stands in the water, and its fire burns for the fishing boats or for the ships of the partners.
import { sidesOf } from '../data/footprint';
import { LIGHT } from '../data/greatWorks';
import { COAST } from '../data/shore';
import { DEEP, PAVABLE } from '../data/terrain';
import { isFinished } from './greatWorks';
import { neighbours, tilesIn } from './ground';
import type { Town } from './town';
import type { Bld } from './types';
import { roomAt, waterAt } from './waters';

const SIZE = 4;
/** So much room for ships on all sides. A bay with less is no open water. */
const OPEN = 6;
/** All of it in open water, with a side at the shore where a street can come. */
export function isLightPlace(t: Town, x: number, y: number): boolean {
  const { terrain, height } = t.map;
  const tiles = tilesIn(t, x, y, SIZE);
  const isOpen = (tile: number) =>
    roomAt(t.map, tile) >= OPEN && COAST.lighthouse!.includes(waterAt(t.map, tile)!);
  if (!tiles.every((tile) => DEEP.includes(terrain[tile])) || !tiles.some(isOpen)) return false;
  return tiles.some((tile) =>
    neighbours(t, tile).some(
      (next) => !tiles.includes(next) && PAVABLE.includes(terrain[next]) && height[next] === height[tile],
    ),
  );
}
/** The water under it. Boats go round. */
export const waterUnderLight = (t: Town, x: number, y: number) => tilesIn(t, x, y, SIZE);

/** The light, once it burns. */
const burning = (t: Town, whom: 'boats' | 'ships'): Bld | undefined =>
  t.listOf('lighthouse', ['lighthouse']).find((b) => isFinished(b) && b.work!.answer === whom);
type Place = Pick<Bld, 'kind' | 'x' | 'y'>;
const sees = (light: Pick<Bld, 'x' | 'y'>, b: Place) => {
  const [wide, deep] = sidesOf(b);
  return (
    Math.max(b.x - light.x - SIZE, light.x - b.x - wide, b.y - light.y - SIZE, light.y - b.y - deep) <
    LIGHT.reach
  );
};
/** Landings that see a light at this place. */
export const landingsInLight = (t: Town, x: number, y: number) =>
  t.listOf('landing', ['landing']).filter((b) => sees({ x, y }, b));
/** Fish of the open water swim to a light. So a net that is hauled in the dark has so many times as much in it, and the ground near the
 * shore gives no more than before. */
export function lightOnNet(t: Town, landing: Place): number {
  const light = burning(t, 'boats');
  return light && sees(light, landing) ? 1 + LIGHT.fish : 1;
}
export const burnsForShips = (t: Town) => !!burning(t, 'ships');
/** Ships of the partners still find the way in this month of the year. */
export const sailsByLight = (t: Town, month: number) => month === LIGHT.month && burnsForShips(t);
