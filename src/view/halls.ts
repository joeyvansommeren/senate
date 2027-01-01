// The market hall and the large baths stand on 5 x 5 tiles. A building of that size is a set of parts: the ring of the hall
// has four wings, and each is the same picture seen from another side. This file says which parts stand where, and who is
// in them. It knows nothing of the rules: hallState.ts reads those. The pictures are described in art/halls.py.

import { Container, type Sprite } from 'pixi.js';
import { HOME_CLOTHS } from '../data/cast';
import { tileHash } from '../data/hash';
import type { Good } from '../sim/types';
import { type PagePicture, pictureOfAll, show, sprite } from './art';
import { type Point, TILE_X, TILE_Y, turned } from './camera';
import { type Post, type Stop, WALK, whereIs } from './day';
import { HEIGHT_UNIT } from './effects';
import { chance } from './life';
import { someResident } from './looks';
import { HEIGHT, setPlume } from './plume';
import { POSES, type Pose, workBeat } from './poses';
import { newQuarry, partsOfQuarry, QUARRY_NAME, type QuarryLook } from './quarry';
import { HALL_WORK, POT_SMOKE } from './siteWork';
import { heightOfTheatre, newTheatre, partsOfTheatre, THEATRE_NAME, type TheatreLook } from './theatre';
import { newYard, partsOfYard, YARD_HIGH, YARD_NAME, type YardLook } from './yard';

/** What a hall shows. */
export interface HallLook {
  what: 'site' | 'market' | 'baths';
  /** Finished stages of the market, 1 to 4. For a site: 0 pegs and footings, 1 raw walls, 2 the form of a vault too. */
  stage: number;
  /** The next stage of the market is begun. */
  isRunning: boolean;
  /** Its builders are there. */
  hasBuilders: boolean;
  /** Its sellers, or the men of the baths, are there. */
  isOpen: boolean;
  /** 0 nobody, 1 few people, 2 full. */
  crowd: 0 | 1 | 2;
  /** What lies on the tables. */
  goods: Good[];
  /** What the upper floor is for. */
  upper?: 'beds' | 'weights';
  /** The baths have water, and a fire that warms it. */
  isWet: boolean;
  isWarm: boolean;
}

/** A picture that does not move. Places are tiles from the middle: x to the right, y from the front to the back. */
interface Part {
  name: string;
  /** From back to front. */
  depth: number;
  at?: Post;
  tint?: number;
  /** 1 or nothing = full. */
  alpha?: number;
}
/** Somebody or something that moves: what shows now, or nothing. */
interface Now {
  name: string;
  depth: number;
  at: Post;
  /** Pixels above the ground. */
  up?: number;
  /** Pixels to the right. */
  right?: number;
  plume?: { phase: number; scale: number; steam: boolean };
  alpha?: number;
}
type Mover = (clock: number) => Now | undefined;
/** All that is put together from parts, with people between them. */
export type GreatLook = HallLook | QuarryLook | YardLook | TheatreLook;
export interface HallPicture {
  look: GreatLook;
  movers: { sprite: Sprite; now: Mover }[];
  side: number;
}

/** Parts far from the player stand behind all that is in the court, and those near to him before it. */
const [FAR, NEAR] = [-100, 100];
/** Who stands before the outer wall is hidden by it from behind, and stands before it otherwise. */
const OUTSIDE = 50;
const isNear = (side: number) => side === 0 || side === 3;
/** From tiles of the building to pixels of the picture. */
function toPicture([x, y]: Post, side: number): Point {
  const [a, c] = turned(x, -y, 0, side);
  return [Math.round((a - c) * TILE_X), Math.round((a + c) * TILE_Y)];
}
const depthAt = ([x, y]: Post, side: number) => {
  const [a, c] = turned(x, -y, 0, side);
  return a + c;
};
/** A figure looks to 0 the front, 1 the left, 2 the back, 3 the right of the building. */
const facing = (looks: number, side: number) => (looks + side) % 4;

