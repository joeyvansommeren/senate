import type { Good, Kind, Partner } from '../../sim/types';
import { number, plural } from './format';
import { BUILDING_NAMES, GOOD_NAMES, PARTNER_NAMES } from './rules';

export const TABLE_GUIDE = {
  winter: (price: number, money: number) => {
    const left = Math.ceil(price - money);
    return `Keep the chest shut. ${number(left)} more ${plural(left, 'coin', 'coins')} for the wages of the winter.`;
  },
  short: (have: number, need: number) =>
    `Check this shop’s cart. ${number(have)} of ${number(need)} ${plural(need, 'portion', 'portions')} on the counter.`,
  save: (price: number, money: number, kind?: Kind) => {
    const left = Math.ceil(price - money);
    const work =
      kind === 'plot' ? 'house plots' : kind ? `the ${BUILDING_NAMES[kind].toLowerCase()}` : 'the work';
    return `Keep the chest shut. ${number(left)} more ${plural(left, 'coin', 'coins')} for ${work} and wages.`;
  },
  ready: 'Keep the shops full. Both counts are good, and I count again next month.',
  order: (good: Good, partner: Partner, price: number) =>
    `Buy ${GOOD_NAMES[good].toLowerCase()} from ${PARTNER_NAMES[partner]}. Order under 6 loads, ${price} coins each.`,
  food: 'Place a food shop here. The granary is close enough for its cart.',
  plates: 'Place a pottery shop here. The store is close enough for its cart.',
  meals: (people: number) =>
    `Check this house’s meals. ${number(people)} people eat bread and another food, but not here.`,
  hands: 'Open People. Put Services above Workshops, and this street gets hands first.',
  street: 'Extend this street to the mark. There is a place for a house.',
  vacant: 'Remove this empty plot. We need its place beside the street.',
  reserve: (kind: Kind) =>
    `Extend the street here. A ${BUILDING_NAMES[kind].toLowerCase()} fits at this mark.`,
  clear: 'Extend a street. We need new ground past the last houses.',
};
