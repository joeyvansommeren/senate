// The quick look at the next twelve months of free play must be honest: it is compared with what really happens.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { inTime } from '../src/sim/arrivals';
import { today } from '../src/sim/calendar';
import { foodUnits } from '../src/sim/goods';
import { monthlyBalance } from '../src/sim/money';
import { yearAhead } from '../src/sim/outlook';
import type { Town } from '../src/sim/town';
import { loadsWith } from '../src/sim/trade';
import { familyOf, put, run, runMonths, runTo, settlers, valley, village } from './small-valley';

// It counts coins to the last one, at prices and taxes that stand still.

function tradingVillage(quay = false) {
  const t = village('freePlay');
  if (quay) put(t, 'quay', 25, 27);
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 1 });
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 1 });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 12 });
  return t;
}

for (const quay of [false, true])
  test(`the balance is an honest average in free play too${quay ? ', with a barge' : ''}`, () => {
    const t = tradingVillage(quay);
    runMonths(t, 24);
    let promised = 0;
    const before = t.state.money;
    for (let i = 0; i < 12; i++) {
      promised += monthlyBalance(t);
      runMonths(t, 1);
    }
    const real = t.state.money - before;
    console.log(`free play: ${Math.round(promised / 12)} promised, ${Math.round(real / 12)} real, a month`);
    expect(Math.abs(promised - real) / 12).toBeLessThan(20);
  });

const soldOf = (t: Town) => t.state.freePlay!.trade.done.cortona.sold.pottery ?? 0;
test('the page says what still reaches the gate in this year', () => {
  const t = tradingVillage();
  runTo(t, 2);
  runMonths(t, 12);
  // So many loads Cortona takes in a year, with the prices of today.
  const limit = loadsWith(t, 'cortona', 'pottery', 'sell') * LOAD;
  const promise = inTime(t, 'cortona', 'pottery', limit);
  const byJune = inTime(t, 'cortona', 'pottery', limit, 6);
  expect(promise.inTime + promise.late).toBe(limit);
  expect(byJune.inTime).toBeLessThanOrEqual(promise.inTime);
  runTo(t, 6);
  expect(Math.abs(soldOf(t) - byJune.inTime)).toBeLessThanOrEqual(LOAD);
  runTo(t, 12);
  expect(Math.abs(soldOf(t) - promise.inTime)).toBeLessThanOrEqual(LOAD);
  // Nobody made plates for so many loads.
  expect(inTime(t, 'cortona', 'pottery', 40 * LOAD).late).toBeGreaterThan(30 * LOAD);
});

test('food that nobody can pay is not promised', () => {
  const t = valley('freePlay');
  settlers(t, 10, 2);
  familyOf(t).stock.grain = 2 * LOAD;
  const granary = put(t, 'granary', 25, 21);
  runMonths(t, 1);
  expect(granary.staffed).toBe(true);
  const missing = () => Math.round(yearAhead(t).missing.reduce((sum, units) => sum + units, 0));
  expect(missing()).toBeGreaterThan(100);
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 10 });
  t.state.money = 5000;
  expect(missing()).toBe(0);
  // The same order without coins brings nothing, and neither do more people than two loads a month feed.
  t.state.money = t.creditLimit;
  expect(missing()).toBeGreaterThan(100);
  t.state.money = 5000;
  expect(yearAhead(t, 80).missing.some((units) => units > 0)).toBe(true);
});

test('the food of a village with fields is known a year before', () => {
  const t = tradingVillage();
  runMonths(t, 24);
  // In the first ticks of March the fields are being sown again.
  run(t, 5);
  const { food } = yearAhead(t);
  const months = [today(t).month];
  let furthest = 0;
  for (let i = 0; i < 12; i++) {
    runMonths(t, 1);
    months.push(today(t).month);
    furthest = Math.max(furthest, Math.abs(foodUnits(t) - food[i]));
  }
  // Within three months of food for forty floors, also in the harvest.
  expect(furthest).toBeLessThan(120);
});