// ---------- the market hall ----------
/** The four sides, as the front turns to the left: people, a side, carts, a side. The numbers are those of art/halls.py. */
const [PLAIN, PEOPLE, CARTS] = [0, 1, 2];
const RING = [PEOPLE, PLAIN, CARTS, PLAIN];

/** Tables stand along the columns, two at each side, and buyers go round between them and the fish house. "side" counts as
 * in the ring. */
const TABLE = 1.2;
const LOOP = 0.96;
const APART = 0.72;
interface Table {
  side: number;
  shift: number;
  good: Good;
  /** From this stage on it is there. */
  from: number;
  seller: string;
}
/** The first two stand at the back, where one sees them from the gate. */
const TABLES: Table[] = [
  { side: 2, shift: -APART, good: 'bread', from: 1, seller: 'seller' },
  { side: 2, shift: APART, good: 'grain', from: 1, seller: 'weigher' },
  { side: 1, shift: -APART, good: 'pork', from: 2, seller: 'sellerB' },
  { side: 3, shift: APART, good: 'beans', from: 2, seller: 'seller' },
  { side: 0, shift: -APART, good: 'fish', from: 3, seller: 'fishwife' },
  { side: 0, shift: APART, good: 'fish', from: 3, seller: 'weigher' },
  { side: 1, shift: APART, good: 'cloth', from: 4, seller: 'sellerB' },
  { side: 3, shift: -APART, good: 'pottery', from: 4, seller: 'seller' },
];
const GOODS: Good[] = ['grain', 'bread', 'beans', 'pork', 'fish', 'pottery', 'cloth'];
const EMPTY_TABLE = GOODS.length + 1;
/** A place on one side of the court: "away" tiles from the middle. */
const onSide = (side: number, shift: number, away: number): Post => {
  const [x, y] = turned(shift, -away, 0, (4 - side) % 4);
  return [x, y];
};
/** Milliseconds of one picture of a seller. */
const SELLS = 900;
const PICTURES = 4;

function market(look: HallLook, side: number, seed: number): { parts: Part[]; movers: Mover[] } {
  const { stage, isRunning, isOpen, goods, upper } = look;
  const parts: Part[] = [{ name: `hallcourt_${Math.min(3, stage)}_0_0`, depth: 2 * FAR }];
  RING.forEach((kind, k) => {
    const turn = (side + k) % 4;
    const depth = isNear(turn) ? NEAR : FAR;
    // While the wings rise, the old gate stays open.
    const isRaw = stage === 1 && isRunning && kind !== PEOPLE;
    parts.push({
      name: isRaw ? `hallraw_2_0_${turn}` : `${stage === 1 ? 'hallyard' : 'hallwing'}_1_${kind}_${turn}`,
      depth,
    });
    if (kind !== CARTS) return;
    if (stage === 4) parts.push({ name: `hallupper_1_0_${turn}`, depth: depth + 1 });
    if (stage === 3 && isRunning) parts.push({ name: `hallupper_2_0_${turn}`, depth: depth + 1 });
    if (stage === 4 && upper)
      parts.push({ name: `hallsign_${upper === 'beds' ? 1 : 2}_0_${turn}`, depth: depth + 2 });
  });
  if (stage > 2) parts.push({ name: 'hallround_1_0_0', depth: 0 });
  if (stage === 2 && isRunning) parts.push({ name: 'hallround_2_0_0', depth: 0 });

  const movers: Mover[] = [];
  const tables = TABLES.filter(({ from }) => from <= stage);
  tables.forEach(({ side: at, shift, good, seller }, i) => {
    const post = onSide(at, shift, TABLE);
    const isFull = goods.includes(good);
    const table = isFull ? GOODS.indexOf(good) + 1 : EMPTY_TABLE;
    // The front of a table looks to the middle of the court.
    const looks = (at + 2) % 4;
    const depth = depthAt(post, side);
    parts.push({ name: `hallstall_${table}_0_${facing(looks, side)}`, depth, at: post });
    if (stage === 1)
      parts.push({
        name: `hallcloth_1_0_${facing(looks, side)}`,
        depth: depth + 0.45,
        at: onSide(at, shift, TABLE + 0.08),
        tint: HOME_CLOTHS[(seed + i) % HOME_CLOTHS.length],
      });
    if (!isOpen || !isFull) return;
    const behind = onSide(at, shift + 0.06, TABLE + 0.27);
    movers.push((clock) => {
      const beat = Math.floor(clock / SELLS + i * 1.7) % PICTURES;
      return {
        name: `P${seller}_${beat}_${facing(looks, side)}`,
        at: behind,
        depth: depthAt(behind, side),
      };
    });
  });
  const filled = tables.filter(({ good }) => goods.includes(good));
  if (isOpen && filled.length) {
    const count = [0, 3, 8][look.crowd] ?? 0;
    for (let i = 0; i < count; i++) movers.push(buyer(filled, side, seed * 8 + i));
  }
  if (isRunning && look.hasBuilders) movers.push(...builders(side, stage));
  return { parts, movers };
}

