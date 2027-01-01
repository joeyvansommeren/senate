// The wall of a town: stretches, gates and towers. Coins pay the masons when it is drawn. The loads come out of the stores when the work
// on a part begins, so nobody needs a whole wall of bricks on one day.

import type { Stock } from '../../sim/types';
import { LOAD } from '../goods';
import { TERRAIN } from '../terrain';
import { MONTH } from '../year';

export const WALL_PARTS = ['wall', 'gate', 'tower', 'fence'] as const;
export type WallPart = (typeof WALL_PARTS)[number];
export interface WallDef {
  coins: number;
  /** Units. Only what every map has: clay for the bricks from a pit, and wood. The foot is of stones from the field. */
  goods: Stock;
  hands: number;
  ticks: number;
}
/** Parts that are a line. */
export const isLine = (part: WallPart) => part === 'wall' || part === 'fence';
/** "wall" and "fence" are whole stretches. A shorter one costs its share. */
export const WALLS: Record<WallPart, WallDef> = {
  wall: { coins: 60, goods: { clay: 3 * LOAD, wood: LOAD / 2 }, hands: 10, ticks: 1.5 * MONTH },
  gate: { coins: 80, goods: { clay: 3 * LOAD, wood: 2 * LOAD }, hands: 10, ticks: 2 * MONTH },
  tower: { coins: 60, goods: { clay: 3 * LOAD, wood: 1.5 * LOAD }, hands: 10, ticks: 2 * MONTH },
  /** A ditch, a bank of its earth, and stakes on it. */
  fence: { coins: 15, goods: { wood: 1.5 * LOAD }, hands: 10, ticks: 0.75 * MONTH },
};
/** The gate of a fence: two posts and two wings of planks. */
export const LOW_GATE: WallDef = { coins: 25, goods: { wood: 1.5 * LOAD }, hands: 10, ticks: MONTH };
export const defOf = ({ kind, low }: { kind: WallPart; low?: true }) => (low ? LOW_GATE : WALLS[kind]);
/** Tiles in one stretch. */
export const STRETCH = 8;
/** Tiles between a wall and the side of the map from which they come. Who fights there needs ground, and the eye needs it too. */
export const OPEN_GROUND = 6;
/** So many parts are in work at one time. */
export const AT_WORK = 2;
/** A broken piece asks for this share of a stretch, and for so much time. */
export const MENDS = { share: 0.5, ticks: MONTH };
/** A wall stands on these. */
export const WALL_GROUND: number[] = [
  TERRAIN.grass,
  TERRAIN.farmland,
  TERRAIN.meadow,
  TERRAIN.dry,
  TERRAIN.sand,
  TERRAIN.clay,
];
/** Nobody walks here without a bridge: water, the pools of a marsh, and rock. A ford is a way. */
export const NO_WAY: number[] = [
  TERRAIN.water,
  TERRAIN.sea,
  TERRAIN.fish,
  TERRAIN.mountain,
  TERRAIN.marsh,
  TERRAIN.rock,
];

/** The gates are shut. */
export const SHUT = {
  /** Hands that leave their work for each gate and tower, and how many men they are worth behind it. */
  crew: 4,
  worth: 12,
  /** The same when most of the line is a fence. */
  worthLow: 7,
  /** They try the wall if they are more than so many for each man on it. */
  tries: 1.5,
  /** The same with ladders and engines. */
  triesWith: 0.9,
  /** Else they sit before the gate for so many ticks, and then they go. */
  waits: 0.75 * MONTH,
};
/** A fight at the wall. */
export const AT_WALL = {
  /** What a piece holds: one man takes away one in each beat. */
  holds: { wall: 800, gate: 550, tower: 2600, fence: 400 } as Record<WallPart, number>,
  /** Percent of the blows that reach who stands on it, and of the blows from above. */
  lets: 75,
  hand: 105,
  /** The same for who stands behind the stakes of a fence. */
  low: { lets: 88, hand: 100 },
  /** The gate of a fence. */
  lowGate: 300,
  /** What a tower holds against stones until nobody throws from it any more. */
  silent: 1100,
  /** Who has ladders is over a piece without men on it after so many seconds, and blows from above reach him so much less, in percent. */
  climbs: 14,
  ladder: 96,
  /** A stone at the wall also hurts who stands near it: thousandths of a man, and tiles. */
  stones: { hurts: 25, near: 2 },
  /** What the four men of a tower give the nearest band in each beat, in thousandths of a man, and how far, in tiles. */
  tower: 35,
  reach: 11,
};
