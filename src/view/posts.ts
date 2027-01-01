// Who works where: the table of all workplaces. A new building needs one row here. The logic is in crews.ts.
// Places are tiles from the middle of the building, as in day.ts. The front edge is at y = -size / 2.
import { BUILDINGS } from '../data/buildings';
import type { Kind } from '../sim/types';
import type { Post } from './day';
import type { Pose } from './poses';

export interface Worker {
  /** The figure in which he comes, goes and stands. What he does at his post wears the same clothes. */
  who: string;
  /** At his post he does this. Without it he stands, or goes to and fro. */
  does?: Pose;
  at: Post;
  to?: Post;
  looks: number;
  /** Pixels above the ground: he stands on what he builds. */
  lift?: number;
  /** Which way he looks at the other end. */
  looksThere?: number;
}
export interface Crew {
  /** The first one is at work in the picture of the building itself: see WORK_INSIDE. */
  isInside?: boolean;
  /** The most important one first: he never leaves. One for three workers is there, so the last ones may stay away. */
  people: Worker[];
  /** Comes in one shift of three. */
  helper?: Worker;
  /** So many people are there, also when it has few workers. */
  atLeast?: number;
  /** Has a floor, so somebody sweeps at the end of each shift. */
  isSwept?: boolean;
}

const [FRONT, LEFT, BACK, RIGHT] = [0, 1, 2, 3];
/** A little before the front edge of a building with two or three tiles. */
const [EDGE_2, EDGE_3] = [-1.02, -1.52];

export const CREWS: Partial<Record<Kind, Crew>> = {
  shrine: { isSwept: true, people: [{ who: 'oldman', at: [0.27, -0.47], looks: LEFT }] },
  baths: {
    isSwept: true,
    people: [
      { who: 'womanD', at: [0.95, EDGE_3], to: [-0.2, EDGE_3], looks: FRONT, looksThere: FRONT },
      { who: 'manE', at: [-0.75, EDGE_3], looks: RIGHT },
      { who: 'manC', at: [-0.42, EDGE_3], looks: LEFT },
      { who: 'woodman', at: [1.4, EDGE_3], to: [1.4, -1.2], looks: LEFT, looksThere: BACK },
    ],
  },
  food: {
    isSwept: true,
    people: [{ who: 'womanB', at: [0.1, -0.5], looks: FRONT }],
    helper: { who: 'baker', at: [0.42, -0.56], looks: LEFT },
  },
  goods: {
    isSwept: true,
    people: [{ who: 'manB', at: [0.32, -0.5], looks: FRONT }],
    helper: { who: 'porter', at: [-0.3, -0.56], looks: BACK },
  },
  yard: {
    isSwept: true,
    people: [
      { who: 'mason', does: 'hammer', at: [-0.4, EDGE_2], looks: RIGHT },
      { who: 'builder', at: [0.85, EDGE_2], to: [0.1, EDGE_2], looks: BACK, looksThere: LEFT },
    ],
    helper: { who: 'mason', at: [-0.95, EDGE_2], looks: BACK },
  },
  watch: {
    people: [
      { who: 'watchman', at: [0.3, EDGE_2], looks: FRONT },
      { who: 'watchman', at: [0.8, EDGE_2], to: [-0.6, EDGE_2 - 0.06], looks: FRONT, looksThere: LEFT },
      { who: 'watchman', at: [0.55, EDGE_2 + 0.12], looks: LEFT },
    ],
  },
  store: {
    atLeast: 2,
    isSwept: true,
    people: [
      { who: 'porter', at: [-0.5, EDGE_3], to: [0.75, EDGE_3], looks: BACK, looksThere: BACK },
      { who: 'manE', at: [1.18, EDGE_3], looks: LEFT },
    ],
    helper: { who: 'sack', at: [-1.2, EDGE_3], looks: BACK },
  },
  granary: {
    atLeast: 2,
    isSwept: true,
    people: [
      { who: 'sack', at: [-0.95, EDGE_3], to: [0.62, EDGE_3], looks: BACK, looksThere: BACK },
      { who: 'manD', at: [1.05, EDGE_3], looks: LEFT },
    ],
    helper: { who: 'baker', at: [0.2, EDGE_3], looks: BACK },
  },
  kiln: {
    isSwept: true,
    isInside: true,
    people: [
      { who: 'manD', at: [0, 0], looks: FRONT },
      { who: 'digger', at: [-0.3, EDGE_2], to: [0.55, EDGE_2], looks: BACK, looksThere: BACK },
      { who: 'manF', at: [-0.4, -0.42], looks: BACK },
    ],
    helper: { who: 'porter', at: [0.85, EDGE_2], looks: LEFT },
  },
  family: {
    isSwept: true,
    people: [
      { who: 'manD', at: [-0.8, -0.35], looks: BACK },
      { who: 'digger', at: [-0.6, EDGE_3], to: [0.4, EDGE_3], looks: BACK, looksThere: BACK },
      { who: 'oldman', at: [0.75, EDGE_3 + 0.1], looks: FRONT },
    ],
    helper: { who: 'porter', at: [1.2, EDGE_3], looks: LEFT },
  },
  claypit: {
    people: [
      { who: 'digger', does: 'dig', at: [-0.42, -0.62], looks: RIGHT },
      { who: 'digger', at: [0.75, -0.98], to: [-0.5, -0.98], looks: BACK, looksThere: BACK },
      { who: 'digger', at: [0.9, -0.55], to: [0.9, -1.15], looks: BACK, looksThere: FRONT },
    ],
  },
  forester: {
    people: [
      { who: 'woodman', does: 'split', at: [0.32, -0.85], looks: FRONT },
      { who: 'woodman', at: [-0.85, EDGE_2], to: [-0.2, EDGE_2], looks: BACK, looksThere: BACK },
      { who: 'manC', at: [0.85, EDGE_2], looks: LEFT },
    ],
  },
  bakery: {
    isSwept: true,
    isInside: true,
    people: [
      { who: 'baker', at: [0, 0], looks: FRONT },
      { who: 'baker', at: [-0.3, EDGE_2], to: [0.45, EDGE_2], looks: BACK, looksThere: BACK },
      { who: 'manC', at: [0.6, -0.16], looks: BACK },
      { who: 'sack', at: [0.9, EDGE_2], to: [0.9, -0.3], looks: LEFT, looksThere: LEFT },
    ],
    helper: { who: 'womanD', at: [-0.66, EDGE_2], looks: BACK },
  },
  weaver: {
    isSwept: true,
    isInside: true,
    people: [
      { who: 'womanA', at: [0, 0], looks: FRONT },
      { who: 'womanD', at: [-0.12, -0.86], looks: LEFT },
      { who: 'womanB', at: [0.36, -0.86], looks: RIGHT },
    ],
    helper: { who: 'womanC', at: [0.92, EDGE_2], looks: LEFT },
  },
  brewhouse: {
    isSwept: true,
    isInside: true,
    people: [
      { who: 'manB', at: [0, 0], looks: FRONT },
      { who: 'sack', at: [0.05, EDGE_2], to: [0.05, -0.62], looks: LEFT, looksThere: RIGHT },
    ],
  },
};

