import { expect, test } from 'bun:test';
import { EPISODES } from '../src/data/episodes';
import { HUNGRY_TOWN, LOAD } from '../src/data/goods';
import { CREDIT, RUIN } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { platesFor } from '../src/sim/carts';
import { flow, foodMonths } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { isRuined, monthlyBalance } from '../src/sim/money';
import {
  Books,
  familyOf,
  finishSites,
  MAIN,
  put,
  run,
  runFed,
  runMonths,
  settlers,
  valley,
  village,
} from './small-valley';

const { merchant } = EPISODES[1].start;
const mostPottery = merchant.potteryLoads * LOAD;
const merchants = (t: ReturnType<typeof valley>) => t.state.walkers.filter((w) => w.job === 'merchant');

/** A store with much pottery. */
function market(units: number) {
  const t = valley();
  const homes = settlers(t, 6);
  const store = put(t, 'store', 8, 21);
  finishSites(t);
  store.stock.pottery = units;
  t.setPolicy({ buyBelow: 0 });
  return { t, store, homes };
}

test('the merchant takes at most one cart a month and pays at the gate', () => {
  const { t, store } = market(200);
  run(t, MONTH - (t.state.tick % MONTH) + 10);
  const [merchantNow] = merchants(t);
  expect(merchantNow.place).toBe(store.id);
  while (!merchantNow.units) run(t, 1);
  expect(merchantNow.units).toBe(mostPottery);
  expect(store.stock.pottery).toBe(200 - mostPottery);
  expect(t.state.story!.delivered).toBe(0);
  const money = t.state.money;
  t.news = [];
  while (merchants(t).length) run(t, 1);
  expect(t.state.story!.delivered).toBe(mostPottery);
  expect(t.state.money - money).toBeCloseTo(merchant.potteryLoads * merchant.potteryPrice);
  expect(t.news.filter((n) => n.what === 'coin').length).toBe(1);
});

test('a hungry town may buy more grain in one visit', () => {
  for (const [grain, loads] of [
    [30, HUNGRY_TOWN.loads],
    [6 * HUNGRY_TOWN.months + 3, merchant.grainLoads],
  ]) {
    const { t } = market(0);
    t.setPolicy({ buyBelow: 12 });
    familyOf(t).stock.grain = grain === 30 ? 5 : grain;
    run(t, MONTH - (t.state.tick % MONTH) + 10);
    expect(merchants(t)[0].units).toBe(loads * LOAD);
  }
});

test('the merchant leaves the loads that you keep', () => {
  const { t, store } = market(3 * LOAD);
  t.setPolicy({ keepPottery: 2 });
  runMonths(t, 3);
  expect(store.stock.pottery).toBe(2 * LOAD);
});

test('the merchant leaves the plates that the pottery shop still wants', () => {
  for (const isOpen of [true, false]) {
    const { t, store, homes } = market(0);
    const shop = put(t, 'goods', 11, 19);
    const home = put(t, 'plot', 12, 21);
    finishSites(t);
    Object.assign(home, { live: true, q: 2, floors: 4 });
    t.pause(shop.id, !isOpen);
    shop.stock = {};
    expect(platesFor(t, shop)).toBe(4);
    store.stock.pottery = 4;
    // He stands at the store before the cart of the shop does.
    const he = { id: 900, job: 'merchant' as const, i: 0, t: 0, wait: 0, bld: store.id, place: store.id };
    t.state.walkers = [{ ...he, path: [tileAt(t, 8, MAIN)], carry: 'pottery', units: 0 }];
    runFed(t, [...homes, home], 1);
    expect(t.state.story!.delivered).toBe(isOpen ? 0 : 4);
    expect(home.got.goods > 0).toBe(isOpen);
  }
});

test('he visits more than one store', () => {
  const { t, store } = market(LOAD);
  const second = put(t, 'store', 11, 21);
  finishSites(t);
  second.stock.pottery = LOAD;
  runMonths(t, 2);
  expect([store.stock.pottery, second.stock.pottery]).toEqual([0, 0]);
  expect(t.state.story!.delivered).toBe(2 * LOAD);
});

test('he sells grain only under the months that you set, and never beyond your credit', () => {
  const { t, homes } = market(0);
  const family = familyOf(t);
  family.stock.grain = 0;
  runFed(t, homes, 2);
  expect(flow(t, 'grain').made).toBe(0);
  t.setPolicy({ buyBelow: 3 });
  // Two loads need more coins than are left of the credit.
  const price = merchant.grainPrice / LOAD;
  t.state.money = CREDIT + 10 * price;
  run(t, 400);
  t.state.money = Math.min(t.state.money, CREDIT + 10 * price);
  while (merchants(t).some((w) => w.carry === 'grain')) run(t, 1);
  expect(flow(t, 'grain').made).toBeLessThanOrEqual(10);
  t.state.money = 1000;
  runFed(t, homes, 1);
  expect(flow(t, 'grain').made).toBeGreaterThan(merchant.grainLoads * LOAD - 1);
  family.stock.grain = 15 * LOAD;
  const bought = flow(t, 'grain').made;
  expect(foodMonths(t)).toBeGreaterThan(3);
  runFed(t, homes, 1);
  expect(flow(t, 'grain').made).toBe(bought);
});

test('the merchant leaves his plates in a store when the street to the gate is gone', () => {
  const { t, store } = market(2 * LOAD);
  const books = new Books(t);
  books.run(MONTH - (t.state.tick % MONTH) + 10);
  const [he] = merchants(t);
  while (!he.units) books.run(1);
  t.remove(tileAt(t, 5, MAIN));
  expect(merchants(t)).toEqual([]);
  expect(store.stock.pottery).toBe(2 * LOAD);
  books.run(2 * MONTH);
  expect(books.check('pottery').there).toBe(books.check('pottery').should);
});

test('the merchant goes home when his store is gone', () => {
  const { t, store } = market(2 * LOAD);
  run(t, MONTH - (t.state.tick % MONTH) + 10);
  t.remove(tileAt(t, store.x, store.y));
  expect(merchants(t)[0].place).toBeUndefined();
  runMonths(t, 1.5);
  expect(merchants(t)).toEqual([]);
});

test('the balance is an honest average', () => {
  const t = village();
  runMonths(t, 24);
  let promised = 0;
  const before = t.state.money;
  for (let i = 0; i < 12; i++) {
    promised += monthlyBalance(t);
    runMonths(t, 1);
  }
  const real = t.state.money - before;
  console.log(`balance: ${Math.round(promised / 12)} promised, ${Math.round(real / 12)} real, a month`);
  expect(Math.abs(promised - real) / 12).toBeLessThan(15);
});

test('credit ends at one line and ruin at the next', () => {
  const t = valley();
  t.state.money = CREDIT + 10;
  expect(t.place('well', 10, 21)).toBeNull();
  t.state.money = CREDIT + 20;
  expect(t.place('well', 10, 21)).not.toBeNull();
  expect(isRuined(t)).toBe(false);
  t.state.money = RUIN - 1;
  expect(isRuined(t)).toBe(true);
});
