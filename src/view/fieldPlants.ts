// The fields on the map: the soil, its uneven rim, and the crop. A stroke that is not paid yet lies in the same picture, as
// young plants, so that the hand sees at once what it does.
import { Container, type Sprite } from 'pixi.js';
import { CROPS } from '../data/fields';
import { tileHash } from '../data/hash';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { today } from '../sim/calendar';
import { dug } from '../sim/ditchLine';
import { fieldAt, fieldLook, hasFields } from '../sim/fields';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { FieldCrop } from '../sim/types';
import { sprite } from './art';
import { depthOf, isOnScreen, LEVEL, project, screenRect } from './camera';
import { type LandTile, landMesh, type Surface } from './land';
import { isFlat } from './plans';
import type { Waist } from './strips';
import { pictureSide } from './tiles';
import type { View } from './view';

/** The pictures of a crop: bare soil has none of its own, then five steps to the ripe field, stubble, and winter. */
const BARE = 1;
const GREEN = 2;
const YOUNG = 3;
const STUBBLE = 7;
const WINTER = 8;
/** From just sown to ripe, see FIELD_STEPS. */
const GROWS = [2, 3, 4, 5, 5, 6];
/** Wheat is sown in autumn and stands short and green through the winter. The rules count its growth from March on. */
const WINTER_WHEAT = [11, 12, 1, 2];
/** The oxen plough in October what was cut, one tile after the other. */
export const PLOUGH_MONTH = 10;
/** Barley wears the plants of wheat until its own pictures come (branch beer-art). */
export const plantOf = (crop: FieldCrop, picture: number, turn: number) => `plot${crop}_${picture}_${turn}_0`;
const PLOUGHED: FieldCrop[] = ['wheat', 'beans'];
const ALONE = 0x8a877f;
/** The same for the soil, as a part of its light. */
const ALONE_SOIL = 0.62;
/** Ticks until the plants are looked at again. */
const LOOK_AGAIN = 40;
/** In the harvest one of so many cut tiles has sheaves on it. */
const SHOCKS = 3;

interface Plot {
  crop: FieldCrop;
  picture: number;
  isWet: boolean;
  hasSheaves: boolean;
  /** Not paid yet. */
  isNew: boolean;
  /** Nobody works it, so nothing grows. */
  isAlone: boolean;
}
interface Shown {
  key: string;
  plants: Sprite[];
  x: number;
  y: number;
  isVisible: boolean;
}
export interface FieldsPicture {
  /** Soil lies flat, below everything that stands. It is one mesh for all fields. */
  soil: Container;
  soilKey: string;
  /** Soil on raised ground that hides something: that ground is drawn a second time, and its soil lies on it there. */
  onHills: Container[];
  shown: Map<number, Shown>;
  news: string;
  /** What the hand held at the last look. */
  held?: unknown;
}
export const newFieldsPicture = (): FieldsPicture => ({
  soil: new Container(),
  soilKey: '',
  onHills: [],
  shown: new Map(),
  news: '',
});

function groupBy(tiles: number[], group: (tile: number) => number) {
  const groups = new Map<number, number[]>();
  for (const tile of tiles) groups.set(group(tile), [...(groups.get(group(tile)) ?? []), tile]);
  return groups;
}
/** How much of October is over at this tile, from the first furrow of its farmhouse to the last: 0 to 1. */
export const ploughTurn = (tile: number, tiles: number[]) => (tiles.indexOf(tile) + 0.5) / tiles.length;
/** The fields of this farmhouse that the oxen plough, row by row, each second row the other way. */
export function ploughWay(t: Town, tiles: readonly number[]): number[] {
  const own = tiles.filter((tile) => {
    const field = fieldAt(t, tile);
    return field && PLOUGHED.includes(field.crop);
  });
  const rows = groupBy(own, (tile) => Math.floor(tile / t.map.size));
  return [...rows.keys()]
    .sort((a, b) => a - b)
    .flatMap((row, i) => rows.get(row)!.sort((a, b) => (i % 2 ? b - a : a - b)));
}

