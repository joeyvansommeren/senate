// Who may stand at which water. Only new places ask here: what stands already keeps its place and its work, wherever that is.
// The table is COAST in data/shore.ts, and docs/plan/38-the-coast-is-real.md says why.

import { BUILDINGS } from '../data/buildings';
import { GUESTS } from '../data/posts';
import { COAST, LOOKS_OUT, SALT_STEPS, SHIP_WATER, type Water, WIDE_WATER } from '../data/shore';
import { DEEP, TERRAIN } from '../data/terrain';
import { PARTNER_DEFS } from '../data/trade';
import { crossingAt } from './crossingLine';
import { inside, neighbours, tileAt, tilesIn } from './ground';
import { wayFromAnchor } from './offshore';
import { berthOf, closedWater, closesWater, isHalfInWater, shoreSide, watersBefore } from './shoreSide';
import type { Town } from './town';
import type { Kind } from './types';
import { findEdge } from './water';
import { bestWater, hasWideWater, waterAt, watersOn } from './waters';
import { waterKey, watersAt, waysOverWater } from './ways';

type Spot = { kind: Kind; x: number; y: number };
export type CoastProblem =
  | 'portRiver'
  | 'portNarrow'
  | 'portWide'
  | 'portBoth'
  | 'frontDry'
  | 'backWet'
  | 'highBank'
  | 'pool'
  | 'stream'
  | 'noShipWay'
  | 'notSalt'
  | 'bank'
  | 'shore';

const isWide = (water: Water | undefined) => !!water && WIDE_WATER.includes(water);
/** Too small for a port here: the words name the better water that this map has. */
function betterWater(t: Town): CoastProblem {
  const waters = watersOn(t.map);
  if (waters.has('sea')) return waters.has('wideRiver') ? 'portBoth' : 'portRiver';
  return waters.has('lake') ? 'portNarrow' : 'portWide';
}

/** Water that no large building can use, in words. */
const TOO_SMALL: Partial<Record<Water, CoastProblem>> = { closed: 'pool', stream: 'stream' };
/** Tiles of water so near to a plot. */
function nearWater(t: Town, { kind, x, y }: Spot, within = 3) {
  const { size } = BUILDINGS[kind];
  const tiles: number[] = [];
  for (let b = y - within; b < y + size + within; b++)
    for (let a = x - within; a < x + size + within; a++)
      if (inside(t, a, b) && waterAt(t.map, tileAt(t, a, b))) tiles.push(tileAt(t, a, b));
  return tiles;
}

const answers = new WeakMap<object, Map<string, CoastProblem | undefined>>();
/** The first reason why the water here is wrong for this building. Undefined if it is right, or if it asks for nothing. The answer stays the
 * same until somebody builds in the water or over it. */
export function coastProblem(t: Town, b: Spot): CoastProblem | undefined {
  if (b.kind !== 'oysterbed' && !COAST[b.kind]) return undefined;
  const water = waterKey(t);
  const known = answers.get(water) ?? new Map<string, CoastProblem | undefined>();
  answers.set(water, known);
  const key = `${b.kind} ${b.x} ${b.y}`;
  if (!known.has(key)) known.set(key, lookAtWater(t, b));
  return known.get(key);
}
function lookAtWater(t: Town, b: Spot): CoastProblem | undefined {
  if (b.kind === 'oysterbed')
    return tilesIn(t, b.x, b.y, BUILDINGS.oysterbed.size).every((tile) => saltOf(t).has(tile))
      ? undefined
      : 'notSalt';
  const wants = COAST[b.kind];
  if (!wants) return undefined;
  if (b.kind === 'port') return hasWideWater(t.map) ? portProblem(t, b, wants) : wharfProblem(t, b);
  if (b.kind === 'slip' || b.kind === 'shipshed') {
    const before = watersBefore(t, b);
    if (before.some((tile) => closedWater(t).has(tile) || crossingAt(t, tile))) return 'shore';
    if (!before.length) return TOO_SMALL[bestWater(t.map, nearWater(t, b)) ?? 'sea'] ?? 'shore';
    const water = bestWater(t.map, before);
    if (!water || !wants.includes(water)) return TOO_SMALL[water ?? 'closed'] ?? 'shore';
    return isLevel(t, b, before[0]) ? undefined : 'highBank';
  }
  // Ground.ts asks isLightPlace(), also in a town whose harbours are from before this table.
  if (b.kind === 'lighthouse') return undefined;
  const beside = watersAt(t, { id: 0, ...b });
  const water = bestWater(t.map, [...waysOverWater(t, beside, LOOKS_OUT).keys(), ...beside]);
  // A step away from a pool it is still the pool that is wrong.
  const best = water ?? bestWater(t.map, nearWater(t, b));
  return best && !wants.includes(best) ? TOO_SMALL[best] : undefined;
}
const isLevel = (t: Town, { kind, x, y }: Spot, water: number) =>
  tilesIn(t, x, y, BUILDINGS[kind].size).every((tile) => t.map.height[tile] === t.map.height[water]);

