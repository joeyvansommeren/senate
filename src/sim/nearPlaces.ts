// Good ground is hard to find before a street comes there. These are the nearest places that lack only a street, each with
// the street that is missing. Any tool can ask: it says how large its thing is, and whether that could stand somewhere.
import { BUILDINGS } from '../data/buildings';
import { FORESTER } from '../data/goods';
import { YIELDS } from '../data/land';
import { STREET_COST } from '../data/rules';
import { TERRAIN } from '../data/terrain';
import { layoutOf } from './buildSites';
import { inside, neighbours, placeProblem, tilesIn, xyOf } from './ground';
import { yieldAt } from './land';
import { newStreetTo, streetWays } from './spots';
import type { Town } from './town';
import { woodAYear } from './trees';
import type { Kind } from './types';

export interface Wanted {
  /** Two tools with another name have other places. */
  name: string;
  /** Tiles on each side. */
  size: number;
  coins: number;
  /** Is the ground right, and does no street come here? Asked for thousands of places, so it must be quick. */
  lacksStreet: (x: number, y: number) => boolean;
  /** Could it stand here if these streets were there? It must know by itself what "here" needs: soil, water, trees. */
  fits: (x: number, y: number, streets: ReadonlySet<number>) => boolean;
  /** Units a year that it gives here, where that differs so much that the best place goes before the nearest one. "about" is quick, and
   * does not know who shares the land. */
  gives?: Gives;
}
export interface Gives {
  about: (x: number, y: number) => number;
  units: (x: number, y: number) => number;
  /** The best wood gives so much. */
  most: number;
  /** Was this place looked at closely already? Then the answer costs nothing. */
  isKnown: (x: number, y: number) => boolean;
}
export interface NearPlace {
  /** The first tile of the thing. A click there builds it, as soon as the street is there. */
  tile: number;
  street: number[];
  coins: number;
  /** Units a year, if that is why it is the best one. */
  units?: number;
}

const MOST = 3;
/** A longer street is no advice, and a line of a hundred dots only disturbs. */
const LONGEST = 40;
/** Places so near to each other are the same. */
const APART = 6;
/** So many of the best ones are looked at closely. */
const CLOSELY = 6;
const NEARLY_AS_GOOD = 0.6;
/** So many tiles around a ring there may be a better place. */
const AROUND = 2;