/** Milliseconds between one buyer and the next one with the same number, and how long he looks at the goods. */
const BUYER_EVERY = 25000;
const BUYS_FOR = 11000;
/** Comes in by the gate, goes round the fish house to a table, and goes out the same way. */
function buyer(tables: Table[], side: number, seed: number): Mover {
  return (clock) => {
    const now = clock / BUYER_EVERY + chance(seed, 3);
    const turn = Math.floor(now);
    const { side: at, shift } = tables[tileHash(seed, turn) % tables.length];
    const before = onSide(at, shift, LOOP);
    const inside: Post = [0, -1.5];
    // The corners of his way: to the left or to the right of the gate, whichever is nearer.
    const hand = at === 0 ? Math.sign(before[0]) : at === 2 ? Math.sign(before[0]) || 1 : at === 1 ? -1 : 1;
    const way: Post[] = [inside, [0, -LOOP]];
    if (at !== 0) way.push([hand * LOOP, -LOOP]);
    if (at === 2) way.push([hand * LOOP, LOOP]);
    way.push(before);
    const stops: Stop[] = [];
    let time = 0;
    const go = (to: Post, from: Post, looks: number, isLast?: boolean) => {
      stops.push({ from: time, at: to, looks, isLast });
      time += (Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1])) * WALK;
    };
    way.forEach((post, i) => {
      go(post, way[Math.max(0, i - 1)], at);
    });
    time += BUYS_FOR;
    const back = way.slice(0, -1).reverse();
    back.forEach((post, i) => {
      go(post, i ? back[i - 1] : before, 0, i === back.length - 1);
    });
    const moment = whereIs(stops, (now - turn) * BUYER_EVERY);
    if (!moment) return undefined;
    const step = moment.way ? Math.floor(moment.way * 8) % 8 : 0;
    return {
      name: `P${someResident(seed + turn * 13)}_${step}_${facing(moment.looks, side)}`,
      at: moment.post,
      depth: depthAt(moment.post, side),
    };
  };
}

/** One cuts stone and one pulls a rope, where the new part rises. */
const HAMMER = 110;
const HAUL = 160;
function builders(side: number, stage: number): Mover[] {
  const places: { pose: string; time: number; at: Post; looks: number }[] =
    stage === 2
      ? [
          { pose: 'hammer', time: HAMMER, at: [-0.55, -1.0], looks: 3 },
          { pose: 'haul', time: HAUL, at: [1.0, 0.2], looks: 1 },
        ]
      : [
          { pose: 'hammer', time: HAMMER, at: [-1.3, 2.42], looks: 3 },
          { pose: 'haul', time: HAUL, at: [1.3, 2.42], looks: 0 },
        ];
  return places.map(({ pose, time, at, looks }) => (clock) => ({
    name: `P${pose}_${Math.floor(clock / time) % 6}_${facing(looks, side)}`,
    at,
    depth: outsideDepth(at, side),
  }));
}
/** Is he in the court, or before one of the walls? */
function outsideDepth(at: Post, side: number) {
  const depth = depthAt(at, side);
  if (Math.max(Math.abs(at[0]), Math.abs(at[1])) < 1.5) return depth;
  return depth > 0 ? NEAR + OUTSIDE + depth : 2 * FAR + 1;
}

