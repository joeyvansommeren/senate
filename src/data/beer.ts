// The brewer who comes over the pass to Comum, his house and what he brews. See docs/plan/19-barley.md.
import type { Good } from '../sim/types';
import { BUILDINGS } from './buildings';
import { LOAD } from './goods';
import { WAGE } from './rules';

export const BREWER = {
  map: 'comum',
  /** Who takes his beer over the pass. */
  buyer: 'clavenna' as const,
  /** He asks only a town that is large enough to drink, and that has barley for a first brew. */
  people: 400,
  barley: 2 * LOAD,
  /** And one that can pay for his house and still has something in the chest. Measured: who builds it with an empty chest falls
   * into debt, and who waits for so many coins does not. */
  coins: 160,
  /** Months until he comes for the second time, and the last. */
  again: 36,
};
/** Beer of a warm summer is sour on the third day. So he brews in the cold months, and buys his barley all year. In these months
 * he puts a kettle on the fire, and one that he began in March is still finished: four in a winter. */
export const BREW = {
  months: [10, 11, 12, 1, 2, 3],
  /** One kettle: what goes in, how many months it takes, and what comes out. */
  needs: { barley: 20, wood: 2 } as Partial<Record<Good, number>>,
  takes: 1.5,
  gives: 20,
  /** With so much beer in the town he lets the barley lie. */
  most: 5 * LOAD,
  /** Steps from his door to a well or a fountain, or tiles to fresh water. */
  water: 6,
  shore: 3,
};
const KETTLES = Math.floor(BREW.months.length / BREW.takes);
/** The most of a full year, in loads. A town that drinks less makes less. */
export const BREW_YEAR = {
  barley: (KETTLES * BREW.needs.barley!) / LOAD,
  beer: (KETTLES * BREW.gives) / LOAD,
};
/** His wages of the cold months and the care of his house, in coins a year. */
export const brewCosts = (upkeep: number) =>
  Math.round(BUILDINGS.brewhouse.jobs * BREW.months.length * WAGE + BUILDINGS.brewhouse.cost * upkeep);
/** One unit lasts a home so many months. Homes from Plain to Decent drink it, as long as they have no wine. */
export const BEER_MONTHS = 6;
