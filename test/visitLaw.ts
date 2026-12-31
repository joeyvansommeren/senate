// What must always be true of the boatman, the wolf, the lamp and the buckets, in the form of the laws of the town.
import { STORY_EVERY } from '../src/data/story';
import { BARGE_MONTHS } from '../src/data/trade';
import { BOATMAN, WOLF } from '../src/data/visits';
import { today } from '../src/sim/calendar';
import { boatmanOf, lampMonth } from '../src/sim/harbour';
import type { Law } from './law';

export const VISITS: Law<{ barges: Set<number>; came: Record<string, number> }> = {
  name: 'visits',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay?.news,
  begin: (t) => ({
    // Who is on the water already set out before this law was asked.
    barges: new Set(t.state.walkers.filter(({ job }) => job === 'barge').map(({ id }) => id)),
    came: {},
  }),
  *wrong(t, { barges, came }) {
    const { news, visits } = t.state.freePlay!;
    const { boatman, wolf } = news!.events;
    if (!boatman && !wolf) return;
    if (!visits) yield 'somebody comes to a town that knows no visits';
    for (const [id, event] of Object.entries({ boatman, wolf })) {
      if (event?.state !== 'said' && event?.state !== 'over') continue;
      if (came[id] !== undefined && came[id] !== event.at) yield `the ${id} came twice`;
      came[id] = event.at;
    }
    // A barge sails in summer, and in the one November of the lamp.
    const { month } = today(t);
    const inSeason = month >= BARGE_MONTHS[0] && month <= BARGE_MONTHS[1];
    for (const w of t.state.walkers) {
      if (w.job !== 'barge' || barges.has(w.id)) continue;
      barges.add(w.id);
      if (!inSeason && (t.month() !== lampMonth(t) || month !== BOATMAN.lights))
        yield `a barge sets out in month ${month}`;
    }
    const harbour = boatmanOf(t);
    if (harbour && harbour.event.state === 'said' && t.month() === harbour.event.at && !inSeason)
      yield `the boatman is here in month ${month}`;
    // The water is there in time, and it ends this danger.
    const call = wolf?.tick;
    if (call !== undefined && t.state.tick >= call + WOLF.arrives + STORY_EVERY)
      yield 'a call for buckets is still unsettled after the time to arrive';
  },
};
