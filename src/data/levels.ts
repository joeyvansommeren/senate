import { FREE_PLAY_START } from './modes';
import { UPKEEP_PER_YEAR } from './rules';

// Starting coins buy time for the first sales. Repairs keep the cost of a new building in sight each year.
export const LEVELS = {
  calm: {
    fireWarning: 5,
    coins: 3000, // A potter can forget to sell and still afford water and bread.
    upkeep: 0.04, // Spare workshops cost less while the potter finds buyers.
  },
  roman: {
    fireWarning: 3,
    coins: FREE_PLAY_START.coins, // Keep the old allowance for the conduit and the first Decent homes.
    upkeep: UPKEEP_PER_YEAR, // An old town pays the same bill when it opens again.
  },
  stern: {
    fireWarning: 2,
    coins: 2000, // Building everything the guide suggests now puts the town in debt.
    upkeep: 0.06, // Make expansion dearer, but leave even the coastal weaver a profit.
  },
} as const;
export type Level = keyof typeof LEVELS;

/** What a player feels of his level, in a town that began with these rules. Steady is the measure: the balance of the game was
 * worked out on it, so it has none of them. */
export interface LevelRules {
  /** No debt closes the town. Lenders stop writing at the last credit, and forgive debt from running costs in January. */
  isSafe: boolean;
  /** Months more that a home waits before it falls back for something that it misses. Hunger is no such thing. */
  patience: number;
  /** In these months of the year no cart of a partner comes: what the town needs then must lie in its stores. */
  roadShut: number[];
}
export const STEADY_RULES: LevelRules = { isSafe: false, patience: 0, roadShut: [] };
export const LEVEL_RULES: Record<Level, LevelRules> = {
  calm: { isSafe: true, patience: 2, roadShut: [] },
  roman: STEADY_RULES,
  stern: { isSafe: false, patience: 0, roadShut: [12, 1, 2] },
};
/** The sign writer speaks of the winter road from this month on: three carts of each partner still come. */
export const ROAD_NEWS = 9;
/** Room above the credit limit for an empty town on Calm to begin again. */
export const NEW_START = 150;
