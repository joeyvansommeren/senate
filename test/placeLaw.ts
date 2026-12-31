import { partnersOf } from '../src/data/trade';
import type { Law } from './law';

/** A new place must keep its own neighbours, including after a journey or a reload. */
export const NEIGHBOURS: Law = {
  name: 'neighbours',
  when: 'step',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario,
  *wrong(t) {
    if (t.state.map !== t.map.key) yield 'the town has changed places';
    const partners = partnersOf(t.map);
    const { orders, done } = t.state.freePlay!.trade;
    for (const book of [orders, done]) {
      if (Object.keys(book).length !== partners.length || partners.some((p) => !Object.hasOwn(book, p)))
        yield 'the trading book names the wrong neighbours';
    }
    for (const { trip } of t.state.walkers)
      if (trip && !partners.includes(trip.partner)) yield `an unexpected trader from ${trip.partner}`;
  },
};
