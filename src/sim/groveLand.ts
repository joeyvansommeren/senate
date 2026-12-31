// The ground of the vines and the olive trees: what a hill is, which plant stands where, and which press tends it. What
// happens there in a year stands in groves.ts.
import { BUILDINGS } from '../data/buildings';
import { TERRAIN } from '../data/terrain';
import { GROVE, PLANTS, PRESSES } from '../data/vines';
import { springsOf } from './aqueduct';
import { xyOf } from './ground';
import type { Town } from './town';
import type { Bld, Grove, MapDef, Plant } from './types';
import { type Place, type Ways, waysOnFoot, withoutFerries } from './ways';

export const groveAt = (t: Town, tile: number): Grove | undefined => t.state.freePlay?.groves?.[tile];
export const isPress = ({ kind }: Pick<Bld, 'kind'>) => PRESSES.includes(kind);
export const plantOf = ({ kind }: Pick<Bld, 'kind'>): Plant =>
  kind === PLANTS.vine.press ? 'vine' : 'olive';

// ---------- the book ----------
/** Plants that came and went since the town was opened: planted, taken away by the player, and lost below something new. As the
 * goods and the coins have their books. It is not saved. */
export interface GroveBook {
  laid: number;
  taken: number;
  lost: number;
}
const books = new WeakMap<Town, GroveBook>();
export function groveBook(t: Town): GroveBook {
  let book = books.get(t);
  if (!book) {
    book = { laid: 0, taken: 0, lost: 0 };
    books.set(t, book);
  }
  return book;
}

// ---------- the ground ----------
/** Beside these the grass is long and green. */
const FRESH: number[] = [TERRAIN.water, TERRAIN.fish, TERRAIN.ford];
const hills = new WeakMap<MapDef, Uint8Array>();
/** Dry ground, or grass above the plain that is near a step and not near fresh water. The ground is painted from the same
 * list, so whoever changes it changes the picture too. A cleared tree makes another map, and that is read again. */
function hillsOf(map: MapDef): Uint8Array {
  const known = hills.get(map);
  if (known) return known;
  const { size, height, terrain } = map;
  const ponds = new Set(springsOf(map).map(({ tile }) => tile));
  /** Is there such a tile within so many steps of this one? */
  const isNear = (tile: number, is: (other: number) => boolean) => {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    for (let j = -GROVE.step; j <= GROVE.step; j++)
      for (let i = Math.abs(j) - GROVE.step; i <= GROVE.step - Math.abs(j); i++) {
        if (x + i < 0 || y + j < 0 || x + i >= size || y + j >= size) continue;
        if (is((y + j) * size + x + i)) return true;
      }
    return false;
  };
  const found = Uint8Array.from(terrain, (land, tile) => {
    if (land === TERRAIN.dry) return 1;
    if (land !== TERRAIN.grass || height[tile] < 1) return 0;
    if (!isNear(tile, (other) => height[other] !== height[tile])) return 0;
    return Number(!isNear(tile, (other) => FRESH.includes(terrain[other]) || ponds.has(other)));
  });
  dropCrumbs(found, size);
  hills.set(map, found);
  return found;
}
/** A few lonely tiles are no hill: nobody would see them. */
function dropCrumbs(found: Uint8Array, size: number) {
  const seen = new Uint8Array(found.length);
  for (let start = 0; start < found.length; start++) {
    if (!found[start] || seen[start]) continue;
    seen[start] = 1;
    const patch = [start];
    // The list grows while we walk over it.
    for (const tile of patch) {
      const x = tile % size;
      const beside = [x > 0 ? tile - 1 : -1, x < size - 1 ? tile + 1 : -1, tile - size, tile + size];
      for (const next of beside) {
        if (!found[next] || seen[next]) continue;
        seen[next] = 1;
        patch.push(next);
      }
    }
    if (patch.length < GROVE.patch) for (const tile of patch) found[tile] = 0;
  }
}
export const isHill = ({ map }: Pick<Town, 'map'>, tile: number) => hillsOf(map)[tile] === 1;

/** Tiles from the first house within which a hill is "behind us", and the hill tiles that a press needs around it. */
const NEAR = 24;
const ENOUGH = 30;
/** By the heights: a cleared tree makes another map, on the same hills. */
const nearest = new WeakMap<MapDef['height'], number | undefined>();
/** The middle of the nearest piece of hill that is large enough for a press and its plants. Undefined if there is none. */
export function hillNear({ map }: Pick<Town, 'map'>): number | undefined {
  if (nearest.has(map.height)) return nearest.get(map.height);
  const { size } = map;
  const land = hillsOf(map);
  const home = map.places.family ?? map.gate;
  const [hx, hy] = [home % size, Math.floor(home / size)];
  const half = GROVE.reach + 1;
  let [best, near] = [undefined as number | undefined, Number.POSITIVE_INFINITY];
  for (let y = Math.max(half, hy - NEAR); y <= Math.min(size - 1 - half, hy + NEAR); y++)
    for (let x = Math.max(half, hx - NEAR); x <= Math.min(size - 1 - half, hx + NEAR); x++) {
      const far = Math.hypot(x - hx, y - hy);
      if (far >= near || far > NEAR) continue;
      let hill = 0;
      for (let j = -half; j <= half; j++)
        for (let i = -half; i <= half; i++) hill += land[(y + j) * size + x + i];
      if (hill >= ENOUGH) [best, near] = [y * size + x, far];
    }
  nearest.set(map.height, best);
  return best;
}

