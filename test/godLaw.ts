// What must always be true of the temples of the eight gods, in the form of the laws of the town, and what the other laws must
// know about their gifts.

import { type God, HUNT, OFFERING, OPEN, ROOF } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { BARGE } from '../src/data/trade';
import { MONTH, SCHEDULE } from '../src/data/year';
import { godPlaces, godTemples, quayDues } from '../src/sim/gods';
import { ownShips } from '../src/sim/ships';
import type { Town } from '../src/sim/town';
import { type Law, Watch } from './law';
import { mostAsked } from './postLaw';
import { mostSaved } from './shipLaw';

/** The most coins that Portunus can get in one tick, from a barge that comes full and goes full, and what our own ships save. */
export const mostDues = (t: Town) =>
  (t.state.walkers.some(({ job }) => job === 'barge') || ownShips(t).length
    ? (4 * BARGE * quayDues(t)) / LOAD
    : 0) +
  mostSaved(t) +
  mostAsked(t);

interface Kept {
  watch: Watch;
  whole: Map<number, boolean>;
  last?: number;
}
const wholes = (t: Town) => new Map(godTemples(t).map((b) => [b.id, b.god!.whole]));
/** A power changes only on the first of the month and with a new roof, offerings keep their distance, and what a god still owes is
 * always less than one unit. */
export const GODS_LAW: Law<Kept> = {
  name: 'gods',
  when: 'tick',
  isFor: (t) => t.rules.gods && !!t.state.freePlay,
  begin: (t) => ({ watch: new Watch(t), whole: wholes(t), last: t.state.freePlay!.gods?.last?.month }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const temples = godTemples(t);
    if (temples.length > godPlaces(t)) yield `${temples.length} temples in ${godPlaces(t)} places`;
    if (new Set(temples.map(({ kind }) => kind)).size !== temples.length) yield 'two temples for one god';
    const isFirst = t.state.tick % MONTH === SCHEDULE.taxes;
    for (const b of temples) {
      const { done } = b.work!;
      const old = kept.whole.get(b.id);
      if (b.god!.whole && done < ROOF) yield `${b.kind} has a power without a roof`;
      if ((b.god!.opened !== undefined) !== done >= OPEN) yield `${b.kind} opened in ${b.god!.opened}`;
      if (happened === 'time' && old !== undefined && old !== b.god!.whole && !isFirst && done !== ROOF)
        yield `the power of ${b.kind} changed on tick ${t.state.tick % MONTH}`;
      if ((b.stock.pork ?? 0) > HUNT.room) yield `${b.stock.pork} pork in the yard of Diana`;
    }
    kept.whole = wholes(t);
    const book = t.state.freePlay!.gods;
    for (const [good, part] of Object.entries(book?.rest ?? {}))
      if (!Number.isInteger(part) || part < 0 || part > 99)
        yield `the gods owe ${part} hundredths of ${good}`;
    const last = book?.last?.month;
    if (last !== undefined && kept.last !== undefined && last > kept.last && last - kept.last < OFFERING.rest)
      yield `an offering ${last - kept.last} months after the last one`;
    kept.last = last;
    if (book?.favour && t.month() > book.favour.until)
      yield `the favour of ${book.favour.god as God} goes on`;
  },
};
