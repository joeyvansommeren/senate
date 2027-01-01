// A fire as you see it: a haze over some roofs, then a thread of smoke, then low flames. People look up, and neighbours
// carry water. Nobody is hurt and nothing hurries: it runs on the calm clock of life.ts, and only two things move for ever,
// the smoke and the flames. The rules are in sim/fire.ts, the pictures in art/fire.py.

import type { Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { HANDSOME_HOUSE } from '../data/cast';
import { isFountain } from '../data/fountains';
import { drinks } from '../sim/fountains';
import { doorsOf, inside, pathBetween, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { areBucketsComing, bucketSource } from '../sim/wolf';
import { hasArt, show, sprite } from './art';
import type { BuildingPicture } from './buildings';
import { depthOf, groundAt, headingTo, type Point, TILE_X, TILE_Y, turned } from './camera';
import { stand } from './crews';
import type { Post } from './day';
import { surfaceAt } from './height';
import { chance, isNear, place } from './life';
import { reducedMotion } from './motion';
import { POSES, workBeat } from './poses';
import { highOf, liftOf } from './stack';
import { fireOf } from './states';
import type { View } from './view';

/** Who asks for less movement sees one still picture of the smoke and of the flames. */
const clockOf = (v: View) => (reducedMotion() ? 0 : v.life.clock);

// ---------- flames on a building ----------
/** Pictures of the loop, and milliseconds of each. One goes softly over into the next. */
const FLAMES = 3;
const FLAME_TIME = 1100;
/** The flames for the picture of a building, and nothing for one that has none. A settled home has the walls of its kind. A
 * Handsome house burns on its highest floor, so more than two floors only lift the picture: see stack.ts. */
export function flamesOn(name: string) {
  const [kind, floors, variant, side] = name.split('_');
  const home = /^home\d/.exec(kind)?.[0];
  const stage = home === HANDSOME_HOUSE.picture ? Math.min(2, Number(floors)) : floors;
  const shape = home ? Number(variant) : 0;
  const picture = (n: number) =>
    `${home ?? kind}_burns_${home ? stage : 1}_${shape * FLAMES + (n % FLAMES)}_${side}`;
  return hasArt(picture(0)) ? picture : undefined;
}
export type Flames = [Sprite, Sprite];
export const newFlames = (name: string): Flames | undefined => {
  const picture = flamesOn(name);
  const up = liftOf(name);
  return picture && [sprite(picture(0), 0, -up), sprite(picture(1), 0, -up)];
};
export function moveFlames(v: View, [now, next]: Flames, name: string) {
  const picture = flamesOn(name)!;
  const time = clockOf(v) / FLAME_TIME;
  const part = time % 1;
  show(now, picture(Math.floor(time)));
  show(next, picture(Math.floor(time) + 1));
  // The next one comes first, and then the old one goes, so that the fire never gets weaker between them.
  next.alpha = Math.min(1, part * 2);
  now.alpha = Math.min(1, 2 - part * 2);
}

// ---------- smoke ----------
interface Smoke {
  puffs: number;
  /** Milliseconds of one puff from the roof to the sky. */
  time: number;
  rises: number;
  /** Pixels to the side: the wind always comes from the left. */
  leans: number;
  /** The largest picture. */
  size: number;
  alpha: number;
}
const THREAD: Smoke = { puffs: 15, time: 11000, rises: 80, leans: 24, size: 3.2, alpha: 0.72 };
const FROM_FLAMES: Smoke = { puffs: 24, time: 10500, rises: 92, leans: 84, size: 4.8, alpha: 0.74 };
const LAST_THREAD: Smoke = { puffs: 8, time: 10000, rises: 46, leans: 14, size: 2.2, alpha: 0.75 };

/** Where the roof is highest, from the middle of the building. */
const ROOFS: Partial<Record<Kind, Post>> = {
  plot: [0.1, -0.2],
  yard: [-0.3, 0.45],
  bakery: [-0.4, 0.5],
  weaver: [0, 0.4],
  brewhouse: [-0.2, 0.43],
  clerks: [0.1, -0.06],
  pigs: [-0.2, 0.5],
  sheep: [-0.1, 0.58],
  store: [0, 0.45],
  granary: [0, 0.3],
  baths: [0.5, 0.78],
  // Out of its look-out, the highest part of the picture.
  watch: [-0.47, -0.43],
};
/** From the plan of a building to the map, for a building that looks to this side in the picture. */
function onMap(v: View, [x, y]: Post, side: number): Point {
  const [a, c] = turned(x, -y, 0, side);
  return turned(a, c, 0, (4 - v.turn) % 4);
}
const middleOf = (b: { kind: Kind; x: number; y: number }): Point => {
  const half = BUILDINGS[b.kind].size / 2;
  return [b.x + half, b.y + half];
};

function drawSmoke(v: View, t: Town, key: string, [x, y]: Point, up: number, depth: number, smoke: Smoke) {
  const { puffs, time, rises, leans, size, alpha } = smoke;
  const clock = clockOf(v);
  for (let i = 0; i < puffs; i++) {
    const p = (clock / time + i / puffs) % 1;
    const aside = p ** 1.4 * leans + Math.sin(p * 6 + i * 2.1) * 2 * p;
    const [dx, dy] = turned(aside / (2 * TILE_X), -aside / (2 * TILE_X), 0, (4 - v.turn) % 4);
    place(v, t, `smoke ${key} ${i}`, `smoke_${Math.min(4, Math.floor(p * size + 0.3))}`, {
      x: x + dx,
      y: y + dy,
      up: groundAt(t, x, y) + up + p * rises,
      depth,
      alpha: alpha * Math.min(1, p * 7) * (1 - p) ** 0.8,
    });
  }
}
/** Smoke over the roof of a building. */
function smokeOver(v: View, t: Town, b: Bld, picture: BuildingPicture, smoke: Smoke) {
  const post = ROOFS[b.kind] ?? [0, 0];
  const [dx, dy] = onMap(v, post, Number(picture.name.slice(-1)));
  const [x, y] = middleOf(b);
  const ahead = depthOf(v, t, x + dx, y + dy) - picture.depth;
  const up = (highOf(picture.name) + ahead * TILE_Y) * 0.86;
  drawSmoke(v, t, `${b.id}`, [x + dx, y + dy], up, picture.depth + 0.3, smoke);
}
/** The last of it, over a ruin in its first month. */
export const smoulder = (v: View, t: Town, id: number, at: Point, depth: number) =>
  drawSmoke(v, t, `${id}`, at, 8, depth, LAST_THREAD);

// ---------- the smell ----------
/** Milliseconds in which the haze goes once to and fro. */
const DRIFT = 26000;
const HAZE = [
  { picture: 'haze_0', across: 4, up: 2, alpha: 0.17 },
  { picture: 'haze_1', across: -16, up: -5, alpha: 0.15 },
  { picture: 'haze_2', across: 20, up: 7, alpha: 0.15 },
];
/** Thin smoke hangs over these roofs. You see it only when you look for it. */
function drawHaze(v: View, t: Town, roofs: number[]) {
  for (const id of roofs) {
    const picture = v.buildings.get(id);
    const b = t.bld(id);
    if (!picture?.sprite || !picture.box.visible || !b) continue;
    const [x, y] = middleOf(b);
    const roof = groundAt(t, x, y) + highOf(picture.name) * 0.8;
    HAZE.forEach(({ picture: haze, across, up, alpha }, i) => {
      const swing = Math.sin((clockOf(v) / DRIFT + chance(id, i)) * 2 * Math.PI);
      const aside = across + swing * 12;
      const [dx, dy] = turned(aside / (2 * TILE_X), -aside / (2 * TILE_X), 0, (4 - v.turn) % 4);
      place(v, t, `haze ${id} ${i}`, haze, {
        x: x + dx,
        y: y + dy,
        up: roof + up,
        depth: picture.depth + 0.25,
        alpha,
      });
    });
  }
}

// ---------- people ----------
/** They stand on the street before the house and look up. */
const LOOKERS: { who: 'lookup' | 'lookupB' | 'lookupC'; at: Post }[] = [
  { who: 'lookup', at: [0.55, -0.68] },
  { who: 'lookupB', at: [-0.75, -0.4] },
  { who: 'lookupC', at: [-0.3, -0.74] },
];
/** "at" is a place on the street: across the front, and from the front of the building. */
function onStreet(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  key: string,
  pose: string,
  [x, y]: Post,
) {
  const side = Number(picture.name.slice(-1));
  const { size } = BUILDINGS[b.kind];
  const post: Post = [(x * size) / 2, y - size / 2];
  const [dx, dy] = onMap(v, post, side);
  const [mx, my] = middleOf(b);
  const [tx, ty] = [Math.floor(mx + dx), Math.floor(my + dy)];
  // No street on this side: nobody stands in the garden of somebody else.
  if (!inside(t, tx, ty) || !t.state.roads[tileAt(t, tx, ty)]) return;
  stand(v, t, b, picture, side, key, pose, { post, looks: 2 });
}
function drawLookers(v: View, t: Town, b: Bld, picture: BuildingPicture, count: number) {
  LOOKERS.slice(0, count).forEach(({ who, at }, i) => {
    const beat = workBeat(v.life.clock, POSES[who], b.id * 8 + i);
    onStreet(v, t, b, picture, `looks ${i}`, `P${who}_${beat}`, at);
  });
}

/** A well may be so far away, in tiles, and the way there so long. */
const WELL_NEAR = 14;
/** Milliseconds for one tile, at the well, for the water that flies, and until he goes back. */
const [STEP, FILLS, THROWS, RESTS] = [800, 2600, POSES.splash * 6, 900];
const CARRIERS = [
  { who: 'bucket', throws: 'splash' },
  { who: 'bucketB', throws: 'splashB' },
];
/** The street from the nearest well or fountain to the house: its two ends stand beside the walls. */
function bucketWay(t: Town, b: Bld, neighbours: boolean): Point[] {
  const [bx, by] = middleOf(b);
  const source = neighbours ? bucketSource(t, b) : undefined;
  let best = source?.path;
  let well = source?.well;
  if (!neighbours) {
    for (const one of t.state.blds) {
      if ((one.kind !== 'well' && !isFountain(one.kind)) || !drinks(one) || one.site || one.paused) continue;
      if (Math.hypot(one.x + 0.5 - bx, one.y + 0.5 - by) > WELL_NEAR) continue;
      const path = pathBetween(t, doorsOf(t, one), doorsOf(t, b));
      if (path && path.length <= WELL_NEAR && path.length < (best?.length ?? Number.POSITIVE_INFINITY))
        [best, well] = [path, one];
    }
  }
  if (!best || !well) return [];
  const middles = best.map((tile): Point => {
    const [x, y] = xyOf(t, tile);
    return [x + 0.5, y + 0.5];
  });
  const towards = ([x, y]: Point, one: Bld): Point => {
    const { size } = BUILDINGS[one.kind];
    const nearest = (n: number, from: number) => Math.min(from + size, Math.max(from, n)) - n;
    const [dx, dy] = [nearest(x, one.x), nearest(y, one.y)];
    // The wall is half a tile away.
    return [x + dx * 0.44, y + dy * 0.44];
  };
  return [towards(middles[0], well), ...middles, towards(middles[middles.length - 1], b)];
}
/** So many tiles along a way: the place, and where he goes. */
function alongWay(way: Point[], far: number, side: number): { at: Point; ahead: Point } {
  let left = far;
  for (let i = 1; i < way.length; i++) {
    const [[ax, ay], [bx, by]] = [way[i - 1], way[i]];
    const long = Math.hypot(bx - ax, by - ay);
    if (long && (left <= long || i === way.length - 1)) {
      const ahead: Point = [(bx - ax) / long, (by - ay) / long];
      // He keeps to one side of the street, but comes to the wall and to the well in a straight line.
      const isEnd = i === 1 || i === way.length - 1;
      const aside = isEnd ? 0 : side * Math.min(1, left * 3, (long - left) * 3 + 0.4);
      const part = Math.min(left, long);
      return {
        at: [ax + ahead[0] * part - ahead[1] * aside, ay + ahead[1] * part + ahead[0] * aside],
        ahead,
      };
    }
    left -= long;
  }
  return { at: way[0], ahead: [0, 1] };
}
const longOf = (way: Point[]) =>
  way.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - way[i][0], y - way[i][1]), 0);