/** What stands on a field now. "ways" is the way of the oxen of each farmhouse, only needed in October. */
export function pictureOfField(
  t: Town,
  tile: number,
  ways: ReadonlyMap<number, number[]> = new Map(),
): Plot | undefined {
  const look = fieldLook(t, tile);
  if (!look) return undefined;
  const { month, part } = today(t);
  const { crop, isCut, isWet, step } = look;
  const { grows, reaps, good } = CROPS[crop];
  const { farm } = fieldAt(t, tile)!;
  const isWinter = month === 12 || month < 3;
  const isSeason = grows.includes(month) || reaps.includes(month);
  const isPloughed = () => {
    if (month !== PLOUGH_MONTH || !PLOUGHED.includes(crop)) return month === 11 && PLOUGHED.includes(crop);
    return ploughTurn(tile, ways.get(farm) ?? [tile]) < part;
  };
  const picture =
    crop === 'wheat' && WINTER_WHEAT.includes(month)
      ? GREEN
      : !isCut && isSeason
        ? GROWS[step]
        : isPloughed()
          ? BARE
          : isWinter
            ? WINTER
            : isCut
              ? STUBBLE
              : BARE;
  const hasSheaves = isCut && good === 'grain' && reaps.includes(month) && tileHash(tile, 3) % SHOCKS === 0;
  return { crop, picture, isWet, hasSheaves, isNew: false, isAlone: !farm };
}

/** Pixels of somebody that the plants hide while he walks through them, for the pictures that are high enough. */
const HIDES: Record<FieldCrop, Partial<Record<number, number>>> = {
  barley: { 4: 6, 5: 11, 6: 12 },
  wheat: { 4: 6, 5: 11, 6: 12 },
  millet: { 4: 6, 5: 11, 6: 12 },
  beans: { 5: 6, 6: 6 },
  vegetables: {},
};
/** Somebody at this point of the map stands in a high crop: how deep, and the places from back to front of what the plants
 * hide of him and of what stands above them. */
export function waistAt(v: View, t: Town, x: number, y: number, depth: number): Waist | undefined {
  const tile = tileAt(t, Math.floor(x), Math.floor(y));
  if (isFlat(v) || !t.state.freePlay?.fields?.[tile]) return undefined;
  const plot = pictureOfField(t, tile);
  const up = plot && HIDES[plot.crop][plot.picture];
  if (!up) return undefined;
  const own = depthOf(v, t, Math.floor(x) + 0.5, Math.floor(y) + 0.5);
  // The next tile to the front has its plants one step nearer.
  return { up, low: Math.min(depth, own - 0.01), high: Math.max(depth, own + 1.01) };
}

/** All fields as they lie, and over them what the hand holds. */
function plotsNow(v: View, t: Town): Map<number, Plot> {
  const plots = new Map<number, Plot>();
  const tiles = Object.keys(t.state.freePlay?.fields ?? {}).map(Number);
  const ways = new Map<number, number[]>();
  if (today(t).month === PLOUGH_MONTH)
    for (const [farm, own] of groupBy(tiles, (tile) => fieldAt(t, tile)!.farm))
      ways.set(farm, ploughWay(t, own));
  for (const tile of tiles) {
    const plot = pictureOfField(t, tile, ways);
    if (plot) plots.set(tile, plot);
  }
  const { sowing } = v.hints;
  for (const tile of sowing?.clears ?? []) plots.delete(tile);
  for (const tile of v.hints.alone ?? []) {
    const plot = plots.get(tile);
    if (plot) plot.isAlone = true;
  }
  // A proposal leaves the real soil and its shadows in sight until the player sows.
  drawSoil(v, t, plots);
  for (const [tile, crop] of sowing?.sown ?? [])
    plots.set(tile, {
      crop,
      picture: YOUNG,
      isWet: false,
      hasSheaves: false,
      isNew: true,
      isAlone: false,
    });
  return plots;
}

