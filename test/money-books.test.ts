// The books of money behind the pages: loans in the look ahead and in the balance, the count of January, the ceiling of a price, and the
// tax that the page names. Each rule was once taken out in a copy, and no other test saw it.
import { expect, test } from 'bun:test';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { LENDS } from '../src/data/lenders';
import { VALLEY } from '../src/data/maps';
import { PRICES } from '../src/data/prices';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { note } from '../src/sim/coins';
import { borrow, lend, loansAhead, stepLoans } from '../src/sim/lenders';
import { chestOf, monthlyBalance, monthlyTax } from '../src/sim/money';
import { moveShelf, priceNow } from '../src/sim/prices';
import { usualTax } from '../src/sim/taxes';
import { Town } from '../src/sim/town';
import { openYear, paidUnits } from '../src/sim/trade';

function town() {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.state.freePlay!.card = -1;
  t.state.money = 3000;
  t.pave(Array.from({ length: 12 }, (_, i) => VALLEY.gate + dir * i));
  const tile = VALLEY.gate + dir * 4 + VALLEY.size + (dir < 0 ? -1 : 0);
  const home = t.place('plot', tile % VALLEY.size, Math.floor(tile / VALLEY.size))!;
  Object.assign(home, { site: 0, live: true, floors: 40, q: 0 });
  note(t, 'taxes', 2400);
  t.clearUndo();
  return t;
}
test('lent coins come back in the look ahead as they do in the chest', () => {
  const t = town();
  t.state.freePlay!.rank = LENDS.rank;
  t.state.money = chestOf(t) + 1000;
  expect(lend(t, 'cortona', 1000)).toBe(true);
  const ahead = loansAhead(t, 40);
  const paid: number[] = [];
  let last = t.state.money;
  for (let i = 0; i < 40; i++) {
    t.state.tick = (t.month() + 1) * MONTH + 1;
    t.state.freePlay!.trade.year = today(t).year;
    stepLoans(t);
    paid.push(t.state.money - last);
    last = t.state.money;
  }
  expect(paid).toEqual(ahead);
});

test('a loan lowers the balance of the top bar by a year of parts', () => {
  const t = town();
  const before = monthlyBalance(t);
  expect(borrow(t, 1000)).toBe(true);
  const parts = loansAhead(t, 12).reduce((a, b) => a + b, 0) / 12;
  expect(monthlyBalance(t) - before).toBeCloseTo(parts, 5);
});

test('the count of paid loads begins again in January', () => {
  const t = town();
  t.state.freePlay!.trade.paid = 5 * LOAD;
  openYear(t, t.state.freePlay!.trade.year + 1);
  expect(paidUnits(t)).toBe(0);
});

test('thin coins, spring and a bought-out seller never pass the ceiling', () => {
  const t = town();
  t.state.tick = 13 * MONTH + 10;
  t.state.freePlay!.silver!.hidden = 100000;
  moveShelf(t, 'pisae', 'buy', 'grain', 1000 * LOAD);
  expect(priceNow(t, 'pisae', 'grain', 'buy')).toBeLessThanOrEqual(
    Math.round(GOOD_DEFS.grain.costs! * (1 + PRICES.highest)),
  );
});

test('the usual tax of the page is what the homes pay in a year', () => {
  const t = town();
  t.state.freePlay!.coin = { state: 'short', since: t.month() };
  const homes = t.state.blds.filter((b) => b.kind === 'plot');
  homes[0].q = 2;
  expect(usualTax(t, homes)).toBeCloseTo(12 * monthlyTax(t, homes[0]), 5);
});