// ---------- the large baths ----------
/** Two pictures of the people round the pool, and one goes over into the other. */
const BATHERS = 2600;
const STAND = 1000;
const STOKES = 260;
const PORCH = -2.42;
function baths(look: HallLook, side: number, seed: number): { parts: Part[]; movers: Mover[] } {
  const parts: Part[] = [{ name: `largeBaths_1_0_${side}`, depth: 0 }];
  const movers: Mover[] = [];
  if (!look.isWet) parts.push({ name: `bathdry_1_0_${side}`, depth: 1 });
  if (!look.isOpen) return { parts, movers };
  if (look.isWarm) {
    parts.push({ name: `bathfire_1_0_${side}`, depth: 1 });
    const stoker: Post = [1.46, 2.44];
    movers.push((clock) => ({
      name: `Pstoker_${stokes(clock, seed)}_${facing(0, side)}`,
      at: stoker,
      depth: besideBaths(stoker, side),
    }));
    movers.push(...VENTS.map((vent) => cloud(vent, seed)));
  }
  if (!look.crowd || !look.isWet) return { parts, movers };
  movers.push((clock) => ({
    name: `bathers_${look.crowd}_${Math.floor(clock / BATHERS) % 2}_${side}`,
    at: [0, 0],
    depth: 2,
  }));
  const stands: Post[] =
    look.crowd === 2
      ? [
          [-1.5, PORCH],
          [1.05, PORCH],
          [1.4, PORCH],
        ]
      : [[1.2, PORCH]];
  stands.forEach((at, i) => {
    movers.push((clock) => ({
      name: `Pbather_stand_${Math.floor(clock / STAND + i * 1.6) % PICTURES}_${facing([3, 3, 1][i], side)}`,
      at,
      depth: besideBaths(at, side),
    }));
  });
  movers.push(leaves(side, seed));
  return { parts, movers };
}
const besideBaths = (at: Post, side: number) => (depthAt(at, side) > 0 ? OUTSIDE : -OUTSIDE);

/** Four pushes, and then he rests. */
const stokes = (clock: number, seed: number) => {
  const beat = Math.floor(clock / STOKES + seed) % 40;
  return beat < 24 ? beat % 6 : 5;
};
/** Somebody comes out of the porch with his towel, and goes along the front. */
const LEAVES_EVERY = 21000;
function leaves(side: number, seed: number): Mover {
  return (clock) => {
    const now = clock / LEAVES_EVERY + chance(seed, 5);
    const goesRight = chance(seed, Math.floor(now)) < 0.5;
    const moment = whereIs(
      [
        { from: 0, at: [0, PORCH], looks: 0 },
        { from: 900, at: [goesRight ? 2.3 : -2.3, PORCH], looks: 0, isLast: true },
      ],
      (now % 1) * LEAVES_EVERY,
    );
    if (!moment) return undefined;
    const step = moment.way ? Math.floor(moment.way * 8) % 8 : 0;
    return {
      name: `Pbather_${step}_${facing(moment.looks, side)}`,
      at: moment.post,
      depth: besideBaths(moment.post, side) + 1,
    };
  };
}

interface Vent {
  at: Post;
  /** Pixels above the ground. */
  up: number;
  puffs: number;
  alpha: number;
  /** Pixels that it rises. */
  rises: number;
  steam: boolean;
}
/** Steam from the eye of the dome and from the window of the hot room, and smoke from the furnace. */
const VENTS: Vent[] = [
  { at: [-1.61, 0.59], up: 74, puffs: 7, alpha: 0.8, rises: 46, steam: true },
  { at: [0, 1.4], up: 84, puffs: 5, alpha: 0.6, rises: 32, steam: true },
  { at: [1.16, 1.51], up: 67, puffs: 6, alpha: 0.75, rises: 52, steam: false },
];
const PUFF_TIME = 700;
function cloud({ at, up, puffs, alpha, rises, steam }: Vent, seed: number): Mover {
  // The same wind as the small baths, with the old height and period of each vent.
  return (clock) => ({
    name: 'puff_0',
    at,
    up,
    depth: NEAR + OUTSIDE,
    alpha,
    plume: { phase: clock / (puffs * PUFF_TIME) + seed * 0.3, scale: rises / HEIGHT, steam },
  });
}

