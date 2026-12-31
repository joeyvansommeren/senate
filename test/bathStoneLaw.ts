import { BATH_STONE } from '../src/data/stone';
import { bathGrantDue } from '../src/sim/bathStone';
import type { Town } from '../src/sim/town';
import type { Law } from './law';

function record(t: Town) {
  const book = t.state.freePlay!;
  return { due: bathGrantDue(t), given: book.seen.includes(BATH_STONE.receipt), opened: book.opened?.baths };
}

/** The goods law counts what came into the store. Only a new town can receive it, and only at its first opening. */
export const BATH_GRANT: Law<ReturnType<typeof record>> = {
  name: 'stone for the baths',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay,
  begin: record,
  *wrong(t, before) {
    const now = record(t);
    const book = t.state.freePlay!;
    if (now.given && !before.given) {
      if (
        !before.due ||
        before.opened !== undefined ||
        now.opened === undefined ||
        book.scenario ||
        book.rank !== 3
      )
        yield 'stone arrived outside the first opening at Praefectura';
      if (book.seen.filter((key) => key === BATH_STONE.receipt).length !== 1) yield 'stone arrived twice';
    }
    if (before.given && !now.given) yield 'the receipt disappeared';
    if (now.due && (!before.due || now.given)) yield 'a second delivery became possible';
    Object.assign(before, now);
  },
};
