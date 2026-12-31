// The door to the fields for the panels and the players: look at a stroke of the brush, sow it, and ask what a house does.

import { BUILDINGS } from '../data/buildings';
import { CROPS, FIELD_CROPS, FIELDS } from '../data/fields';
import { FIELD_WORDS } from '../data/text/fields';
import { MONTH } from '../data/year';
import { today } from './calendar';
import {
  farFrom,
  fieldAt,
  fieldsOf,
  findHands,
  hasCrop,
  hasFields,
  hasHouseNear,
  isBuiltOver,
  isWatered,
  richness,
  roomOfHouse,
  type Soil,
  soilOf,
  unitsOf,
  waysToFields,
  wayToField,
} from './fieldLand';
import { type CropCounts, countsOf, type FarmMonth, timesAYear, yearOf, yieldOfFarm } from './fieldWork';
import { neighbours, type PlaceProblem, placeProblem, tilesIn } from './ground';
import { losersOf } from './land';
import { landAt } from './pitLand';
import { monthsFrom } from './seasons';
import { siteTicks } from './sites';
import type { Town } from './town';
import type { Bld, Field, FieldCrop, Good, LandShare } from './types';

export { fieldAt, fieldsOf, hasCrop, hasFields, roomOfHouse, soilOf } from './fieldLand';
export {
  beansPay,
  type CropHarvest,
  type FarmMonth,
  farmYear,
  fieldLook,
  harvestOf,
  type IdleFarm,
  idleAfterHarvest,
  workedTiles,
  yearWith,
  yieldOfFarm,
} from './fieldWork';

/** What a tile lacks, so that a panel can help: a new house, another crop, a ditch. */
export type Lack = 'taken' | 'soil' | 'house' | 'hands' | 'water' | 'money';
export interface FieldPreviewTile {
  tile: number;
  /** The house that will work it, 0 = none. It keeps the tile as long as it stands and a way leads there. */
  farm: number;
  /** Units a year. */
  units: number;
  soil?: Soil;
  wet: boolean;
  /** This crop grows here already. It costs nothing, and it goes on growing. */
  same: boolean;
  lack?: Lack;
  /** The words for it. Empty if it can be sown. */
  why: string;
}
export interface FieldPreview {
  crop: FieldCrop;
  tiles: FieldPreviewTile[];
  cost: number;
  /** Why nothing of all this can be sown. Empty if something can. */
  why: string;
  /** Units a year of everything that is new. */
  gives: Partial<Record<Good, number>>;
  /** Tiles where another crop goes, and how far it has grown, 0 to 1. What is cut already is no loss. */
  replaces: { tile: number; crop: FieldCrop; grown: number }[];
}

