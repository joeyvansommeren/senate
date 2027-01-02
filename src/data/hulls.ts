// The ships that the yard builds: what each step takes, what one sees on the stocks, who sails her and how long she stays sound.
// The rules are in sim/slip.ts, sim/ships.ts and sim/voyages.ts, the words in text/ships.ts. See
// docs/plan/34-traders-ports-and-the-water.md. The ships of war (plan 35) are its last three rows.
import type { Stock } from '../sim/types';
import { LOAD } from './goods';
import type { StageDef } from './works';

export const HULL_KINDS = ['boat', 'barge', 'coaster'] as const;
/** The ships of war, from the smallest to the largest. What they are for is in data/war/ships.ts. */
export const WAR_HULLS = ['guardboat', 'liburna', 'trireme'] as const;
export type WarHull = (typeof WAR_HULLS)[number];
export type HullKind = (typeof HULL_KINDS)[number] | WarHull;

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
  // A ship of war has her oars before she goes down: she is light, and nobody rigs a mast at home. In a shed she dries, so she stays sound
  // for longer than a ship that carries goods. To mend her takes about a fifth of what she took.
  guardboat: {
    coins: 20,
    steps: [
      step('keel', 6, 0.3, { wood: LOAD }),
      step('planks', 6, 0.4, { wood: LOAD / 2 }),
      step('ribs', 6, 0.3, { iron: LOAD / 2 }),
      step('pitch', 6, 0.2, { wood: LOAD / 2 }),
      step('oars', 6, 0.2, { wood: LOAD / 2, cloth: LOAD / 2 }),
      step(LAUNCHED, 6, 0.1),
    ],
    crew: 11,
    loads: 0,
    soundYears: 12,
    mend: { wood: LOAD / 2 },
    side: 'war',
  },
  liburna: {
    coins: 60,
    steps: [
      step('keel', 8, 0.6, { wood: 2 * LOAD }),
      step('planks', 8, 0.8, { wood: 3 * LOAD }),
      step('ribs', 8, 0.5, { wood: LOAD, iron: LOAD }),
      step('pitch', 8, 0.4, { wood: LOAD }),
      step('oars', 8, 0.5, { wood: LOAD, cloth: LOAD }),
      step(LAUNCHED, 8, 0.2),
    ],
    crew: 12,
    loads: 0,
    soundYears: 12,
    mend: { wood: 2 * LOAD },
    side: 'war',
  },
  trireme: {
    coins: 120,
    steps: [
      step('keel', 12, 0.7, { wood: 3 * LOAD }),
      step('planks', 12, 1, { wood: 5 * LOAD }),
      step('ribs', 12, 0.7, { wood: 3 * LOAD, iron: 2 * LOAD }),
      step('ram', 12, 0.3, { bronze: LOAD }),
      step('pitch', 12, 0.5, { wood: 2 * LOAD }),
      step('oars', 12, 0.6, { wood: LOAD, cloth: 2 * LOAD }),
      step(LAUNCHED, 12, 0.2),
    ],
    crew: 18,
    loads: 0,
    soundYears: 12,
    mend: { wood: 3 * LOAD },
    side: 'war',
  },
};
export const isWarHull = (kind: HullKind): kind is WarHull => HULLS[kind].side === 'war';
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
