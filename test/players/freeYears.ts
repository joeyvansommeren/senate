// Lets a player of free play live for some years, and writes down each year.
import { FREE_DEED_COUNTS } from '../../src/data/freePlay';
import { LOAD } from '../../src/data/goods';
import { WAGE } from '../../src/data/rules';
import { MONTH } from '../../src/data/year';
import { coinsOf } from '../../src/sim/coins';
import { countPeople, missingNeeds } from '../../src/sim/homes';
import { rankOf } from '../../src/sim/rank';
import { filledJobs } from '../../src/sim/staff';
import type { Town } from '../../src/sim/town';
import { isSentInTime, orderOfYear } from '../../src/sim/townOrder';
import type { CoinKind, Good } from '../../src/sim/types';
import type { Steward } from './steward';

const YEAR = 12;
export interface FreeYear {
  year: number;
  people: number;
  rank: number;
  /** People in Bare, Plain, Decent, Comfortable and Handsome homes. */
  byQuality: number[];
  /** Handsome houses too. */
  comfortableHomes: number;
  handsomeHomes: number;
  coins: number;
  lowest: number;
  flows: Partial<Record<CoinKind, number>>;
  /** What the year brought without building and great works. */
  income: number;
  /** In an average month. */
  workers: number;
  /** Units that were eaten. */
  meals: Partial<Record<Good, number>>;
  /** The deepest fall of the people under the most of the last 12 months: 0.1 is a tenth. */
  fall: number;
  /** What homes missed when they lost a quality, and how often. */
  downs: Record<string, number>;
  /** What a partner asked: "6 fish for cortona, done in 5 months". Empty if nobody asked. */
  asked: string;
  did: string[];
}

export function liveFree(player: Steward, years: number): FreeYear[] {
  const { t } = player;
  const list: FreeYear[] = [];
  const people: number[] = [];
  for (let year = 1; year <= years; year++) {
    const meals: FreeYear['meals'] = {};
    const did: string[] = [];
    const downs: FreeYear['downs'] = {};
    let answered = 0;
    let [lowest, workers, fall] = [t.state.money, 0, 0];
    for (let month = 0; month < YEAR; month++) {
      for (let i = 0; i < MONTH; i++) {
        if (t.state.tick % player.ways.pause === 0) {
          player.act();
          if (player.did) did.push(player.did);
        }
        t.step();
        for (const { what, id } of t.news) {
          const home = what === 'down' && t.bld(id);
          if (!home) continue;
          const why = home.live ? missingNeeds(t, home, home.q + 1).join('+') || 'food' : 'left';
          downs[why] = (downs[why] ?? 0) + 1;
        }
        t.news = [];
        const order = orderOfYear(t);
        // On the first morning of March the order of last year is still there.
        if (!answered && order?.state === 'done' && order.due >= (year - 1) * YEAR && t.state.tick % MONTH)
          answered = month + 1;
        lowest = Math.min(lowest, t.state.money);
      }
      workers += filledJobs(t) / YEAR;
      for (const home of t.state.blds)
        if (home.live && home.meals?.length) {
          const meal = home.meals.at(-1)!;
          meals[meal] = (meals[meal] ?? 0) + home.floors;
        }
      people.push(countPeople(t));
      fall = Math.max(fall, 1 - people.at(-1)! / Math.max(1, ...people.slice(-YEAR)));
    }
    const flows = Object.fromEntries(coinsOf(t)) as FreeYear['flows'];
    const homes = t.state.blds.filter((b) => b.live && b.kind === 'plot');
    const { building = 0, works = 0 } = flows;
    list.push({
      year,
      people: countPeople(t),
      rank: rankOf(t),
      byQuality: [0, 1, 2, 3, 4].map(
        (q) => 10 * homes.reduce((sum, b) => sum + (b.q === q ? b.floors : 0), 0),
      ),
      comfortableHomes: homes.filter((b) => b.q >= 3).length,
      handsomeHomes: homes.filter((b) => b.q >= 4).length,
      coins: Math.round(t.state.money),
      lowest: Math.round(lowest),
      flows,
      income: Math.round(Object.values(flows).reduce((sum, coins) => sum + coins, 0) - building - works),
      workers: Math.round(workers * WAGE),
      meals,
      fall,
      downs,
      asked: askedIn(t, year, answered),
      did,
    });
  }
  return list;
}

/** What a limit is asked of. One start can lean far to one side: with the rules of before 2027 the same mixed town in the valley
 * earned 357 to 917 coins a year from five starts. So who is outside a limit plays from four more starts, and the middle counts. */
export function middleIfOut(first: number, isIn: (n: number) => boolean, again: (start: number) => number) {
  if (isIn(first)) return first;
  const all = [first, ...[1, 2, 3, 4].map(again)].sort((a, b) => a - b);
  return all[2];
}
/** The order of this year, which began in March. */
function askedIn(t: Town, year: number, months: number) {
  const order = orderOfYear(t);
  if (!order || order.due < (year - 1) * YEAR) return '';
  const { units, sent, good, partner, state } = order;
  const isUnderWay = state !== 'done' && isSentInTime(t, order);
  const how = isUnderWay
    ? 'done, and the last barge is under way'
    : state === 'done'
      ? `done in ${months} months`
      : `${state}, ${sent / LOAD} sent`;
  return `${units / LOAD} ${good} for ${partner}, ${how}`;
}

/** What an average year brings, once the town is as large as he wants it. */
export function usualIncome(list: FreeYear[]) {
  const last = list.slice(-3);
  return last.reduce((sum, { income }) => sum + income, 0) / last.length;
}
/** The first year with a street of Comfortable homes. */
export const comfortableIn = (list: FreeYear[]) =>
  list.find(({ comfortableHomes }) => comfortableHomes >= FREE_DEED_COUNTS.homes)?.year;
/** The deepest fall of the people from this year on. */
export const deepestFall = (list: FreeYear[], from: number) =>
  Math.max(...list.filter(({ year }) => year >= from).map(({ fall }) => fall));

export function yearTable(list: FreeYear[]) {
  const n = (value = 0, width = 6) => String(Math.round(value)).padStart(width);
  return [
    ' yr people rank  bare/plain/decent/comf  coins lowest   tax  sales  wages upkeep  bought income   works build hands fall  meals | what a partner asked',
    ...list.map((y) =>
      [
        n(y.year, 3),
        n(y.people),
        n(y.rank, 4),
        y.byQuality.join('/').padStart(23),
        n(y.coins),
        n(y.lowest),
        n(y.flows.taxes, 5),
        n(y.flows.sold),
        n(y.flows.wages),
        n(y.flows.upkeep),
        n(y.flows.bought, 7),
        n(y.income),
        n(y.flows.works, 7),
        n(y.flows.building, 5),
        n(y.workers, 5),
        n(100 * y.fall, 3).concat('%'),
        ` ${Object.entries(y.meals)
          .map(([good, units]) => `${good} ${units}`)
          .join(', ')}`,
        y.asked && `| ${y.asked}`,
        Object.entries(y.downs)
          .map(([why, times]) => `[${times} ${why}]`)
          .join(' '),
      ].join(' '),
    ),
  ].join('\n');
}
