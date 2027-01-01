// The ships that the yard builds: what each step takes, what one sees on the stocks, who sails her and how long she stays sound.
// The rules are in sim/slip.ts, sim/ships.ts and sim/voyages.ts, the words in text/ships.ts. See
// docs/plan/34-traders-ports-and-the-water.md. The war ships of plan 35 are more rows of this table.
import type { Stock } from '../sim/types';
import { LOAD } from './goods';
import type { StageDef } from './works';

export const HULL_KINDS = ['boat', 'barge', 'coaster'] as const;
export type HullKind = (typeof HULL_KINDS)[number];

export interface HullDef {
  /** Coins, paid with the order: rope, lead and pitch too. */
  coins: number;
  /** One load is one part: the picture grows with these steps. */
  steps: StageDef[];
  /** Hands that she keeps when she sails. A fishing boat has those of its landing. */
  crew: number;
  /** Loads that she carries. */
  loads: number;
  /** Then she leaks. */
  soundYears: number;
  /** Goods that make her sound again. */
  mend: Stock;
  side: 'trade' | 'war';
}
/** The names of the steps are in text/ships.ts. The launch waits for its season: see LAUNCH. */
const step = (id: string, hands: number, months: number, goods: Stock = {}): StageDef => ({
  id,
  coins: 0,
  goods,
  hands,
  months,
});
const LAUNCHED = 'launch';
export const HULLS: Record<HullKind, HullDef> = {
  boat: {
    coins: 20,
    steps: [
      step('keel', 3, 0.25, { wood: LOAD / 2 }),
      step('planks', 3, 0.35, { wood: LOAD / 2 }),
      step('pitch', 3, 0.2, { wood: LOAD / 4 }),
      step(LAUNCHED, 3, 0.2),
    ],
    crew: 0,
    loads: 0,
    soundYears: 6,
    mend: { wood: LOAD / 2 },
    side: 'trade',
  },
  barge: {
    coins: 60,
    steps: [
      step('keel', 6, 0.4, { wood: LOAD }),
      step('planks', 6, 0.5, { wood: 2 * LOAD }),
      step('ribs', 6, 0.5, { wood: LOAD }),
      step('pitch', 6, 0.4, { wood: LOAD }),
      step(LAUNCHED, 6, 0.2),
    ],
    crew: 3,
    loads: 4,
    soundYears: 8,
    mend: { wood: LOAD },
    side: 'trade',
  },
  coaster: {
    coins: 180,
    steps: [
      step('keel', 10, 1, { wood: 2 * LOAD }),
      step('planks', 10, 1.5, { wood: 3 * LOAD }),
      // Iron for the nails. The bronze ones of plan 34 wait for the bronze of plan 32.
      step('ribs', 10, 1, { wood: 2 * LOAD, iron: LOAD / 2 }),
      step('pitch', 10, 1, { wood: 2 * LOAD }),
      step(LAUNCHED, 10, 0.5),
      step('mast', 10, 1, { wood: LOAD, cloth: 2 * LOAD }),
    ],
    crew: 6,
    loads: 8,
    soundYears: 8,
    mend: { wood: 2 * LOAD, cloth: LOAD },
    side: 'trade',
  },
};
export const isLaunch = ({ id }: StageDef) => id === LAUNCHED;

/** Only a hull with a mast can lose its sail, and it passes under no timber bridge. */
export const hasMast = (kind: HullKind) => HULLS[kind].steps.some(({ id }) => id === 'mast');

/** What a vessel needs of the water. "room": the side of the square of water in which she can turn. "clear": so many tiles of water on all
 * sides of her middle, so that bow and stern stay over it in each bend. A barge goes wherever a boat goes. */
export const SAILS = {
  mast: { mast: true, room: 1, clear: 0 },
  coaster: { mast: true, room: 4, clear: 1 },
  grainship: { mast: true, room: 4, clear: 2 },
} as const;
export type Sail = keyof typeof SAILS;

/** Months in which a hull goes into the water. */
export const LAUNCH = [3, 10];
/** Months in which the yard looks after ships that begin to leak, and what one of them takes in hands and time. */
export const MEND = { months: [11, 12, 1, 2], hands: 4, time: 1 };
/** A sail that the wind took. */
export const NEW_SAIL: Stock = { cloth: LOAD };

/** The shipwrights who stay, also without an order. */
export const SHIPWRIGHTS = 4;
/** Barges and coasters of one town. A quay has room for no more, and more would only lie there. This is also the most of our own
 * ships that move at one time. */
export const MOST_OWN = 2;
/** One boat more for each landing. */
export const MOST_EXTRA_BOATS = 1;

/** Coins for a load that a partner does not carry for us. */
export const CARRIAGE = 6;
export const VOYAGE = {
  /** Ticks beyond the edge of the map, until she comes back. */
  away: 260,
  /** The month in which she stays at home if nobody says more: the storms come. */
  stormMonth: 10,
  /** The part of the cargo that a storm takes. */
  loses: 0.5,
};