/** A pure and quick look, to be asked for each new tile under the pointer. */
export function previewFields(t: Town, crop: FieldCrop, drag: number[]): FieldPreview {
  const all = [...new Set(drag)].filter(
    (tile) => Number.isInteger(tile) && tile >= 0 && tile < t.map.size ** 2,
  );
  const { coins, good } = CROPS[crop];
  const no = (why: string): FieldPreview => ({ crop, tiles: [], cost: 0, why, gives: {}, replaces: [] });
  if (!hasFields(t) || !hasCrop(t, crop)) return no(FIELD_WORDS.closed);
  if (!all.length) return no(FIELD_WORDS.nothing);
  const lacks = new Map(all.map((tile) => [tile, lackOf(t, crop, tile)]));
  const free = all.filter((tile) => !lacks.get(tile));
  const hands = new Map(findHands(t, free).map(({ tile, farm }) => [tile, farm]));
  let purse = t.state.money - t.creditLimit;
  let cost = 0;
  const tiles = all.map((tile): FieldPreviewTile => {
    const farm = hands.get(tile) ?? 0;
    const same = fieldAt(t, tile)?.crop === crop;
    let lack = lacks.get(tile) ?? (farm ? undefined : 'hands');
    if (!lack && !same) {
      if (purse < coins) lack = 'money';
      else {
        purse -= coins;
        cost += coins;
      }
    }
    return {
      tile,
      farm: lack ? 0 : farm,
      units: lack ? 0 : unitsOf(t, crop, tile) * timesAYear(crop),
      soil: soilOf(t, tile),
      wet: isWatered(t, tile),
      same,
      lack,
      why: lack ? FIELD_WORDS[lack] : '',
    };
  });
  const fresh = freshOf(tiles);
  const units = fresh.reduce((sum, one) => sum + one.units, 0);
  return {
    crop,
    tiles,
    cost,
    why: fresh.length ? '' : (tiles.find(({ why }) => why)?.why ?? FIELD_WORDS.same),
    gives: units ? { [good]: units } : {},
    replaces: fresh.flatMap(({ tile }) => {
      const old = fieldAt(t, tile);
      return old ? { tile, crop: old.crop, grown: old.cut ? 0 : old.grown / 1000 } : [];
    }),
  };
}
const freshOf = (tiles: FieldPreviewTile[]) => tiles.filter(({ lack, same }) => !lack && !same);
function lackOf(t: Town, crop: FieldCrop, tile: number): Lack | undefined {
  if (isBuiltOver(t, tile)) return 'taken';
  if (!soilOf(t, tile)) return 'soil';
  if (!hasHouseNear(t, tile)) return 'house';
  return CROPS[crop].isPicked && !isWatered(t, tile) ? 'water' : undefined;
}

export interface FieldChanges {
  /** Each house that gets new tiles, with its year before and after. */
  farms: { id: number; tiles: number; room: number; before: FarmMonth[]; after: FarmMonth[] }[];
  /** Flocks and herds that lose ground. */
  loses: LandShare[];
}
/** What a stroke changes besides its tiles. This is slower: ask it when the pointer rests or once for each new tile. */
export function changesOf(t: Town, { crop, tiles }: FieldPreview): FieldChanges {
  const fresh = freshOf(tiles);
  const isHelped = t.state.policy.harvest === 'help';
  const farms = [...new Set(tiles.map(({ farm }) => farm).filter(Boolean))].map((id) => {
    const before = countsOf(t, id);
    const after: CropCounts = { ...before };
    let sum = fieldsOf(t, id).length;
    for (const { tile, farm } of fresh) {
      if (farm !== id) continue;
      const old = fieldAt(t, tile);
      if (old?.farm) after[old.crop]!--;
      else sum++;
      after[crop] = (after[crop] ?? 0) + 1;
    }
    const room = FIELDS.most - sum;
    return { id, tiles: sum, room, before: yearOf(before, isHelped), after: yearOf(after, isHelped) };
  });
  const taken = fresh.map(({ tile }) => tile);
  return { farms, loses: losersOf(t, taken, true) };
}

/** Sows every tile of the stroke that can be sown. False if there is none. Between beginStroke() and endStroke() all of it
 * is one thing to take back. */
export function sowFields(t: Town, crop: FieldCrop, drag: number[]): boolean {
  const { tiles, cost, why } = previewFields(t, crop, drag);
  if (why) return false;
  const { fields } = t.state.freePlay!;
  t.act(() => {
    t.state.money -= cost;
    for (const { tile, farm, why: not, same } of tiles)
      if (!not && !same) fields![tile] = { crop, farm, grown: 0, made: 0 };
  });
  t.rebuild();
  return true;
}
/** The fields among these tiles, and how far each has grown, 0 to 1. */
export const previewClear = (t: Town, drag: number[]): { tiles: number[]; grown: number[] } => {
  const tiles = [...new Set(drag)].filter((tile) => fieldAt(t, tile));
  const grownOf = ({ cut, grown }: Field) => (cut ? 0 : grown / 1000);
  return { tiles, grown: tiles.map((tile) => grownOf(fieldAt(t, tile)!)) };
};
/** Takes these fields away. Nothing of their price comes back. */
export function clearFields(t: Town, drag: number[]): boolean {
  const { tiles } = previewClear(t, drag);
  if (!tiles.length) return false;
  t.act(
    () => {
      for (const tile of tiles) delete t.state.freePlay!.fields![tile];
    },
    undefined,
    undefined,
    () => tiles.every((tile) => landAt(t, tile) === 'opened'),
  );
  t.rebuild();
  return true;
}
export const clearField = (t: Town, tile: number) => clearFields(t, [tile]);
/** If this farmhouse goes: the fields that a neighbour takes, and those that nobody will work. */
export function withoutFarm(
  t: Town,
  id: number,
): { taken: { tile: number; farm: number }[]; alone: number[] } {
  const own = [...fieldsOf(t, id)].sort((a, b) => a - b);
  const next = findHands(t, own, new Set(own), id);
  return {
    taken: next.filter(({ farm }) => farm),
    alone: next.filter(({ farm }) => !farm).map(({ tile }) => tile),
  };
}

