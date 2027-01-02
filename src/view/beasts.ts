// The animals of the art: how they stand, how they walk, and how long each picture stays.
import { tileHash } from '../data/hash';
import type { Town } from '../sim/town';
import { headingTo } from './camera';
import { chance, place } from './life';
import type { Gait, Place } from './roam';
import type { View } from './view';

export type Beast =
  | 'sheep'
  | 'shorn'
  | 'pig'
  | 'goat'
  | 'dog'
  | 'hen'
  | 'boar'
  | 'deer'
  | 'stag'
  | 'hare'
  | 'dove'
  | 'heron'
  | 'duck'
  // Those of the north.
  | 'cow'
  | 'goose'
  /** In the water, and at a trunk on the bank. */
  | 'beaver'
  | 'gnawing';

interface Look {
  /** Milliseconds that a picture at rest stays. */
  time: number;
  /** The pictures at rest, each as often as it stands here. The clock takes them by chance. */
  rest: number[];
  /** Walks in one tile. Without this it has no walk of its own. */
  walks?: number;
}
const LOOKS: Record<Beast, Look> = {
  sheep: { time: 900, rest: [0, 1, 2, 0, 1, 2, 0, 3], walks: 2 },
  shorn: { time: 900, rest: [0, 1, 2, 0, 1, 2, 0, 3], walks: 2 },
  pig: { time: 700, rest: [0, 1, 2, 3], walks: 2 },
  goat: { time: 900, rest: [0, 0, 1, 2, 3], walks: 2 },
  dog: { time: 1400, rest: [0, 0, 0, 1, 2, 3], walks: 2 },
  hen: { time: 600, rest: [0, 0, 1, 2, 3], walks: 4 },
  boar: { time: 800, rest: [0, 1, 2, 3], walks: 2 },
  deer: { time: 1300, rest: [0, 1, 0, 1, 0, 1, 2, 3], walks: 2 },
  stag: { time: 1300, rest: [0, 1, 0, 1, 2, 3], walks: 2 },
  hare: { time: 1000, rest: [0, 0, 1, 2, 3], walks: 1.5 },
  dove: { time: 700, rest: [0, 0, 1, 2, 3] },
  // It strikes at a fish so seldom that you may miss it.
  heron: { time: 1600, rest: [0, 0, 0, 0, 1, 1, 3, 0, 0, 1, 3, 0, 0, 1, 1, 2] },
  duck: { time: 450, rest: [0, 1, 2, 3] },
  cow: { time: 1100, rest: [0, 1, 2, 0, 1, 2, 3], walks: 2 },
  goose: { time: 650, rest: [0, 0, 1, 2, 3], walks: 4 },
  beaver: { time: 380, rest: [0, 1, 2, 3] },
  gnawing: { time: 420, rest: [0, 1, 2, 3, 0, 1, 2, 3, 0] },
};
/** The same animal in another coat, each time by chance and always the same one. One cow in four has a calf with her, or is one. */
const COATS: Partial<Record<Beast, string[]>> = {
  cow: ['ncowA', 'ncowB', 'ncowC', 'ncalf'],
  goose: ['ngooseA', 'ngooseB', 'ngooseC'],
  beaver: ['nbeaver_swim'],
  gnawing: ['nbeaver'],
};
function nameOf(beast: Beast, seed: number) {
  const coats = COATS[beast];
  return coats ? coats[tileHash(seed, 11) % coats.length] : beast;
}

/** These have a picture in which only the head has turned. */
const LEADS: Beast[] = ['hare', 'deer', 'stag', 'goat', 'dog'];
const [RIGHT, LEFT] = [0, 1];
function poseOf(v: View, beast: Beast, seed: number, { dx, dy, way, next }: Place) {
  const { time, rest, walks } = LOOKS[beast];
  const heading = headingTo(v, dx, dy);
  const name = nameOf(beast, seed);
  if (!way && next) {
    // Nobody turns round in one moment. The head goes first, and who turns right about shows his side in between.
    const quarters = (headingTo(v, next.dx, next.dy) - heading + 4) % 4;
    if (quarters === 2) return `P${name}_${rest[0]}_${(heading + 1) % 4}`;
    if (quarters && LEADS.includes(beast))
      return `P${beast}_turn_${quarters === 1 ? RIGHT : LEFT}_${heading}`;
  }
  if (way && walks) return `P${name}_walk_${Math.floor(way * walks * 4) % 4}_${heading}`;
  const beat = Math.floor(v.life.clock / time + chance(seed, 5) * 9);
  return `P${name}_${rest[tileHash(seed, beat) % rest.length]}_${heading}`;
}

export function drawBeast(v: View, t: Town, key: string, beast: Beast, seed: number, at: Place, alpha = 1) {
  place(v, t, key, poseOf(v, beast, seed, at), { x: at.x, y: at.y, up: at.up, alpha });
}

// ---------- how they go ----------
const STEPS_ASIDE = 4;
/** Stands anywhere between two distances from the middle, in all four corners of the tile. */
const lanes =
  (near: number, far: number): Gait['lane'] =>
  (seed, axis, n) => {
    const hash = tileHash(seed * 2 + axis, n);
    const off = near + ((hash >>> 4) % STEPS_ASIDE) * ((far - near) / (STEPS_ASIDE - 1));
    return hash & 1 ? off : -off;
  };
/** The same, but each animal of a group keeps its own corner. So two on one tile never stand in each other. */
const corners =
  (near: number, far: number): Gait['lane'] =>
  (seed, axis, n) => {
    const off = near + (tileHash(seed * 2 + axis, n) % STEPS_ASIDE) * ((far - near) / (STEPS_ASIDE - 1));
    return (seed >> axis) & 1 ? off : -off;
  };

export const GAITS = {
  sheep: { tile: 2400, rest: 13000, stays: 5, lane: corners(0.12, 0.42) },
  // The trunk stands in the middle of the tile.
  pig: { tile: 2000, rest: 12000, stays: 6, lane: lanes(0.3, 0.43) },
  herder: { tile: 1000, rest: 26000, stays: 3, lane: lanes(0.26, 0.4) },
  deer: { tile: 1500, rest: 14000, stays: 4, lane: corners(0.1, 0.4) },
  boar: { tile: 1700, rest: 12000, stays: 4, lane: corners(0.3, 0.42) },
  hare: { tile: 420, rest: 12000, stays: 3, lane: lanes(0.05, 0.4) },
  heron: { tile: 5000, rest: 40000, stays: 6, lane: lanes(0.1, 0.35) },
  duck: { tile: 3400, rest: 9000, stays: 1, lane: corners(0.14, 0.4) },
  goat: { tile: 1900, rest: 15000, stays: 4, lane: lanes(0.1, 0.4) },
  hen: { tile: 1500, rest: 8000, stays: 7, lane: corners(0.12, 0.42) },
  // Along the walls, where nobody walks.
  dog: { tile: 1000, rest: 24000, stays: 3, lane: lanes(0.4, 0.44) },
  dove: { tile: 2600, rest: 9000, stays: 9, lane: corners(0.08, 0.4) },
  cow: { tile: 2600, rest: 15000, stays: 5, lane: lanes(0.05, 0.2) },
  goose: { tile: 1700, rest: 8000, stays: 6, lane: corners(0.12, 0.42) },
  beaver: { tile: 2600, rest: 7000, stays: 1, lane: corners(0.14, 0.4) },
} satisfies Record<string, Gait>;