// ---------- who tends it ----------
/** A way round a house may be longer than the reach. */
const LONGEST_WAY = 2 * GROVE.reach + 5;
export function isNearPress({ map }: Pick<Town, 'map'>, { kind, x, y }: Omit<Place, 'id'>, tile: number) {
  const { size } = BUILDINGS[kind];
  const [a, b] = [tile % map.size, Math.floor(tile / map.size)];
  const { reach } = GROVE;
  return a >= x - reach && b >= y - reach && a < x + size + reach && b < y + size + reach;
}
/** The square of the distance to the nearest wall. */
export function farFromPress(t: Town, { kind, x, y }: Omit<Place, 'id'>, tile: number) {
  const last = BUILDINGS[kind].size - 1;
  const [a, b] = xyOf(t, tile);
  return Math.max(x - a, 0, a - x - last) ** 2 + Math.max(y - b, 0, b - y - last) ** 2;
}
/** Every tile that they reach on foot. A way round a rock can leave the land of the press and come back, so these are more
 * tiles than it tends: ask isNearPress() too. Never over a ferry: see planStaff() in staff.ts. "taken" is where the press itself will stand. */
export const waysToPlants = (t: Town, press: Place, taken?: ReadonlySet<number>): Ways =>
  waysOnFoot(t, press, LONGEST_WAY, withoutFerries(t, taken));

interface House {
  b: Bld;
  ways?: Ways;
  /** Its plants, row by row, there and back. */
  tiles: number[];
}
const known = new WeakMap<Town, { revision: number; houses: Map<number, House> }>();
const waysOf = (t: Town, house: House) => {
  house.ways ??= waysToPlants(t, house.b);
  return house.ways;
};
/** One row goes to the right and the next one to the left, so that the pickers never walk back. */
export function inRows(t: Town, tiles: number[]) {
  const { size } = t.map;
  const place = (tile: number) => {
    const row = Math.floor(tile / size);
    return row * size + (row % 2 ? size - 1 - (tile % size) : tile % size);
  };
  return tiles.sort((a, b) => place(a) - place(b));
}

/** After each change of the layout. A plant stays with its press as long as that stands and a way leads there. Then the
 * nearest press of its kind with free hands takes it. What is built over is gone. */
export function shareGroves(t: Town, isBuiltOver: (tile: number) => boolean) {
  const groves = t.state.freePlay?.groves;
  const houses = new Map<number, House>();
  known.set(t, { revision: t.revision, houses });
  if (!t.rules.vines) return;
  for (const b of t.state.blds) if (isPress(b)) houses.set(b.id, { b, tiles: [] });
  if (!groves) return;
  const lost: number[] = [];
  for (const tile of Object.keys(groves).map(Number)) {
    if (isBuiltOver(tile)) {
      delete groves[tile];
      groveBook(t).lost++;
      continue;
    }
    const house = houses.get(groves[tile].press);
    if (
      house &&
      isNearPress(t, house.b, tile) &&
      waysOf(t, house).has(tile) &&
      house.tiles.length < GROVE.most
    )
      house.tiles.push(tile);
    else {
      groves[tile].press = 0;
      lost.push(tile);
    }
  }
  for (const tile of lost) {
    const press = pressFor(t, groves[tile].plant, tile);
    groves[tile].press = press;
    if (press) houses.get(press)!.tiles.push(tile);
  }
  for (const house of houses.values()) inRows(t, house.tiles);
}
const housesOf = (t: Town) => known.get(t)?.houses ?? new Map<number, House>();
/** The plants of a press, in the order in which they are picked. */
export const plantsOf = (t: Town, id: number) => housesOf(t).get(id)?.tiles ?? [];
export const roomOfPress = (t: Town, id: number) => GROVE.most - plantsOf(t, id).length;
export function wayToPlant(t: Town, id: number) {
  const house = housesOf(t).get(id);
  return house && waysOf(t, house);
}
/** The nearest press of this plant with a free hand, 0 = none. "used" counts plants that come with the same stroke.
 * With "own" only that press counts. */
export function pressFor(
  t: Town,
  plant: Plant,
  tile: number,
  used?: ReadonlyMap<number, number>,
  own?: number,
): number {
  let [best, near] = [0, Number.POSITIVE_INFINITY];
  for (const house of housesOf(t).values()) {
    const { b, tiles } = house;
    if (own !== undefined && b.id !== own) continue;
    if (b.kind !== PLANTS[plant].press || !isNearPress(t, b, tile)) continue;
    if (tiles.length + (used?.get(b.id) ?? 0) >= GROVE.most || !waysOf(t, house).has(tile)) continue;
    const far = farFromPress(t, b, tile);
    if (far < near) [best, near] = [b.id, far];
  }
  return best;
}
/** Is there such a press near enough, also if all its hands are taken? */
export const hasPressNear = (t: Town, plant: Plant, tile: number) =>
  [...housesOf(t).values()].some(({ b }) => b.kind === PLANTS[plant].press && isNearPress(t, b, tile));