/** Who washes gold, from the first to the last pair of hands: they scrape at the edge of the water, wash the sand over heather, burn
 * the heather, and wash the ash. The front looks to the stream. Each works at his own place all day. */
export const WASHERS: Worker[] = [
  { who: 'manC', does: 'goldscrape', at: [0.62, -1.02], looks: FRONT },
  { who: 'manF', does: 'goldpour', at: [0.5, 0.12], looks: FRONT },
  { who: 'womanD', does: 'goldpan', at: [-0.16, -0.95], looks: FRONT },
  { who: 'manE', does: 'goldstoke', at: [-0.36, -0.5], looks: LEFT },
];
/** The bank is wider in the picture than in the rules, so he stands a little before the landing, where the water begins. */
const NET_AT = -1.3;
const fishers = (who: string, does: Pose, side: number): Crew => ({
  people: [
    { who, does, at: [-0.12 * side, NET_AT], looks: FRONT },
    { who, at: [0.8, -0.75], to: [0.8, 0.3], looks: LEFT, looksThere: BACK },
  ],
});
/** Two kinds of landing, see landingKind() in pictures.ts. */
export const LANDINGS = [fishers('fisher', 'net', 1), fishers('fisherB', 'netB', -3)];
/** The barge is there: a porter carries, and somebody pulls the rope of the crane. */
export const QUAY: Worker[] = [
  { who: 'porter', at: [-0.7, 0.35], to: [-0.45, -1.4], looks: BACK, looksThere: FRONT },
  { who: 'builder', does: 'haul', at: [0.55, -0.78], looks: FRONT },
];
/** The herder at the gate of the pen, when his animals are at home. */
export const AT_THE_GATE: Post = [0.33, -1.08];

/** Where people stand while there is nothing to do, and where they stand together when they rest: near the front edge,
 * two and two, face to face. */
export function idlePost(kind: Kind, i: number): { at: Post; looks: number } {
  const half = BUILDINGS[kind].size / 2;
  const pair = i >> 1;
  const isLeft = i % 2 === 0;
  const x = (half > 0.6 ? -0.15 : 0.1) + (isLeft ? -0.16 : 0.16) + (pair ? 0.75 : 0);
  return { at: [x, -half - 0.06 - pair * 0.05], looks: isLeft ? RIGHT : LEFT };
}

/** Who stands there with empty hands while his work waits. */
export const IDLE = ['manF', 'manC', 'manB', 'manD'];
/** Keeps the yard of a forester whose wood is gone. */
export const YARD_KEEPER: Worker = {
  who: 'manC',
  at: [0.7, EDGE_2],
  to: [-0.35, EDGE_2],
  looks: LEFT,
  looksThere: BACK,
};
/** Somebody sweeps before the door. */
export const sweeper = (kind: Kind): Worker => ({
  who: 'manB',
  does: 'sweep',
  at: [-0.25, -BUILDINGS[kind].size / 2 - 0.08],
  looks: BACK,
});
/** At the counter of a shop. Two find a place. */
export const BUYERS: Post[] = [
  [-0.34, -0.66],
  [-0.02, -0.7],
];

