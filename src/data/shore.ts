// Life from the water: fish that can run out, a weir, people who wade, oysters, salt and fish sauce. The rules are in sim/shore.ts, the
// words in text/shore.ts. See docs/plan/34-traders-ports-and-the-water.md.
import type { Kind } from '../sim/types';

export const SHORE_KINDS = ['shorehut', 'oysterbed', 'weir', 'pans', 'sauceyard'] as const;
export type ShoreKind = (typeof SHORE_KINDS)[number];
export const isShoreKind = (kind: Kind | undefined): kind is ShoreKind =>
  (SHORE_KINDS as readonly unknown[]).includes(kind);
/** What stands in the water itself, and closes it for boats. */
export const IN_WATER: Kind[] = ['weir', 'oysterbed'];

/** Kinds of water, from the least to the most. "closed": no boat leaves it, as a pool or a brook on a hill. sim/waters.ts tells which is which. */
export const WATERS = ['closed', 'stream', 'river', 'wideRiver', 'lake', 'sea'] as const;
export type Water = (typeof WATERS)[number];
/** Water in which the ships of other towns have room: there a port stands half in it. */
export const WIDE_WATER: readonly Water[] = ['wideRiver', 'lake', 'sea'];
/** Water that leads a ship with a deep hull out into the world. */
export const SHIP_WATER: readonly Water[] = ['wideRiver', 'sea'];
/** The water that each of them asks before its front. What has no row stands where its own rule says. The ship shed takes a row here
 * when it comes. */
export const COAST: Partial<Record<Kind, readonly Water[]>> = {
  // On a map with narrow rivers only it is a wharf: see WHARF_STAGES in posts.ts.
  port: WIDE_WATER,
  slip: ['river', ...WIDE_WATER],
  quay: ['river', ...WIDE_WATER],
  landing: ['river', ...WIDE_WATER],
  // It stands in the water itself: see isLightPlace() in sim/lighthouse.ts.
  lighthouse: ['lake', 'sea'],
};
/** So many steps over the water one looks for the best of it: a small bay beside a lake is no stream. */
export const LOOKS_OUT = 2;
/** Oysters live in salt water, and so many steps up the river it is still salt. */
export const SALT_STEPS = 6;

/** Months in which they need their people. In all others they pay nobody. */
export const SHORE_MONTHS: Partial<Record<Kind, number[]>> = {
  // In July and August nobody eats them.
  shorehut: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6],
  weir: [9, 10, 11],
  pans: [4, 5, 6, 7, 8, 9],
};

/** Units in a full ground of fish and of shells. Each month the part "grows" of what is there comes back, less the fuller it is.
 * Above "half" of it nobody notices. Below that a net brings less, in proportion. */
export const STOCK = { fish: 400, shells: 160, grows: 0.18, half: 0.5, least: 2 };
/** The most units in one net, in the best month. */
export const BEST_NET = 11;
/** How much of an average month each ground gives, from March to October. Together 8, so that a year stays the same. */
export const FISH_MONTHS = {
  lagoon: [0.8, 0.9, 1, 1, 0.9, 1, 1.2, 1.2],
  river: [1.4, 1.4, 1, 0.7, 0.6, 0.8, 1.1, 1],
  sea: [0.5, 0.7, 1.4, 1.5, 1.3, 1.1, 0.8, 0.7],
  lake: [0.9, 1, 1.1, 1.1, 1, 1, 1, 0.9],
};
export type FishWater = keyof typeof FISH_MONTHS;

/** Mussels, cockles and crabs: so many tiles of low water at the bank, so near. */
export const WADERS = { tiles: 8, within: 8, ground: 10 };
export const OYSTERS = {
  /** Tiles from the hut whose people look after it. */
  within: 8,
  most: 4,
  /** Two beds need one more pair of hands. */
  bedsForOne: 2,
  months: 18,
  /** Units of a full bed in these months, or once if they take all of them. */
  gives: { 9: 2, 10: 2, 11: 2, 12: 2, 1: 2, 2: 2, 3: 2, 4: 1 } as Record<number, number>,
  all: 40,
};
/** A river is so wide at the most, and the traps go from bank to bank. */
export const WEIR = { widest: 6 };
/** Pans lie on sand, so near to the sea. */
export const PANS = { sea: 3 };
/** One unit of salt keeps so many fish. */
export const SALTED = 2;
/** One unit of salt goes into so many units of sauce. */
export const BRINE = 4;
/** Nobody makes sauce of the fish of a town with food for fewer months than this. */
export const SAUCE_WAITS = 2;

/** Limits of the picture: people who stand in the water at one hut, and in the whole town. The youngest huts show nobody first. */
export const WADERS_SHOWN = { hut: 3, town: 9 };
