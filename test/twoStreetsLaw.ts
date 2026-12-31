import { COUNCIL } from '../src/data/council';
import { isStreetVote } from '../src/sim/twoStreets';
import { wholeTwoStreets } from '../src/sim/wholeTwoStreets';
import type { Law } from './law';

/** Neither another meeting nor a reload may silently retarget a return visit. */
export const TWO_STREETS: Law<{ offered?: number; waiting?: string }> = {
  name: 'two streets',
  when: 'step',
  isFor: (t) => !!t.state.freePlay?.twoStreets,
  begin: () => ({}),
  *wrong(t, kept) {
    const { council, twoStreets, queue, wall } = t.state.freePlay!;
    if (!twoStreets || !wholeTwoStreets(t.state)) {
      yield 'a missing or impossible record of the two streets';
      return;
    }
    const { offered, waiting } = twoStreets;
    if (kept.offered !== undefined && kept.offered !== offered) yield 'the two streets took another sitting';
    kept.offered = offered;
    const line = JSON.stringify(waiting);
    if (kept.waiting && line && kept.waiting !== line) yield 'the waiting street changed after the vote';
    kept.waiting = line;
    if (council && isStreetVote(t, council)) {
      const [a, b] = council.asks;
      if (a.place === b.place || a.member === b.member) yield 'one street asked twice';
      if (
        waiting &&
        ((council.state !== 'taken' && council.state !== 'done') ||
          waiting.place !== council.asks[1 - council.chosen].place)
      )
        yield 'the street that won is waiting';
    }
    const replies = [...queue, ...wall].filter((n) => n.key === 'street-return');
    if (replies.length > 1 || (waiting && replies.length)) yield 'a second visit to the waiting street';
    if (waiting && t.month() > waiting.month + COUNCIL.returnAfter) yield 'the visit is overdue';
  },
};