/** What a forester has at each place. The map asks at each move, so the answers stay until land, streets or buildings change. */
interface Wood extends Gives {
  key: string;
}
const woods = new WeakMap<Town, Wood>();
/** One wood gives a forester four times as much as another one, and both look like trees. */
const givesOf = (t: Town, kind: Kind): Wanted['gives'] => (kind === 'forester' ? woodOf(t) : undefined);
function woodOf(t: Town): Wood {
  const key = layoutOf(t);
  const old = woods.get(t);
  if (old?.key === key) return old;
  const { size: wide, terrain } = t.map;
  // Trees to the left and above of each corner. So the trees of any square are four numbers, and no walk over 324 tiles.
  const row = wide + 1;
  const sums = new Int32Array(row * row);
  for (let y = 0; y < wide; y++)
    for (let x = 0; x < wide; x++)
      sums[(y + 1) * row + x + 1] =
        sums[y * row + x + 1] +
        sums[(y + 1) * row + x] -
        sums[y * row + x] +
        Number(terrain[y * wide + x] === TERRAIN.wood);
  const { size } = BUILDINGS.forester;
  const most = YIELDS.forester!.units;
  const inMap = (n: number) => Math.max(0, Math.min(wide, n));
  const exact = new Map<number, number>();
  const now: Wood = {
    key,
    most,
    about(x, y) {
      const [left, top] = [inMap(x - FORESTER.within), inMap(y - FORESTER.within)];
      const [right, low] = [inMap(x + size + FORESTER.within), inMap(y + size + FORESTER.within)];
      const trees =
        sums[low * row + right] - sums[top * row + right] - sums[low * row + left] + sums[top * row + left];
      return woodAYear(trees, most);
    },
    isKnown: (x, y) => exact.has(y * wide + x),
    units(x, y) {
      const tile = y * wide + x;
      const known = exact.get(tile);
      if (known !== undefined) return known;
      const units = yieldAt(t, 'forester', x, y)?.units ?? 0;
      exact.set(tile, units);
      return units;
    },
  };
  woods.set(t, now);
  return now;
}
/** The best places beside a street that are nearly as good as the best one without a street. "fits" says if a ring has room there. */
export function worthRing(
  t: Town,
  gives: Gives,
  tiles: number[],
  best: number,
  fits: (tile: number, chosen: number[]) => boolean,
): { tile: number; units: number }[] {
  const chosen: { tile: number; units: number }[] = [];
  const all = tiles
    .map((tile) => ({ tile, about: gives.about(...xyOf(t, tile)) }))
    .filter(({ about }) => about && about >= best * NEARLY_AS_GOOD)
    .sort((a, b) => b.about - a.about);
  let looks = 0;
  for (const { tile } of all) {
    if (chosen.length === MOST || looks === CLOSELY) break;
    if (
      !fits(
        tile,
        chosen.map((one) => one.tile),
      )
    )
      continue;
    looks++;
    const units = gives.units(...xyOf(t, tile));
    if (units >= best * NEARLY_AS_GOOD) chosen.push({ tile, units });
  }
  return chosen;
}
export const wantedOf = (t: Town, kind: Kind): Wanted => ({
  name: kind,
  size: BUILDINGS[kind].size,
  coins: BUILDINGS[kind].cost,
  lacksStreet: (x, y) => placeProblem(t, kind, x, y) === 'street',
  fits: (x, y, streets) => !placeProblem(t, kind, x, y, undefined, streets),
  gives: givesOf(t, kind),
});

interface Known {
  key: string;
  /** Each place beside ground that a street can reach, with the number of new tiles. */
  open: { tile: number; x: number; y: number; far: number }[];
  ways: ReturnType<typeof streetWays>;
  /** What was asked already. Null = it cannot stand there. */
  asked: Map<number, number[] | null>;
}
const known = new WeakMap<Town, Known>();
function placesOf(t: Town, { name, size }: Wanted): Known {
  const key = `${name} ${layoutOf(t)}`;
  const old = known.get(t);
  if (old?.key === key) return old;
  const ways = streetWays(t);
  const far = new Map<number, number>();
  // Each tile that a street can reach is a door for what stands beside it.
  for (const [tile, count] of ways.tiles) {
    if (!count || count > LONGEST) continue;
    const [x, y] = xyOf(t, tile);
    for (let i = 0; i < size; i++)
      for (const [left, top] of [
        [x - i, y + 1],
        [x - i, y - size],
        [x + 1, y - i],
        [x - size, y - i],
      ]) {
        if (!inside(t, left, top) || !inside(t, left + size - 1, top + size - 1)) continue;
        const first = top * t.map.size + left;
        // The door has no street yet, so it is one of the new tiles.
        if (count < (far.get(first) ?? Number.POSITIVE_INFINITY)) far.set(first, count);
      }
  }
  const open = [...far].map(([tile, count]) => {
    const [x, y] = xyOf(t, tile);
    return { tile, x, y, far: count };
  });
  const now = { key, open, ways, asked: new Map() };
  known.set(t, now);
  return now;
}

/** The shortest street that makes this a good place, or null. */
function streetFor(
  t: Town,
  { size, lacksStreet, fits }: Wanted,
  { ways }: Known,
  x: number,
  y: number,
): number[] | null {
  if (!lacksStreet(x, y)) return null;
  const own = tilesIn(t, x, y, size);
  const doors = [...new Set(own.flatMap((tile) => neighbours(t, tile)))]
    .filter((tile) => !own.includes(tile) && ways.tiles.has(tile))
    .sort((a, b) => ways.tiles.get(a)! - ways.tiles.get(b)!);
  for (const door of doors) {
    const street = newStreetTo(t, ways, door);
    // The way may run over the very ground of the thing, and then another door is meant.
    if (street.some((tile) => own.includes(tile))) continue;
    if (fits(x, y, new Set(street))) return street;
    // Another door changes nothing about the soil: only its height can be wrong.
    if (t.map.height[door] === t.map.height[own[0]]) return null;
  }
  return null;
}