function drawBuckets(v: View, t: Town, id: number, way: Point[]) {
  if (way.length < 2) return;
  const there = longOf(way) * STEP;
  const round = FILLS + there + THROWS + RESTS + there;
  const back = [...way].reverse();
  const count = Math.min(4, Math.max(2, Math.round(round / 5200)));
  for (let i = 0; i < count; i++) {
    const { who, throws } = CARRIERS[i % CARRIERS.length];
    const time = (v.life.clock + (i / count) * round) % round;
    const [walks, isThere] = [time - FILLS, time - FILLS - there];
    const returns = isThere - THROWS - RESTS;
    const goesBack = returns > 0;
    const far = goesBack ? returns / STEP : Math.min(there, Math.max(0, walks)) / STEP;
    const { at, ahead } = alongWay(goesBack ? back : way, far, 0.22);
    const isWalking = goesBack || (walks > 0 && isThere < 0);
    const heading = walks <= 0 ? headingTo(v, -ahead[0], -ahead[1]) : headingTo(v, ...ahead);
    const pose =
      isThere >= 0 && isThere < THROWS
        ? `P${throws}_${Math.floor(isThere / POSES.splash)}`
        : `P${who}_${isWalking ? Math.floor(far * 8) % 8 : 0}`;
    const [x, y] = at;
    place(v, t, `bucket ${id} ${i}`, `${pose}_${heading}`, { x, y, up: surfaceAt(t, x, y) });
  }
}

