// Trade in free play: ox carts, the barge, yearly limits and what stays at home.
import { expect, test } from 'bun:test';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { PEOPLE_PER_FLOOR } from '../src/data/homes';
import { VALLEY } from '../src/data/maps';
import {
  BARGE,
  EXPORT_STEPS,
  FOOD_KEPT_MONTHS,
  OX_CART,
  PARTNER_DEFS,
  withPartners,
} from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { flow, stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { goingFrom } from '../src/sim/promises';
import { Town } from '../src/sim/town';
import { exportsLeft, mostExports, tradeRows } from '../src/sim/trade';
import type { Bld, Good, MapDef, Partner, State, Stock } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import {
  Books,
  familyOf,
  finishSites,
  MAIN,
  put,
  run,
  runFed,
  SMALL,
  SOUTH,
  settlers,
  valley,
} from './small-valley';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

const tradersOf = (t: Town) => t.state.walkers.filter((w) => w.trip);
const doneOf = (t: Town, partner: Partner) => t.state.freePlay!.trade.done[partner];
const rowOf = (t: Town, partner: Partner, good: Good) =>
  tradeRows(t).find((row) => row.partner === partner && row.good === good)!;
const sell = (loads = 0) => ({ kind: 'sell' as const, loads });
const buy = (loads: number) => ({ kind: 'buy' as const, loads });

/** A store and a granary with some goods, near the gate. */
function market(stock: Stock) {
  const t = valley('freePlay');
  const homes = settlers(t, 10);
  t.pause(familyOf(t).id, true);
  const store = put(t, 'store', 8, 21);
  const granary = put(t, 'granary', 12, 17);
  finishSites(t);
  store.stock = stock;
  return { t, homes, store, granary };
}
/** To the first day of this month, while nobody goes hungry. */
function feedTo(t: Town, homes: Bld[], month: number) {
  do {
    for (const home of homes) home.got.food = 3;
    run(t, MONTH - (t.state.tick % MONTH));
  } while (today(t).month !== month);
}
/** Until this partner has just come, with something to do. */
function untilVisit(t: Town, homes: Bld[]) {
  for (let i = 0; i < 2 * MONTH && !tradersOf(t).length; i++) {
    for (const home of homes) home.got.food = 3;
    t.step();
  }
  const [trader] = tradersOf(t);
  if (!trader) throw new Error('nobody came');
  return trader;
}

test(
  'a cart takes two loads, the dearest goods first, and pays when it leaves the map',
  inOldMoney(() => {
    const { t, homes, store } = market({ pottery: 30, wool: 100 });
    t.setTrade('pisae', 'pottery', sell());
    t.setTrade('pisae', 'wool', sell());
    const trader = untilVisit(t, homes);
    // Everything is promised as soon as he is on the map.
    expect(doneOf(t, 'pisae').sold).toEqual({ pottery: 30, wool: 10 });
    expect(goingFrom(t, store.id, 'pottery')).toBe(30);
    while (trader.place !== undefined) run(t, 1);
    expect([store.stock.pottery, store.stock.wool]).toEqual([0, 90]);
    expect([trader.units, trader.carry]).toEqual([OX_CART, 'pottery']);
    const { money } = t.state;
    t.news = [];
    while (tradersOf(t).length) run(t, 1);
    const coins = (30 * GOOD_DEFS.pottery.sells! + 10 * GOOD_DEFS.wool.sells!) / LOAD;
    expect(t.state.money - money).toBeCloseTo(coins);
    expect(t.news.filter((n) => n.what === 'coin').length).toBe(1);
    expect(flow(t, 'wool').used).toBe(10);
  }),
);

test('without an order nobody comes', () => {
  const { t, homes } = market({ pottery: 100 });
  runFed(t, homes, 2);
  expect(stockOf(t, 'pottery')).toBe(100);
  expect(tradeRows(t).every((row) => row.why === '')).toBe(true);
});

test('no partner goes over his limit, all together stay under theirs, and January opens a new year', () => {
  const { t, homes, store } = market({});
  for (const partner of ['pisae', 'cortona'] as const)
    for (const good of Object.keys(PARTNER_DEFS[partner].buys) as Good[]) t.setTrade(partner, good, sell());
  const exported: number[] = [];
  feedTo(t, homes, 1);
  for (let year = 0; year < 3; year++) {
    const before = t.state.freePlay!.trade.done;
    for (let month = 0; month < 12; month++) {
      Object.assign(store.stock, { pottery: 100, cloth: 100, wool: 100 });
      runFed(t, homes, 1);
      if (month === 10) exported.push(unitsOf(t));
      if (month !== 10) continue;
      expect(rowOf(t, 'pisae', 'wool').why).not.toBe('');
    }
    expect(before).toBeDefined();
  }
  // A small town.
  const most = EXPORT_STEPS[0].loads * LOAD;
  expect(exported).toEqual([most, most, most]);
  for (const partner of ['pisae', 'cortona'] as const)
    for (const [good, units] of Object.entries(doneOf(t, partner).sold))
      expect(units).toBeLessThanOrEqual(PARTNER_DEFS[partner].buys[good as Good]! * LOAD);
});
const unitsOf = (t: Town) =>
  (['pisae', 'cortona'] as const)
    .flatMap((partner) => Object.values(doneOf(t, partner).sold))
    .reduce((sum, units) => sum + units, 0);

test('a trip over New Year counts in the year in which it left', () => {
  const { t, homes, store } = market({});
  t.remove(tileAt(t, store.x, store.y));
  const far = put(t, 'store', 34, 21);
  finishSites(t);
  feedTo(t, homes, 12);
  t.setTrade('cortona', 'pottery', sell());
  far.stock.pottery = 100;
  const trader = untilVisit(t, homes);
  expect([today(t).month, trader.trip!.year]).toEqual([12, today(t).year]);
  feedTo(t, homes, 1);
  run(t, 2);
  // He is still on the road, and the new year does not know him.
  expect(tradersOf(t)).toContain(trader);
  expect(unitsOf(t)).toBe(0);
  // What he gives up now is no gift to the new year.
  t.remove(tileAt(t, 5, MAIN));
  expect(unitsOf(t)).toBe(0);
});

test('a visit that cannot go on frees its goods and its limit', () => {
  const start = () => {
    const { t, homes, store } = market({ pottery: 100 });
    t.setTrade('pisae', 'pottery', sell());
    return { t, store, trader: untilVisit(t, homes), books: new Books(t) };
  };
  // The store goes away before he is there.
  const first = start();
  first.t.remove(tileAt(first.t, first.store.x, first.store.y));
  expect(doneOf(first.t, 'pisae').sold.pottery).toBe(0);
  expect(first.trader.place).toBeUndefined();
  // The street to the gate goes away when he has loaded.
  const { t, store, trader, books } = start();
  while (trader.place !== undefined) books.run(1);
  expect(store.stock.pottery).toBe(60);
  t.remove(tileAt(t, 5, MAIN));
  expect(tradersOf(t)).toEqual([]);
  expect(store.stock.pottery).toBe(100);
  expect(doneOf(t, 'pisae').sold.pottery).toBe(0);
  expect(books.check('pottery').there).toBe(books.check('pottery').should);
});

test(
  'the town buys only what is under the line, and only what it can pay',
  inOldMoney(() => {
    const { t, homes, granary } = market({});
    familyOf(t).stock.grain = 0;
    t.setTrade('pisae', 'grain', buy(3));
    runFed(t, homes, 4);
    // Three loads and not more, although he could bring two each month.
    expect(granary.stock.grain! + (familyOf(t).stock.grain ?? 0)).toBeGreaterThan(2.5 * LOAD);
    expect(flow(t, 'grain').made).toBeLessThanOrEqual(4 * LOAD);
    expect(rowOf(t, 'pisae', 'grain')).toMatchObject({ way: 'buy', price: 30, most: 36 * LOAD });
    t.setTrade('pisae', 'grain', buy(10));
    t.state.money = t.creditLimit + 20;
    run(t, 1);
    t.state.money = t.creditLimit + 1;
    expect(rowOf(t, 'pisae', 'grain').why).toContain('coins');
  }),
);

test('what homes, workshops and works need is never sold', () => {
  const { t, homes, granary, store } = market({ wool: 50 });
  const weaver = put(t, 'weaver', 16, 18);
  finishSites(t);
  t.setTrade('pisae', 'wool', sell());
  weaver.stock = {};
  run(t, 60);
  store.stock.wool = 25;
  t.state.walkers = [];
  t.rebuild();
  expect(rowOf(t, 'pisae', 'wool')).toMatchObject({ kept: 40, stock: 25 });
  expect(rowOf(t, 'pisae', 'wool').why).not.toBe('');
  // Food for some months stays, whatever kind it is.
  t.setTrade('cortona', 'pork', sell());
  familyOf(t).stock = {};
  granary.stock = { pork: 40 };
  const need = homes.length * FOOD_KEPT_MONTHS;
  expect(rowOf(t, 'cortona', 'pork').kept).toBe(need);
  granary.stock = { pork: 40, beans: need };
  expect(rowOf(t, 'cortona', 'pork').kept).toBe(0);
});

/** The market with a quay on the river. */
function harbour() {
  const all = market({ pottery: 60, cloth: 60 });
  const quay = put(all.t, 'quay', SOUTH + 1, 27);
  // Just after the day of the barge, so that the quay has a month.
  feedTo(all.t, all.homes, 5);
  run(all.t, 10);
  return { ...all, quay };
}
test('the barge takes four loads from the quay and brings four, from March to October', () => {
  const { t, homes, quay, granary } = harbour();
  t.setTrade('pisae', 'pottery', sell());
  t.setTrade('pisae', 'cloth', sell(1));
  t.setTrade('pisae', 'grain', buy(14));
  familyOf(t).stock.grain = 0;
  // The quay gets ready before the barge comes.
  run(t, MONTH - (t.state.tick % MONTH) - 1);
  expect(quay.stock).toMatchObject({ pottery: 60, cloth: 20 });
  const books = new Books(t);
  const barge = untilVisit(t, homes);
  expect(barge.job).toBe('barge');
  expect(barge.path.every((tile) => !t.state.roads[tile])).toBe(true);
  while (barge.place !== undefined) books.run(1);
  expect(barge.trip!.load).toEqual({ pottery: 60, cloth: 20 });
  expect(quay.stock.grain).toBe(BARGE);
  while (tradersOf(t).includes(barge)) books.run(1);
  runFed(t, homes, 1);
  expect(granary.stock.grain).toBeGreaterThanOrEqual(BARGE);
  // In winter the ox cart comes again, and the quay gives back what lies there.
  feedTo(t, homes, 11);
  run(t, 10);
  expect(tradersOf(t).every((w) => w.job === 'merchant')).toBe(true);
  runFed(t, homes, 1);
  expect(Object.values(quay.stock).every((units) => !units)).toBe(true);
});

test('a barge whose quay is gone turns round and frees everything', () => {
  const { t, homes, quay } = harbour();
  t.setTrade('pisae', 'pottery', sell());
  t.setTrade('pisae', 'grain', buy(14));
  familyOf(t).stock.grain = 0;
  const barge = untilVisit(t, homes);
  t.remove(tileAt(t, quay.x, quay.y));
  expect(doneOf(t, 'pisae')).toEqual({ sold: { pottery: 0 }, bought: { grain: 0 } });
  expect(barge.place).toBeUndefined();
  runFed(t, homes, 1);
  expect(tradersOf(t)).not.toContain(barge);
});

test('a town that is saved while traders are on the way goes on in the same way', () => {
  const { t, homes, store } = harbour();
  t.setTrade('pisae', 'pottery', sell());
  t.setTrade('pisae', 'grain', buy(14));
  t.setTrade('cortona', 'cloth', sell());
  t.setOrder(store.id, 'wood', { kind: 'clears', loads: 0 });
  untilVisit(t, homes);
  for (let i = 0; i < 12; i++) {
    const state: State = JSON.parse(JSON.stringify(t.state));
    expect(isWhole(state, SMALL)).toBe(true);
    const loaded = new Town(SMALL, state);
    run(t, 1000);
    run(loaded, 1000);
    expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
  }
});

test('a larger town may sell more, and one that shrinks sells nothing over its limit', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 10);
  const withPeople = (people: number) => {
    for (const [i, home] of homes.entries()) home.floors = i ? 0 : people / PEOPLE_PER_FLOOR;
    return mostExports(t);
  };
  for (const [i, { people, loads }] of EXPORT_STEPS.entries()) {
    expect(withPeople(people)).toBe(loads);
    if (i) expect(withPeople(people - PEOPLE_PER_FLOOR)).toBe(EXPORT_STEPS[i - 1].loads);
  }
  t.state.freePlay!.trade.done.pisae.sold.pottery = EXPORT_STEPS[1].loads * LOAD;
  withPeople(0);
  expect(exportsLeft(t)).toBe(0);
});

test('each map has partners of its own, and nobody else trades there', () => {
  const map: MapDef = { ...VALLEY, partners: ['mediolanum', 'clavenna'] };
  const t = new Town(map, 'freePlay');
  expect(Object.keys(t.state.freePlay!.trade.orders)).toEqual(['mediolanum', 'clavenna']);
  expect(new Set(tradeRows(t).map(({ partner }) => partner))).toEqual(new Set(map.partners));
  expect(t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 4 })).toBe('');
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 4 })).not.toBe('');
  expect(withPartners(map, '{grain} sells grain, and {barge} has a barge.')).toBe(
    'Mediolanum sells grain, and Clavenna has a barge.',
  );
  expect(withPartners(VALLEY, '{grain} sells grain, and {barge} has a barge.')).toBe(
    'Pisae sells grain, and Pisae has a barge.',
  );
});
