// What the great works pay and take on fixed days of the year. The town pays from this list, and the look ahead reads it: so a work whose
// day is not here pays nothing, and a test asks that no finished work moves a coin in any other way.
import { RACES } from '../data/circus';
import { GAMES, type Great, TOMB } from '../data/greatWorks';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { bidsSaved } from './forum';
import { dayOf, guestOf } from './games';
import { doorsOf } from './ground';
import { priceOfRaces } from './races';
import { giftOfTomb, heirOfTomb } from './tomb';
import type { Town } from './town';
import type { Bld } from './types';

interface Day {
  month: number;
  /** The tick of that month. */
  tick: number;
  /** As it would be if the day were now. Below zero: the town pays. */
  coins: (t: Town, b: Bld) => number;
}
const DAYS: Partial<Record<Great, Day>> = {
  circus: {
    month: RACES.month,
    tick: RACES.start,
    coins: (t, b) => (b.work!.done && !b.races?.off && doorsOf(t, b).length ? -priceOfRaces(b) : 0),
  },
  amphitheatre: {
    month: GAMES.month,
    tick: GAMES.start,
    coins: (t, b) => (b.work!.done && guestOf(t, b) && doorsOf(t, b).length ? -dayOf(b).coins : 0),
  },
  roundTomb: {
    month: TOMB.month,
    tick: TOMB.start,
    coins: (t, b) => {
      const house = heirOfTomb(t, b);
      return house ? giftOfTomb(house) : 0;
    },
  },
  // When the books of the year close, with the taxes.
  forum: { month: 1, tick: SCHEDULE.taxes, coins: (t, b) => bidsSaved(t, b) },
};
const KINDS = Object.keys(DAYS) as Great[];

/** The coins of this day, in the chest and in the book. Undefined if the town cannot pay them. */
export function payDay(t: Town, b: Bld): number | undefined {
  const coins = DAYS[b.kind as Great]!.coins(t, b);
  if (coins < 0 && t.state.money + coins < t.creditLimit) return undefined;
  t.state.money += coins;
  note(t, coins > 0 ? 'rewards' : 'works', coins);
  return coins;
}
export interface Payment {
  kind: Great;
  /** The tick since the start. */
  at: number;
  coins: number;
}
/** What comes and goes on those days in the next months, as things are now. What a day brings in the shops nobody knows before. */
export function paymentsAhead(t: Town, count: number): Payment[] {
  const now = t.state.tick;
  const first = t.month() - (today(t).month - 1);
  return t.listOf('works with a day', KINDS).flatMap((b): Payment[] => {
    const { month, tick, coins } = DAYS[b.kind as Great]!;
    const due = coins(t, b);
    if (!due) return [];
    return [0, 1, 2].flatMap((year) => {
      const at = (first + year * 12 + month - 1) * MONTH + tick;
      // The step of this very tick is over.
      return at > now && at <= now + count * MONTH ? [{ kind: b.kind as Great, at, coins: due }] : [];
    });
  });
}
