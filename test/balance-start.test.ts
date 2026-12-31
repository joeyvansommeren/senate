// Free play: who only follows the sign writer, who does not look at his coins, and who takes his time.
import { expect, test } from 'bun:test';
import { OFFERS } from '../src/data/freePlay';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { wall } from '../src/sim/story';
import { liveFree, usualIncome } from './players/freeYears';
import { firstFourYears } from './players/guideReadings';
import { Steward, TRADES } from './players/steward';

/** Months from the first day. */
const DECENT_BY = 36;
const CART_OF_GRAIN = 75;

for (const map of FREE_MAPS)
  OFFERS[map.key].forEach(({ tool }, offer) => {
    test(`${map.key}: who follows the sign writer and begins with "${tool}" has a Decent home in three years`, () => {
      const { decent, owes, late } = firstFourYears(map, offer);
      expect(decent).toBeGreaterThanOrEqual(12);
      expect(decent).toBeLessThanOrEqual(DECENT_BY);
      // He goes on with the next rank, so a cart of grain can still come in a poor week. That is all he owes.
      expect(owes).toBeLessThanOrEqual(CART_OF_GRAIN);
      expect(late).toBe(0);
    }, 20000);
  });

test('a town that sells nothing runs out of coins, and is warned six months before', () => {
  let inDebt = 0;
  for (const map of FREE_MAPS)
    for (const plan of ['fish', 'sheep'] as const) {
      // He builds until 600 coins are left, and then he only watches.
      const player = new Steward(map, TRADES[plan], {
        sells: false,
        takesOrders: false,
        reserve: 600,
        debt: 600,
        people: 600,
      });
      const { t } = player;
      let warned = Number.NaN;
      while (t.month() < 30 && t.state.money >= 0) {
        if (t.state.tick % player.ways.pause === 0) player.act();
        t.step();
        // Also what waits for its turn on the wall.
        const isSaid = [...wall(t), ...t.state.freePlay!.queue].some(({ key }) => key === 'coinsLast');
        if (isSaid && Number.isNaN(warned)) warned = t.state.tick / MONTH;
      }
      if (t.state.money >= 0) continue;
      inDebt++;
      expect(t.state.tick / MONTH - warned, `${map.key} ${plan}`).toBeGreaterThanOrEqual(6);
    }
  // It was three of the six with the old farms. The others live from their own land now.
  expect(inDebt).toBeGreaterThanOrEqual(2);
}, 40000);

test('who looks only twice a month at his town lives as well', () => {
  for (const [map, plan] of [
    [VALLEY, 'wheat'],
    [RIVER_MOUTH, 'fish'],
  ] as const) {
    const years = liveFree(new Steward(map, TRADES[plan], { people: 600, pause: 420 }), 10);
    expect(years.at(-1)!.people).toBeGreaterThanOrEqual(550);
    expect(usualIncome(years)).toBeGreaterThan(200);
  }
}, 40000);
