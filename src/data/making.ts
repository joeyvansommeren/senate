// Who makes what, who brings it to a store, and who fetches what. A new producer needs a line here and nothing else in
// the transport: put its goods in its own stock with add() and countMade(), and its carts take them away.
import type { Good, Kind } from '../sim/types';
import { BREAD_PER_MONTH, CLAY_PER_MONTH, WOOD_PER_MONTH } from './goods';

export interface Recipe {
  good: Good;
  perMonth: number;
  from?: Good;
  /** It rests while the town has enough of it, so that the rest of the grain stays grain. */
  stopsWhenEnough?: boolean;
  /** One unit of this goes into so many units of it: see BRINE. */
  also?: Good;
}
/** Goods that a building makes a little of on each day, and what it needs for one unit. */
export const MADE: Partial<Record<Kind, Recipe>> = {
  claypit: { good: 'clay', perMonth: CLAY_PER_MONTH },
  forester: { good: 'wood', perMonth: WOOD_PER_MONTH },
  bakery: { good: 'bread', perMonth: BREAD_PER_MONTH, from: 'grain', stopsWhenEnough: true },
  weaver: { good: 'cloth', perMonth: 10, from: 'wool' },
  sauceyard: { good: 'sauce', perMonth: 10, from: 'fish', also: 'salt' },
};

/** Its carts bring this good to a place that keeps it. The hands of a farm carry the grain in sacks: see farms.ts. */
export const BRINGS: Partial<Record<Kind, Good>> = {
  claypit: 'clay',
  quarry: 'stone',
  forester: 'wood',
  kiln: 'pottery',
  family: 'pottery',
  bakery: 'bread',
  beans: 'beans',
  pigs: 'pork',
  sheep: 'wool',
  landing: 'fish',
  weir: 'fish',
  shorehut: 'shellfish',
  pans: 'salt',
  sauceyard: 'sauce',
  ironworks: 'iron',
  weaver: 'cloth',
  winePress: 'wine',
  olivePress: 'oil',
  brewhouse: 'beer',
  brickyard: 'brick',
  diana: 'pork',
};

/** Its carts fetch these goods from there. Shops and great works ask for what they need: see carts.ts. */
export const FETCHES: Partial<Record<Kind, Good[]>> = {
  kiln: ['clay', 'wood'],
  family: ['clay', 'wood'],
  bakery: ['grain'],
  weaver: ['wool'],
  brewhouse: ['barley', 'wood'],
  brickyard: ['clay', 'wood'],
  sauceyard: ['fish', 'salt'],
  ironworks: ['wood'],
};
