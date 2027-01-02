// The quarry stands on 3 x 3 tiles and is put together from parts, like the market hall: the yard, the cut floor, and the
// rock that still stands. Men and a crane go between them, so somebody shows from all four sides. The deeper they cut, the
// less rock there is, and at last a hole stays. The pictures are described in art/stone.py.
import { LOAD } from '../data/goods';
import { QUARRY } from '../data/stone';
import { quarryBank } from '../sim/quarry';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import type { Post } from './day';
import { landOf } from './lands';
import { chance } from './life';
import { drynessAt } from './moods';
import { rockNumber, stoneOf } from './rockKinds';
import { grassTint, placeInYear } from './season';
import { stateOf } from './states';

const DEPTHS = 4;
/** How deep they have cut, 1 to 4. */
export const depthOfCut = (loads: number, left: number) =>
  Math.min(DEPTHS, 1 + Math.floor((1 - left / loads) * DEPTHS));

/** What a quarry shows. */
export interface QuarryLook {
  what: 'quarry';
  rock: number;
  depth: number;
  /** Nothing is left, and grass comes back. */
  isEmpty: boolean;
  /** What grows in an empty pit: 1 grass, 2 also bushes and a young fig. And how much of it there is, 0 to 1. */
  green: [stage: number, much: number];
  isWorking: boolean;
  /** People from the fields who help in winter, 0 to 1. */
  helpers: number;
  /** Blocks that wait for the cart, 0 to 2. */
  blocks: number;
  /** The colour of the grass on top. */
  grass: number;
}
export const QUARRY_NAME = 'quarry';
/** The first parts of its name, as in pictures.ts: its depth and its rock. */
export function quarryNameOf(t: Town, b: Pick<Bld, 'x' | 'y'> & Partial<Bld>): [depth: number, rock: number] {
  const bank = quarryBank(t, b);
  if (!bank) return [1, stoneOf(t)];
  return [b.id === undefined ? 1 : depthOfCut(bank.loads, bank.left), rockNumber(bank.rock)];
}
/** In so many years grass covers an empty pit, a little more each season. After so many it has bushes and a pool. */
const GRASS_YEARS = 3;
const BUSH_YEARS = 6;
const FULL_GREEN: QuarryLook['green'] = [1, 1];
export function greenOf(t: Town, tile: number | undefined): QuarryLook['green'] {
  const since = tile === undefined ? undefined : t.state.freePlay?.bare?.[tile];
  // An older town does not know when: there the grass is simply back.
  if (since === undefined) return FULL_GREEN;
  const years = (t.month() - since) / 12;
  if (years >= BUSH_YEARS) return [2, 1];
  return [1, Math.min(1, Math.floor(years * 4) / (GRASS_YEARS * 4))];
}

/** The grass changes its colour this many times in a month. */
const GRASS_STEPS = 4;
export function quarryLook(t: Town, b: Bld): QuarryLook {
  const [depth, rock] = quarryNameOf(t, b);
  const isWorking = stateOf(t, b) === 'works';
  const bank = quarryBank(t, b);
  return {
    what: 'quarry',
    rock,
    depth,
    isEmpty: bank?.left === 0,
    green: greenOf(t, bank?.tile),
    isWorking,
    helpers: isWorking ? Math.min(1, (b.helpers ?? 0) / QUARRY.helpers) : 0,
    blocks: Math.min(2, Math.ceil(((b.stock.stone ?? 0) + (b.stock.marble ?? 0)) / LOAD)),
    grass: grassTint(
      Math.floor(placeInYear(t) * GRASS_STEPS) / GRASS_STEPS,
      drynessAt(t, b.x + 1, b.y + 1),
      landOf(t.map)?.colours,
    ),
  };
}
/** A quarry that nobody has opened yet, for a panel and for the hand of the player. */
export const newQuarry = (depth: number, rock: number): QuarryLook => ({
  what: 'quarry',
  rock,
  depth,
  isEmpty: false,
  green: FULL_GREEN,
  isWorking: false,
  helpers: 0,
  blocks: 1,
  grass: grassTint(5, 0.5),
});
// ---------- the crane ----------
/** The same numbers as quarrycrane() in art/stone.py: its foot, and the way of the hook from over the pit to the rollers. */
const MAST: Post = [-0.95, -0.62];
const ARM = 1.02;
const TURN = { from: 62, by: 106 };
const FRAMES = 8;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const soft = (part: number) => part * part * (3 - 2 * part);
/** Tiles of height to pixels of the picture, see art/render.py. */
const HIGH = 42.4;
/** Milliseconds: it waits over the pit, turns, waits over the rollers, and turns back without a block. */
const CRANE = { waits: 2600, turns: 6400 };
const ROUND = 2 * (CRANE.waits + CRANE.turns);

