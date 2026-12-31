// Five sensible players on one map, ten years each. All maps must pass nearly the same limits.
import { expect, test } from 'bun:test';
import { RANKS } from '../../src/data/rank';
import type { MapDef } from '../../src/sim/types';
import { comfortableIn, deepestFall, type FreeYear, liveFree, middleIfOut, usualIncome } from './freeYears';
import { varied } from './starts';
import { Steward, TRADES } from './steward';

export type PlanName = keyof typeof TRADES;

/** Ticks between two steps of the same player, a little sooner and a little later than the usual 140. */
const PACES = [138, 142];

/** "best" is the plan that this map rewards most, and "late" how many orders of the year may come late in ten years.
 * "lateOf" is the same for one plan alone. "uneven" are plans whose homes come and go more than others: for these the middle of three paces counts.
 * "isUnfair" is a known fault: another plan is clearly better. Its test turns red when somebody repairs that. */
export function testFivePlans(
  map: MapDef,
  best: PlanName,
  {
    late: usualLate = 0,
    lateOf = {} as Partial<Record<PlanName, number>>,
    isUnfair = false,
    uneven = [] as PlanName[],
  } = {},
) {
  const towns = {} as Record<PlanName, FreeYear[]>;
  for (const plan of Object.keys(TRADES) as PlanName[])
    test(`${map.key}, ${TRADES[plan].name}: 600 people live ten years, and earn 150 to 1,250 coins a year`, () => {
      const late = lateOf[plan] ?? usualLate;
      const player = new Steward(map, TRADES[plan], { people: 600 });
      const years = liveFree(player, 10);
      towns[plan] = years;
      expect(player.t.state.freePlay!.ruined).toBe(false);
      expect(years.at(-1)!.people).toBeGreaterThanOrEqual(550);
      expect(years.at(-1)!.coins).toBeGreaterThan(0);
      const from = (start: number) => {
        const other = new Steward(map, TRADES[plan], { people: 600 });
        varied(other.t, start);
        return liveFree(other, 10);
      };
      const income = middleIfOut(
        usualIncome(years),
        (n) => n > 150 && n < 1250,
        (start) => usualIncome(from(start)),
      );
      expect(income).toBeGreaterThan(150);
      // It was 1,100 with the old farms. A farmhouse with two or three crops feeds more people with the same hands, so a
      // town buys about 150 coins less food a year. The best ones earn 1,090 to 1,220 now.
      expect(income).toBeLessThan(1250);
      // A town that grows may outrun its meals for one season. Later it is supplied, and nobody leaves.
      const others = uneven.includes(plan) ? PACES : [];
      const paces = [
        years,
        ...others.map((pause) => liveFree(new Steward(map, TRADES[plan], { people: 600, pause }), 10)),
      ];
      const usualFall = (from: number) =>
        paces.map((one) => deepestFall(one, from)).sort((a, b) => a - b)[others.length / 2];
      expect(usualFall(3)).toBeLessThanOrEqual(0.15);
      expect(usualFall(7)).toBeLessThanOrEqual(0.1);
      // He takes each order of the year and builds nothing for it, and each of them was possible.
      const asked = years.map((one) => one.asked).filter(Boolean);
      // Who has nothing to spare hears no question in that year. At other paces the wheat town hears 4 to 9 of them.
      expect(asked.length).toBeGreaterThanOrEqual(4);
      const lateIn = (some: FreeYear[]) =>
        some.filter((one) => one.asked && !one.asked.includes('done')).length;
      const missed = middleIfOut(
        lateIn(years),
        (n) => n <= late,
        (start) => lateIn(from(start)),
      );
      expect(missed, asked.join('; ')).toBeLessThanOrEqual(late);
      // And none was a matter of weeks. Only who has the last rank already may hear a small wish.
      const climbing = years.filter(({ rank }) => rank < RANKS.length).map((one) => one.asked);
      // One in ten years: the look ahead is right to about a month.
      const quick = climbing.filter((one) => /done in [0-2] months/.test(one));
      expect(quick.length, quick.join('; ')).toBeLessThanOrEqual(1);
    }, 60000);

  // One building a month sooner turns the first two plans round: at the river mouth six paces of the same mixed player end
  // with 900 to 4,900 coins, and in the middle he is level with the fisher.
  const testFair = isUnfair ? test.failing : test;
  testFair(`${map.key}: no plan is clearly better than ${TRADES[best].name}`, () => {
    const coins = (plan: PlanName) => towns[plan].at(-1)!.coins;
    const all = Object.keys(towns) as PlanName[];
    const most = Math.max(...all.map(coins));
    expect(coins(best), all.map((plan) => `${plan} ${coins(plan)}`).join(', ')).toBeGreaterThan(0.8 * most);
  });
  test(`${map.key}: a street of Comfortable homes is there in year 4 to 7 at the earliest`, () => {
    const first = Math.min(...Object.values(towns).map((years) => comfortableIn(years) ?? 99));
    // The bay with farmhouses has it in year 4: beans and pork are on the table sooner.
    expect(first).toBeGreaterThanOrEqual(4);
    expect(first).toBeLessThanOrEqual(7);
  });
}