export function drawFields(v: View, t: Town) {
  const { fields } = v;
  if (!hasFields(t) && !fields.shown.size) return;
  const flat = isFlat(v);
  const news = [t.revision, Math.floor(t.state.tick / LOOK_AGAIN), v.turn, flat].join();
  if (news !== fields.news || fields.held !== v.hints) {
    fields.news = news;
    fields.held = v.hints;
    renew(v, t, flat);
  }
  const screen = screenRect(v);
  for (const one of fields.shown.values()) {
    const isVisible = isOnScreen(screen, {
      left: one.x - 40,
      right: one.x + 40,
      top: one.y - 60,
      bottom: one.y + 20,
    });
    if (isVisible === one.isVisible) continue;
    one.isVisible = isVisible;
    for (const plant of one.plants) plant.visible = isVisible;
  }
}

function renew(v: View, t: Town, flat: boolean) {
  const { shown } = v.fields;
  const plots = plotsNow(v, t);
  for (const [tile, one] of shown)
    if (!plots.has(tile)) {
      forget(one);
      shown.delete(tile);
    }
  for (const [tile, plot] of plots) {
    const key = [plot.crop, plot.picture, plot.hasSheaves, plot.isNew, plot.isAlone, v.turn, flat].join();
    const old = shown.get(tile);
    if (old?.key === key) continue;
    if (old) forget(old);
    shown.set(tile, { key, ...drawPlants(v, t, tile, plot, flat) });
  }
}
function forget({ plants }: Shown) {
  for (const plant of plants) plant.destroy();
}
export function forgetFields(v: View) {
  for (const one of v.fields.shown.values()) forget(one);
  v.fields.shown.clear();
  clearSoil(v);
  v.fields.news = v.fields.soilKey = '';
}
/** The next town may have no fields at all, and then nobody looks at the soil again. */
function clearSoil({ fields }: View) {
  for (const old of fields.soil.removeChildren()) old.destroy();
  // Its box may be gone already, with all that lay in it.
  for (const old of fields.onHills) if (!old.destroyed) old.destroy();
  fields.onHills = [];
}