// ---------- all of it ----------
/** What the picture remembers of the fire: the rules forget it at once. */
export interface FirePicture {
  /** For which roof, and for which layout, the rest is. */
  key: string;
  roofs: number[];
  way: Point[];
  /** The roof that smoked or burnt in the last picture. */
  was?: number;
  /** The watch has just put it out, or the neighbours with their buckets. */
  out?: { id: number; since: number; way?: Point[] };
  /** The roof to which the neighbours carry water now. */
  wet?: number;
}
export const newFire = (): FirePicture => ({ key: '', roofs: [], way: [] });

/** The watchman stays so long, and pulls loose what still glows. */
const AFTER = 26000;
/** The haze hangs over this roof and the nearest ones, so many tiles around. */
const ROOFS_WITH_HAZE = 4;
const HAZE_AROUND = 5;

function roofsNear(t: Town, b: Bld) {
  const far = (o: Bld) => Math.hypot(o.x - b.x, o.y - b.y);
  return t.state.blds
    .filter((o) => !o.site && (o.kind !== 'plot' || o.live) && far(o) <= HAZE_AROUND && heightOfRoof(o))
    .sort((one, two) => far(one) - far(two))
    .slice(0, ROOFS_WITH_HAZE)
    .map((o) => o.id);
}
/** A field or a well has no roof on which smoke lies. */
const heightOfRoof = (b: Bld) => b.kind === 'plot' || b.kind in ROOFS;

