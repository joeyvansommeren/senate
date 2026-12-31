import type { Kind } from '../../sim/types';
import { BUILDING_NAMES } from './rules';

export const CART_END = 'Carts reach this far';
export const FOOD_ROAD = (kind: Kind, tiles: number, short: number) => ({
  /** Where the carts fetch it. When it is too far, that is what he must read. */
  source: short ? `Food is ${tiles} tiles away` : BUILDING_NAMES[kind],
  distance: `${tiles} ${tiles === 1 ? 'tile' : 'tiles'}`,
  limit: short ? `${short} too far` : undefined,
});