// ---------- the building site ----------
/** In the court while it is open to the sky. Later the walls are high, and the form of a vault stands there. */
function siteBuilders(side: number, seed: number): Mover[] {
  const { people, fire } = HALL_WORK;
  const movers = people.map(({ who, does, ...post }, i): Mover => {
    return (clock) => {
      const time = clock + (seed * 8 + i) * 3571;
      const now = whereIs([{ from: 0, does, ...post }], time);
      if (!now) return undefined;
      const pose = does ? poseAt(does, clock, seed + i) : `P${who}_${Math.floor(now.way * 8) % 8}`;
      return {
        name: `${pose}_${facing(now.looks, side)}`,
        at: now.post,
        depth: depthAt(now.post, side),
      };
    };
  });
  const at: Post = [fire.x, fire.y];
  movers.push((clock) => ({
    name: 'puff_0',
    at,
    up: fire.up * HEIGHT_UNIT,
    depth: depthAt(at, side) + 0.2,
    alpha: POT_SMOKE.thick,
    plume: {
      phase: clock / (POT_SMOKE.puffs * PUFF_TIME) + seed * 0.3,
      scale: POT_SMOKE.scale,
      steam: false,
    },
  }));
  return movers;
}
function site(stage: number, side: number): Part[] {
  const raw = stage ? 2 : 1;
  const parts: Part[] = [{ name: 'hallcourt_4_0_0', depth: 2 * FAR }];
  for (let turn = 0; turn < 4; turn++)
    parts.push({ name: `hallraw_${raw}_0_${turn}`, depth: isNear(turn) ? NEAR : FAR });
  if (stage > 1) parts.push({ name: `hallcentre_1_0_${side}`, depth: 0 });
  return parts;
}

/** The part of the scaffold that goes last when a stage is ready, or nothing. */
export function lastWing(old: GreatLook, now: GreatLook, side: number): Part | undefined {
  if (old.what === 'quarry' || now.what === 'quarry') return undefined;
  if (old.what === 'yard' || now.what === 'yard') return undefined;
  if (old.what === 'theatre' || now.what === 'theatre') return undefined;
  const isReady = old.what === 'site' ? now.what !== 'site' : old.isRunning && now.stage > old.stage;
  if (!isReady) return undefined;
  // At its first stage a site has only footings, and all later ones have scaffolding.
  const bays = partsOfHall(old, side).parts.filter(({ name }) =>
    old.what === 'site' ? /^hallraw_/.test(name) : /^hall(raw|round|upper)_2_/.test(name),
  );
  // One at the back hides nothing of the new work. The baths are one high picture, so there it stands before them.
  return bays.find(({ depth }) => (now.what === 'baths' ? depth > 0 : depth < 0)) ?? bays[0];
}

// ---------- drawing ----------
const poseAt = (does: string, clock: number, seed: number) =>
  `P${does}_${workBeat(clock, POSES[does as Pose], seed)}`;
export function partsOfHall(look: GreatLook, side: number, seed = 0): { parts: Part[]; movers: Mover[] } {
  if (look.what === 'quarry') return partsOfQuarry(look, side, seed, poseAt, depthAt);
  if (look.what === 'yard') return partsOfYard(look, side, seed, poseAt, depthAt);
  if (look.what === 'theatre') return partsOfTheatre(look, side, seed, poseAt, depthAt);
  if (look.what === 'site')
    return {
      parts: site(look.stage, side),
      movers: look.hasBuilders && look.stage < 2 ? siteBuilders(side, seed) : [],
    };
  return look.what === 'market' ? market(look, side, seed) : baths(look, side, seed);
}