export function drawFire(v: View, t: Town) {
  const { fire } = v.townLife;
  const b = t.bld(t.state.freePlay?.fire?.id);
  const stage = b && fireOf(t, b);
  if (b && stage) {
    fire.out = undefined;
    fire.was = stage === 'smell' ? undefined : b.id;
    const neighbours = areBucketsComing(t, b);
    const key = `${b.id} ${t.revision} ${neighbours}`;
    if (fire.key !== key)
      Object.assign(fire, { key, roofs: roofsNear(t, b), way: bucketWay(t, b, neighbours) });
    const picture = v.buildings.get(b.id);
    if (!picture?.sprite || !isNear(v, t, ...middleOf(b), WELL_NEAR)) return;
    if (stage === 'smell') drawHaze(v, t, fire.roofs);
    fire.wet = neighbours ? b.id : undefined;
    if (fire.wet) drawBuckets(v, t, b.id, fire.way);
    if (stage === 'smoke') {
      smokeOver(v, t, b, picture, THREAD);
      drawLookers(v, t, b, picture, 3);
    }
    if (stage === 'burning') {
      smokeOver(v, t, b, picture, FROM_FLAMES);
      drawLookers(v, t, b, picture, 1);
      drawBuckets(v, t, b.id, fire.way);
    }
    return;
  }
  if (fire.wet !== undefined) {
    fire.out = { id: fire.wet, since: v.life.clock, way: fire.way };
    fire.wet = undefined;
    fire.was = undefined;
  }
  if (fire.was !== undefined) {
    const saved = t.bld(fire.was);
    // Water nearby can end it too. Then no watchman was here.
    if (saved && saved.watched === t.month()) fire.out = { id: saved.id, since: v.life.clock };
    fire.was = undefined;
  }
  if (fire.out) drawAfter(v, t, fire.out);
}

function drawAfter(v: View, t: Town, { id, since, way }: NonNullable<FirePicture['out']>) {
  const b = t.bld(id);
  const picture = v.buildings.get(id);
  if (!b || b.site || v.life.clock - since > AFTER) {
    v.townLife.fire.out = undefined;
    return;
  }
  if (!picture?.sprite || !picture.box.visible) return;
  smokeOver(v, t, b, picture, LAST_THREAD);
  if (way) {
    drawBuckets(v, t, id, way);
    return;
  }
  onStreet(v, t, b, picture, 'hook', `Phook_${workBeat(v.life.clock, POSES.hook, id)}`, [-0.3, -0.42]);
  drawLookers(v, t, b, picture, 1);
}
