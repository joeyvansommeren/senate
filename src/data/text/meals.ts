// What a home says about its table in free play: why it eats no better.
import type { MissedSupper } from '../../sim/lastSupper';
import type { Good } from '../../sim/types';
import { MEALS } from '../homes';
import { plural } from './format';
import { BUILDING_NAMES, GOOD_NAMES } from './rules';

const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
export const TABLE = {
  next: (dish: string) => `Next meal: ${dish}.`,
  empty: 'Not enough for supper.',
  short: (good: Good, n: number) =>
    `They need ${n} more ${plural(n, 'unit', 'units')} of ${small(good)} for a full dish.`,
  seller: (shop: 'food' | 'marketHall', round: number, units: number) =>
    `${BUILDING_NAMES[shop]}${round ? `, round ${round},` : ''} has ${units ? `${units} ${plural(units, 'unit', 'units')} of food` : 'no food'}.`,
  shop: 'Show the shop',
  hall: 'Show the market hall',
  mixed: 'There is too little of any one food for all the floors.',
  /** The town has it, but it is not here yet. */
  inPantry: (good: Good) => `There is ${small(good)} in the pantry. It comes on the table soon.`,
  inShop: (good: Good) => `The Food shop has ${small(good)}.`,
  inStore: (good: Good) => `There is ${small(good)} in the Granary. The Food shop has not fetched it yet.`,
  /** The town does not have it. */
  noOther: 'This town eats only grain. Beans, pork or fish make another meal.',
  noThird:
    'They know every meal of this town. A third kind of food must come from the land or from a partner.',
  noCloth: 'No store has cloth. A weaver makes it of wool.',
  tooLittleBread: `They ate bread, but not at ${MEALS.bread} of their last ${MEALS.kept} meals.`,
};

export function missedTable({ portions, floors, stop }: MissedSupper) {
  const count = `Supper for ${portions} of ${floors} ${plural(floors, 'floor', 'floors')}`;
  return { count, reason: missedReason(stop) };
}

function missedReason(stop: MissedSupper['stop']) {
  switch (stop.at) {
    case 'round':
      return 'No food round passes this door.';
    case 'closed':
      return 'The shop was shut.';
    case 'empty':
      return 'The shop had nothing to send.';
    case 'seller':
      return stop.left
        ? `The seller could serve only ${stop.left} more ${plural(stop.left, 'floor', 'floors')}.`
        : 'The seller had as many floors as he can serve.';
    case 'shop':
      return `${stop.units} ${plural(stop.units, 'unit was', 'units were')} still at the shop.`;
    case 'road':
      return `The cart road is ${stop.tiles} tiles, ${stop.short} too far.`;
    case 'sale':
      return `${GOOD_NAMES[stop.good]} · ${stop.units} ${plural(stop.units, 'unit', 'units')} held for ${stop.order ? 'the order' : 'a sale'}.`;
    case 'cart': {
      const source = stop.store ? ` from ${stop.store === 'family' ? 'your house' : 'the granary'}` : '';
      return `${GOOD_NAMES[stop.good]}${source} · ${stop.carried} of ${stop.reserved} units on the way.`;
    }
  }
}