/** Where the crane is: its picture, and the block that hangs in it. */
/** The end of the arm in each of its pictures, from 0. */
export const ARM_FRAMES = FRAMES;
export function tipOf(step: number): Post {
  const turn = rad(TURN.from - TURN.by * soft(step / (FRAMES - 1)));
  return [MAST[0] + ARM * Math.cos(turn), MAST[1] + ARM * Math.sin(turn)];
}
export function craneAt(clock: number): { frame: number; hook: Post; up: number; hasBlock: boolean } {
  const time = clock % ROUND;
  const isBack = time >= ROUND / 2;
  const part = Math.min(1, Math.max(0, ((time % (ROUND / 2)) - CRANE.waits) / CRANE.turns));
  const frame = Math.min(FRAMES - 1, Math.floor(part * FRAMES));
  const step = isBack ? FRAMES - 1 - frame : frame;
  return { frame: step + 1, hook: tipOf(step), up: hookAt(step), hasBlock: !isBack };
}
/** Pixels from the ground to a load on its hook. */
export const hookAt = (step: number) => (0.34 + 0.4 * Math.sin((Math.PI * step) / (FRAMES - 1))) * HIGH;

// ---------- its parts and its people ----------
/** A picture at a place. The same as in halls.ts, which draws it. */
export interface QuarryPart {
  name: string;
  depth: number;
  at?: Post;
  tint?: number;
  alpha?: number;
}
export interface QuarryNow extends QuarryPart {
  at: Post;
  up?: number;
}
export type QuarryMover = (clock: number) => QuarryNow | undefined;

const [YARD, SHADE, FLOOR, TURF, ROCK, OVER] = [-200, -190, -180, -179, 100, 120];
/** Where the wall stands that they cut now, by the depth, and the top of the rock behind it in pixels. */
const FACE = [0.2, 0.3, 0.45, 0.58];
const TOP: { at: Post; up: number } = { at: [-0.5, 1.08], up: 45 };
/** To the depth at which the rock is so high that from behind only somebody on top of it shows. */
const HIDES_UNTIL = 2;
const ROLLERS: Post = [0, -1.24];

interface Man {
  /** What he does, or how he looks. */
  does: string;
  at: Post;
  looks: number;
  up?: number;
  /** He is there from this part of the winter helpers on. */
  from: number;
}
function menOf({ depth, helpers }: QuarryLook): Man[] {
  const wall = FACE[depth - 1];
  const all: Man[] = [
    depth <= HIDES_UNTIL
      ? { does: 'sledge', ...TOP, looks: 2, from: 0 }
      : { does: 'sledge', at: [0.42, wall], looks: 2, from: 0 },
    { does: 'sledge', at: [-0.05, wall], looks: 2, from: 0 },
    // At the anvil: picks get blunt all day.
    { does: 'sledge', at: [0.72, -1.14], looks: 3, from: 0 },
    { does: 'sledge', at: [0.34, wall - 0.04], looks: 1, from: 0.2 },
    { does: 'haul', at: [0.62, -1.14], looks: 1, from: 0.4 },
    { does: 'dig', at: [-0.62, -1.12], looks: 1, from: 0.6 },
    { does: 'sledge', at: [-0.42, wall - 0.02], looks: 2, from: 0.8 },
  ];
  // On top of the rock and at the wall are two places: the fourth man stands beside the second one only where there is room.
  return all.filter((man, i) => man.from <= helpers && !(i === 3 && depth > HIDES_UNTIL));
}

