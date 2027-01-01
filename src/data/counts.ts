// The names of what a goal can count beside the older measures: see sim/counts.ts. An aim of a free town and a goal of a saga
// use the same names.
import type { Good, Kind } from '../sim/types';
import type { God } from './gods';

export type CountName =
  /** Loads of this good that were made here in twelve months. Loads that were bought do not count. */
  | `made:${Good}`
  /** 1 after a feast of this god with an offering. */
  | `feast:${God}`
  /** Finished stages of the best building of this kind. */
  | `stages:${Kind}`
  /** Finished buildings of this kind. */
  | `built:${Kind}`
  /** People in homes of this quality or a better one. */
  | `people:${number}`
  /** Partners who took a load or more since 1 January. */
  | 'partners'
  /** Coins that the work of the town left over in twelve months. */
  | 'leftOver'
  /** Finished great works, and houses at the level of a great domus. */
  | 'greatWorks'
  | 'greatHouses'
  /** Homes in a Fine place without carts before the door, and homes with three foods. */
  | 'quietFine'
  | 'threeFoods'
  /** 1 while a street that leads to the gate touches the water. */
  | 'waterStreet'
  /** Ships of our own that carry goods. */
  | 'ownShips';
