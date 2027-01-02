// The words of the trade page.
import type { Good, Kind, Partner } from '../../sim/types';
import { BUILDING_NAMES, GOOD_NAMES, MONTH_NAMES, PARTNER_NAMES } from './rules';
import { loadsOf } from './ui';

const listOf = (goods: Good[]) => {
  const names = goods.map((good) => GOOD_NAMES[good].toLowerCase());
  return [names.slice(0, -1).join(', '), names.at(-1)].filter(Boolean).join(' and ');
};
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Why the player cannot give this order. */
export const TRADE_PROBLEMS = {
  none: (good: Good) => `Nobody trades ${GOOD_NAMES[good].toLowerCase()} in this way`,
  both: (good: Good) => `A town buys ${GOOD_NAMES[good].toLowerCase()} or sells it, never both`,
};
/** Why nothing moves, though there is an order. */
export const TRADE_WAITS = {
  street: 'No street leads to the gate',
  /** In a war, until they go. */
  gates: 'The gates are shut',
  quay: 'He comes only by boat. Place a quay',
  /** "month": the one of the raid. */
  boats: (month: string) => `Boats close the water until the end of ${month}. Answer them under Defence`,
  winter: 'No boat comes before March',
  year: 'The yearly limit leaves no room for another trip',
  exports: (loads: number) => `The town can sell up to ${loads} loads this year. Wait until January`,
  /** "room": loads that still find a place here while we wait. */
  price: (coins: number, room?: number) =>
    `Waits for ${coins} coins a load${room === undefined ? '' : `. The store has room for ${room} more`}`,
  /** What fills the cart before it. */
  full: (goods: Good[]) =>
    `No room on his next cart. First ${goods.length > 1 ? 'come' : 'comes'} ${listOf(goods)}`,
  dearer: (goods: Good[]) =>
    `No room on his next cart. ${sentence(listOf(goods))} ${goods.length > 1 ? 'bring' : 'brings'} more coins`,
  toPost: (post: Kind) => `Our carts still bring it to the ${BUILDING_NAMES[post].toLowerCase()}`,
  orderFills: 'The order of the year fills his next cart',
  noBoat: (good: Good) => `No boat brings ${GOOD_NAMES[good].toLowerCase()}`,
  byRoad: (good: Good) => `${GOOD_NAMES[good]} comes by road, and the road is closed`,
  foodFirst: 'The coins are kept for the food that comes',
  notNext: 'Not on his next cart',
  /** Some lies here and some there, and he stops at no store for less than half a load. */
  spread: 'No store has half a load of it',
  coins: 'There are no coins for it',
  enough: 'Raise Buy when under to order at least half a load',
  needed: 'Homes and workshops need it all',
  order: 'The order of the year goes first',
  over: (loads: number) =>
    loads
      ? `Less than half a load to spare. Check Keep at home (${loads})`
      : 'A trip needs at least half a load',
};
/** A story wants so many loads before its last day. */
export const DELIVERED = (inTime: number, of: number, late: number, month: number) =>
  late
    ? `${loadsOf(inTime)} by ${MONTH_NAMES[month - 1]}, ${late} late`
    : `All ${of} by ${MONTH_NAMES[month - 1]}`;
/** When the next load of an order moves. */
export const NEXT_LOAD = {
  here: (month?: number) =>
    month === undefined ? 'On its way now' : `On its way, and through in ${MONTH_NAMES[month - 1]}`,
  /** "month": 1 to 12. */
  month: (month: number) => `Next load in ${MONTH_NAMES[month - 1]}`,
  none: 'None in the next twelve months',
  /** In the panel of a work that waits for it. */
  from: (good: Good, partner: Partner, words: string) =>
    `${GOOD_NAMES[good]} from ${PARTNER_NAMES[partner]}. ${words}`,
  /** Loads that nobody brings yet. */
  short: (loads: number) => `${loadsOf(loads)} more ${loads === 1 ? 'is' : 'are'} not on the way yet`,
  nobody: (good: Good, partner: Partner) =>
    `Nobody ordered ${GOOD_NAMES[good].toLowerCase()}. ${PARTNER_NAMES[partner]} sells it`,
};