function portProblem(t: Town, b: Spot, wants: readonly Water[]): CoastProblem | undefined {
  const { map } = t;
  const inPlace = isHalfInWater(t, b);
  const near = inPlace ? watersBefore(t, b) : nearWater(t, b);
  const water = bestWater(map, near);
  if (!water) return 'frontDry';
  if (!wants.includes(water)) return TOO_SMALL[water] ?? betterWater(t);
  const wide = near.find((tile) => isWide(waterAt(map, tile)))!;
  if (!isLevel(t, b, wide)) return 'highBank';
  if (!inPlace) {
    const wet = tilesIn(t, b.x, b.y, BUILDINGS.port.size).filter((tile) => DEEP.includes(map.terrain[tile]));
    return wet.length > BUILDINGS.port.size ** 2 / 2 ? 'backWet' : 'frontDry';
  }
  // The ships of the partners must come as far as the pier, and round it.
  const closed = new Set(closesWater(t, b));
  const way = findEdge(t, { id: 0, ...b }, closed, SHIP_WATER.includes(water) ? 'coaster' : undefined);
  if (!way || isSqueezed(t, way, closed)) return 'noShipWay';
  // Where Africa sends grain her ship also needs a place to drop her anchor, and a way from there.
  return SHIP_WATER.includes(water) && sendsGrain(map) && !wayFromAnchor(t, b) ? 'noShipWay' : undefined;
}
const sendsGrain = ({ key }: { key: string }) =>
  !!GUESTS[key]?.some(({ partner }) => PARTNER_DEFS[partner].vessel === 'grainship');
/** Between the pier and the land a barge needs two tiles of water. */
function isSqueezed(t: Town, way: number[], closed: ReadonlySet<number>) {
  const { size, terrain } = t.map;
  const isOpen = (x: number, y: number) =>
    !inside(t, x, y) || (DEEP.includes(terrain[tileAt(t, x, y)]) && !closed.has(tileAt(t, x, y)));
  return way.some((tile) => {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    return ![x - 1, x].some((a) =>
      [y - 1, y].some((b) => isOpen(a, b) && isOpen(a + 1, b) && isOpen(a, b + 1) && isOpen(a + 1, b + 1)),
    );
  });
}
function wharfProblem(t: Town, b: Spot): CoastProblem | undefined {
  const near = nearWater(t, b);
  const best = bestWater(t.map, near);
  if (!best) return 'bank';
  const berth = berthOf(t, b);
  if (shoreSide(t, b) === undefined || !berth) return TOO_SMALL[best] ?? 'shore';
  const water = bestWater(t.map, watersBefore(t, b));
  if (water !== 'river') return TOO_SMALL[water ?? 'closed'];
  // Steps lead down from a bank of one level.
  return t.map.height[tileAt(t, b.x, b.y)] - t.map.height[berth.tile] > 1 ? 'highBank' : undefined;
}

// ---------- salt water ----------
const salt = new WeakMap<Uint8Array, ReadonlySet<number>>();
/** All water of the sea, and so many steps up the rivers that run into it. */
function saltOf(t: Town): ReadonlySet<number> {
  const { terrain, height } = t.map;
  let tiles = salt.get(terrain) as Set<number> | undefined;
  if (!tiles) {
    tiles = new Set<number>();
    let ring: number[] = [];
    for (let tile = 0; tile < terrain.length; tile++) if (terrain[tile] === TERRAIN.sea) ring.push(tile);
    for (const tile of ring) tiles.add(tile);
    for (let step = 0; step < SALT_STEPS; step++) {
      const next: number[] = [];
      for (const tile of ring)
        for (const one of neighbours(t, tile))
          if (!tiles.has(one) && DEEP.includes(terrain[one]) && height[one] === height[tile]) {
            tiles.add(one);
            next.push(one);
          }
      ring = next;
    }
    salt.set(terrain, tiles);
  }
  return tiles;
}

const FOR_EVER: (CoastProblem | undefined)[] = [
  'pool',
  'stream',
  'portRiver',
  'portNarrow',
  'portWide',
  'portBoth',
  'highBank',
];
/** What nobody can change here. A tree can be felled and a street moved, so the player hears this first. */
export function deadEnd(t: Town, b: Spot): CoastProblem | undefined {
  const why = b.kind === 'oysterbed' ? undefined : coastProblem(t, b);
  return FOR_EVER.includes(why) ? why : undefined;
}

interface Search {
  places: [x: number, y: number][];
  /** The tile that is looked at next. */
  next: number;
}
const good = new WeakMap<object, Map<Kind, Search>>();
/** How often a search of the whole coast began. For the tests: a pointer that moves, a month and an order ask for none. */
export const searches = { count: 0 };
function searchOf(t: Town, kind: Kind): Search {
  const water = waterKey(t);
  const known = good.get(water) ?? new Map<Kind, Search>();
  good.set(water, known);
  let search = known.get(kind);
  if (!search) {
    searches.count++;
    search = { places: [], next: 0 };
    known.set(kind, search);
  }
  return search;
}
/** Goes on with a search until this moment. True if it is finished. */
function searchUntil(t: Town, kind: Kind, search: Search, end: number): boolean {
  const { size } = t.map;
  const isPort = kind === 'port' && hasWideWater(t.map);
  const last = size - BUILDINGS[kind].size;
  while (search.next < size * size) {
    const [x, y] = [search.next % size, Math.floor(search.next / size)];
    search.next++;
    if (x > last || y > last) continue;
    const b = { kind, x, y };
    // The quick question first: most of the map is no coast at all.
    const isCoast = isPort ? isHalfInWater(t, b) : shoreSide(t, b) !== undefined;
    if (isCoast && !coastProblem(t, b)) search.places.push([x, y]);
    if (performance.now() >= end) break;
  }
  return search.next >= size * size;
}
/** Every place on this map whose water is right. What stands there is another question. */
export function goodWater(t: Town, kind: Kind): readonly [x: number, y: number][] {
  const search = searchOf(t, kind);
  searchUntil(t, kind, search, Number.POSITIVE_INFINITY);
  return search.places;
}
/** Looks at the coast for a few milliseconds, before the player takes one of these tools. It changes nothing in the town. True if all is
 * known. */
export function prepareCoast(t: Town, kinds: readonly Kind[], time: number): boolean {
  const end = performance.now() + time;
  return !t.rules.coast || kinds.every((kind) => searchUntil(t, kind, searchOf(t, kind), end));
}
