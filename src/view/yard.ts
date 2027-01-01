// The yard of a quarry that cuts the rock in the land. It stands beside a street: a staging, a crane, a roof for the smith, and
// one great block that gets smaller in eight steps. The pictures are described in art/hewing.py. What lies at the rock is in
// landThings.ts.

import { yardLook } from '../sim/pit';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import type { Post } from './day';
import { chance } from './life';
import { armOf, oxAtYard } from './lift';
import { workBeat } from './poses';
import { ARM_FRAMES, hookAt, tipOf } from './quarry';
import { rockNumber, stoneOf } from './rockKinds';

export const YARD_NAME = 'hewyard';
/** The number of the rock that this yard cuts, as in the names of the pictures. */
export function rockOfYard(t: Town, b: Bld) {
  const { rock } = yardLook(t, b);
  return rock ? rockNumber(rock) : stoneOf(t);
}

/** What a yard shows. */
export interface YardLook {
  what: 'yard';
  /** Its number, as in the names of the pictures. */
  rock: number;
  /** Eighths of the great block that are left. */
  block: number;
  isDressing: boolean;
  isWorking: boolean;
  /** No store has room for its stone, so its men sit down until a cart comes. */
  rests: boolean;
  /** People from the fields who help in winter, 0 to 1. */
  helpers: number;
  /** Loads that wait for the cart, 0 to 2. */
  loads: number;
  /** The picture of the arm while the crane lifts the great block down. It changes without a new picture of the yard. */
  arm?: number;
}
export function lookOfYard(t: Town, b: Bld): YardLook {
  const ox = oxAtYard(t, b);
  const { rock, block, isDressing, loads, helpers, rests } = yardLook(t, b);
  return {
    what: 'yard',
    rock: rock ? rockNumber(rock) : stoneOf(t),
    block,
    isDressing,
    isWorking: b.staffed && !b.paused && !b.site && !rests,
    rests,
    helpers: Math.round(helpers * 4) / 4,
    loads: Math.min(2, loads),
    arm: ox && armOf(ox),
  };
}
/** For a panel, and for the hand of the player. */
export const newYard = (rock: number): YardLook => ({
  what: 'yard',
  rock,
  block: 8,
  isDressing: false,
  isWorking: false,
  rests: false,
  helpers: 0,
  loads: 0,
});
/** Pixels from the ground to the end of its crane. */
export const YARD_HIGH = 84;

/** A picture at a place. The same as in halls.ts, which draws it. */
export interface YardPart {
  name: string;
  depth: number;
  at?: Post;
}
export interface YardNow extends YardPart {
  at: Post;
  up?: number;
}
type DepthAt = (at: Post, side: number) => number;
export type YardMover = (clock: number) => YardNow | undefined;

const [GROUND, SHADES, STAGE] = [-200, -190, 100];
/** The same numbers as hewblock() in art/hewing.py: the left end of the block, its length, and how much each cut takes. */
const [LEFT, LONG, CUT] = [-0.41, 0.92, 0.115];
const ACROSS = -0.41;
/** How long the block still is. */
const endOf = (block: number) => LONG - (8 - block) * CUT;
/** Where the crane stands, and where it lays the loads. */
const MAST: Post = [-0.95, -0.62];
const LOADS: Post = [0, -1.24];
/** Milliseconds of one of the six pictures of a man at the block. */
const HEWS = 170;
interface Man {
  who: string;
  at: Post;
  looks: number;
}
function menAt(look: YardLook, poseOf: (does: string, clock: number, seed: number) => string, seed: number) {
  const end = LEFT + endOf(look.block);
  const hews = (who: string, i: number) => (clock: number) =>
    `P${who}_${workBeat(clock, HEWS, seed * 8 + i)}`;
  const men: { man: Man; pose: (clock: number) => string; isThere?: () => boolean }[] = [];
  if (look.isDressing) {
    men.push({ man: { who: 'hewerA', at: [end + 0.2, -0.42], looks: 1 }, pose: hews('hewerA', 0) });
    men.push({ man: { who: 'hewerB', at: [-0.3, 0.1], looks: 0 }, pose: hews('hewerB', 1) });
  }
  // In winter people from the fields help: one at the wheel of the crane, one who clears the chips away. Somebody always
  // turns the wheel for the great block.
  const helps = (does: string, i: number) => (clock: number) => poseOf(does, clock, seed * 8 + i);
  men.push({
    man: { who: 'haul', at: [-0.62, -1.12], looks: 1 },
    pose: helps('haul', 2),
    isThere: () => look.helpers > 0.2 || look.arm !== undefined || !!cranes.get(seed)?.does,
  });
  if (look.helpers > 0.6)
    men.push({ man: { who: 'dig', at: [1.08, -0.82], looks: 1 }, pose: helps('dig', 3) });
  return men;
}

// ---------- a yard that rests ----------
/** They sit on the front edge of the great block, and their legs hang over it. Their pictures have the anchor below their knees:
 * so many pixels up, and so far before the edge. */
const SITS_UP = 22;
const SITS_AT = -0.7;
/** Two sit on the edge of the block while it is long enough for them, else on the ground behind the rollers. */
const ON_BLOCK = [0.24, 0.66];
const ON_GROUND: Post[] = [
  [-0.26, 0.1],
  [0.3, 0.06],
];
/** The third one sits on the ground beside the crane. */
const AT_CRANE: Post = [-1.16, 0];
const RESTERS = ['manC', 'manB', 'manF'];
/** Milliseconds between two looks at each other. */
const REST_BEAT = 2600;
/** Where the ox stands, with its yoke on: they may go again tomorrow. */
const OX_AT: Post = [0.12, 0.42];

