// What the great works, the pensions and the herds pay and take on fixed days of the year. The town pays from this list, and the look ahead reads it: so a work whose
// day is not here pays nothing, and a test asks that no finished work moves a coin in any other way.
import { RACES } from '../data/circus';
import { GAMES, type Great, TOMB } from '../data/greatWorks';
import { PENSION, QUARREL } from '../data/war/rules';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { bidsSaved } from './forum';
import { dayOf, guestOf, hasDay } from './games';
import { doorsOf } from './ground';
import { hasRaces, priceOfRaces, raceStalls } from './races';
import { giftOfTomb, heirOfTomb } from './tomb';
import type { Town } from './town';
import type { Bld } from './types';
import { warOf } from './war/book';
import { pensionsIn } from './war/pension';

interface Day {
  month: number;
  /** The tick of that month. */
  tick: number;
  /** As it would be if the day were now. Below zero: the town pays. */
  coins: (t: Town, b: Bld) => number;
}
const gamesDay: Day = {
  month: GAMES.month,
  tick: GAMES.start,
  coins: (t, b) =>
    hasDay(b) && guestOf(t, b) && doorsOf(t, b).length ? dayOf(b).stalls - dayOf(b).coins : 0,
};
const racesDay: Day = {
  month: RACES.month,
  tick: RACES.start,
  coins: (t, b) =>
    hasRaces(b) && !b.races?.off && doorsOf(t, b).length ? raceStalls(b) - priceOfRaces(b) : 0,
};
const DAYS: Partial<Record<Great, Day>> = {
  circus: racesDay,
  greatCircus: racesDay,
  amphitheatre: gamesDay,
  // It costs more, and who sells below its arches pays for his place.
  colosseum: gamesDay,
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
/** What belongs to no building. They end by themselves, so each asks for its month. The toll at the bridge has no day: it goes with each sale. */
const WAR_DAYS = {
  pensions: {
    month: 1,
    tick: SCHEDULE.taxes,
    coins: (t: Town, month: number) => -PENSION.coins * pensionsIn(t, month),
  },
  herds: {
    month: QUARREL.herds.month,
    tick: SCHEDULE.taxes,
    coins: (t: Town, month: number) => ((warOf(t)?.herds ?? 0) > month ? QUARREL.herds.coins : 0),
  },
};
type WarDay = keyof typeof WAR_DAYS;
/** They are paid in debt too: it was promised. */
export function payWarDay(t: Town, kind: WarDay) {
  const coins = WAR_DAYS[kind].coins(t, t.month());
  if (!coins) return;
  t.state.money += coins;
  note(t, 'raids', coins);
}

/** Without the coins for it there is no such day, and it costs nothing. */
export const isAffordable = (t: Town, coins: number, money = t.state.money) =>
  coins >= 0 || money + coins >= t.creditLimit;
/** The coins of this day, in the chest and in the book. Undefined if the town cannot pay them. */
export function payDay(t: Town, b: Bld): number | undefined {
  const coins = DAYS[b.kind as Great]!.coins(t, b);
  if (!isAffordable(t, coins)) return undefined;
  t.state.money += coins;
  note(t, coins > 0 ? 'rewards' : 'works', coins);
  return coins;
}
export interface Payment {
  kind: Great | WarDay;
  /** The tick since the start. */
  at: number;
  coins: number;
  /** It was promised, so the town pays it in debt too. */
  isOwed?: true;
}
/** What comes and goes on those days in the next months, as things are now. What a day brings in the shops nobody knows before. */
export function paymentsAhead(t: Town, count: number): Payment[] {
  const now = t.state.tick;
  const first = t.month() - (today(t).month - 1);
  // The step of this very tick is over.
  const isAhead = (at: number) => at > now && at <= now + count * MONTH;
  const war = warOf(t)
    ? (Object.keys(WAR_DAYS) as WarDay[]).flatMap((kind) =>
        [0, 1, 2].flatMap((year): Payment[] => {
          const { month, tick, coins } = WAR_DAYS[kind];
          const due = first + year * 12 + month - 1;
          const at = due * MONTH + tick;
          const some = isAhead(at) ? coins(t, due) : 0;
          return some ? [{ kind, at, coins: some, isOwed: true }] : [];
        }),
      )
    : [];
  const works = t.listOf('works with a day', KINDS).flatMap((b): Payment[] => {
    const { month, tick, coins } = DAYS[b.kind as Great]!;
    const due = coins(t, b);
    if (!due) return [];
    return [0, 1, 2].flatMap((year) => {
      const at = (first + year * 12 + month - 1) * MONTH + tick;
      return isAhead(at) ? [{ kind: b.kind as Great, at, coins: due }] : [];
    });
  });
  return [...works, ...war];
}
