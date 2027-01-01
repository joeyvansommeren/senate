// What must always be true of the hands of a town, also with two crews at a great work. Their wages, to the last hour, are in balance.ts:
// see HANDS_BALANCE.
import { SCHEDULE } from '../src/data/year';
import { secondHands } from '../src/sim/manyHands';
import { countWorkers, filledJobs, planStaff } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { bandHands } from '../src/sim/war/book';
import { hasBuilders, lackingGoods } from '../src/sim/works';
import type { Law } from './law';

const isFor = (t: Town) => !!t.state.freePlay;

/** Nobody works at two places, and the second crew is made of people who have no other work. */
export const HANDS: Law<{ tick: number; workers: number }> = {
  name: 'hands',
  when: 'tick',
  isFor,
  begin: (t) => ({ tick: t.state.tick, workers: countWorkers(t) }),
  *wrong(t, kept) {
    const { tick } = t.state;
    const before = { ...kept };
    Object.assign(kept, { tick, workers: countWorkers(t) });
    const second = secondHands(t);
    for (const b of t.state.blds) {
      if (!b.work?.second) continue;
      const what = `the second crew of ${b.kind} ${b.id}`;
      if (!b.work.double) yield `nobody asked for ${what}`;
      if (!hasBuilders(b)) yield `${what} is there without the first one`;
      if (lackingGoods(b).length) yield `${what} came before the goods`;
    }
    // Only right after the tick on which all hands are shared out. After that a family may leave, or the player takes its home
    // back, and its people keep their work until the next share, 40 ticks later.
    if (before.tick !== tick - 1 || tick % SCHEDULE.shareEvery !== SCHEDULE.shareAt) return;
    // The homes come after the share in the same tick, so some of its people can be gone already.
    const workers = Math.max(before.workers, kept.workers);
    const filled = filledJobs(t);
    if (filled + second > workers) yield `${filled} and ${second} hands work, and the town has ${workers}`;
    const { hands } = t.state.freePlay!.pay;
    // A workshop that waits is not paid, and it can begin to wait in this very tick.
    // Who stands in a band is paid as at work, and is no worker of the town then.
    const busy = filled + second + bandHands(t);
    if (hands > busy) yield `${hands} hands are paid, and only ${busy} work`;
    if (hands < second) yield 'the second crew is not paid';
    if (!second) return;
    const plan = planStaff(t);
    for (const b of t.state.blds)
      if (plan.staffed.has(b.id) && !b.staffed)
        yield `${b.kind} ${b.id} lacks its people beside a second crew`;
  },
};
