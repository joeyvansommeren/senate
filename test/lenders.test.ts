// Loans: every coin that comes in goes out again to the coin, a lender who is not paid helps himself, and an idle chest works in
// another town.
import { expect, test } from 'bun:test';
import { LENDS, LOANS } from '../src/data/lenders';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal, note } from '../src/sim/coins';
import {
  borrow,
  canBorrow,
  canLend,
  lend,
  loanPlan,
  loansAhead,
  loansOf,
  mostToBorrow,
  payAll,
  stepLoans,
} from '../src/sim/lenders';
import { chestOf } from '../src/sim/money';
import { needLoads } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { loadsWith } from '../src/sim/trade';
import { during } from './switches';

/** A town of 400 people with taxes in its book. Its homes pay nothing while the test counts the coins of the loan. */
function town(taxes = 2400) {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.state.freePlay!.card = -1;
  t.state.money = 3000;
  t.pave(Array.from({ length: 12 }, (_, i) => VALLEY.gate + dir * i));
  const tile = VALLEY.gate + dir * 4 + VALLEY.size + (dir < 0 ? -1 : 0);
  const home = t.place('plot', tile % VALLEY.size, Math.floor(tile / VALLEY.size))!;
  Object.assign(home, { site: 0, live: true, floors: 40, q: 0 });
  note(t, 'taxes', taxes);
  t.clearUndo();
  return t;
}
/** Only the first of each month, with nothing else in the town. */
function months(t: Town, count: number, each?: () => void) {
  for (let i = 0; i < count; i++) {
    t.state.tick = (t.month() + 1) * MONTH + 1;
    t.state.freePlay!.trade.year = today(t).year;
    stepLoans(t);
    each?.();
  }
}

test('a loan is at most half of the taxes, one at a time, and costs what the page says', () => {
  const t = town();
  expect(mostToBorrow(t)).toBe(1200);
  expect(mostToBorrow(town(100_000))).toBe(LOANS.most);
  expect(borrow(t, 1400)).toBe(false);
  expect(borrow(t, 300)).toBe(false);
  const before = t.state.money;
  const { part, all } = loanPlan(1000);
  expect(all - 1000).toBeWithin(120, 140);
  expect(borrow(t, 1000)).toBe(true);
  expect(t.state.money).toBe(before + 1000);
  // Not twice, and so nobody passes the limit of the credit twice.
  expect(canBorrow(t)).toBe(false);
  expect(borrow(t, 200)).toBe(false);
  const ahead = loansAhead(t, 30);
  const paid: number[] = [];
  let last = t.state.money;
  months(t, 30, () => {
    paid.push(t.state.money - last);
    last = t.state.money;
  });
  expect(paid).toEqual(ahead);
  expect(paid[0]).toBe(-part);
  expect(paid.filter(Boolean)).toHaveLength(LOANS.parts);
  expect(t.state.money).toBe(before - (all - 1000));
  expect(loansOf(t)!.owe).toBeUndefined();
  // An eighth more. The interest is in whole coins, so a small loan costs a little more.
  for (const coins of [200, 400, 600, 2000]) expect(loanPlan(coins).all / coins).toBeWithin(1.12, 1.145);
});

test('every coin of a loan has its line in the book, and Undo takes it back in the same month', () => {
  const t = town();
  const before = t.state.money;
  borrow(t, 600);
  t.undo();
  expect(t.state.money).toBe(before);
  expect(coinTotal(t, 'debt')).toBe(0);
  borrow(t, 600);
  months(t, 5);
  t.undo();
  expect(loansOf(t)!.owe).toBeDefined();
  expect(before + coinTotal(t, 'debt') + coinTotal(t, 'interest')).toBe(t.state.money);
  const { left } = loansOf(t)!.owe!;
  expect(payAll(t)).toBe(true);
  expect(before + coinTotal(t, 'debt') + coinTotal(t, 'interest')).toBe(t.state.money);
  expect(coinTotal(t, 'debt')).toBe(0);
  expect(left).toBeLessThan(600);
  expect(canBorrow(t)).toBe(true);
});

test('after two parts that did not come the lender takes a quarter of the taxes until he has it all', () => {
  const t = town();
  borrow(t, 400);
  t.state.money = t.creditLimit;
  months(t, 1);
  expect(loansOf(t)!.owe).toMatchObject({ left: 404, missed: 1 });
  expect(t.state.money).toBe(t.creditLimit);
  months(t, 1);
  expect(loansOf(t)!.owe).toMatchObject({ missed: 2, holds: true });
  const [home] = t.state.blds.filter((b) => b.kind === 'plot');
  home.q = 3;
  // 40 floors of 40 coins a year: 133 a month, and a quarter of that.
  months(t, 1);
  expect(t.state.money).toBe(t.creditLimit - 33);
  let i = 0;
  while (loansOf(t)!.owe && i++ < 40) months(t, 1);
  expect(i).toBeLessThan(20);
  expect(canBorrow(t)).toBe(false);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  t.state.tick += LOANS.again * MONTH;
  expect(canBorrow(t)).toBe(true);
});

test('who has our coins pays each January, buys more, and gives all of it back', () => {
  const t = town();
  expect(canLend(t)).toBe(false);
  t.state.freePlay!.rank = LENDS.rank;
  t.state.money = chestOf(t) + 999;
  expect(lend(t, 'cortona', 1000)).toBe(false);
  t.state.money = chestOf(t) + 1000;
  const before = t.state.money;
  const need = needLoads(t, 'cortona', 'pottery', 'sell');
  const loads = loadsWith(t, 'cortona', 'pottery', 'sell');
  expect(lend(t, 'cortona', 1000)).toBe(true);
  expect(lend(t, 'pisae', 500)).toBe(false);
  expect(needLoads(t, 'cortona', 'pottery', 'sell')).toBe(need * LENDS.needs);
  expect(loadsWith(t, 'cortona', 'pottery', 'sell')).toBeGreaterThan(loads);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  months(t, LENDS.months - 1);
  expect(t.state.money).toBe(before - 1000 + 180);
  months(t, 1);
  expect(t.state.money).toBe(before + 180);
  expect(loansOf(t)!.lent).toBeUndefined();
  // After a wet harvest they ask for a year more, once.
  lend(t, 'cortona', 1000);
  const { due } = loansOf(t)!.lent!;
  months(t, LENDS.months - 1);
  t.state.freePlay!.news!.events.wetHarvest = {
    cycle: 0,
    state: 'over',
    at: t.month() - 3,
    until: t.month(),
    partner: 'cortona',
    good: 'grain',
  };
  months(t, 1);
  expect(loansOf(t)!.lent!.due).toBe(due + LENDS.late);
  months(t, LENDS.late);
  expect(loansOf(t)!.lent).toBeUndefined();
});

test('a false loan is dropped with the book, and a town from before knows no lender', () => {
  const t = town();
  borrow(t, 400);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.loans.owe.left = -5;
  const opened = loadTown(JSON.stringify(save)).town!;
  expect(loansOf(opened)).toBeUndefined();
  expect(borrow(opened, 200)).toBe(false);
  during({ lenders: false }, () =>
    expect(new Town(VALLEY, 'freePlay').state.freePlay!.loans).toBeUndefined(),
  );
});
