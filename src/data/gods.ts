// The eight gods that a free town can give a house: what each temple costs, what its god wants and likes, what the town gets
// from it, and what an offering brings. The rules are in sim/gods.ts and sim/offerings.ts, the words in text/gods.ts. See
// docs/plan/31-the-gods.md. Ceres is not here: she keeps rules of her own.
import type { Bld, Good, Kind, Stock } from '../sim/types';
import { LOAD } from './goods';
import type { StageDef } from './works';

export const GOD_IDS = [
  'jupiter',
  'minerva',
  'venus',
  'diana',
  'vulcan',
  'hercules',
  'portunus',
  'mercury',
] as const;
export type God = (typeof GOD_IDS)[number];
export const isGod = (kind: Kind | undefined): kind is God => (GOD_IDS as readonly unknown[]).includes(kind);
/** The houses of the eight, and the great temple that one of them may have in their place: data/greatWorks.ts. */
export const GOD_HOUSES: Kind[] = [...GOD_IDS, 'greatTemple'];
/** All temples, that of Ceres too: people come to their altars as they come to a shrine. */
export const isTemple = (kind: Kind | undefined) =>
  kind === 'temple' || kind === 'greatTemple' || isGod(kind);
/** Who lives here. Undefined for every other building, and for a great temple of which only the stakes stand. */
export const godOf = (b: { kind: Kind; work?: Bld['work'] } | undefined): God | undefined =>
  isGod(b?.kind) ? b.kind : b?.work?.god;

export interface GodDef {
  /** Tiles along one side. */
  size: 2 | 3 | 4 | 5;
  /** The day of the feast, once a year. */
  feast: { month: number; day: number };
  /** Goods in loads for an offering, on top of OFFERING.coins. One of these. */
  gives: { good: Good; loads: number }[];
  /** Where the stranger stops on his way to the temple. */
  works: Kind[];
}
export const GODS: Record<God, GodDef> = {
  jupiter: {
    size: 5,
    feast: { month: 9, day: 13 },
    gives: [{ good: 'pork', loads: 2 }],
    works: ['granary', 'store'],
  },
  minerva: {
    size: 4,
    feast: { month: 3, day: 19 },
    gives: [{ good: 'cloth', loads: 1 }],
    works: ['weaver', 'winePress', 'olivePress'],
  },
  venus: { size: 4, feast: { month: 4, day: 23 }, gives: [{ good: 'cloth', loads: 1 }], works: ['plot'] },
  diana: {
    size: 4,
    feast: { month: 8, day: 13 },
    gives: [
      { good: 'fish', loads: 2 },
      { good: 'beans', loads: 2 },
    ],
    works: ['forester', 'pigs', 'sheep'],
  },
  vulcan: {
    size: 3,
    feast: { month: 8, day: 23 },
    gives: [{ good: 'fish', loads: 2 }],
    works: ['kiln', 'family'],
  },
  hercules: {
    size: 3,
    feast: { month: 8, day: 12 },
    gives: [
      { good: 'bread', loads: 2 },
      { good: 'beans', loads: 2 },
    ],
    works: ['store', 'granary', 'quay'],
  },
  portunus: {
    size: 3,
    feast: { month: 8, day: 17 },
    gives: [{ good: 'grain', loads: 2 }],
    works: ['quay'],
  },
  // A shrine over some shops. It is as small as they are, and costs as much as one of 3 x 3.
  mercury: {
    size: 2,
    feast: { month: 5, day: 15 },
    gives: [{ good: 'pottery', loads: 1 }],
    works: ['food', 'goods', 'marketHall'],
  },
};

/** Places beside Ceres, by the rank of the town: see RANKS in rank.ts. */
export const GOD_PLACES = [0, 1, 1, 2, 3];

/** The whole power of each. Half of it, where the god does not like the ground. Halves are whole numbers too. */
export const POWER = {
  /** Percent more tax. */
  jupiter: 4,
  /** Percent more cloth, wine and oil from the same wool and fruit. */
  minerva: 24,
  /** Points of beauty on every place. */
  venus: 2,
  /** Units of pork in each month of the hunt. */
  diana: 12,
  /** Percent more pots. */
  vulcan: 16,
  /** Percent of the hands that stores, granaries and quays need no more. */
  hercules: 50,
  /** Coins for each load over the quay. */
  portunus: 6,
  /** Percent on the prices of partners. */
  mercury: 10,
} satisfies Record<God, number>;
export const HUNT = { months: [10, 11, 12, 1, 2, 3], room: 20 };
export const LIGHTER: Kind[] = ['store', 'granary', 'quay'];