// ---------- the soil ----------
/** One mesh over the ground, drawn by the program of land.ts. Only this changes when somebody paints a field. */
function drawSoil(v: View, t: Town, plots: Map<number, Plot>) {
  const { fields } = v;
  const key = `${v.turn} ${t.revision} ${[...plots].map(([tile, one]) => tile * 4 + Number(one.isWet) * 2 + Number(one.isAlone)).join()}`;
  if (key === fields.soilKey) return;
  fields.soilKey = key;
  clearSoil(v);
  const tiles = soilTiles(v, t, plots);
  if (tiles.length) fields.soil.addChild(landMesh(v, t, tiles));
  if (!tiles.length) return;
  const soilAt = new Map(tiles.map((tile) => [tileAt(t, tile.x, tile.y), tile]));
  for (const { hills } of v.ground.blocks)
    for (const { box, tiles: own } of hills) {
      const on = own.flatMap((tile) => soilAt.get(tile) ?? []);
      if (on.length) fields.onHills.push(box.addChild(landMesh(v, t, on)));
    }
}
/** The ground was drawn again somewhere, so its hills need their soil. */
export const renewSoil = (v: View) => {
  v.fields.news = v.fields.soilKey = '';
};
/** The soil of each field, and its rim on the free tiles beside it. */
export function soilTiles(
  v: Pick<View, 'turn'>,
  t: Town,
  plots: ReadonlyMap<number, Pick<Plot, 'isWet' | 'isAlone'>>,
): LandTile[] {
  const tiles: LandTile[] = [];
  const rims = new Set<number>();
  const sides = [0, 1, 2, 3].map((k) => pictureSide(v as View, k));
  const next = (tile: number, k: number, isCorner = false) => {
    const [x, y] = xyOf(t, tile);
    const [a, b] = [sides[k], sides[(k + 1) % 4]];
    const [nx, ny] = isCorner ? [x + a[0] + b[0], y + a[1] + b[1]] : [x + a[0], y + a[1]];
    return inside(t, nx, ny) ? tileAt(t, nx, ny) : -1;
  };
  for (const [tile, { isWet, isAlone }] of plots) {
    const [x, y] = xyOf(t, tile);
    const surface: Surface = isWet ? 'wetField' : 'field';
    // Where the ground falls or climbs beside it, nobody ploughs up to the brink.
    const isBrink = (k: number, isCorner = false) => {
      const beside = next(tile, k, isCorner);
      return beside >= 0 && t.map.height[beside] !== t.map.height[tile];
    };
    let [closed, corners] = [0, 0];
    for (let k = 0; k < 4; k++) {
      if (isBrink(k)) closed |= 1 << k;
      if (isBrink(k, true)) corners |= 1 << k;
    }
    tiles.push({ x, y, surface, closed, corners, light: isAlone ? ALONE_SOIL : 1 });
    for (let k = 0; k < 4; k++)
      for (const beside of [next(tile, k), next(tile, k, true)])
        if (beside >= 0 && !plots.has(beside) && takesRim(t, beside, tile)) rims.add(beside);
  }
  for (const tile of rims) {
    const [x, y] = xyOf(t, tile);
    let [closed, corners, isWet, light] = [0, 0, false, 1];
    for (let k = 0; k < 4; k++) {
      const [side, corner] = [plots.get(next(tile, k)), plots.get(next(tile, k, true))];
      if (side) closed |= 1 << k;
      if (corner) corners |= 1 << k;
      const one = side ?? corner;
      if (one?.isWet) isWet = true;
      if (one?.isAlone) light = ALONE_SOIL;
    }
    tiles.push({ x, y, surface: isWet ? 'wetRim' : 'fieldRim', closed, corners, light });
  }
  return tiles;
}
/** Soil spills only over free ground of the same height: never over a street, a house, a ditch or water. */
function takesRim(t: Town, tile: number, field: number) {
  const { terrain, height, size } = t.map;
  // At a brink the field itself keeps back.
  const isBrink = [1, -1, size, -size, size + 1, size - 1, 1 - size, -1 - size].some(
    (step) => height[tile + step] !== undefined && height[tile + step] !== height[tile],
  );
  return (
    !isBrink &&
    height[tile] === height[field] &&
    !t.state.roads[tile] &&
    !t.buildingAt[tile] &&
    !dug(t, tile) &&
    (BUILDABLE.includes(terrain[tile]) || terrain[tile] === TERRAIN.farmland)
  );
}

// ---------- the plants ----------
function drawPlants(v: View, t: Town, tile: number, plot: Plot, flat: boolean): Omit<Shown, 'key'> {
  const [x, y] = xyOf(t, tile);
  const [px, py] = project(v, t, x + 0.5, y + 0.5, t.map.height[tile] * LEVEL).map(Math.round);
  const { crop, picture, hasSheaves, isNew, isAlone } = plot;
  const plants: Sprite[] = [];
  const add = (name: string, before: number) => {
    const plant = sprite(name, px, py);
    plant.zIndex = depthOf(v, t, x + 0.5, y + 0.5) + before;
    plants.push(v.layers.things.addChild(plant));
  };
  if (picture !== BARE && !flat) add(plantOf(crop, picture, tileHash(x + 5, y + 23) & 1), 0);
  if (hasSheaves && !flat) add(`shocks_1_0_${v.turn}`, 0.01);
  for (const plant of plants) {
    // Grey and darker than any crop: these wait for people.
    if (isAlone) plant.tint = ALONE;
    // A little clear, as everything that is not there yet.
    if (isNew) plant.alpha = 0.45;
  }
  return { plants, x: px, y: py, isVisible: true };
}
