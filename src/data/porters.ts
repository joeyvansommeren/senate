// Small loads go on a shoulder, and large ones on a cart.

import type { Good, Kind } from '../sim/types';

/** Units that one man carries, as much as the sack of a farm hand. */
export const PORTER_UNITS = 10;
/** Nine of ten loads of these are that small, and the hands of a farm carry sacks. So the plan of the carts draws no
 * wheels on their usual way. */
export const SMALL_SENDERS: Kind[] = [
  'farm',
  'farmhouse',
  'food',
  'goods',
  'bakery',
  'weaver',
  'brewhouse',
  'baths',
];
/** Eight people drive the carts. Seven of them also go on foot with a small load: all but D. */
export type Porter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
/** Each good has two of them: see art/README.md. One block of stone is too heavy for anybody, so that always goes with
 * oxen. */
export const CARRIERS: Partial<Record<Good, readonly [first: Porter, second: Porter]>> = {
  grain: ['B', 'G'],
  bread: ['B', 'E'],
  pork: ['B', 'G'],
  wood: ['B', 'H'],
  barley: ['B', 'F'],
  fish: ['A', 'E'],
  clay: ['A', 'G'],
  pottery: ['A', 'F'],
  wine: ['A', 'G'],
  beer: ['A', 'H'],
  beans: ['C', 'H'],
  wool: ['C', 'F'],
  cloth: ['C', 'E'],
  oil: ['C', 'E'],
  // One of them lifts a sack of tiles, or two bars.
  brick: ['A', 'H'],
  bronze: ['B', 'G'],
  iron: ['A', 'H'],
  shellfish: ['A', 'F'],
  salt: ['B', 'F'],
  sauce: ['A', 'H'],
  // A small heavy box.
  silver: ['C', 'G'],
};
/** The part of the houses that has the first of the two. The first ones are only three, and the second ones four. Most loads on
 * foot are grain, bread, pork and wood, so B goes out for the fewest houses. Then no face is seen much more than another. */
const FIRST_SHARE: Partial<Record<Porter, number>> = { A: 0.4, B: 0.25, C: 0.4 };
/** The golden ratio: houses that were built one after the other lie far apart. */
const STEP = 0.618034;
/** Who carries this good for this house. It follows from the number of the house, so that he stays the same each year, and at
 * the door and on the way home too. */
export function porterOf(good: Good, house: number) {
  const [first, second] = CARRIERS[good]!;
  const isFirst = (house * STEP) % 1 < FIRST_SHARE[first]!;
  const letter = isFirst ? first : second;
  return {
    letter,
    /** His picture with the load, and without it. */
    loaded: isFirst ? `carrier_${good}` : `carrier_${good}_${letter}`,
    empty: `carrier${letter}`,
  };
}
