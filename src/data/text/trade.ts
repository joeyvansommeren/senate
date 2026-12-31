// The words of the trade page.
import type { Good } from '../../sim/types';
import { GOOD_NAMES } from './rules';

/** Why the player cannot give this order. */
export const TRADE_PROBLEMS = {
  none: (good: Good) => `Nobody trades ${GOOD_NAMES[good].toLowerCase()} in this way`,
  both: (good: Good) => `A town buys ${GOOD_NAMES[good].toLowerCase()} or sells it, never both`,
};
/** Why nothing moves, though there is an order. */
export const TRADE_WAITS = {
  street: 'No street leads to the gate',
  quay: 'He comes only by boat. Place a quay',
  winter: 'No boat comes before March',
  year: 'The yearly limit leaves no room for another trip',
  exports: (loads: number) => `The town can sell up to ${loads} loads this year. Wait until January`,
  /** "room": loads that still find a place here while we wait. */
  price: (coins: number, room?: number) =>
    `Waits for ${coins} coins a load${room === undefined ? '' : `. The store has room for ${room} more`}`,
  coins: 'There are no coins for it',
  enough: 'Raise Buy when under to order at least half a load',
  needed: 'Homes and workshops need it all',
  order: 'The order of the year goes first',
  over: (loads: number) =>
    loads
      ? `Less than half a load to spare. Check Keep at home (${loads})`
      : 'A trip needs at least half a load',
};
