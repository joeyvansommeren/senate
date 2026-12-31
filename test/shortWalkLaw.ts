import { RETURN, RIVER_LOADS, SHORT_WALK } from '../src/data/episodes/four';
import { LOAD } from '../src/data/goods';
import { SETTLE_MONTHS } from '../src/data/homes';
import { doorsOf, dryPlaces, stepsAround } from '../src/sim/ground';
import { bookOf, scenarioGoals } from '../src/sim/scenario';
import type { Law } from './law';

export const SHORT_WALKS: Law = {
  name: 'one short walk per settled home and one river cart per March',
  when: 'step',
  isFor: (t) => bookOf(t)?.id === RETURN,
  *wrong(t) {
    const { river, state } = bookOf(t)!;
    if (river) {
      const years = Math.floor(t.month() / 12) + Number(t.month() % 12 >= 2);
      if (t.state.tick && !t.state.freePlay!.ruined && river.years !== years)
        yield `${river.years} carts in ${years} years`;
      for (const good of ['fish', 'pottery'] as const) {
        const sent = RIVER_LOADS[river.gate][good] * LOAD * river.years;
        if (!(river[good] >= 0 && river[good] <= sent))
          yield `${river[good]} of ${good} waiting, but the yard sent ${sent}`;
      }
    }
    // A won count stays as it was, even if a fountain is later taken down.
    if (state !== 'open') return;
    const dry = dryPlaces(t);
    const taps = t.state.blds.filter((b) => b.kind === 'fountain' && !b.site && !b.paused && !dry.has(b.id));
    // Walk from each home separately. Two fountains across the street are still one short walk.
    let count = 0;
    for (const home of t.state.blds) {
      if (home.kind !== 'plot' || !home.live || home.q < 1 || home.calm < SETTLE_MONTHS) continue;
      const street = stepsAround(t, doorsOf(t, home), SHORT_WALK);
      if (taps.some((tap) => doorsOf(t, tap).some((tile) => street.has(tile)))) count++;
    }
    for (const goal of scenarioGoals(t))
      if (['walk', 'near'].includes(goal.id) && goal.now !== Math.min(goal.of, count))
        yield `${goal.id} says ${goal.now} but ${count} homes have a short walk`;
  },
};