// ---------- building sites and great works ----------
/** A site has no front yet: they stand along the two sides that you see. */
export function siteCrew(kind: Kind): Worker[] {
  const half = BUILDINGS[kind].size / 2;
  if (half < 1) return [{ who: 'mason', does: 'hammer', at: [-0.2, -half - 0.12], looks: RIGHT }];
  return [
    { who: 'mason', does: 'hammer', at: [0.2 - half, 0.05 - half], looks: RIGHT },
    {
      who: 'mason',
      at: [half - 0.05, 0.4 - half],
      to: [half - 0.05, half - 0.7],
      looks: LEFT,
      looksThere: LEFT,
    },
  ];
}
/** A great work has one more, with a rope. */
export const workCrew = (kind: Kind): Worker[] => {
  const half = BUILDINGS[kind].size / 2;
  return [
    ...siteCrew(kind),
    { who: 'builder', does: 'haul', at: [half * 0.45, -half - 0.05], looks: BACK },
    {
      who: 'builder',
      at: [-0.3 * half, -half - 0.12],
      to: [0.2 * half, -half - 0.12],
      looks: 2,
      looksThere: 2,
    },
  ];
};
/** Twice the hands: they work round all four sides, so that you see them wherever the front looks. The first ones that find
 * free ground come, see crews.ts, so there are more places here than people. */
export const secondCrew = (kind: Kind): Worker[] => {
  const half = BUILDINGS[kind].size / 2;
  const out = half + 0.12;
  const walks = (at: Post, to: Post, looks: number, who: string): Worker => ({
    who,
    at,
    to,
    looks,
    looksThere: looks,
  });
  return [
    { who: 'mason', does: 'hammer', at: [-out, -half * 0.35], looks: RIGHT },
    { who: 'mason', does: 'hammer', at: [out, half * 0.45], looks: LEFT },
    { who: 'builder', does: 'haul', at: [half * 0.35, out], looks: FRONT },
    { who: 'builder', does: 'haul', at: [-half * 0.55, -half - 0.05], looks: BACK },
    walks([-out, half - 0.3], [-out, 0.1], RIGHT, 'porter'),
    walks([half - 0.4, out + 0.1], [-half * 0.6, out + 0.1], FRONT, 'builder'),
    walks([out, 0.1 - half * 0.2], [out, 0.3 - half], LEFT, 'porter'),
    // Where a side is closed.
    { who: 'mason', does: 'hammer', at: [-half * 0.5, out], looks: FRONT },
    { who: 'mason', does: 'hammer', at: [half * 0.7, -out], looks: BACK },
    walks([-half * 0.8, -out - 0.1], [half * 0.4, -out - 0.1], BACK, 'porter'),
    { who: 'builder', does: 'haul', at: [-out, half * 0.05], looks: RIGHT },
    { who: 'builder', does: 'haul', at: [out, -half * 0.6], looks: LEFT },
  ];
};
/** So many of them. Round the tower of an aqueduct there is room for a few. */
export const secondCrewSize = (kind: Kind) => (BUILDINGS[kind].size > 2 ? 7 : 4);
/** Scaffolding at a home that improves: one man, with planks or with a hammer. */
export const IMPROVERS: Worker[] = [
  { who: 'mason', does: 'hammer', at: [-0.6, -0.98], looks: RIGHT },
  { who: 'builder', at: [-0.7, -0.95], to: [0.4, -0.95], looks: BACK, looksThere: BACK },
];

// ---------- fields ----------
export const FARMER: Worker = { who: 'farmer', at: [-0.9, -0.4], to: [0.8, -0.4], looks: 3, looksThere: 1 };
export const BEAN_PICKERS: Worker[] = [
  { who: 'farmer', at: [-0.9, -0.62], to: [0.9, -0.62], looks: BACK, looksThere: FRONT },
  { who: 'womanA', at: [1.1, 0.4], to: [-0.4, 0.4], looks: FRONT, looksThere: BACK },
];
/** Six at the harvest. Before the picture shows a cut part they begin at the edge. After that they stand where the wheat
 * still stands, and women bind behind them. */
export function harvesters(isHalf: boolean): Worker[] {
  const edge = isHalf ? 0.02 : -1.42;
  const reaper = (aside: number, y: number): Worker => ({
    who: 'farmer',
    does: 'cut',
    at: [edge + aside, y],
    looks: RIGHT,
  });
  const binder = (x: number, y: number): Worker => ({
    who: 'womanD',
    does: 'bind',
    at: [x, y],
    looks: RIGHT,
  });
  const reapers = [
    reaper(0, -0.42),
    reaper(0.06, 0.3),
    reaper(-0.03, -0.06),
    reaper(0.05, -0.8),
    reaper(-0.02, 0.66),
    reaper(0.03, -1.14),
  ];
  if (!isHalf) return reapers;
  const [one, two, three, four] = reapers;
  return [one, binder(-0.8, 0.1), two, three, binder(-0.62, -0.72), four];
}
