// Vines and olive trees on the map: the turned earth below them, the plants in every season and age, and who picks them. The
// rules say how old each one is and whether it bears (sim/groves.ts). What the hand holds stands here too, as young plants.
import { Container, type Sprite } from 'pixi.js';
import { tileHash } from '../data/hash';
import { IN_HAND_ALPHA } from '../data/look';
import { PLANTS } from '../data/vines';
import { TILE_TICKS } from '../data/year';
import { today } from '../sim/calendar';
import { inside, tileAt, xyOf } from '../sim/ground';
import { ageStep, groveAt, hasFruit, hasVines, isPress, treeWithBench } from '../sim/groves';
import type { Town } from '../sim/town';
import type { Plant, Walker } from '../sim/types';
import { show, sprite } from './art';
import { depthOf, isOnScreen, LEVEL, type Point, project, screenRect } from './camera';
import { isFlat } from './plans';
import type { View } from './view';

// ---------- what a plant shows ----------
/** The pictures of a vine: see art/groves.py. */
const VINE = { young: 1, green: 2, ripe: 3, bare: 4, greenFruit: 5, gold: 6, youngBare: 7 };
/** Leaves come in April, turn in September, and fall in November. */
const BARE_MONTHS = [12, 1, 2, 3];
const GOLD_MONTHS = [9, 10, 11];
/** An olive tree by its age, and the number that its picture has with fruit. */
const OLIVE = { sapling: 1, fruit: 3, old: 4 };

export function vinePicture(age: number, month: number, bears: boolean): number {
  if (!age) return month === 11 || BARE_MONTHS.includes(month) ? VINE.youngBare : VINE.young;
  if (BARE_MONTHS.includes(month)) return VINE.bare;
  if (GOLD_MONTHS.includes(month)) return bears ? VINE.ripe : VINE.gold;
  return bears ? VINE.greenFruit : VINE.green;
}
export const olivePicture = (age: number, bears: boolean) =>
  OLIVE.sapling + age + (age && bears ? OLIVE.fruit : 0);

interface Stand {
  plant: Plant;
  /** The picture of the plant without its side. */
  name: string;
  soil: string;
  /** The side of both, 0 to 3. The light is the same for all of them. */
  side: number;
  /** Tiles from the middle: nobody plants olive trees in rows. */
  off: Point;
  /** The same for its earth. */
  soilOff: Point;
  isNew: boolean;
  /** Nobody tends it. */
  isAlone: boolean;
  /** The light over its earth. */
  light: number;
}

/** In the cold months the turf around it turns grey, and dry earth would look too warm in it. */
const WINTER = [12, 1, 2];
const WINTER_LIGHT = 0xe6e6ea;
const WHITE = 0xffffff;
/** The rows of the vines run from north to south, so that one tile goes on in the next. */
const ROWS = 1;
const vineVariant = (x: number, y: number) => (((x * 17 + y * 31 + x * y * 7) % 13) % 2) as 0 | 1;
/** A tree stands so far from the middle of its tile at most. */
const STRAYS = 0.2;
function looseOff(t: Town, tile: number): Point {
  const [x, y] = xyOf(t, tile);
  const at = (more: number) => (((tileHash(x * 5 + more, y * 3 - more) >>> 5) % 9) / 4 - 1) * STRAYS;
  // It keeps back from a brink.
  const isStep = (dx: number, dy: number) =>
    inside(t, x + dx, y + dy) && t.map.height[tileAt(t, x + dx, y + dy)] !== t.map.height[tile];
  const [a, b] = [at(1), at(2)];
  return [isStep(Math.sign(a), 0) ? 0 : a, isStep(0, Math.sign(b)) ? 0 : b];
}
/** At the top of a cliff the edge bends inside the tile. So the earth keeps back from each side where the land falls. */
const BACK = 0.24;
function brinkOff(t: Town, tile: number): Point | undefined {
  const [x, y] = xyOf(t, tile);
  const falls = (dx: number, dy: number) =>
    inside(t, x + dx, y + dy) && t.map.height[tileAt(t, x + dx, y + dy)] < t.map.height[tile];
  const sides = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => (falls(dx, dy) ? [[dx, dy]] : [])));
  if (!sides.length) return undefined;
  const away = (axis: 0 | 1) => -BACK * Math.sign(sides.reduce((sum, side) => sum + side[axis], 0));
  return [away(0), away(1)];
}
function newStand(v: View, t: Town, tile: number, plant: Plant, picture: string): Stand {
  const [x, y] = xyOf(t, tile);
  const hash = tileHash(x + 41, y + 13);
  const form = plant === 'vine' ? vineVariant(x, y) : (hash >>> 3) % 2;
  const turn = plant === 'vine' ? ROWS : (hash >>> 6) % 4;
  const off: Point = plant === 'vine' ? [0, 0] : looseOff(t, tile);
  // The round patch below a tree is the smaller one.
  const brink = brinkOff(t, tile);
  return {
    plant,
    name: `${picture}_${form}`,
    soil: `${plant === 'vine' && !brink ? 'winehill' : 'oilsoil'}_1_${form}`,
    side: (turn + v.turn) % 4,
    off,
    soilOff: brink ?? off,
    isNew: false,
    isAlone: false,
    light: WINTER.includes(today(t).month) ? WINTER_LIGHT : WHITE,
  };
}