// ---------- a farmhouse with its first field ----------
export const canSow = (t: Town, crop: FieldCrop, tile: number) =>
  !isBuiltOver(t, tile) &&
  !!soilOf(t, tile) &&
  !fieldAt(t, tile) &&
  (!CROPS[crop].isPicked || isWatered(t, tile));
/** So many tiles for this crop: the best ground first, close together and close to the house. */
function goodPlaces(t: Town, crop: FieldCrop, from: number[], near: (tile: number) => number, count: number) {
  const free = new Set(from);
  const own = new Set<number>();
  while (own.size < count && free.size) {
    let [best, most] = [-1, Number.NEGATIVE_INFINITY];
    for (const tile of free) {
      const beside = neighbours(t, tile).filter(
        (next) => own.has(next) || fieldAt(t, next)?.crop === crop,
      ).length;
      const worth = 10 * richness(t, tile) + beside - near(tile) / 4;
      if (worth > most) [best, most] = [tile, worth];
    }
    free.delete(best);
    own.add(best);
  }
  return [...own];
}
/** Tiles that this house can work, with or without a crop on them. */
export const reachOf = (t: Town, farm: number): number[] =>
  [...(wayToField(t, farm)?.keys() ?? [])].filter((tile) => !isBuiltOver(t, tile) && !!soilOf(t, tile));
/** The free tiles that this crop would take, if it filled all free hands of the house. It never takes the place of another
 * crop. */
export function restOf(t: Town, farm: number, crop: FieldCrop): number[] {
  const b = t.bld(farm);
  if (!b) return [];
  const own = reachOf(t, farm).filter((tile) => canSow(t, crop, tile));
  return goodPlaces(t, crop, own, (tile) => farFrom(t, b, tile), roomOfHouse(t, farm));
}

export interface FirstHarvest {
  /** 1 = January. */
  month: number;
  isNextYear: boolean;
  /** Months until it begins. */
  wait: number;
  /** So much of a full harvest, 0 to 1: who sows late cuts less. */
  part: number;
}
/** The first harvest worth the name (FIELDS.enough) of a crop that is sown now, or when a new farmhouse is ready. */
export function firstHarvest(t: Town, crop: FieldCrop, isNewHouse = false): FirstHarvest {
  const { month, part } = today(t);
  const start = month - 1 + part + (isNewHouse ? siteTicks(t, 'farmhouse') / MONTH : 0);
  const { grows, reaps, care, isPicked } = CROPS[crop];
  const at = (cut: number, grown: number): FirstHarvest => ({
    month: (cut % 12) + 1,
    isNextYear: cut >= 12,
    wait: Math.max(0, cut - start),
    part: grown,
  });
  // The season that was sown last year may still go on.
  for (let year = -1; ; year++) {
    const sown = 12 * year + grows[0] - 1;
    const from = Math.max(sown, start);
    const left = sown + grows.length - from;
    const grown = Math.min(1, left / care);
    if (grown < FIELDS.enough) continue;
    // A bed gives as soon as it is full, and only if it is full before the cold.
    if (!isPicked) return at(sown + monthsFrom(grows[0], reaps[0]), grown);
    if (grown === 1 && Math.floor(from + care) < sown + grows.length) return at(Math.floor(from + care), 1);
  }
}
/** One meal of three is something else than bread. When the beans that grow already are enough for that, more of them only fill
 * the stores. */
