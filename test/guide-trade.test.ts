import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { monthlyBalance } from '../src/sim/money';
import { monthsAhead, yearAhead } from '../src/sim/outlook';
import { Town } from '../src/sim/town';
import { goodsWithBuyers, hasOrder, tradeRows } from '../src/sim/trade';
import { varied } from './players/starts';
import { familyOf, put, runMonths, settlers, valley } from './small-valley';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

test('ordering grain changes both forecasts while paused and Undo restores both', () => {
  const t = valley('freePlay');
  settlers(t, 10, 2);
  familyOf(t).stock.grain = 2 * LOAD;
  put(t, 'granary', 25, 21);
  runMonths(t, 1);
  const read = () => ({
    food: monthsAhead(t, 20, 12),
    balance: monthlyBalance(t),
    year: yearAhead(t),
  });
  const before = read();
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 10 })).toBe('');
  const bought = read();
  expect(bought.food).toBeGreaterThan(before.food);
  expect(bought.balance).toBeLessThan(before.balance);
  expect(bought.year).not.toEqual(before.year);
  t.undo();
  expect(read()).toEqual(before);
});

test(
  'the guide agrees with the full trade page through winter, new orders and Undo',
  inOldMoney(() => {
    for (const [start, map] of FREE_MAPS.entries()) {
      const t = varied(new Town(map, 'freePlay', 'stern'), start);
      const check = () => {
        const rows = tradeRows(t);
        const offers = rows
          .filter((row) => row.way === 'sell' && !row.isShut)
          .sort((a, b) => b.price - a.price);
        expect(goodsWithBuyers(t, t.rules.goods)).toEqual([...new Set(offers.map((row) => row.good))]);
        for (const good of t.rules.goods)
          for (const way of ['buy', 'sell'] as const)
            expect(hasOrder(t, good, way)).toBe(
              rows.some((row) => row.good === good && row.order.kind === way),
            );
      };
      check();
      const sale = tradeRows(t).find((row) => row.way === 'sell')!;
      expect(hasOrder(t, sale.good, 'sell')).toBe(false);
      t.setTrade(sale.partner, sale.good, { kind: 'sell', loads: 2 });
      expect(hasOrder(t, sale.good, 'sell')).toBe(true);
      check();
      t.state.tick = MONTH * 9;
      check();
      t.undo();
      expect(t.lastUndo.took).toBe(true);
      expect(hasOrder(t, sale.good, 'sell')).toBe(false);
      // A winter closing can delay a visit. The order must still be there.
      const buy = tradeRows(t).find((row) => row.way === 'buy')!;
      expect(t.setTrade(buy.partner, buy.good, { kind: 'buy', loads: 2 })).toBe('');
      expect(hasOrder(t, buy.good, 'buy')).toBe(true);
      check();
      t.undo();
      expect(hasOrder(t, buy.good, 'buy')).toBe(false);
      check();
    }
  }),
);
