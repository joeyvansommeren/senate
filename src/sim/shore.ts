// Fish, shells, salt and oysters: what lies in the water, what comes back each month, and who may take it. A town from before these
// rules keeps its fish as it was (freePlay.shore is absent, or "old"), and may build at the shore all the same.

import { BUILDINGS } from '../data/buildings';
import { FISHING } from '../data/land';
import {
  FISH_MONTHS,
  type FishWater,
  isShoreKind,
  OYSTERS,
  PANS,
  SHORE_MONTHS,
  STOCK,
  WADERS,
  WEIR,
} from '../data/shore';
import { DEEP, TERRAIN } from '../data/terrain';
import { SHORE_WORDS } from '../data/text/shore';
import { today } from './calendar';
import { add, countMade, type Wait } from './goods';
import { neighbours, tilesIn, tilesOf, xyOf } from './ground';
import type { Fishery, FishGround } from './landing';
import { fisheryAt, fishGrounds } from './landing';
import { weirLine } from './shoreSide';
import { roomFor } from './stores';
import type { Town } from './town';
import type { Bld, FreePlay, Kind, MapDef } from './types';
import { hasLake } from './waters';

type Spot = Pick<Bld, 'x' | 'y'> & { kind: Kind };
type Book = NonNullable<FreePlay['shore']>;
const bookOf = (t: Town): Book | undefined => (t.rules.shore ? t.state.freePlay?.shore : undefined);
/** Do the boats of this town count their fish? */
export const countsFish = (t: Town) => {
  const book = bookOf(t);
  return !!book && !book.old;
};
/** An old town that builds at the shore begins to count its shells, and nothing else. */
export function openShore(t: Town, kind: Kind) {
  const book = t.state.freePlay;
  if (book && isShoreKind(kind)) book.shore ??= { stock: {}, old: true };
}
export const isShoreTime = (t: Town, kind: Kind) =>
  !SHORE_MONTHS[kind] || SHORE_MONTHS[kind].includes(today(t).month);

// ---------- what lies there ----------
const fullOf = (t: Town, tile: number) => (t.map.terrain[tile] === TERRAIN.fish ? STOCK.fish : STOCK.shells);
export const stockAt = (t: Town, tile: number) => bookOf(t)?.stock[tile] ?? fullOf(t, tile);
/** From 0 to 1: how much of a full net comes up. */
const partOf = (units: number, full: number) => Math.min(1, units / (full * STOCK.half));
export const catchPart = (t: Town, tile: number) => partOf(stockAt(t, tile), fullOf(t, tile));
export const isThin = (t: Town, tile: number) => stockAt(t, tile) <= fullOf(t, tile) * STOCK.half;
export function takeFrom(t: Town, tile: number, units: number) {
  const book = bookOf(t);
  if (book) book.stock[tile] = Math.max(0, stockAt(t, tile) - units);
}
const grown = (units: number, full: number) =>
  Math.min(full, units + Math.max(STOCK.least, Math.round(units * STOCK.grows * (1 - units / full))));
/** The first of the month: what was left alone has young ones. */
export function growStocks(t: Town) {
  const stock = bookOf(t)?.stock;
  if (!stock) return;
  for (const key of Object.keys(stock)) {
    const full = fullOf(t, Number(key));
    const units = grown(stock[Number(key)], full);
    if (units >= full) delete stock[Number(key)];
    else stock[Number(key)] = units;
  }
}

// ---------- fish ----------
const waters = new WeakMap<Uint8Array, Map<number, FishWater>>();
/** What kind of water this ground is. The months of its fish hang on it. */
export function waterOf(t: Town, { tiles }: Pick<FishGround, 'tiles'>): FishWater {
  const known = waters.get(t.map.terrain) ?? new Map<number, FishWater>();
  waters.set(t.map.terrain, known);
  let water = known.get(tiles[0]);
  if (!water) {
    const { terrain } = t.map;
    const isAtSea = tiles.some((tile) => neighbours(t, tile).some((next) => terrain[next] === TERRAIN.sea));
    // So near to the water of the river: behind the bank of sand, or where the river runs out.
    const hasRiver = (within: number) =>
      terrain.some(
        (kind, one) => kind === TERRAIN.water && tiles.some((tile) => near(t, tile, one) <= within),
      );
    if (!isAtSea) water = hasLake(t.map) ? 'lake' : 'river';
    else water = hasRiver(3) ? 'lagoon' : hasRiver(6) ? 'river' : 'sea';
    known.set(tiles[0], water);
  }
  return water;
}
/** The part of an average month that the fish of this month are. */
export const monthPart = (t: Town, ground: FishGround, month = today(t).month) =>
  FISH_MONTHS[waterOf(t, ground)][month - FISHING.months[0]] ?? 0;