function wantsBeans(t: Town) {
  const beans = t
    .listOf('farmhouses', ['farmhouse'])
    .reduce((sum, { id }) => sum + (yieldOfFarm(t, id).beans ?? 0), 0);
  const floors = t.listOf('plot', ['plot']).reduce((sum, b) => sum + (b.live ? b.floors : 0), 0);
  return beans < (floors * 12) / 3;
}
/** The crop that ripens first when a farmhouse is built now, and still gives enough of a harvest. */
export const firstCrop = (t: Town): FieldCrop =>
  FIELD_CROPS.filter(
    (crop) => crop !== 'barley' && !CROPS[crop].isPicked && (crop !== 'beans' || wantsBeans(t)),
  )
    .map((crop) => ({ crop, wait: firstHarvest(t, crop, true).wait }))
    .sort((a, b) => a.wait - b.wait)[0].crop;
export interface FarmPreview {
  /** Why the house cannot stand here. */
  why: PlaceProblem | undefined;
  /** The ground that its people reach, and how much of it is good, grass and wet. */
  tiles: number[];
  good: number;
  grass: number;
  wet: number;
  /** The field that comes with it. */
  crop: FieldCrop;
  sown: number[];
  /** The house and its first field. */
  cost: number;
}
export function previewFarm(t: Town, x: number, y: number, crop = firstCrop(t)): FarmPreview {
  const place = { id: 0, kind: 'farmhouse' as const, x, y };
  const own = new Set(tilesIn(t, x, y, BUILDINGS.farmhouse.size));
  const tiles = [...waysToFields(t, place, own).keys()].filter(
    (tile) => !isBuiltOver(t, tile) && !!soilOf(t, tile),
  );
  const count = (soil: Soil) => tiles.filter((tile) => soilOf(t, tile) === soil).length;
  const purse = t.state.money - t.creditLimit - BUILDINGS.farmhouse.cost;
  const most = Math.min(FIELDS.firstOnGrass, Math.max(0, Math.floor(purse / CROPS[crop].coins)));
  const best = goodPlaces(
    t,
    crop,
    tiles.filter((tile) => canSow(t, crop, tile)),
    (tile) => farFrom(t, place, tile),
    most,
  );
  // The best ground comes first in this list.
  let worth = 0;
  const sown = best.filter((tile, i) => {
    const isEnough = i >= FIELDS.first && worth >= FIELDS.first * FIELDS.soil.good;
    worth += richness(t, tile);
    return !isEnough;
  });
  return {
    why: hasFields(t) ? placeProblem(t, 'farmhouse', x, y) : 'closed',
    tiles,
    good: count('good'),
    grass: count('grass'),
    wet: tiles.filter((tile) => isWatered(t, tile)).length,
    crop,
    sown,
    cost: BUILDINGS.farmhouse.cost + sown.length * CROPS[crop].coins,
  };
}
/** Flocks and herds that lose ground to a farmhouse here and its first field. Slower than the look itself. */
export const losesToFarm = (t: Town, x: number, y: number, { sown }: FarmPreview): LandShare[] =>
  losersOf(t, [...tilesIn(t, x, y, BUILDINGS.farmhouse.size), ...sown], true);
/** One click: a farmhouse with its first field. Undo takes both away. */
export function layFarm(t: Town, x: number, y: number, crop?: FieldCrop): Bld | null {
  const plan = previewFarm(t, x, y, crop);
  if (plan.why) return null;
  t.beginStroke();
  try {
    const b = t.place('farmhouse', x, y);
    if (b && plan.sown.length) sowFields(t, plan.crop, plan.sown);
    return b;
  } finally {
    t.endStroke();
  }
}
