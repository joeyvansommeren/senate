// What moves a price. One load has one usual price, in goods.ts, and here stand the parts of it that a partner puts on top or takes
// off. The rule that adds them up is priceNow() in sim/prices.ts, and nothing else knows a price.
import type { Good } from '../sim/types';

/** Why a price is not the usual one. Each has its sentence in text/money.ts. */
export type PriceWhy =
  'shelf' | 'season' | 'news' | 'building' | 'coin' | 'ship' | 'mercury' | 'light' | 'guests';

export const PRICES = {
  /** All reasons together never move a price further than this. */
  lowest: -0.4,
  highest: 0.5,
  /** What a partner pays for our goods: so much more when he has none of them, and so much less when he has them for a whole year. */
  empty: 0.1,
  full: -0.3,
  /** What he asks for his own: a little less while his store is full, and more when we took a whole year of it. */
  plenty: -0.05,
  sparse: 0.25,
  /** He takes more than he uses in a year, up to so many times, at his lowest price. */
  takes: 1.5,
  /** Everybody knows that we build, so the goods of that work cost more. */
  building: 0.1,
  /** These come from far away, for whoever pays. No partner has a shelf of them. */
  noShelf: ['silver'] as Good[],
  /** Coins that a load brings less when the town had bought it: somebody loads it twice. So nobody earns by rounding either. */
  loadedTwice: 1,
  /** "Only when dear" and "Only when cheap" ask for this much. */
  best: 0.1,
  /** With food for fewer months the town buys food at any price. */
  hungry: 4,
};

/** January to December, in hundredths of the usual price. The same each year, so a player learns it. What is not here has no
 * season: stone and beer do not ripen. Wine and oil are cheapest when the jars of last autumn are opened. */
export const SEASONS: Partial<Record<Good, number[]>> = {
  grain: [0, 5, 10, 15, 15, 5, -10, -15, -10, -5, 0, 0],
  beans: [0, 5, 10, 10, -5, -15, -10, -5, 0, 0, 0, 0],
  fish: [10, 10, 5, -5, -10, -10, -5, 0, 0, 0, 5, 10],
  pork: [-10, -5, 0, 5, 5, 5, 5, 5, 0, 0, -5, -10],
  wool: [5, 5, 0, -10, -15, -10, -5, 0, 0, 0, 5, 5],
  wood: [10, 10, 5, 0, -5, -5, -5, -5, 0, 0, 5, 10],
  cloth: [0, 0, 0, 0, -5, -5, -5, 0, 5, 10, 10, 5],
  pottery: [0, 0, 5, 5, 5, 0, 0, -5, -5, 0, 0, 0],
  wine: [5, 5, 5, 0, -10, -5, 0, 0, 0, 0, 0, 0],
  oil: [5, 5, 5, 0, -10, -5, 0, 0, 0, 0, 0, 0],
};