/** Somebody picks this olive tree from a ladder, or from its cloth. He is a part of the picture of the tree. */
export function pickedTree(t: Town, w: Walker): number | undefined {
  if (w.job !== 'farmer' || w.wait <= 0 || w.place === undefined) return undefined;
  const grove = groveAt(t, w.place);
  if (grove?.plant !== 'olive' || !PLANTS.olive.picks.includes(today(t).month)) return undefined;
  return ageStep(t, w.place) >= 2 ? w.place : undefined;
}

const treesPicked = (t: Town) => t.state.walkers.flatMap((w) => pickedTree(t, w) ?? []);

/** All plants as they stand, and over them what the hand holds. */
function standsNow(v: View, t: Town): Map<number, Stand> {
  const stands = new Map<number, Stand>();
  const { month } = today(t);
  const benches = new Set(t.state.blds.flatMap((b) => (isPress(b) ? (treeWithBench(t, b) ?? []) : [])));
  const picked = new Set(treesPicked(t));
  for (const tile of Object.keys(t.state.freePlay?.groves ?? {}).map(Number)) {
    const { plant, press } = groveAt(t, tile)!;
    const [age, bears] = [ageStep(t, tile), hasFruit(t, tile)];
    const picture =
      plant === 'vine' ? `winerow_${vinePicture(age, month, bears)}` : `oiltree_${olivePicture(age, bears)}`;
    const stand = newStand(v, t, tile, plant, picture);
    stand.isAlone = !press;
    if (picked.has(tile)) stand.name = `oilpick_${age === 3 ? 5 : 1}_${stand.name.slice(-1)}`;
    else if (benches.has(tile)) stand.name = `oilbench_${bears ? 2 : 1}_0`;
    stands.set(tile, stand);
  }
  const { sowing } = v.hints;
  if (!sowing?.plant) return stands;
  for (const tile of sowing.clears) stands.delete(tile);
  for (const tile of sowing.planted ?? []) {
    const picture = sowing.plant === 'vine' ? `winerow_${VINE.young}` : `oiltree_${OLIVE.sapling}`;
    stands.set(tile, { ...newStand(v, t, tile, sowing.plant, picture), isNew: true });
  }
  return stands;
}

