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
/** Each good has its own man, the driver of this letter on foot: see art/README.md. One block of stone is too heavy for
 * anybody, so that always goes with oxen. */
export const CARRIERS: Partial<Record<Good, 'A' | 'B' | 'C'>> = {
  ...{ grain: 'B', bread: 'B', pork: 'B', wood: 'B' },
  ...{ fish: 'A', clay: 'A', pottery: 'A' },
  ...{ beans: 'C', wool: 'C', cloth: 'C', oil: 'C', wine: 'A', beer: 'A' },
  // One man lifts a sack of tiles, or two bars.
  ...{ brick: 'A', bronze: 'B' },
  iron: 'A',
  ...{ shellfish: 'A', salt: 'B', sauce: 'A' },
  // A small heavy box.
  silver: 'C',
};
