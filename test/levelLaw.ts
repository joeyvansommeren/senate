// What each level promises, in the form of the laws of the town.
import { CREDIT } from '../src/data/rules';
import { MONTH, SCHEDULE } from '../src/data/year';
import { levelRules } from '../src/sim/levelRules';
import type { Law } from './law';

export const LEVEL_PROMISE: Law = {
  name: 'level',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay?.levelRules,
  *wrong(t) {
    const { isSafe } = levelRules(t);
    const { ruined, seen } = t.state.freePlay!;
    const forgiven = t.state.coins?.forgiven;
    if (isSafe && ruined) yield 'a town on Calm is closed';
    if (!isSafe && forgiven?.some((coins) => coins !== 0)) yield 'somebody forgives a debt, and not on Calm';
    if (forgiven?.some((coins) => coins < 0)) yield 'a debt grows by what is forgiven';
    // The month was closed in this tick: nobody asks for more than the last credit.
    if (isSafe && t.state.tick % MONTH === SCHEDULE.taxes) {
      if (t.state.money < CREDIT - 1e-6) yield `the month closes at ${t.state.money} coins`;
      const notices = seen.filter((key) => key.startsWith('undo-credit-'));
      if (new Set(notices).size !== notices.length) yield 'the sign writer clears Undo twice in one year';
    }
  },
};