// ---------- drawing ----------
interface Shown {
  key: string;
  body: Sprite;
  /** Its earth and its shade, in the layer below everything that stands. */
  low: Sprite[];
  stand: Stand;
  x: number;
  y: number;
}
export interface GrovesPicture {
  soil: Container;
  shades: Container;
  /** The same on raised ground that is drawn a second time, see fieldPlants.ts. */
  onHills: Sprite[];
  shown: Map<number, Shown>;
  news: string;
  held?: unknown;
}
export const newGrovesPicture = (): GrovesPicture => ({
  soil: new Container(),
  shades: new Container(),
  onHills: [],
  shown: new Map(),
  news: '',
});
/** Ticks until the plants are looked at again. */
const LOOK_AGAIN = 20;
const ALONE = 0x9c978c;

export function drawGroves(v: View, t: Town) {
  const { groves } = v;
  if (!hasVines(t) && !groves.shown.size) return;
  const flat = isFlat(v);
  // Who goes up his ladder is no walker any more in the same moment, so the tree must show him at once.
  const news = [t.revision, Math.floor(t.state.tick / LOOK_AGAIN), v.turn, flat, ...treesPicked(t)].join();
  if (news !== groves.news || groves.held !== v.hints) {
    groves.news = news;
    groves.held = v.hints;
    renew(v, t, flat);
  }
  const screen = screenRect(v);
  for (const { body, low, stand, x, y } of groves.shown.values()) {
    const isVisible = isOnScreen(screen, { left: x - 70, right: x + 70, top: y - 90, bottom: y + 45 });
    if (body.visible !== isVisible) for (const one of [body, ...low]) one.visible = isVisible;
    if (isVisible && stand.name.startsWith('oilpick')) show(body, pickingNow(v, stand));
  }
}
/** Milliseconds of one of the four pictures of an arm that goes up into the branches and down to the basket. */
const PICK_TIME = 520;
/** The picker rests on each picture for another time. */
const PICK_WAY = [0, 1, 2, 2, 3, 0, 1, 2, 3, 0, 0];
function pickingNow(v: View, { name, side }: Stand) {
  const [, first, form] = name.split('_');
  const step = PICK_WAY[Math.floor(v.life.clock / PICK_TIME + side * 3) % PICK_WAY.length];
  return `oilpick_${Number(first) + step}_${form}_${side}`;
}

function renew(v: View, t: Town, flat: boolean) {
  const { groves } = v;
  const stands = flat ? new Map<number, Stand>() : standsNow(v, t);
  let isChanged = false;
  for (const [tile, one] of groves.shown)
    if (!stands.has(tile)) {
      forget(one);
      groves.shown.delete(tile);
      isChanged = true;
    }
  for (const [tile, stand] of stands) {
    const key = [stand.name, stand.side, stand.isNew, stand.isAlone, stand.light].join();
    const old = groves.shown.get(tile);
    if (old?.key === key) continue;
    if (old) forget(old);
    groves.shown.set(tile, { key, ...stood(v, t, tile, stand) });
    isChanged = true;
  }
  if (isChanged) layOnHills(v, t);
}
function placeOf(v: View, t: Town, tile: number, [dx, dy]: Point = [0, 0]): Point {
  const [x, y] = xyOf(t, tile);
  const [px, py] = project(v, t, x + 0.5 + dx, y + 0.5 + dy, t.map.height[tile] * LEVEL);
  return [Math.round(px), Math.round(py)];
}
function lowParts(v: View, t: Town, tile: number, { name, soil, side, off, soilOff, isAlone, light }: Stand) {
  const [x, y] = placeOf(v, t, tile, off);
  const parts = [
    sprite(`${soil}_${side}`, ...placeOf(v, t, tile, soilOff)),
    sprite(`${name}_${side}_s`, x, y),
  ];
  parts[0].tint = isAlone ? ALONE : light;
  return parts;
}
function stood(v: View, t: Town, tile: number, stand: Stand): Omit<Shown, 'key'> {
  const { groves } = v;
  const [x, y] = placeOf(v, t, tile, stand.off);
  const [tx, ty] = xyOf(t, tile);
  const body = v.layers.things.addChild(sprite(`${stand.name}_${stand.side}`, x, y));
  body.zIndex = depthOf(v, t, tx + 0.5 + stand.off[0], ty + 0.5 + stand.off[1]);
  body.tint = stand.isAlone ? ALONE : WHITE;
  body.alpha = stand.isNew ? IN_HAND_ALPHA : 1;
  const [soil, shade] = lowParts(v, t, tile, stand);
  groves.soil.addChild(soil);
  groves.shades.addChild(shade);
  return { body, low: [soil, shade], stand, x, y };
}
function forget({ body, low }: Shown) {
  for (const one of [body, ...low]) one.destroy();
}