/** The whole of it, with its people, in one box. */
export function makeHall(look: GreatLook, side: number, seed: number) {
  const box = new Container();
  box.sortableChildren = true;
  const { parts, movers } = partsOfHall(look, side, seed);
  const sprites = parts.map(({ name, depth, at = [0, 0], tint, alpha = 1 }) => {
    const one = box.addChild(sprite(name, ...toPicture(at, side)));
    one.zIndex = depth;
    if (tint !== undefined) one.tint = tint;
    one.alpha = alpha;
    return one;
  });
  const hall: HallPicture = {
    look,
    side,
    movers: movers.map((now) => ({ sprite: box.addChild(sprite('puff_0')), now })),
  };
  moveHall(hall, 0);
  return { box, sprite: sprites[0], hall };
}
export function moveHall({ movers, side }: HallPicture, clock: number) {
  for (const { sprite: one, now } of movers) {
    const shown = now(clock);
    one.visible = !!shown;
    if (!shown) continue;
    if (shown.plume) setPlume(one, shown.plume.phase, shown.plume.scale, shown.plume.steam);
    else show(one, shown.name);
    const [x, y] = toPicture(shown.at, side);
    one.position.set(x + Math.round(shown.right ?? 0), y - Math.round(shown.up ?? 0));
    one.alpha = shown.alpha ?? 1;
    if (one.zIndex !== shown.depth) one.zIndex = shown.depth;
  }
}

/** The names under which the other files know a hall: they give its shade on the ground, and its height. */
export const HALL_NAME = 'hall';
export const HALL_SITE = 'hallsite';
/** Pixels from the middle of the ground to the top, by finished stages. */
const HIGH = [60, 125, 140, 160, 170];
/** The rock gets lower with its depth, and then the crane is the highest. */
const QUARRY_HIGH = [100, 100, 84, 84];
/** Undefined for all pictures that are no hall. */
export function heightOfHall(name: string): number | undefined {
  const [kind, stage] = name.split('_');
  if (kind === HALL_SITE) return HIGH[2];
  if (kind === QUARRY_NAME) return QUARRY_HIGH[Number(stage) - 1];
  if (kind === YARD_NAME) return YARD_HIGH;
  if (kind === THEATRE_NAME) return heightOfTheatre(Number(stage));
  return kind === HALL_NAME ? HIGH[Number(stage)] : undefined;
}

/** Its parts from back to front, and what always stands between them. */
function inOrder(look: GreatLook, side: number) {
  const { parts, movers } = partsOfHall(look, side);
  const still = movers.flatMap((mover) => mover(0) ?? []);
  return [...parts, ...still]
    .sort((a, b) => a.depth - b.depth)
    .map(({ name, at = [0, 0], ...more }) => {
      const [x, y] = toPicture(at, side);
      const up = 'up' in more ? (more.up ?? 0) : 0;
      return { name, at: [x, y - Math.round(up)] as Point, tint: 'tint' in more ? more.tint : undefined };
    });
}
/** The parts of a finished stage without people. Undefined for all pictures that are no market hall, no quarry
 * and no theatre. */
export function emptyParts(name: string) {
  const [kind, stage, variant, side] = name.split('_');
  if (kind === QUARRY_NAME) return inOrder(newQuarry(Number(stage), Number(variant)), Number(side));
  if (kind === YARD_NAME) return inOrder(newYard(Number(variant)), Number(side));
  if (kind === THEATRE_NAME) return inOrder(newTheatre(Number(stage), Number(variant)), Number(side));
  if (kind !== HALL_NAME) return undefined;
  const look: HallLook = {
    what: 'market',
    stage: Number(stage),
    isRunning: false,
    hasBuilders: false,
    isOpen: false,
    crowd: 0,
    goods: GOODS,
    isWet: true,
    isWarm: true,
  };
  return inOrder(look, Number(side));
}
/** The finished stage as one picture for a panel. */
export function pictureOfHall(name: string): PagePicture | undefined {
  const parts = emptyParts(name);
  return parts && pictureOfAll(name, parts);
}
/** The same for the hall that the player holds over the map. */
export function emptyHall(name: string): Container | undefined {
  const parts = emptyParts(name);
  if (!parts) return undefined;
  const box = new Container();
  for (const { name: one, at, tint } of parts) {
    const picture = box.addChild(sprite(one, ...at));
    if (tint !== undefined) picture.tint = tint;
  }
  return box;
}