/** Where the new street to this place ends: beside the building, and not on its ground. Undefined if no street helps. */
export const endOfStreet = (t: Town, kind: Kind, tile: number) => newStreetFor(t, kind, tile)?.at(-1);
/** The new tiles of that street. */
export function newStreetFor(t: Town, kind: Kind, tile: number): number[] | null {
  const wanted = wantedOf(t, kind);
  return streetFor(t, wanted, placesOf(t, wanted), ...xyOf(t, tile));
}

/** The three nearest places from here, or the three best ones: a tile of new street is as far as a tile of land. "taken" are places that the player
 * sees already. */
export function nearPlaces(t: Town, near: number, wanted: Wanted, taken: number[] = []): NearPlace[] {
  const now = placesOf(t, wanted);
  const [nearX, nearY] = xyOf(t, near);
  const isApart = (a: number, b: number) => {
    const [[x, y], [i, j]] = [xyOf(t, a), xyOf(t, b)];
    return Math.max(Math.abs(x - i), Math.abs(y - j)) >= APART;
  };
  const coinsLeft = t.state.money - t.creditLimit - wanted.coins;
  const found: NearPlace[] = [];
  const { gives } = wanted;
  const all = now.open
    .map((place) => {
      const far = place.far + Math.hypot(place.x - nearX, place.y - nearY);
      // A unit of what it gives in one year is worth a coin of its street.
      return {
        ...place,
        all: gives ? place.far * STREET_COST - gives.about(place.x, place.y) + far / 100 : far,
      };
    })
    .sort((a, b) => a.all - b.all || a.tile - b.tile);
  for (const { tile, x, y, far } of all) {
    if (far * STREET_COST > coinsLeft) continue;
    if (![...taken, ...found.map((place) => place.tile)].every((other) => isApart(tile, other))) continue;
    if (!now.asked.has(tile)) now.asked.set(tile, streetFor(t, wanted, now, x, y));
    const street = now.asked.get(tile);
    const coins = (street?.length ?? 0) * STREET_COST;
    if (!street || street.length > LONGEST || coins > coinsLeft) continue;
    found.push({ tile, street, coins, ...(gives && { units: gives.units(x, y) }) });
    if (found.length === (gives ? CLOSELY : MOST)) break;
  }
  const worth = ({ units = 0, coins }: NearPlace) => units - coins;
  if (!gives) return found;
  const best = found.sort((a, b) => worth(b) - worth(a)).slice(0, MOST);
  // Trees are only about what it gives: another hut or a herd may share them. So the ring moves to the best place around it.
  return best.map((one) => {
    if (one.units! >= gives.most) return one;
    const [x, y] = xyOf(t, one.tile);
    let better = one;
    for (let dy = -AROUND; dy <= AROUND; dy++)
      for (let dx = -AROUND; dx <= AROUND; dx++) {
        const [a, b] = [x + dx, y + dy];
        if (!inside(t, a, b) || gives.about(a, b) <= worth(better)) continue;
        const tile = b * t.map.size + a;
        if (!now.asked.has(tile)) now.asked.set(tile, streetFor(t, wanted, now, a, b));
        const street = now.asked.get(tile);
        const coins = (street?.length ?? 0) * STREET_COST;
        if (!street || street.length > LONGEST || coins > coinsLeft) continue;
        const next = { tile, street, coins, units: gives.units(a, b) };
        if (worth(next) > worth(better)) better = next;
      }
    return better;
  });
}
