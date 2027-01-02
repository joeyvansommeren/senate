// Turns the tile under the pointer into a street, a round or a place for a building.

import { BUILDINGS } from '../data/buildings';
import { isOblong, sidesOf } from '../data/footprint';
import { GOOD_NAMES, loadCount, loadsOf, TROUBLE } from '../data/text';
import { archTurn } from '../sim/arch';
import { hasCoastTool, slideToWater } from '../sim/coastSites';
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

/** To which side of the map a building that is longer than wide will look. It stays for the next one. */
let front = 0;
export const frontInHand = (kind: Kind) => (isOblong(kind) ? front : 0);
/** True if there is something to turn. */
export function turnBuildingInHand(): boolean {
  if (!(game.tool in BUILDINGS) || !isOblong(game.tool as Kind)) return false;
  front = (front + 1) % 4;
  return true;
}
/** Lets the building slide so that it touches the street near the pointer. */
export function snap(kind: Kind, tile: number) {
  const { town } = game;
  const [x, y] = xyOf(town, tile);
  // The arch turns with the street below the pointer. R only changes its front and its back.
  const turn = kind === 'greatArch' ? archTurn(town, tile) : undefined;
  if (turn !== undefined && front % 2 !== turn) front = (front + 1) % 4;
  const looks = frontInHand(kind);
  const [wide, deep] = sidesOf({ kind, front: looks });
  const problemAt = (a: number, b: number) =>
    placeProblem(town, kind, a, b, undefined, undefined, looks || undefined);
  // A building at the water hangs on the pointer by its middle, and slides to good water. Its places are known, so nothing is searched here.
  if (hasCoastTool(town, kind)) {
    const half = Math.floor((wide - 1) / 2);
    const [left, top] = [x - half, y - half];
    return (
      slideToWater(town, kind, left, top) ?? {
        x: left,
        y: top,
        problem: placeProblem(town, kind, left, top),
      }
    );
  }
  // First every place that covers the tile under the pointer.
  const places: { x: number; y: number }[] = [];
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) places.push({ x: x - i, y: y - j });
  // A long one lies with its middle under the pointer, and does not jump to its corner.
  if (wide !== deep) places.sort((a, b) => fromMiddle(a) - fromMiddle(b));
  function fromMiddle(place: { x: number; y: number }) {
    return Math.hypot(place.x + (wide - 1) / 2 - x, place.y + (deep - 1) / 2 - y);
  }
  const tries = places.map((place) => ({ ...place, problem: problemAt(place.x, place.y) }));
  const good = tries.find((place) => !place.problem);
  if (good) return good;
  // A pointer on the street or just beside it still finds the nearest free place.
  if (!town.buildingAt[tile]) {
    const near = placesNear(x, y, wide, deep).find((place) => !problemAt(place.x, place.y));
    if (near) return { ...near, problem: undefined };
  }
  const middle = wide === 3 && deep === 3 ? 4 : 0;
  return tries.find((place) => place.problem === 'water' || place.problem === 'money') ?? tries[middle];
}
function placesNear(x: number, y: number, wide: number, deep: number) {
  const places: { x: number; y: number; far: number }[] = [];
  for (let j = -deep - 1; j <= 2; j++)
    for (let i = -wide - 1; i <= 2; i++)
      places.push({ x: x + i, y: y + j, far: Math.hypot(i + (wide - 1) / 2, j + (deep - 1) / 2) });
  return places.filter((place) => place.far < Math.max(wide, deep) / 2 + 1.6).sort((a, b) => a.far - b.far);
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