/** Raised ground that hides something is drawn a second time, over the earth that lies on it. So the earth lies there too. */
function layOnHills(v: View, t: Town) {
  const { groves } = v;
  // The box may be gone already, with all that lay in it.
  for (const old of groves.onHills) if (!old.destroyed) old.destroy();
  groves.onHills = [];
  if (!groves.shown.size) return;
  for (const { hills } of v.ground.blocks)
    for (const { box, tiles } of hills) {
      const parts = tiles.flatMap((tile) => {
        const one = groves.shown.get(tile);
        return one ? [lowParts(v, t, tile, one.stand)] : [];
      });
      // All earth first, and then all shades.
      for (const k of [0, 1]) for (const part of parts) groves.onHills.push(box.addChild(part[k]));
    }
}
/** The ground was drawn again somewhere, and its hills lost what lay on them. */
export const renewGroveSoil = (v: View, t: Town) => layOnHills(v, t);
export function forgetGroves(v: View) {
  for (const one of v.groves.shown.values()) forget(one);
  v.groves.shown.clear();
  for (const old of v.groves.onHills) if (!old.destroyed) old.destroy();
  v.groves.onHills = [];
  v.groves.news = '';
}

// ---------- people ----------
/** Tiles from the middle of a row to somebody who works on it. */
const BESIDE = 0.36;
/** Ticks for a tile over rough ground. */
const PACE = TILE_TICKS * 1.4;
/** A man stops in the middle of a tile, and there stands the plant. So in the picture he goes on to its side, works there with
 * his face to it, and comes back. "stays" is how long the rules let him wait. */
export function placeAtPlant(t: Town, w: Walker, x: number, y: number, stays: number) {
  if (w.job !== 'farmer' || w.wait <= 0 || w.place === undefined) return undefined;
  const grove = groveAt(t, w.place);
  if (!grove) return undefined;
  const [tx, ty] = xyOf(t, w.place);
  const side = w.id % 2 ? 1 : -1;
  const far: Point = [tx + 0.5 + side * BESIDE - x, ty + 0.5 - y];
  const time = Math.max(1, Math.hypot(...far) * PACE);
  const [since, left] = [stays - w.wait, w.wait];
  const part = Math.max(0, Math.min(1, since / time, left / time));
  const isBack = left < since;
  const looks: Point = part >= 1 ? [-side, 0] : isBack ? [-far[0], -far[1]] : far;
  return {
    off: [far[0] * part, far[1] * part] as Point,
    looks,
    way: part < 1 ? Math.max(0.01, part * Math.hypot(...far)) : 0,
  };
}
/** What he does there: Codex drew the harvest, and the shears and the hoe are those of the gardens and the fields. */
export function workAtPlant(t: Town, w: Walker) {
  const grove = groveAt(t, w.place!);
  if (!grove) return undefined;
  const { month } = today(t);
  const { picks } = PLANTS[grove.plant];
  if (picks.includes(month)) return grove.plant === 'olive' ? 'oilreach' : w.id % 2 ? 'vintager' : 'gleaner';
  return grove.plant === 'vine' && month < 4 ? 'prune' : 'fieldhoe';
}
/** On the way home in the season he has a full basket. */
export function basketOf(t: Town, w: Walker) {
  const grove = w.left === 1 && w.wait <= 0 && w.place !== undefined ? groveAt(t, w.place) : undefined;
  if (!grove || !PLANTS[grove.plant].picks.includes(today(t).month)) return undefined;
  return grove.plant === 'vine' ? 'grapebearer' : 'olivebearer';
}
