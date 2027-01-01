import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FOOD_KEPT_MONTHS, PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { countFloors } from '../src/sim/homes';
import { monthsAhead, yearAhead } from '../src/sim/outlook';
import { stepWalkers } from '../src/sim/people';
import { comingTo, goingFrom } from '../src/sim/promises';
import { stepQuay } from '../src/sim/quay';
import { loadsWith, priceOf } from '../src/sim/trade';
import { BANK, coast, MAIN, ready } from './small-coast';
import { run } from './small-valley';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

test(
  'thanks for a delivery raise the forecast for one year only',
  inOldMoney(() => {
    const t = coast();
    for (const x of [9, 13, 17]) ready(t, 'store', x, MAIN - 3).stock.pottery = 6 * LOAD;
    const free = t.state.freePlay!;
    t.state.tick = 21 * MONTH;
    free.trade.year = today(t).year;
    free.order = {
      partner: 'pisae',
      good: 'pottery',
      state: 'done',
      sent: LOAD,
      units: LOAD,
      due: t.month(),
    };
    expect(t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
    const { trips } = yearAhead(t, 0, 23);
    for (const year of [1, 2]) {
      const sales = trips.filter(({ after }) => Math.ceil(after / 12) === year);
      expect(sales.reduce((n, one) => n + one.units, 0)).toBe(
        loadsWith(t, 'pisae', 'pottery', 'sell', today(t).year + year) * LOAD,
      );
    }
  }),
);

for (const loaded of [false, true])
  test(`pork ${loaded ? 'loaded by' : 'promised to'} a trader leaves the food forecast`, () => {
    const t = coast();
    t.bld(1)!.stock.grain = 0;
    const granary = ready(t, 'granary', 9, MAIN - 3);
    const keep = countFloors(t) * FOOD_KEPT_MONTHS;
    granary.stock.pork = keep + 2 * LOAD;
    expect(t.setTrade('cortona', 'pork', { kind: 'sell', loads: 0 })).toBe('');
    run(t, PARTNER_DEFS.cortona.comes);
    expect(goingFrom(t, granary.id, 'pork')).toBe(2 * LOAD);
    if (loaded) {
      run(t, 180);
      expect(t.state.walkers.find((w) => w.trip)?.trip?.load.pork).toBe(2 * LOAD);
    }
    expect(yearAhead(t, 0, 1).food[0]).toBe(keep);
  });

test('one local cart to the quay does not give the town extra beans', () => {
  const t = coast();
  const granary = ready(t, 'granary', 9, MAIN - 3);
  const quay = ready(t, 'quay', 21, BANK);
  granary.stock.beans = 2 * LOAD;
  expect(t.setTrade('pisae', 'beans', { kind: 'sell', loads: 0 })).toBe('');
  stepQuay(t, quay);
  expect(comingTo(t, quay.id, 'beans')).toBeGreaterThan(0);
  expect(t.setTrade('pisae', 'beans', { kind: 'none', loads: 0 })).toBe('');
  t.bld(1)!.stock.grain = 0;
  expect(yearAhead(t, 0, 1).food[0]).toBe(2 * LOAD);
  for (let i = 0; i < 300 && granary.stock.beans; i++) stepWalkers(t);
  expect(granary.stock.beans).toBe(0);
  expect(comingTo(t, quay.id, 'beans')).toBe(2 * LOAD);
  expect(yearAhead(t, 0, 1).food[0]).toBe(2 * LOAD);
});

/** Pause the order once the trader is on the map. Only this delivery can affect the count. */
function onTheRoad(boat: boolean) {
  const t = coast();
  t.bld(1)!.stock.grain = 0;
  const granary = ready(t, 'granary', 9, MAIN - 3);
  const place = boat ? ready(t, 'quay', 21, BANK) : granary;
  const partner = boat ? 'pisae' : 'cortona';
  const good: 'grain' | 'beans' = boat ? 'grain' : 'beans';
  expect(t.setTrade(partner, good, { kind: 'buy', loads: 2 })).toBe('');
  run(t, PARTNER_DEFS[partner].comes);
  expect(comingTo(t, place.id, good)).toBe(2 * LOAD);
  expect(t.setTrade(partner, good, { kind: 'none', loads: 0 })).toBe('');
  const unload = () => {
    for (let i = 0; i < MONTH && comingTo(t, place.id, good); i++) t.step();
    expect(comingTo(t, place.id, good)).toBe(0);
    return place.stock[good] ?? 0;
  };
  return { t, good, unload };
}

for (const boat of [false, true]) {
  const by = boat ? 'barge' : 'cart';
  test(`homes wait for food on a ${by} until the town owns it`, () => {
    const { t, unload } = onTheRoad(boat);
    expect(yearAhead(t, 0, 1).food[0]).toBeGreaterThan(LOAD);
    expect(monthsAhead(t, 1, 1)).toBe(0);
    expect(unload()).toBe(2 * LOAD);
    expect(monthsAhead(t, 1, 1)).toBe(1);
  });
  for (const loads of [0, 1])
    test(
      `a ${by} brings two loads but the town can pay for ${loads}`,
      inOldMoney(() => {
        const { t, good, unload } = onTheRoad(boat);
        const coins = loads * priceOf(t, good, 'buy');
        t.state.money = t.creditLimit + coins;
        const forecast = yearAhead(t, 0, 1);
        expect(forecast.coins).toBe(0 - coins);
        // The forecast allows for a fraction of a unit of grain spoiling this month.
        expect(Math.round(forecast.food[0])).toBe(loads * LOAD);
        expect(unload()).toBe(loads * LOAD);
        expect(t.state.money).toBe(t.creditLimit);
      }),
    );
}

test(
  'a purchase on the road brings the food and takes the coins once',
  inOldMoney(() => {
    const { t } = onTheRoad(false);
    const { food, coins } = yearAhead(t, 0, 1);
    expect([food[0], coins]).toEqual([2 * LOAD, -2 * priceOf(t, 'beans', 'buy')]);
  }),
);

test(
  'two stops of one cart cannot spend the same coins twice',
  inOldMoney(() => {
    const t = coast();
    const granary = ready(t, 'granary', 9, MAIN - 3);
    const store = ready(t, 'store', 13, MAIN - 3);
    const goods = ['beans', 'wood'] as const;
    for (const good of goods) expect(t.setTrade('cortona', good, { kind: 'buy', loads: 1 })).toBe('');
    run(t, PARTNER_DEFS.cortona.comes);
    expect(comingTo(t, granary.id, 'beans')).toBe(LOAD);
    expect(comingTo(t, store.id, 'wood')).toBe(LOAD);
    for (const good of goods) expect(t.setTrade('cortona', good, { kind: 'none', loads: 0 })).toBe('');
    const budget = Math.min(...goods.map((good) => priceOf(t, good, 'buy')));
    t.state.money = t.creditLimit + budget;
    const forecast = yearAhead(t, 0, 1);
    run(t, 300);
    expect(t.state.money).toBe(t.creditLimit);
    expect(forecast.coins).toBe(-budget);
  }),
);

for (const old of [true, false])
  test(`a quay does not give a pig hut a new granary in a ${old ? 'legacy' : 'new'} town`, () => {
    const t = coast();
    if (old) delete t.state.freePlay!.visits;
    t.bld(1)!.stock.grain = 0;
    ready(t, 'pigs', 10, 18);
    const granary = ready(t, 'granary', 15, MAIN - 3);
    granary.stock.pork = 3 * LOAD;
    const without = yearAhead(t, 0, 12).food;
    ready(t, 'quay', 21, BANK);
    expect(yearAhead(t, 0, 12).food).toEqual(without);
  });
