// Smoke, dust and the small landing of a new building. Everything is short and soft; nothing shakes.

import { Graphics, Sprite } from 'pixi.js';
import { type God, isGod } from '../data/gods';
import { isGreat } from '../data/greatWorks';
import { COLOURS, MOTION } from '../data/look';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { show, sprite } from './art';
import { type Point, TILE_X, TILE_Y } from './camera';
import { smokeOfGod } from './gods';
import { smokeOfGreat } from './greatParts';
import { chance } from './life';
import { reducedMotion } from './motion';
import { setPlume } from './plume';
import { placesOfHouse } from './richDoor';
import { POT_SMOKE, siteWorkOf } from './siteWork';
import type { View } from './view';
import { smokeOfSmithy } from './war/pictures';
import warPoints from './warPoints.json';

/** How thick the smoke is: you see from afar which kiln works, and it still lies softly over the roofs. */
const SMOKE = 0.65;
/** Pixels for one unit of height in the models. */
export const HEIGHT_UNIT = 49;

interface Chimney {
  /** Tiles from the middle of the building when it looks to side 0. */
  x: number;
  y: number;
  /** In units of the models. */
  up: number;
  /** The old puff count still sets the duration of a complete turn of the wind. */
  puffs: number;
  scale: number;
  steam?: boolean;
  /** Else SMOKE. Over the pale leaves of olive trees it must be thicker. */
  thick?: number;
}
const CHIMNEYS: Partial<Record<Kind, Chimney>> = {
  kiln: { x: -0.43, y: 0.42, up: 0.8, puffs: 7, scale: 1, thick: 0.94 },
  family: { x: -0.82, y: 0.72, up: 0.74, puffs: 7, scale: 1, thick: 0.94 },
  // Two furnaces under one wind.
  ironworks: { x: -0.33, y: 0.4, up: 0.8, puffs: 9, scale: 1.2, thick: 0.94 },
  bakery: { x: 0.58, y: 0.67, up: 0.82, puffs: 4, scale: 0.54, steam: true },
  brewhouse: { x: -0.5, y: 0.33, up: 1.4, puffs: 7, scale: 0.86, steam: true },
  food: { x: 0.26, y: 0.16, up: 0.84, puffs: 3, scale: 0.54, steam: true },
  winePress: { x: 0.859, y: 1.039, up: 1.2, puffs: 7, scale: 0.86, steam: true, thick: 0.85 },
  olivePress: { x: -1.056, y: 0.915, up: 1.45, puffs: 9, scale: 1.1, steam: true, thick: 1 },
  // A little: it melts one small pot after another.
  mint: { x: -1.007, y: -0.214, up: 0.76, puffs: 6, scale: 0.86 },
  // Old tablets are melted smooth behind the house.
  clerks: { x: 0.17, y: 0.87, up: 0.28, puffs: 5, scale: 0.54, steam: true },
  brickyard: { x: 0.38, y: 0.4, up: 0.72, puffs: 7, scale: 1, thick: 0.94 },
  camp: { x: 0.24, y: -0.02, up: 0.5, puffs: 5, scale: 0.54, steam: true },
  // Heather burns quickly, and it is damp.
  goldWasher: { x: -0.74, y: -0.66, up: 0.16, puffs: 5, scale: 0.73, steam: true },
  warsmithy: { ...smokeOfSmithy, puffs: 6, scale: 0.8 },
  baths: { x: -1.23, y: 1.14, up: 1.4, puffs: 6, scale: 0.73, steam: true },
};

/** The fire in the yard of Vulcan never goes out. The others burn a little incense, and nobody sees that from here. */
function fireOf(god: God): Chimney | undefined {
  const at = smokeOfGod(god);
  return at && { ...at, puffs: 9, scale: 1.1, thick: 1 };
}
/** While snow lies, one home in so many shows that somebody sits by the fire. */
const HOMES_THAT_SMOKE = 3;
export const isHearthLit = (b: Bld) =>
  b.kind === 'plot' && b.live && !b.site && b.id % HOMES_THAT_SMOKE === 0;
