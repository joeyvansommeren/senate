// Good ground is hard to find before a street comes there. These are the nearest places that lack only a street, each with
// the street that is missing. Any tool can ask: it says how large its thing is, and whether that could stand somewhere.
import { BUILDINGS } from '../data/buildings';
import { STREET_COST } from '../data/rules';
import { layoutOf } from './buildSites';
import { inside, neighbours, placeProblem, tilesIn, xyOf } from './ground';
import { newStreetTo, streetWays } from './spots';
import type { Town } from './town';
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
}
export interface NearPlace {
  /** The first tile of the thing. A click there builds it, as soon as the street is there. */
  tile: number;
  street: number[];
  coins: number;
}

const MOST = 3;
/** A longer street is no advice, and a line of a hundred dots only disturbs. */
const LONGEST = 40;
/** Places so near to each other are the same. */
const APART = 6;

export const wantedOf = (t: Town, kind: Kind): Wanted => ({
  name: kind,
  size: BUILDINGS[kind].size,
  coins: BUILDINGS[kind].cost,
  lacksStreet: (x, y) => placeProblem(t, kind, x, y) === 'street',
  fits: (x, y, streets) => !placeProblem(t, kind, x, y, undefined, streets),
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

/** The three nearest places from here: a tile of new street is as far as a tile of land. "taken" are places that the player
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
  const all = now.open
    .map((place) => ({ ...place, all: place.far + Math.hypot(place.x - nearX, place.y - nearY) }))
    .sort((a, b) => a.all - b.all || a.tile - b.tile);
  for (const { tile, x, y, far } of all) {
    if (far * STREET_COST > coinsLeft) continue;
    if (![...taken, ...found.map((place) => place.tile)].every((other) => isApart(tile, other))) continue;
    if (!now.asked.has(tile)) now.asked.set(tile, streetFor(t, wanted, now, x, y));
    const street = now.asked.get(tile);
    const coins = (street?.length ?? 0) * STREET_COST;
    if (!street || street.length > LONGEST || coins > coinsLeft) continue;
    found.push({ tile, street, coins });
    if (found.length === MOST) break;
  }
  return found;
}
