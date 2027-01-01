// What a quarrel and its stone cost on a day of its own, and with each sale: the look ahead knows all of it in its month.
import { expect, test } from 'bun:test';
import { partnersOf } from '../../src/data/trade';
import { PENSION, QUARREL } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { yearAhead } from '../../src/sim/outlook';
import { paymentsAhead } from '../../src/sim/payments';
import type { Town } from '../../src/sim/town';
import { mostLoads } from '../../src/sim/trade';
import { formBand } from '../../src/sim/war/bands';
import { warOf } from '../../src/sim/war/book';
import { chooseWar } from '../../src/sim/war/setting';
import { runningGoods } from '../../src/sim/works';
import { live, warTown } from './war-town';

const taken = (t: Town) => t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0;
function withStone() {
  const { t, homes } = warTown('wars');
  t.state.money = 20_000;
  live(t, 1);
  const [one, other] = homes.filter(({ kind }) => kind === 'plot');
  const man = { first: 1, family: 1, trade: 'store' as const, month: t.month() };
  warOf(t)!.stone = [
    { ...man, home: one.id, pension: true },
    { ...man, home: other.id, pension: true },
    { ...man, home: other.id, pension: false },
  ];
  return t;
}

test('pensions and the September of the herds are in the list of days, and are paid as the list says', () => {
  const t = withStone();
  warOf(t)!.herds = t.month() + 30;
  const days = paymentsAhead(t, 12);
  const monthOf = (at: number) => ((today(t).month - 1 + Math.floor(at / MONTH) - t.month()) % 12) + 1;
  expect(days.map(({ kind, at, coins }) => [kind, monthOf(at), coins])).toEqual([
    ['pensions', 1, -2 * PENSION.coins],
    ['herds', QUARREL.herds.month, QUARREL.herds.coins],
  ]);
  const before = taken(t);
  live(t, 12);
  expect(taken(t) - before).toBe(QUARREL.herds.coins - 2 * PENSION.coins);
});
test('the look ahead has them in their month, and not after their last year', () => {
  const t = withStone();
  const without = () => {
    const { stone, herds } = warOf(t)!;
    warOf(t)!.stone = [];
    delete warOf(t)!.herds;
    const { purse } = yearAhead(t);
    Object.assign(warOf(t)!, { stone, ...(herds !== undefined && { herds }) });
    return purse;
  };
  const from = (13 - today(t).month) % 12;
  const plain = without();
  expect(yearAhead(t).purse.map((n, i) => Math.round(n - plain[i]))).toEqual(
    plain.map((_, i) => (i < from ? 0 : -2 * PENSION.coins)),
  );
  // Ten years are over before the next January.
  for (const man of warOf(t)!.stone) man.month = t.month() + from - 12 * PENSION.years - 1;
  expect(paymentsAhead(t, 12)).toEqual([]);
  // At peace nobody is paid, and nobody pays.
  for (const man of warOf(t)!.stone) man.month = t.month();
  expect(paymentsAhead(t, 12)).toHaveLength(1);
  chooseWar(t, 'peace');
  expect(paymentsAhead(t, 12)).toEqual([]);
});
test('the look ahead gives one eighth of each sale to those at the bridge, as long as they sit there', () => {
  const { t } = warTown('wars');
  t.state.money = 20_000;
  const store = t.state.blds.find(({ kind }) => kind === 'store')!;
  store.stock = { pottery: 200 };
  const buyer = partnersOf(t.map).find((one) => mostLoads(t, one, 'pottery', 'sell'))!;
  expect(t.setTrade(buyer, 'pottery', { kind: 'sell', loads: 0 })).toBe('');
  const free = yearAhead(t);
  const sold = free.trips.filter(({ good }) => good === 'pottery');
  expect(sold.length).toBeGreaterThan(1);
  warOf(t)!.toll = { who: 'unpaid', until: t.month() + 24 };
  const all = yearAhead(t);
  expect(all.trips).toEqual(free.trips);
  expect(all.coins).toBeCloseTo(free.coins * (1 - QUARREL.toll.part), 3);
  // Only the first trip falls into their time.
  warOf(t)!.toll!.until = t.month() + sold[0].after + 1;
  const some = yearAhead(t).coins;
  expect(some).toBeGreaterThan(all.coins);
  expect(some).toBeLessThan(free.coins);
});
test('a shop that works on iron makes it dearer, and one that rests does not', () => {
  const { t } = warTown('wars');
  formBand(t, 'spearman');
  live(t, 1);
  expect([...runningGoods(t)]).toContain('iron');
  chooseWar(t, 'peace');
  expect([...runningGoods(t)]).not.toContain('iron');
});
