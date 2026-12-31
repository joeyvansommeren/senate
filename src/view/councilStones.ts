// The small stones with the name of a member of the council: one at the front corner of each work that they asked for.
import { BUILDINGS } from '../data/buildings';
import { pieceAt, piecesOf, pieceTiles } from '../sim/beautyLayout';
import { stonesOf } from '../sim/council';
import { crossingsOf } from '../sim/crossingLine';
import { inside, neighbours, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { CouncilStone } from '../sim/types';
import { depthOf } from './camera';
import type { View } from './view';

/** What changes the ground that they stand on. Seldom: once a year, or when a work is taken down. */
export const markOfStones = (t: Town) =>
  stonesOf(t)
    .map(({ member, ids: [id] }) => `${member}${id}`)
    .join();

/** The first and the last tile of the work. */
function areaOf(t: Town, { ids }: CouncilStone): [number, number, number, number] | undefined {
  const b = t.bld(ids[0]);
  if (b) return [b.x, b.y, b.x + BUILDINGS[b.kind].size - 1, b.y + BUILDINGS[b.kind].size - 1];
  const crossing = crossingsOf(t).find(({ id }) => ids.includes(id));
  const tiles = crossing
    ? [crossing.from]
    : piecesOf(t)
        .filter(({ id }) => ids.includes(id))
        .flatMap((piece) => pieceTiles(t, piece));
  if (!tiles.length) return undefined;
  const places = tiles.map((tile) => xyOf(t, tile));
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Tiles from the edge of the work: on the ground of a building, and before the hedge of a garden, which would hide it. */
const INSIDE = 0.14;
const BEFORE = 0.12;
export interface StandingStone {
  name: string;
  tile: number;
  x: number;
  y: number;
}
/** At the corner that is nearest to the player, so that no wall hides it. Around a garden it is the nearest place where
 * nothing else stands. */
export function standingStones(v: View, t: Town): StandingStone[] {
  // Two members on one aqueduct: each stone has a corner of its own.
  const taken = new Set<string>();
  return stonesOf(t).flatMap((stone) => {
    const area = areaOf(t, stone);
    if (!area) return [];
    const [left, top, right, bottom] = area;
    const isBuilding = !!t.bld(stone.ids[0]);
    const places = isBuilding
      ? [left + INSIDE, right + 1 - INSIDE].flatMap((x) =>
          [top + INSIDE, bottom + 1 - INSIDE].map((y) => [x, y]),
        )
      : around(left, top, right, bottom);
    const level = t.map.height[tileAt(t, right, bottom)];
    const spots = places
      .filter(([x, y]) => inside(t, Math.floor(x), Math.floor(y)))
      .map(([x, y]) => ({ x, y, tile: tileAt(t, Math.floor(x), Math.floor(y)) }))
      .sort((a, b) => depthOf(v, t, b.x, b.y) - depthOf(v, t, a.x, a.y));
    const isFree = ({ tile }: { tile: number }) =>
      isBuilding || (!t.buildingAt[tile] && !pieceAt(t, tile) && t.map.height[tile] === level);
    // A house beside it could hide it.
    const isOpen = ({ tile }: { tile: number }) => neighbours(t, tile).every((next) => !t.buildingAt[next]);
    const free = spots.filter((one) => isFree(one) && !taken.has(`${one.x} ${one.y}`));
    const spot = (isBuilding ? undefined : free.find(isOpen)) ?? free[0] ?? spots[0];
    if (spot) taken.add(`${spot.x} ${spot.y}`);
    return spot ? [{ name: `councilstone_${stone.member}`, ...spot }] : [];
  });
}
/** Places just outside, one beside each tile. */
function around(left: number, top: number, right: number, bottom: number): number[][] {
  const places: number[][] = [];
  for (let x = left; x <= right; x++) places.push([x + 0.5, top - BEFORE], [x + 0.5, bottom + 1 + BEFORE]);
  for (let y = top; y <= bottom; y++) places.push([left - BEFORE, y + 0.5], [right + 1 + BEFORE, y + 0.5]);
  return places;
}