/** A thin smoke from the ridge of a home of so many pixels. */
const hearthOf = (high: number): Chimney => ({
  x: 0,
  y: 0,
  up: Math.max(0, high - 8) / HEIGHT_UNIT,
  puffs: 7,
  thick: 0.32,
  scale: 0.54,
});

/** The kitchen of a rich house, or the warm room of the lavish one. It never thickens over the garden. */
function kitchenOf(b: Bld): Chimney {
  const { smoke, steam } = placesOfHouse(b.house?.level ?? 1);
  const [at] = steam.length ? steam : smoke;
  return { ...at, puffs: 7, scale: 0.54, steam: steam.length > 0 };
}

/** The furnace of the casters, or the altar when all is ready. */
function greatSmoke(t: Town, b: Bld): Chimney | undefined {
  const at = smokeOfGreat(t, b);
  return at && { ...at, puffs: 7, scale: at.kind === 'smoke' ? 1 : 0.54, steam: at.kind === 'fire' };
}

/** Without "foot" the fire is out. "side" is the way the building looks in the picture. "clock" is that of life.ts: when
 * the town stands still, the smoke does too. */
export function drawSmoke(
  v: View,
  t: Town,
  b: Bld,
  foot: Point | undefined,
  side: number,
  depth: number,
  alpha: number,
  clock: number,
  high = 0,
  /** The name of the picture of the building. */
  name = '',
) {
  const pot = siteWorkOf(t, b, name)?.fire;
  const chimney = pot
    ? { ...pot, ...POT_SMOKE }
    : b.kind === 'plot'
      ? hearthOf(high)
      : b.kind === 'elite'
        ? kitchenOf(b)
        : isGod(b.kind)
          ? fireOf(b.kind)
          : isGreat(b.kind)
            ? greatSmoke(t, b)
            : CHIMNEYS[b.kind];
  let plume = v.smoke.get(b.id);
  if (!foot || !chimney) {
    if (plume) plume.visible = false;
    return;
  }
  if (!plume) {
    plume = v.layers.things.addChild(new Sprite());
    v.smoke.set(b.id, plume);
  }
  const [x, y] = [
    [chimney.x, chimney.y],
    [chimney.y, -chimney.x],
    [-chimney.x, -chimney.y],
    [-chimney.y, chimney.x],
  ][side];
  const fromX = foot[0] + (x + y) * TILE_X;
  const fromY = foot[1] + (x - y) * TILE_Y - chimney.up * HEIGHT_UNIT;
  setPlume(plume, clock / (chimney.puffs * 620) + b.id * 0.3, chimney.scale, !!chimney.steam);
  plume.visible = true;
  plume.position.set(Math.round(fromX), Math.round(fromY));
  plume.alpha = (chimney.thick ?? SMOKE) * alpha;
  plume.zIndex = depth + 0.2;
}

/** A thin smoke over a pot on the grass. */
export function smokeOfPot(v: View, id: number, [x, y]: Point, depth: number) {
  let plume = v.smoke.get(id);
  if (!plume) {
    plume = v.layers.things.addChild(new Sprite());
    v.smoke.set(id, plume);
  }
  setPlume(plume, v.life.clock / 4300 + id * 0.3, 0.45, false);
  plume.position.set(Math.round(x), Math.round(y - warPoints.camppot.smoke[0].up * HEIGHT_UNIT));
  plume.alpha = 0.5;
  plume.zIndex = depth + 0.05;
}

// ---------- landing ----------
/** Pixels above the ground of a building that came down at "landed". Whole pixels, so that it stays sharp. */
export function heightAboveGround(landed: number, now: number) {
  const p = (now - landed) / MOTION.settle;
  return p >= 1 ? 0 : Math.ceil(MOTION.settlePixels * (1 - Math.max(0, p)) ** 2);
}