function restersOf({ block }: YardLook, side: number, seed: number, depthAt: DepthAt): YardMover[] {
  const long = block ? endOf(block) : 0;
  // From behind, the block stands before their legs.
  const isFront = side === 0 || side === 3;
  const men = RESTERS.map((who, i) => {
    const isLast = i === RESTERS.length - 1;
    const isOnBlock = !isLast && long > ON_BLOCK[i] + 0.12;
    const at: Post = isLast ? AT_CRANE : isOnBlock ? [LEFT + ON_BLOCK[i], SITS_AT] : ON_GROUND[i];
    const [up, depth] = isOnBlock
      ? [SITS_UP, depthAt([LEFT + long / 2, ACROSS], side) + (isFront ? 0.02 + i * 0.01 : -0.02)]
      : [0, depthAt(at, side)];
    return (clock: number): YardNow => {
      const beat = Math.floor(clock / REST_BEAT + i / 3);
      // Seldom one leans to his neighbour, or laughs. The one on the ground sits still.
      const does = chance(seed * 8 + i, beat);
      const pose = isOnBlock ? `seated0_${who}_${does < 0.16 ? 2 : does > 0.94 ? 1 : 0}` : `lawn0_${who}_0`;
      return { name: `P${pose}_${side}`, at, up, depth };
    };
  });
  return [...men, () => ({ name: `Poxrest_0_${(1 + side) % 4}`, at: OX_AT, depth: depthAt(OX_AT, side) })];
}

// ---------- the crane ----------
/** What the crane of a yard does. With each cut it fetches the piece that came off and carries it to the front. Then it waits
 * over the block: nearer to the front after each cut, where the next great block comes. */
interface Crane {
  /** The picture of the arm, 0 to 7. */
  step: number;
  since: number;
  block: number;
  does?: 'fetches' | 'carries';
}
/** By yard, so that the arm goes on where it is when the yard gets a new picture. */
const cranes = new Map<number, Crane>();
/** Another town comes, and a yard there can have the same number. */
export const forgetCranes = () => cranes.clear();
/** The seed of a yard in a panel or in the hand of the player: nobody works there. */
const NOBODY = 0;
/** Milliseconds of one picture of the arm. */
const ARM_STEP = 330;
const LAST = ARM_FRAMES - 1;
/** In this one it stands over the block. */
const OVER_BLOCK = 3;
export function craneNow({ block, arm, isWorking }: YardLook, seed: number, clock: number): Crane {
  const waitsAt = block ? 8 - block : 0;
  const old = cranes.get(seed);
  // Another town, or a yard that comes into sight.
  if (seed === NOBODY || !old || clock < old.since) {
    const crane = { step: arm ?? waitsAt, since: clock, block };
    if (seed !== NOBODY) cranes.set(seed, crane);
    return crane;
  }
  if (arm !== undefined) return Object.assign(old, { step: arm, since: clock, block, does: undefined });
  if (block < old.block) old.does = 'fetches';
  old.block = block;
  if (!isWorking || clock - old.since < ARM_STEP) return old;
  old.since = clock;
  // They need a moment to tie the piece.
  if (old.does === 'fetches' && old.step === OVER_BLOCK) return Object.assign(old, { does: 'carries' });
  if (old.does === 'carries' && old.step === LAST) old.does = undefined;
  const goal = old.does === 'fetches' ? OVER_BLOCK : old.does === 'carries' ? LAST : waitsAt;
  old.step += Math.sign(goal - old.step);
  return old;
}

export function partsOfYard(
  look: YardLook,
  side: number,
  seed: number,
  poseOf: (does: string, clock: number, seed: number) => string,
  depthAt: DepthAt,
): { parts: YardPart[]; movers: YardMover[] } {
  const { rock, block, loads } = look;
  const parts: YardPart[] = [{ name: `${YARD_NAME}_1_0_${side}`, depth: GROUND }];
  if (block) {
    // One man stands behind it and one before its end.
    const middle: Post = [LEFT + endOf(block) / 2, ACROSS];
    const depth = depthAt(middle, side);
    parts.push({ name: `hewblock_${9 - block}_${rock}_${side}`, depth });
  }
  if (loads) {
    parts.push({ name: `quarryblocks0_${loads}_0_${side}_s`, depth: SHADES });
    parts.push({ name: `quarryblocks${rock}_${loads}_0_${side}`, depth: depthAt(LOADS, side) });
  }
  // From behind, the staging and the roof stand before all who work there.
  if (side === 1 || side === 2) parts.push({ name: `hewstage_1_0_${side}`, depth: STAGE });

  const mast = depthAt(MAST, side);
  const crane = (clock: number) => craneNow(look, seed, clock);
  const movers: YardMover[] = [
    (clock) => ({
      name: `quarrycrane_${crane(clock).step + 1}_0_${side}_s`,
      at: [0, 0],
      depth: SHADES + 1,
    }),
    (clock) => ({ name: `quarrycrane_${crane(clock).step + 1}_0_${side}`, at: [0, 0], depth: mast }),
  ];
  if (seed !== NOBODY)
    movers.push((clock) => {
      const { step, does } = crane(clock);
      if (does !== 'carries') return undefined;
      const [hook, up] = [tipOf(step), hookAt(step)];
      const depth = Math.max(depthAt(hook, side), mast + 0.01);
      return { name: `quarryload${rock}_1_0_${side}`, at: hook, up, depth };
    });
  if (look.rests) movers.push(...restersOf(look, side, seed, depthAt));
  if (look.isWorking)
    for (const { man, pose, isThere } of menAt(look, poseOf, seed))
      movers.push((clock) =>
        isThere && !isThere()
          ? undefined
          : { name: `${pose(clock)}_${(man.looks + side) % 4}`, at: man.at, depth: depthAt(man.at, side) },
      );
  return { parts, movers };
}
