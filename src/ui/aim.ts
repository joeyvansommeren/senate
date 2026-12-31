// Turns the tile under the pointer into a street, a round or a place for a building.
import { BUILDINGS } from '../data/buildings';
import { GOOD_NAMES, loadCount, loadsOf, TROUBLE } from '../data/text';
import { doorsAt, doorsOf, path, placeProblem, stepsAround, tileAt, xyOf } from '../sim/ground';
import { lostWith } from '../sim/places';
import { keepersOf } from '../sim/stores';
import type { Kind } from '../sim/types';
import { game } from './game';

/** So many tiles from its beginning a street knows which way it goes first. Closer by, the hand may still shake. */
const KNOWS_ITS_WAY = 2;
/** Did the drag leave its first tile along x? Undefined while that is not clear, or when the pointer came back. */
export function firstWay(from: number, to: number, before?: boolean): boolean | undefined {
  const [x0, y0] = xyOf(game.town, from);
  const [x1, y1] = xyOf(game.town, to);
  const [far, wide] = [Math.abs(x1 - x0), Math.abs(y1 - y0)];
  if (far + wide < KNOWS_ITS_WAY) return undefined;
  return before ?? (far === wide ? undefined : far > wide);
}

/** Streets run straight first and turn once: first the way that the player dragged first, else the longer side. */
export function elbow(from: number, to: number, alongX?: boolean): number[] {
  const { town } = game;
  let [x, y] = xyOf(town, from);
  const [x1, y1] = xyOf(town, to);
  const tiles = [from];
  const goX = () => {
    while (x !== x1) {
      x += Math.sign(x1 - x);
      tiles.push(tileAt(town, x, y));
    }
  };
  const goY = () => {
    while (y !== y1) {
      y += Math.sign(y1 - y);
      tiles.push(tileAt(town, x, y));
    }
  };
  if (alongX ?? Math.abs(x1 - x) >= Math.abs(y1 - y)) {
    goX();
    goY();
  } else {
    goY();
    goX();
  }
  return tiles;
}

/** Adds the way home to a line that the player drew. */
export function closed(walk: number[]): number[] | null {
  const back = path(game.town, walk[walk.length - 1], walk[0]);
  if (!back) return null;
  const round = [...walk, ...back];
  if (round.length > 1 && round[round.length - 1] === round[0]) round.pop();
  return round;
}

/** Lets the building slide so that it touches the street near the pointer. */
export function snap(kind: Kind, tile: number) {
  const { town } = game;
  const [x, y] = xyOf(town, tile);
  const { size } = BUILDINGS[kind];
  // First every place that covers the tile under the pointer.
  const places: { x: number; y: number }[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) places.push({ x: x - i, y: y - j });
  const tries = places.map((place) => ({ ...place, problem: placeProblem(town, kind, place.x, place.y) }));
  const good = tries.find((place) => !place.problem);
  if (good) return good;
  // A pointer on the street or just beside it still finds the nearest free place.
  if (!town.buildingAt[tile]) {
    const near = placesNear(x, y, size).find((place) => !placeProblem(town, kind, place.x, place.y));
    if (near) return { ...near, problem: undefined };
  }
  const middle = size === 3 ? 4 : 0;
  return tries.find((place) => place.problem === 'water' || place.problem === 'money') ?? tries[middle];
}
function placesNear(x: number, y: number, size: number) {
  const half = (size - 1) / 2;
  const places: { x: number; y: number; far: number }[] = [];
  for (let j = -size - 1; j <= 2; j++)
    for (let i = -size - 1; i <= 2; i++)
      places.push({ x: x + i, y: y + j, far: Math.hypot(i + half, j + half) });
  return places.filter((place) => place.far < size / 2 + 1.6).sort((a, b) => a.far - b.far);
}

/** Will a shop here find a store that is near enough? If not, says why. */
export function missingStore(kind: Kind, x: number, y: number): string {
  const { town } = game;
  if ((kind !== 'food' && kind !== 'goods') || town.isTest) return '';
  const { size, fetch = 0 } = BUILDINGS[kind];
  const stores = keepersOf(kind === 'food' ? 'grain' : 'pottery');
  const near = stepsAround(town, doorsAt(town, x, y, size), fetch);
  const finds = town.state.blds.some(
    (b) => stores.includes(b.kind) && doorsOf(town, b).some((door) => near.has(door)),
  );
  if (finds) return '';
  return kind === 'food' ? TROUBLE.granary(fetch) : TROUBLE.store(fetch);
}

/** The goods that no store can take when this building goes, in words. Empty if nothing is lost. */
export function goodsLost(id: number): string {
  const { town } = game;
  const b = town.bld(id);
  if (!b || town.isFixed(b)) return '';
  return lostWith(town, b)
    .map(([good, units]) => `${loadsOf(Number(loadCount(units)))} of ${GOOD_NAMES[good].toLowerCase()}`)
    .join(' and ');
}