export interface Taker {
  id: number;
  /** Units a year from a ground that never ends. */
  most: number;
  leaves: boolean;
  /** The months of the year in which it takes, and how much of an average one. */
  part: (month: number) => number;
  /** Months of a whole year. */
  months: number;
}
/** What each of them brings in the next twelve months from a ground with so many units, if all of them go on as now. */
export function yearFrom(t: Town, tile: number, takers: Taker[]): Map<number, number> {
  const full = fullOf(t, tile);
  const all = new Map(takers.map(({ id }) => [id, 0]));
  let units = stockAt(t, tile);
  const { month: first } = today(t);
  for (let i = 0; i < 12; i++) {
    const month = ((first - 1 + i) % 12) + 1;
    for (const { id, most, leaves, part, months } of takers) {
      if (leaves && units <= full * STOCK.half) continue;
      const some = Math.min(units, (most / months) * part(month) * partOf(units, full));
      units -= some;
      all.set(id, all.get(id)! + some);
    }
    units = grown(units, full);
  }
  return all;
}

// ---------- the weir ----------
/** The ground whose fish swim into the traps: the nearest one by water, at any side of it. */
export function groundOfWeir(t: Town, b: Pick<Bld, 'x' | 'y'>): FishGround | undefined {
  const line = weirLine(t, b.x, b.y);
  if (!line) return undefined;
  const beside = [...new Set(line.tiles.flatMap((tile) => [tile, ...neighbours(t, tile)]))];
  let best: { ground: FishGround; steps: number } | undefined;
  for (const ground of fishGrounds(t))
    for (const tile of beside) {
      const steps = ground.ways.get(tile)?.steps;
      if (steps !== undefined && steps < (best?.steps ?? Number.POSITIVE_INFINITY)) best = { ground, steps };
    }
  return best?.ground;
}

// ---------- shells ----------
const beds = new WeakMap<MapDef['terrain'], number[][]>();
const near = (t: Town, a: number, b: number) => {
  const [[ax, ay], [bx, by]] = [xyOf(t, a), xyOf(t, b)];
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};
/** Low water beside the land, where a man can stand, on a map with a sea. Tiles that lie together are one ground. */
export function shellGrounds(t: Town): number[][] {
  const { terrain } = t.map;
  let grounds = beds.get(terrain);
  if (grounds) return grounds;
  grounds = [];
  if (terrain.includes(TERRAIN.sea))
    terrain.forEach((kind, tile) => {
      if (kind !== TERRAIN.water || neighbours(t, tile).every((next) => DEEP.includes(terrain[next]))) return;
      const ground = grounds!.find(([first]) => near(t, first, tile) <= WADERS.ground);
      if (ground) ground.push(tile);
      else grounds!.push([tile]);
    });
  beds.set(terrain, grounds);
  return grounds;
}
const reaches = (t: Town, { x, y, kind }: Spot, tile: number, within: number) => {
  const [tx, ty] = xyOf(t, tile);
  const last = BUILDINGS[kind].size - 1;
  return Math.max(x - tx, tx - x - last, y - ty, ty - y - last) <= within;
};
/** The tiles where the people of a hut here wade: all in one ground, the one with the most of them. */
export function flatsOf(t: Town, b: Spot): number[] {
  let best: number[] = [];
  for (const ground of shellGrounds(t)) {
    // Between the stakes of a bed one can stand as well.
    const isOpen = (tile: number) => !t.buildingAt[tile] || t.bld(t.buildingAt[tile])?.kind === 'oysterbed';
    const tiles = ground.filter((tile) => isOpen(tile) && reaches(t, b, tile, WADERS.within));
    if (tiles.length > best.length) best = tiles;
  }
  return best.length >= WADERS.tiles ? best : [];
}
/** The first tile of the ground, which is its name in the book. */
export const shellsOf = (t: Town, b: Spot): number | undefined => {
  const [tile] = flatsOf(t, b);
  return tile === undefined ? undefined : shellGrounds(t).find((ground) => ground.includes(tile))![0];
};

// ---------- oysters ----------
/** The hut that looks after a bed here. */
export const hutOf = (t: Town, bed: Pick<Bld, 'x' | 'y'>, isPlan = false): Bld | undefined =>
  t
    .listOf('shorehut', ['shorehut'])
    .find(
      (b) =>
        (isPlan || (!b.site && !b.paused)) &&
        tilesIn(t, bed.x, bed.y, BUILDINGS.oysterbed.size).some((tile) =>
          reaches(t, b, tile, OYSTERS.within),
        ),
    );
export const bedsOf = (t: Town, hut: Bld) =>
  t.listOf('oysterbed', ['oysterbed']).filter((bed) => hutOf(t, bed, true) === hut);
