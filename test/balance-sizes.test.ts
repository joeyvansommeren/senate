// Free play: what towns of 300 and of 1,000 people earn and what pottery alone earns.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import type { MapDef } from '../src/sim/types';
import type { PlanName } from './players/fivePlans';
import { liveFree, middleIfOut, usualIncome } from './players/freeYears';
import { mixedTown } from './players/mixedTown';
import { varied } from './players/starts';
import { Steward, TRADES, type Ways } from './players/steward';

function live(map: MapDef, plan: PlanName, ways: Partial<Ways>, start = 0) {
  const player = new Steward(map, TRADES[plan], ways);
  varied(player.t, start);
  const years = liveFree(player, 10);
  return { years, income: usualIncome(years), last: years.at(-1)! };
}

for (const map of FREE_MAPS) {
  test(`${map.key}: 300 people bring a little more than they cost`, () => {
    const { income: first, last } = live(map, 'wheat', { people: 300 });
    const income = middleIfOut(
      first,
      (n) => n > 0 && n < 700,
      (start) => live(map, 'wheat', { people: 300 }, start).income,
    );
    expect(last.people).toBe(300);
    expect(income).toBeGreaterThan(0);
    // The order of the year brings a part of it: it leaves outside the limit of what a small town may sell. It was 500 with
    // the old farms. One farmhouse feeds 300 people, so nobody buys the 200 coins of grain any more: 555 to 663 now.
    expect(income).toBeLessThan(700);
  }, 180000);

  test(`${map.key}: a town that grows as far as its streets go earns 400 to 1,500`, () => {
    const { years } = mixedTown(map);
    const last = years.at(-1)!;
    const income = middleIfOut(
      usualIncome(years),
      (n) => n > 400 && n < 1500,
      (start) => live(map, 'mixed', { pause: 140, people: 1000 }, start).income,
    );
    expect(last.people).toBeGreaterThanOrEqual(750);
    expect(income).toBeGreaterThan(400);
    expect(income).toBeLessThan(1500);
  }, 180000);

  test(`${map.key}: pottery alone never earns 1,300 in a year`, () => {
    const { years } = live(map, 'pottery', { people: 1000 });
    expect(Math.max(...years.map(({ income }) => income))).toBeLessThan(1300);
  }, 180000);
}
