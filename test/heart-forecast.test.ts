// What the town says about the months to come. Each test is a fault that a review found: docs/review/36.
import { expect, test } from 'bun:test';
import { RIVER_MOUTH } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { forecasting, isForecastNew, lastForecast } from '../src/sim/farms';
import { xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { answerLetter, letterNow } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { openingCard } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { openWares } from '../src/sim/wares';
import { settle } from './free-town';

/** Small steps of the look ahead, and no more than two years of them. */
function stepsOf(t: Town) {
  let steps = 0;
  for (const _ of forecasting(t)) if (++steps > (2 * 2 * 12 * MONTH) / 5) return Number.POSITIVE_INFINITY;
  return steps;
}

test('the harvest forecast goes on past a letter that waits for an answer, and the town itself does not change', () => {
  const { town: t } = buildScenario(scenarioOf('the-island-cart'));
  while (openingCard(t)) t.nextCard();
  const before = JSON.stringify(t.state);
  expect(stepsOf(t)).toBeLessThan(Number.POSITIVE_INFINITY);
  expect(JSON.stringify(t.state)).toBe(before);
  expect(lastForecast(t)!.help.grain).toBeGreaterThan(0);
  // The letter of May lies open. The clock of the town stands still, and the one of the copy does not.
  while (!letterNow(t)?.choices.length) {
    if (letterNow(t)) answerLetter(t);
    t.step();
  }
  expect(stepsOf(t)).toBeLessThan(Number.POSITIVE_INFINITY);
  expect(letterNow(t)).not.toBeNull();
  expect(isForecastNew(t)).toBe(true);
  // An answer can send grain away, so the old forecast is over.
  expect(answerLetter(t, letterNow(t)!.choices.at(-1)!.id)).toBe(true);
  expect(isForecastNew(t)).toBe(false);
  expect(stepsOf(t)).toBeLessThan(Number.POSITIVE_INFINITY);
});

test('the forecast spends the salt that keeps the fish, as the stores do', () => {
  for (const salt of [0, 1, 4, 100]) {
    const t = new Town(RIVER_MOUTH, 'freePlay');
    t.state.freePlay!.card = -1;
    t.state.money = 1e5;
    openWares(t, ['salt']);
    const [x, y] = xyOf(t, t.map.gate);
    const [granary, store] = (['granary', 'store'] as const).map((kind) => settle(t, kind, x, y)!);
    for (const b of [granary, store]) b.site = 0;
    t.rebuild();
    // The first of June: three months of heat lie ahead.
    while (today(t).month !== 6) t.step();
    granary.stock = { fish: 100 };
    store.stock = { salt };
    const family = t.state.blds.find((b) => b.kind === 'family')!;
    family.stock = {};
    granary.staffed = store.staffed = true;
    // What a month spoils is gone on the first day of the next one.
    while (t.state.tick % MONTH !== SCHEDULE.taxes) t.step();
    const said = yearAhead(t, 0, 3).food.slice(0, 3);
    const real: number[] = [];
    for (let month = 0; month < 3; month++) {
      for (let i = 0; i < MONTH; i++) {
        granary.staffed = store.staffed = true;
        t.step();
      }
      real.push(granary.stock.fish ?? 0);
    }
    // The stores count in whole units, so a month may differ by one.
    for (const [i, units] of real.entries())
      expect([salt, i, Math.abs(said[i] - units) <= i + 1]).toEqual([salt, i, true]);
  }
});
