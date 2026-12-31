// The law of a partner who comes only by boat: see "The mark", src/data/scenarios/the-mark.yaml.
import { LOAD } from '../src/data/goods';
import { partnersOf } from '../src/data/trade';
import { today } from '../src/sim/calendar';
import { bookOf } from '../src/sim/scenario';
import type { Good } from '../src/sim/types';
import type { Law } from './law';

export const ONLY_BOAT: Law = {
  name: 'who comes only by boat sends no cart, and the book of the season holds what the boats took',
  when: 'tick',
  isFor: (t) => !!bookOf(t) && partnersOf(t.map).some((one) => t.rules.partners[one].onlyBoat),
  *wrong(t) {
    for (const { trip, job } of t.state.walkers)
      if (trip && job !== 'barge' && t.rules.partners[trip.partner].onlyBoat)
        yield `an ox cart from ${trip.partner}`;
    const { trade } = t.state.freePlay!;
    const { year, month } = today(t);
    const seasons = bookOf(t)!.byBoat ?? {};
    if (trade.year !== year) return;
    for (const [good, units] of Object.entries(seasons[year] ?? {}) as [Good, number][]) {
      const sold = partnersOf(t.map).reduce((sum, one) => sum + (trade.done[one].sold[good] ?? 0), 0);
      if (units > sold + 1e-6)
        yield `${units / LOAD} loads of ${good} in the book of the boats, and ${sold / LOAD} sold`;
      if (month < 3) yield `a boat with ${good} in month ${month}`;
    }
  },
};