export const isFullBed = (bed: Bld) => (bed.grown ?? 0) >= OYSTERS.months;
const bring = (t: Town, hut: Bld, units: number) => {
  const some = Math.min(units, roomFor(t, hut, 'shellfish'));
  if (some <= 0) return 0;
  add(hut, 'shellfish', some);
  countMade(t, 'shellfish', some);
  return some;
};
function stepBeds(t: Town) {
  const { month } = today(t);
  for (const bed of t.listOf('oysterbed', ['oysterbed'])) {
    const hut = bed.site ? undefined : hutOf(t, bed);
    // In July and August the hut has no people, and the oysters grow without them.
    if (!hut || (!hut.staffed && isShoreTime(t, 'shorehut'))) continue;
    if (!isFullBed(bed)) bed.grown = (bed.grown ?? 0) + 1;
    else bring(t, hut, OYSTERS.gives[month] ?? 0);
  }
}
/** Why nobody can take all of them now. Empty if they can. */
export function whyNotAll(t: Town, bed: Bld): string {
  const hut = hutOf(t, bed);
  if (!isFullBed(bed)) return SHORE_WORDS.young;
  if (!hut?.staffed) return SHORE_WORDS.noHut;
  return roomFor(t, hut, 'shellfish') < OYSTERS.all ? SHORE_WORDS.noRoom : '';
}
/** Good for one supper of the whole town. Then the twigs are bare again. */
export function takeAllOysters(t: Town, id: number): string {
  const bed = t.bld(id);
  if (bed?.kind !== 'oysterbed') return '';
  const why = whyNotAll(t, bed);
  if (why) return why;
  bring(t, hutOf(t, bed)!, OYSTERS.all);
  bed.grown = 0;
  t.revision++;
  return '';
}

// ---------- the choice ----------
export const mayChoose = (t: Town, b: Bld) =>
  !b.site && (b.kind === 'shorehut' || b.kind === 'weir' || b.kind === 'landing') && !!stockOfWork(t, b);
/** "Leave enough" is the marked answer. Then nobody goes out while less than half is left. */
export function setTakes(t: Town, id: number, all: boolean) {
  const b = t.bld(id);
  if (!b || !!b.takes === all) return;
  const set = (now: boolean) => {
    const one = t.bld(id);
    if (!one) return;
    if (now) one.takes = 'all';
    else delete one.takes;
    t.revision++;
  };
  set(all);
  t.remember(() => set(!all));
}

// ---------- what the seasons ask ----------
/** The ground from which this place takes: its name in the book. Undefined where nobody counts. */
export function stockOfWork(
  t: Town,
  b: Spot & { id?: number },
): { tile: number; tiles: number[] } | undefined {
  if (b.kind === 'shorehut') {
    const tile = shellsOf(t, b);
    return tile === undefined ? undefined : { tile, tiles: flatsOf(t, b) };
  }
  if (!countsFish(t)) return undefined;
  const ground =
    b.kind === 'weir'
      ? groundOfWeir(t, b)
      : b.kind === 'landing'
        ? (fisheryAt(t, { id: b.id ?? 0, ...b }) as Fishery | undefined)?.ground
        : undefined;
  return ground && { tile: ground.tiles[0], tiles: ground.tiles };
}
/** The part of its full yield that this place gives now. */
export function shorePart(t: Town, b: Bld): number {
  const stock = stockOfWork(t, b);
  if (!stock) return b.kind === 'shorehut' ? 0 : 1;
  return !b.takes && isThin(t, stock.tile) ? 0 : catchPart(t, stock.tile);
}
export function tookFromShore(t: Town, b: Bld, units: number) {
  const stock = stockOfWork(t, b);
  if (stock) takeFrom(t, stock.tile, units);
}

/** The first tick of taxes in each month. */
export function stepShore(t: Town) {
  if (!bookOf(t)) return;
  growStocks(t);
  stepBeds(t);
}
/** Why a place at the water rests. */
export function shoreWait(t: Town, b: Bld): Wait | undefined {
  if (!isShoreTime(t, b.kind)) return { why: 'rest', text: SHORE_WORDS.rests[b.kind as 'weir'] };
  const stock = stockOfWork(t, b);
  if (stock && !b.takes && isThin(t, stock.tile)) return { why: 'rest', text: SHORE_WORDS.leaves };
  return undefined;
}

/** Is the sea so near to a square of sand here? */
export const isNearSea = (t: Town, b: Spot) =>
  t.map.terrain.some((kind, tile) => kind === TERRAIN.sea && reaches(t, b, tile, PANS.sea));
export const hasSea = (t: Pick<Town, 'map'>) => t.map.terrain.includes(TERRAIN.sea);
/** Why this kind has nothing to do here. */
export function shoreProblem(t: Town, { kind, x, y }: Spot) {
  const b = { kind, x, y };
  if (kind === 'shorehut') return flatsOf(t, b).length ? undefined : 'flats';
  if (kind === 'pans') return isNearSea(t, b) ? undefined : 'seaNear';
  if (kind === 'weir') return groundOfWeir(t, b) ? undefined : 'fish';
  if (kind !== 'oysterbed') return undefined;
  const hut = hutOf(t, b, true);
  if (!hut) return 'hut';
  return bedsOf(t, hut).length >= OYSTERS.most ? 'beds' : undefined;
}
export const isWeirPlace = (t: Town, x: number, y: number) => {
  const line = weirLine(t, x, y);
  return !!line && line.width <= WEIR.widest;
};
/** Tiles on which a building in the water stands, for who asks what it closes. */
export const wetTiles = (t: Town, b: Bld) =>
  (b.kind === 'weir' ? weirLine(t, b.x, b.y)?.tiles : tilesOf(t, b)) ?? [];
