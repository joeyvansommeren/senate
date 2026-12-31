// The land of the farmhouses: which tile can be sown, and who works it. What happens there in a year stands in fieldWork.ts.
import { CROPS, FIELDS } from '../data/fields';
import { TERRAIN } from '../data/terrain';
import { isWaterLand } from './aqueduct';
import { pieceAt } from './beautyLayout';
import { crossingAt } from './crossingLine';
import { soilAt } from './ditches';
import { dug } from './ditchLine';
import { xyOf } from './ground';
import { groveAt } from './groveLand';
import { waterNow } from './irrigation';
import type { Town } from './town';
import type { Bld, Field, FieldCrop } from './types';
import { type Place, type Ways, waysOnFoot, withoutFerries } from './ways';

/** This town has farmhouses. An older one keeps its farms, its bean fields and its gardens. */
export const hasFields = (t: Town) => !!t.state.freePlay?.fields;
export const fieldAt = (t: Town, tile: number): Field | undefined => t.state.freePlay?.fields?.[tile];
/** Nothing and nobody lays its streets or its walls over a field by itself. Only the player does. */
export const isField = (t: Town, tile: number) => fieldAt(t, tile) !== undefined || !!groveAt(t, tile);

// ---------- the ground ----------
const GRASS: number[] = [TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry];
export type Soil = 'good' | 'grass';
export function soilOf(t: Town, tile: number): Soil | undefined {
  const land = soilAt(t, tile);
  if (land === TERRAIN.farmland) return 'good';
  return GRASS.includes(land) ? 'grass' : undefined;
}
export const isWet = (t: Town, tile: number) => waterNow(t).wet.has(tile);
/** It is wet in the months in which something grows. For what a tile can take, and what it will give. */
export const isWatered = (t: Town, tile: number) => waterNow(t).promised.has(tile);
/** What this tile gives now, as a part of good dry land. */
export function richness(t: Town, tile: number, wet = isWatered(t, tile)) {
  const soil = soilOf(t, tile);
  return soil ? FIELDS.soil[soil] + (wet ? FIELDS.water[soil] : 0) : 0;
}
/** Something stands here, so nothing can grow. */
export const isBuiltOver = (t: Town, tile: number) =>
  !!t.buildingAt[tile] ||
  !!t.state.roads[tile] ||
  dug(t, tile) ||
  !!pieceAt(t, tile) ||
  isWaterLand(t, tile) ||
  !!crossingAt(t, tile) ||
  !!groveAt(t, tile);

/** Something was built over this vine or this tree. */
export const isGroveGone = (t: Town, tile: number) =>
  !!t.buildingAt[tile] ||
  !!t.state.roads[tile] ||
  dug(t, tile) ||
  !!pieceAt(t, tile) ||
  isWaterLand(t, tile) ||
  !!crossingAt(t, tile);

// ---------- who works it ----------
interface House {
  b: Bld;
  /** Tiles near enough, with the way to them, as soon as somebody asks: waysOf(). A ditch without planks cuts them off. */
  ways?: Ways;
  /** The same ways with every tile that they cross. To go round a rock a man may leave the reach for a moment. */
  walks?: Ways;
  /** Its fields, in the order in which they are cut: row by row, there and back. */
  tiles: number[];
}
interface Land {
  revision: number;
  houses: Map<number, House>;
}
const known = new WeakMap<Town, Land>();
/** A way round a house may be longer than the reach. */
const LONGEST_WAY = 2 * FIELDS.reach + 5;
const SIZE = 3;

export function isInReach(t: Town, { x, y }: { x: number; y: number }, tile: number) {
  const [a, b] = xyOf(t, tile);
  const { reach } = FIELDS;
  return a >= x - reach && b >= y - reach && a < x + SIZE + reach && b < y + SIZE + reach;
}
/** The square of the distance to the nearest wall. */
export function farFrom(t: Town, { x, y }: { x: number; y: number }, tile: number) {
  const [a, b] = xyOf(t, tile);
  const across = Math.max(x - a, 0, a - x - SIZE + 1);
  const down = Math.max(y - b, 0, b - y - SIZE + 1);
  return across ** 2 + down ** 2;
}
/** "taken" is where the house itself will stand. */
export const waysToFields = (t: Town, house: Place, taken?: ReadonlySet<number>): Ways =>
  nearOnes(t, house, waysOnFoot(t, house, LONGEST_WAY, withoutFerries(t, taken)));
const nearOnes = (t: Town, house: Place, ways: Ways): Ways =>
  new Map([...ways].filter(([tile]) => isInReach(t, house, tile)));
