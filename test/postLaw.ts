// What must always be true of an inn, a port and those who come to them, in the form of the laws of the town.

import { LOAD } from '../src/data/goods';
import { DUES_OF, GRAIN_FLOOR, GUESTS, PORT, POST_KINDS, POST_ROOM, VESSELS } from '../src/data/posts';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { duesNow, isGuest } from '../src/sim/posts';
import { closedWater } from '../src/sim/shoreSide';
import type { Town } from '../src/sim/town';
import { canSail } from '../src/sim/ways';
import type { Law } from './law';

/** The most coins that the town can ask in one tick, of a grain ship that comes full and goes full, and of a coaster beside it. */
export const mostAsked = (t: Town) =>
  t.state.freePlay?.posts ? 4 * VESSELS.grainship.loads * DUES_OF[duesNow(t)].coins : 0;

/** One of each, no guest without his page, nobody at a place that is not his, and no boat on the piles of a pier. */
export const GUEST_BOOK: Law = {
  name: 'inn and port',
  when: 'step',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario,
  *wrong(t) {
    const { posts, trade } = t.state.freePlay!;
    const guests = posts?.partners ?? [];
    if (new Set(guests).size < guests.length) yield 'a guest twice';
    if (partnersOf(t.map).filter(isGuest).join() !== guests.join()) yield 'the map does not know its guests';
    for (const partner of guests) {
      if (!GUESTS[t.map.key]?.some((one) => one.partner === partner)) yield `${partner} does not belong here`;
      if (!trade.orders[partner] || !trade.done[partner]) yield `${partner} has no page`;
    }
    for (const kind of POST_KINDS) {
      const all = t.listOf(kind, [kind]);
      if (all.length > 1) yield `${all.length} of the kind ${kind}`;
      for (const b of all) {
        for (const [good, units] of Object.entries(b.stock)) {
          const isGrain = kind === 'port' && good === 'grain' && b.work!.done >= PORT.crane;
          const room = (isGrain ? GRAIN_FLOOR : POST_ROOM[kind][b.work!.done]) * LOAD;
          if (units > room + 1e-6 || units < 0) yield `${kind} holds ${units} ${good} in room for ${room}`;
        }
      }
    }
    const piles = closedWater(t);
    for (const w of t.state.walkers) {
      if (w.job !== 'barge' && w.job !== 'boat') continue;
      if (w.path.some((tile) => piles.has(tile))) yield `a ${w.job} goes through a pier`;
      if (w.job === 'barge' && !w.path.every((tile) => canSail(t, tile))) yield 'a vessel on land';
      const guest = w.trip && PARTNER_DEFS[w.trip.partner].guest;
      if (guest === 'gateInn') yield `${w.trip!.partner} comes by water`;
    }
  },
};