/** What a god asks of the town before his temple can be placed. */
export const WANTS = {
  /** Homes in Pleasant places. */
  venus: 5,
  /** Trees within the reach of a forester. */
  diana: 12,
  kilns: 2,
  /** Stores, granaries and quays together. */
  stores: 3,
  /** Coins from sales in 12 months. */
  sales: 100,
};
/** The ground that a god likes. */
export const LIKES = {
  venus: 3,
  trees: { count: 8, within: 3 },
  /** Vulcan stays so many tiles from every home. */
  homes: 8,
  quay: 6,
  shop: 12,
};

/** From the walls on: beauty for all within so many tiles. */
export const GOD_AURA = { reach: 6, points: 1 };

// ---------- the stages ----------
/** The numbers of the stages, counted from 1. */
export const WALLS = 2;
export const ROOF = 3;
export const OPEN = 4;
/** From which finished stage on a temple has these. "altar": it serves as a shrine. */
const MARKS = {
  usual: { altar: 1, walls: WALLS, roof: ROOF, open: OPEN },
  great: { altar: 3, walls: 2, roof: 4, open: 6 },
};
export const templeHas = (b: { kind: Kind; work?: Bld['work'] }, what: keyof typeof MARKS.usual) =>
  (b.work?.done ?? 0) >= MARKS[b.kind === 'greatTemple' ? 'great' : 'usual'][what];
type Bill = [coins: number, goods: Stock, hands: number, months: number];
const load = (loads: Stock): Stock =>
  Object.fromEntries(Object.entries(loads).map(([good, n]) => [good, n * LOAD]));
const stagesOf = (...bills: [Bill, Bill, Bill, Bill]): StageDef[] =>
  (['godAltar', 'godWalls', 'godRoof', 'godOpening'] as const).map((id, i) => {
    const [coins, goods, hands, months] = bills[i];
    return { id, coins, goods: load(goods), hands, months };
  });
/** No stage asks for stone: a map may have none. */
const BY_SIZE: Record<3 | 4 | 5, StageDef[]> = {
  3: stagesOf(
    [80, {}, 4, 1],
    [150, { wood: 3, clay: 1 }, 8, 2],
    [180, { wood: 2, clay: 3 }, 8, 2],
    [140, { pottery: 2 }, 4, 1],
  ),
  4: stagesOf(
    [150, {}, 4, 1],
    [250, { wood: 5, clay: 4 }, 10, 2],
    [300, { wood: 5, clay: 6 }, 10, 2],
    [200, { pottery: 2 }, 4, 1],
  ),
  5: stagesOf(
    [250, {}, 6, 1],
    [400, { wood: 6, clay: 6 }, 14, 3],
    [500, { wood: 8, clay: 8 }, 14, 3],
    [350, { pottery: 4 }, 6, 1],
  ),
};
export const godStages = (god: God) => BY_SIZE[Math.max(3, GODS[god].size) as 3 | 4 | 5];

// ---------- the offering ----------
export const OFFERING = {
  coins: 60,
  /** Months from one offering to the next, to any god. */
  rest: 24,
  /** Percent more bread from the same grain. */
  bread: 10,
  /** Months longer that a home waits before it declines. */
  patience: 1,
  /** The oldest stumps so near are trees again. */
  stumps: { most: 12, within: 16 },
  /** Loads more that each partner buys of each good, and that the town may sell. */
  sales: { each: 1, all: 3 },
};
/** Months that a favour lasts. The favours of the others happen at once. */
export const FAVOUR_LASTS: Partial<Record<God, number>> = {
  jupiter: 12,
  minerva: 12,
  venus: 12,
  vulcan: 24,
  portunus: 12,
  mercury: 12,
};
/** Ticks that a stranger stands at the work of his god. */
export const STRANGER_STAYS = 90;