/** All of it. "poseOf" gives the picture of somebody at work at a moment, and "depthAt" how near a place is to us. */
export function partsOfQuarry(
  look: QuarryLook,
  side: number,
  seed: number,
  poseOf: (does: string, clock: number, seed: number) => string,
  depthAt: (at: Post, side: number) => number,
): { parts: QuarryPart[]; movers: QuarryMover[] } {
  const { rock, depth, blocks } = look;
  // Its front looks to us on two sides. On the other two the rock stands before all that is in the yard.
  const isBehind = side === 1 || side === 2;
  const parts: QuarryPart[] = [
    { name: `quarryyard_1_0_${side}`, depth: YARD },
    // The shape is the same for all four rocks, and so is its shade.
    { name: `quarryrock0_${depth}_0_${side}_s`, depth: SHADE },
    { name: `quarryfloor${rock}_${depth}_0_${side}`, depth: FLOOR },
    { name: `quarryrock${rock}_${depth}_0_${side}`, depth: isBehind ? ROCK : -ROCK },
    { name: `quarrysod_${depth}_0_${side}`, depth: isBehind ? ROCK + 1 : 1 - ROCK, tint: look.grass },
  ];
  const movers: QuarryMover[] = [];
  if (blocks) {
    parts.push({ name: `quarryblocks0_${blocks}_0_${side}_s`, depth: SHADE + 15 });
    parts.push({ name: `quarryblocks${rock}_${blocks}_0_${side}`, depth: depthAt(ROLLERS, side) });
  }
  if (look.isEmpty) {
    const [stage, much] = look.green;
    // First thin turf, then more of it, with the colour of the land around.
    const [thin, full] = [Math.min(1, much * 2), much * 2 - 1];
    if (much) parts.push({ name: `quarryturf_1_0_${side}`, depth: TURF, tint: look.grass, alpha: thin });
    if (full > 0)
      parts.push({ name: `quarryturf_2_0_${side}`, depth: TURF + 0.1, tint: look.grass, alpha: full });
    if (much) parts.push({ name: `quarrygreen_${stage}_0_${side}`, depth: OVER, alpha: much });
    return { parts, movers };
  }
  const mast = depthAt(MAST, side);
  const crane = (clock: number) => craneAt(look.isWorking ? clock + chance(seed, 2) * ROUND : 0);
  movers.push((clock) => ({
    name: `quarrycrane_${crane(clock).frame}_0_${side}_s`,
    at: [0, 0],
    depth: SHADE + 16,
  }));
  movers.push((clock) => ({ name: `quarrycrane_${crane(clock).frame}_0_${side}`, at: [0, 0], depth: mast }));
  movers.push((clock) => {
    const { hook, up, hasBlock } = crane(clock);
    if (!hasBlock) return undefined;
    return {
      name: `quarryload${rock}_1_0_${side}`,
      at: hook,
      up,
      depth: Math.max(depthAt(hook, side), mast + 0.01),
    };
  });
  if (!look.isWorking) return { parts, movers };
  menOf(look).forEach(({ does, at, looks, up = 0 }, i) => {
    movers.push((clock) => ({
      name: `${poseOf(does, clock, seed * 8 + i)}_${(looks + side) % 4}`,
      at,
      up,
      depth: up ? OVER + 1 : depthAt(at, side),
    }));
  });
  movers.push(...[0, 1, 2].map((i) => dust(FACE[depth - 1], i, seed, side, depthAt)));
  return { parts, movers };
}

/** Pale dust near the ground, where they cut. It never rises above their knees, so that it hides nobody. */
const DUST = 3600;
function dust(
  wall: number,
  i: number,
  seed: number,
  side: number,
  depthAt: (at: Post, side: number) => number,
): QuarryMover {
  return (clock) => {
    const part = (clock / DUST + i / 3 + chance(seed, 7)) % 1;
    const at: Post = [-0.35 + i * 0.4 + part * 0.16, wall - 0.12];
    return {
      name: `puff_${Math.min(2, Math.floor(part * 3))}`,
      at,
      up: 3 + part * 5,
      alpha: 0.4 * (1 - part) * Math.min(1, part * 6),
      depth: depthAt(at, side) + 0.02,
    };
  };
}