function waysOf(t: Town, house: House): Ways {
  house.walks ??= waysOnFoot(t, house.b, LONGEST_WAY, withoutFerries(t));
  house.ways ??= nearOnes(t, house.b, house.walks);
  return house.ways;
}
/** One row goes to the right and the next one to the left, so that the men never walk back. */
function inRows(t: Town, tiles: number[]) {
  const { size } = t.map;
  const place = (tile: number) => {
    const row = Math.floor(tile / size);
    return row * size + (row % 2 ? size - 1 - (tile % size) : tile % size);
  };
  return tiles.sort((a, b) => place(a) - place(b));
}

/** After each change of the layout. A field stays with its house as long as that stands and a way leads there. Then the
 * nearest house with free hands takes it. What is built over is gone. */
export function shareFields(t: Town) {
  const fields = t.state.freePlay?.fields;
  if (!fields) return;
  const houses = new Map<number, House>();
  const farmhouses = t.state.blds.filter(({ kind }) => kind === 'farmhouse');
  const tiles = Object.keys(fields).map(Number);
  for (const b of farmhouses) houses.set(b.id, { b, tiles: [] });
  const lost: number[] = [];
  for (const tile of tiles) {
    if (isBuiltOver(t, tile) || !soilOf(t, tile)) {
      delete fields[tile];
      continue;
    }
    const house = houses.get(fields[tile].farm);
    if (house && waysOf(t, house).has(tile) && house.tiles.length < FIELDS.most) house.tiles.push(tile);
    else lost.push(tile);
  }
  const land: Land = { revision: t.revision, houses };
  known.set(t, land);
  for (const { tile, farm } of findHands(t, lost, new Set(lost))) {
    fields[tile].farm = farm;
    if (farm) houses.get(farm)!.tiles.push(tile);
  }
  for (const house of houses.values()) inRows(t, house.tiles);
}
function landOf(t: Town): Land {
  const land = known.get(t);
  if (land) return land;
  shareFields(t);
  return known.get(t) ?? { revision: t.revision, houses: new Map() };
}
/** The fields of a house, in the order in which its men cut them. */
export const fieldsOf = (t: Town, id: number) => landOf(t).houses.get(id)?.tiles ?? [];
export function wayToField(t: Town, id: number) {
  const house = landOf(t).houses.get(id);
  return house && waysOf(t, house);
}
/** For the walk itself: also over tiles that lie beyond its land. */
export function walkToField(t: Town, id: number) {
  const house = landOf(t).houses.get(id);
  if (house) waysOf(t, house);
  return house?.walks;
}
export const roomOfHouse = (t: Town, id: number) => FIELDS.most - fieldsOf(t, id).length;

/** For each of these tiles the nearest house with a free hand, one tile after the other. 0 = nobody. A tile that has a
 * house already keeps it. */
export function findHands(
  t: Town,
  tiles: number[],
  lost: ReadonlySet<number> = new Set(),
  /** A house that goes away. */
  without = 0,
): { tile: number; farm: number }[] {
  // Only the houses near this stroke matter.
  const houses = [...landOf(t).houses.values()]
    .filter(
      ({ b, tiles: own }) =>
        b.id !== without && own.length < FIELDS.most && tiles.some((tile) => isInReach(t, b, tile)),
    )
    .map((house) => ({ b: house.b, ways: waysOf(t, house), room: FIELDS.most - house.tiles.length }));
  return tiles.map((tile) => {
    // shareFields() has looked at it: whoever has a house here can also reach it.
    const now = lost.has(tile) ? 0 : fieldAt(t, tile)?.farm;
    if (now) return { tile, farm: now };
    let best: (typeof houses)[number] | undefined;
    let near = Number.POSITIVE_INFINITY;
    for (const house of houses) {
      if (house.room <= 0 || !house.ways.has(tile)) continue;
      const far = farFrom(t, house.b, tile);
      if (far >= near) continue;
      [best, near] = [house, far];
    }
    if (best) best.room--;
    return { tile, farm: best?.b.id ?? 0 };
  });
}

/** Is there a house near enough, also if all its hands are taken? */
export const hasHouseNear = (t: Town, tile: number) =>
  t.listOf('farmhouses', ['farmhouse']).some((b) => isInReach(t, b, tile));
/** Units that this crop gives here in a usual year. Barley stands poor ground better than the others. */
export function unitsOf(t: Town, crop: FieldCrop, tile: number, wet?: boolean) {
  const { units, onGrass } = CROPS[crop];
  const more = onGrass !== undefined && soilOf(t, tile) === 'grass' ? onGrass - FIELDS.soil.grass : 0;
  return units * (richness(t, tile, wet) + more);
}
/** An older town keeps the crops that it began with. */
export const hasCrop = (t: Town, crop: FieldCrop) => crop !== 'barley' || !!t.state.freePlay?.barley;