// ---------- dust ----------
export interface Dust {
  x: number;
  y: number;
  /** Pixels that it drifts away from the building. */
  drift: number;
  start: number;
  sprite: Sprite;
}
const PUFFS = 8;
/** Soft dust along the two front sides of a building of this size. */
export function addDust(v: View, [x, y]: Point, size: number, depth: number, now: number) {
  for (let i = 0; i < PUFFS; i++) {
    const puff = sprite('puff_2');
    puff.tint = COLOURS.dust;
    puff.zIndex = depth + size / 2;
    v.layers.things.addChild(puff);
    // From -1 at the left corner to 1 at the right corner.
    const side = (i - (PUFFS - 1) / 2) / (PUFFS / 2);
    v.dust.push({
      x: x + side * size * TILE_X - 5,
      y: y + (1 - Math.abs(side)) * size * TILE_Y - 7,
      drift: side * 8,
      start: now,
      sprite: puff,
    });
  }
}
/** A low haze of loose pixels where a great stone has moved. */
export interface Haze {
  /** Gives each haze its own form. */
  seed: number;
  start: number;
  drawing: Graphics;
}
export function addHaze(v: View, [x, y]: Point, seed: number, depth: number, now: number) {
  const drawing = v.layers.things.addChild(new Graphics());
  drawing.zIndex = depth;
  drawing.position.set(Math.round(x), Math.round(y));
  v.haze.push({ seed, start: now, drawing });
}
const GRAINS = 420;
const [THICK, THIN] = [0.7, 0.4];
/** Pixels from the middle where it begins, and how far it runs. The ground lies aslant, so it is half as high as wide. */
const [HAZE_FROM, HAZE_RUNS] = [31, 24];
/** The grains of a haze now: where each one is, how wide, and how thick. "age" goes from 0 to 1. */
export function grainsOf(seed: number, age: number): { x: number; y: number; wide: number; alpha: number }[] {
  const grains = [];
  for (let i = 0; i < GRAINS; i++) {
    const [turn, far, life, form] = [0, 1, 2, 3].map((n) => chance(seed, i * 4 + n));
    // Thick on some sides and thin on others.
    const lobe = chance(seed, 900 + Math.floor(turn * 9));
    if (form > 0.25 + 0.75 * lobe) continue;
    // Each grain goes out in its own moment, the ones that ran far the latest.
    if (age > 0.42 + 0.33 * life + 0.25 * far) continue;
    const run = 1 - (1 - age) ** 2;
    const away = HAZE_FROM * (0.8 + 0.25 * far) + HAZE_RUNS * run * far * (0.4 + 0.6 * lobe);
    const angle = turn * Math.PI * 2;
    grains.push({
      x: Math.round(Math.cos(angle) * away * 1.25),
      y: Math.round(Math.sin(angle) * away * 0.6 - 2 * run * life),
      wide: 1 + (Math.floor(form * 9) % 3),
      alpha: life > 0.5 ? THICK : THIN,
    });
  }
  return grains;
}
function drawHaze(v: View, now: number) {
  v.haze = v.haze.filter(({ seed, start, drawing }) => {
    const age = Math.max(0, now - start) / MOTION.dust;
    if (age >= 1 || reducedMotion()) {
      drawing.destroy();
      return false;
    }
    drawing.clear();
    for (const thick of [THICK, THIN]) {
      const grains = grainsOf(seed, age).filter(({ alpha }) => alpha === thick);
      for (const { x, y, wide } of grains) drawing.rect(x, y, wide, 1);
      if (grains.length) drawing.fill({ color: COLOURS.haze, alpha: thick * (1 - 0.4 * age) });
    }
    return true;
  });
}
/** Another town comes, and nobody built there just now. */
export function forgetDust(v: View) {
  for (const { sprite: puff } of v.dust) puff.destroy();
  for (const { drawing } of v.haze) drawing.destroy();
  v.dust = [];
  v.haze = [];
}
export function drawDust(v: View, now: number) {
  drawHaze(v, now);
  v.dust = v.dust.filter(({ sprite: puff, start, x, y, drift }) => {
    const age = Math.max(0, now - start) / MOTION.dust;
    if (age >= 1 || reducedMotion()) {
      puff.destroy();
      return false;
    }
    show(puff, `puff_${age < 0.25 ? 2 : 3}`);
    puff.position.set(Math.round(x + drift * age), Math.round(y - age * 12));
    puff.alpha = 0.8 * (1 - age);
    return true;
  });
}
