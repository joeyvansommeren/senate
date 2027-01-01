// A wanted year runs from March through February. The player must answer at least one request.
// Count a delivered order, or a matching command followed by progress in the same year:
// an open rank number rises, a Decent home gains a service the rank needs, a home gets its
// one missing need, three foods become four, or a shortage at a home, shop or town clears.
// At least one such improvement must cost coins, or one useful purchase must still be possible.
// Count a new import at one load's price. Routine carts, waiting and notices earn no credit.
// Income is the change in coins before building, works and refunds, over all twelve months.
// Over twice that income (at least zero) in February needs a remaining affordable remedy:
// a reachable service or store, a plot with a year's food, beans for the next rank, or one more wish of the council,
// if its work of this year is done and it has a wish that the town can pay ("Ask for another wish").
// A work of the council counts as an answer when it stands there, and as a purchase when it is paid.
// A year that fails any of these tests is dead, even if the player clicked something.
import { expect, test } from 'bun:test';
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { wantedTowns } from './players/wanted';

// Good years in starts 0 to 8 on 29 December 2026, with the rules of f7a6fad1.
// Years 1 to 6, out of 66 each: 65, 65, 66, 64, 63, 64, 64, 62, 64.
// Years 7 to 10, out of 44 each: 29, 29, 35, 24, 17, 25, 31, 25, 26.
// The first three starts gave an unusually good picture. Across all nine, 155 of 396 late years were dead.
//
// The test plays the three starts in the middle, 3, 5 and 8: 192 of 198 and 75 of 132. Six starts say no more and take five minutes of
// each full check. Keep all eleven towns of a start together. For each row, sum every ordered choice of three entries with
// replacement (9 ** 3 totals). The 2.5th percentiles are 188 of 198 and 63 of 132. These fixed floors guard against a drop
// beyond the observed spread. They are not targets or odds for a new town.
const STARTS = [3, 5, 8];
const LIMITS = [
  { from: 1, to: 6, minimum: 188 },
  { from: 7, to: 10, minimum: 63 },
];

test(
  'wanted years on Steady across three starts, before and after year six',
  async () => {
    const good = LIMITS.map((): number[] => []);
    for (const start of STARTS) {
      // The ten towns of the original two maps, and the one that the lake is made for. bun tools/wanted.ts plays every map.
      const towns = await wantedTowns(
        10,
        (map, plan) => map === VALLEY || map === RIVER_MOUTH || (map === COMUM && plan === 'mixed'),
        start,
      );
      expect(towns).toHaveLength(11);
      const years = towns.flatMap(({ years }) => years);
      expect(years).toHaveLength(110);
      for (const [i, { from, to }] of LIMITS.entries())
        good[i].push(years.filter(({ year, dead }) => year >= from && year <= to && !dead.length).length);
    }
    console.info(
      `Good years from each start: ${JSON.stringify(good)}. See bun tools/wanted.ts for the town ledgers.`,
    );
    for (const [i, { from, to, minimum }] of LIMITS.entries()) {
      const total = good[i].reduce((sum, years) => sum + years, 0);
      expect(total, `wanted years from ${from} to ${to}`).toBeGreaterThanOrEqual(minimum);
    }
    // Three threads play the towns, and the limit counts the work of all three.
  },
  3 * 300_000,
);
