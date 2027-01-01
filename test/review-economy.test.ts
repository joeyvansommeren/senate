// The defects that Codex found in the economy of free play: docs/review/11-codex-economy.md. The numbers are his.
// 9, 10, 13, 15, 16 and 20 are about the land and have their tests there.
import { expect, test } from 'bun:test';
import { BEDS } from '../src/data/bigTown';
import { LOAD } from '../src/data/goods';
import { FISHING } from '../src/data/land';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { FOOD_KEPT_MONTHS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { inTime } from '../src/sim/arrivals';
import { today } from '../src/sim/calendar';
import { coinsOf } from '../src/sim/coins';
import { forecast, isForecastNew } from '../src/sim/farms';
import { flow, foodUnits } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { countFloors } from '../src/sim/homes';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { orderOf } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, Good, Kind, Partner, State, StoreOrder } from '../src/sim/types';
import { BANK, coast, live as coastLive, ready as coastReady } from './small-coast';
import { familyOf, inTown, MAIN, put, run, settlers, valley } from './small-valley';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

/** A town with people who always have food. Its buildings are ready at once. */
function market(count = 10) {
  const t = valley('freePlay');
  const homes = settlers(t, count);
  t.pause(familyOf(t).id, true);
  const live = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      for (const home of homes) home.got.food = 3;
      t.step();
    }
  };
  return {
    t,
    homes,
    live,
    ready(kind: Kind, x: number, y: number) {
      const b = put(t, kind, x, y);
      b.site = 0;
      t.rebuild();
      return b;
    },
    until(isThere: () => unknown, most = 3 * MONTH) {
      for (let i = 0; i < most && !isThere(); i++) live(1);
      if (!isThere()) throw new Error('it never happened');
    },
    order: (b: Bld, good: Good, kind: StoreOrder['kind'], loads = 0) =>
      t.setOrder(b.id, good, { kind, loads }),
    sell: (good: Good, loads = 0, partner: Partner = 'pisae') =>
      t.setTrade(partner, good, { kind: 'sell', loads }),
    buy: (good: Good, loads: number, partner: Partner = 'pisae') =>
      t.setTrade(partner, good, { kind: 'buy', loads }),
    trader: () => t.state.walkers.find((w) => w.trip),
    done: (partner: Partner = 'pisae') => t.state.freePlay!.trade.done[partner],
    remove: (b: Bld) => expect(t.remove(tileAt(t, b.x, b.y))).toBe(true),
  };
}
const allIn = (b: Bld) => Object.values(b.stock).reduce((sum, units) => sum + units, 0);

// ---------- 1, 2 and 14: damaged saves ----------
/** A town on a real map with a trader on his way to the store. */
function tradingTown() {
  const t = new Town(VALLEY);
  t.pave(Array.from({ length: 18 }, (_, i) => t.map.gate + 3 + i));
  t.pause(familyOf(t).id, true);
  const store = t.place('store', 10, 21)!;
  store.site = 0;
  store.stock.pottery = 120;
  for (let x = 3; x < 17; x += 2) Object.assign(t.place('plot', x, 25)!, { live: true, floors: 1 });
  t.rebuild();
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
  run(t, 3);
  if (!t.state.walkers.some((w) => w.trip)) throw new Error('nobody came');
  return t;
}
const reload = (t: Town, change: (state: State) => unknown = () => {}) => {
  const save = JSON.parse(saveTown(t));
  change(save.state);
  return loadTown(JSON.stringify(save));
};
const DAMAGED = { town: null, problem: 'damaged' } as const;

test('1: a save with an unknown good in any stock is damaged', () => {
  const t = tradingTown();
  expect(reload(t).town).not.toBeNull();
  expect(reload(t, ({ blds }) => Object.assign(blds.at(-1)!.stock, { gold: 10 }))).toEqual(DAMAGED);
  expect(reload(t, ({ blds }) => Object.assign(blds[0].stock, { clay: -10 }))).toEqual(DAMAGED);
  const conduit = (state: State) => state.blds.find((b) => b.work)!;
  expect(reload(t, (state) => Object.assign(conduit(state).work!.got, { gold: 10 }))).toEqual(DAMAGED);
});

test('2: a trader belongs to free play, and the merchant to the episodes', () => {
  const t = tradingTown();
  const trip = t.state.walkers.find((w) => w.trip)!.trip!;
  const isTrader = (w: State['walkers'][number]) => w.job === 'merchant';
  expect(reload(t, ({ walkers }) => delete walkers.find(isTrader)!.trip)).toEqual(DAMAGED);

  const story = new Town(ARRETIUM);
  story.state.story!.card = -1;
  story.pave([3, 4, 5, 6].map((x) => story.map.gate + x));
  story.state.blds[0].stock.grain = 0;
  story.state.policy.buyBelow = 200;
  run(story, 5);
  expect(reload(story).town).not.toBeNull();
  expect(reload(story, ({ walkers }) => Object.assign(walkers.find(isTrader)!, { trip }))).toEqual(DAMAGED);
});

test(
  '14: the totals of the year hold at least what traders carry and are promised now',
  inOldMoney(() => {
    const t = tradingTown();
    const doneIn = ({ freePlay }: State) => freePlay!.trade.done.pisae;
    expect(reload(t, (state) => delete doneIn(state).sold.pottery)).toEqual(DAMAGED);
    expect(reload(t, (state) => Object.assign(doneIn(state).sold, { pottery: 20 }))).toEqual(DAMAGED);
    // Over a limit, in a wrong year, or on both sides of the trade.
    const most = mostLoads(t, 'pisae', 'pottery', 'sell') + BEDS.loads;
    expect(reload(t, (state) => Object.assign(doneIn(state).sold, { pottery: most * LOAD + 1 }))).toEqual(
      DAMAGED,
    );
    expect(reload(t, ({ freePlay }) => Object.assign(freePlay!.trade, { year: 12 }))).toEqual(DAMAGED);
    const both = {
      pisae: { fish: { kind: 'buy', loads: 2 } },
      cortona: { fish: { kind: 'sell', loads: 0 } },
    };
    expect(reload(t, ({ freePlay }) => Object.assign(freePlay!.trade.orders, both))).toEqual(DAMAGED);
    // Also when the pottery lies on the cart already.
    while (t.state.walkers.find((w) => w.trip)!.place !== undefined) run(t, 1);
    expect(reload(t).town).not.toBeNull();
    expect(reload(t, (state) => delete doneIn(state).sold.pottery)).toEqual(DAMAGED);
  }),
);

test('a save of the first of January opens, while the old year is not closed yet', () => {
  const { town } = reload(tradingTown());
  while (today(town!).month !== 1) run(town!, 1);
  expect(reload(town!).town).not.toBeNull();
  run(town!, 1);
  expect(reload(town!).town).not.toBeNull();
});

// ---------- 3 and 4: what may leave the town ----------
test(
  '3: two kinds of food together never eat into the reserve',
  inOldMoney(() => {
    const { t, ready, live, sell, done } = market();
    const granary = ready('granary', 12, 17);
    familyOf(t).stock = {};
    granary.stock = { pork: 20, fish: 30 };
    // Three fish that spoil would come out of the reserve.
    delete t.state.freePlay!.shore;
    sell('pork', 0, 'cortona');
    sell('fish', 0, 'cortona');
    const need = countFloors(t) * FOOD_KEPT_MONTHS;
    live(MONTH);
    expect(foodUnits(t)).toBe(need);
    expect(done('cortona').sold).toEqual({ pork: 20 });
  }),
);

test('4: a barge leaves what a great work or a higher line needs, and the quay gives it back', () => {
  for (const why of ['temple', 'line']) {
    const { t, ready, live, until, sell, done } = market();
    const store = ready('store', 18, 17);
    const quay = ready('quay', 25, 27);
    const temple = ready('temple', 12, 16);
    temple.work!.done = 4;
    store.stock = { pottery: 40 };
    live(5);
    sell('pottery');
    until(() => quay.stock.pottery === 40);
    if (why === 'temple') expect(t.startStage(temple.id)).toBe('');
    else sell('pottery', 2);
    live(3 * MONTH);
    expect(done().sold.pottery ?? 0, why).toBe(0);
    expect(why === 'temple' ? temple.work!.done : store.stock.pottery, why).toBe(why === 'temple' ? 5 : 40);
  }
});

// ---------- 5, 11 and 12: goods that must go somewhere ----------
test('5: goods of a trader who cannot leave go back to where they came from', () => {
  const { t, ready, until, sell, trader, order, done } = market();
  const store = ready('store', 12, 17);
  store.stock = { pottery: 40 };
  order(store, 'pottery', 'refuses');
  sell('pottery');
  until(() => trader()?.trip && trader()!.place === undefined && trader()!.units);
  expect(store.stock.pottery).toBe(0);
  t.remove(tileAt(t, 7, MAIN));
  expect([store.stock.pottery, inTown(t, 'pottery'), done().sold.pottery]).toEqual([40, 40, 0]);
});

test('11: a cart that comes back finds room or waits, and the order stays until it is there', () => {
  const { t, ready, live, until, order, remove } = market();
  const [a, b, c] = [ready('store', 8, 17), ready('store', 29, 17), ready('store', 12, 17)];
  Object.assign(a, { stock: { wood: 400, clay: 80 } });
  c.stock = { wool: 80 };
  order(a, 'clay', 'clears');
  order(c, 'clay', 'refuses');
  order(c, 'wool', 'clears');
  order(a, 'wool', 'takes', 4);
  order(b, 'wool', 'refuses');
  until(() => a.stock.wool === 80);
  remove(b);
  live(MONTH);
  expect(allIn(a)).toBeLessThanOrEqual(MODES.freePlay.sharedRoom.store!);
  expect(orderOf(a, 'clay').kind).toBe('clears');
  expect(inTown(t, 'clay')).toBe(80);
  // As soon as another store takes the clay the cart goes there.
  order(c, 'clay', 'takes', 4);
  live(MONTH);
  expect([c.stock.clay, a.stock.clay, orderOf(a, 'clay').kind]).toEqual([80, 0, 'refuses']);
});

test('11: a store goes on clearing when its cart brings the goods back', () => {
  const { ready, live, order, remove } = market();
  const [a, b, c] = [ready('store', 8, 17), ready('store', 20, 17), ready('store', 29, 17)];
  a.stock = { clay: 80 };
  order(a, 'clay', 'clears');
  live(60);
  expect(a.stock.clay).toBe(0);
  remove(b);
  live(3 * MONTH);
  expect([a.stock.clay, c.stock.clay, orderOf(a, 'clay').kind]).toEqual([0, 80, 'refuses']);
});

test('12: a store clears a good out in small parts, if no other place has more room', () => {
  const { ready, live, order } = market();
  const [a, b, c] = [ready('store', 8, 21), ready('store', 12, 17), ready('store', 16, 17)];
  a.stock = { clay: 10 };
  order(a, 'clay', 'clears');
  for (const other of [b, c]) {
    other.stock = { clay: 15 };
    order(other, 'clay', 'takes', 1);
  }
  live(MONTH);
  expect([a.stock.clay, b.stock.clay, c.stock.clay]).toEqual([0, 20, 20]);
});

// ---------- 6 and 7: what may come in ----------
test('6: a barge brings only what finds a place behind the quay, all goods together', () => {
  const { t, ready, live, until, order, buy, trader, done } = market();
  const granary = ready('granary', 18, 17);
  const quay = ready('quay', 25, 27);
  order(granary, 'bread', 'takes', 30);
  granary.stock = { bread: 560 };
  familyOf(t).stock = { grain: 300 };
  buy('grain', 17);
  buy('fish', 2);
  until(trader);
  const { bought } = done();
  // Forty units of room in the granary, and what the mice left in the house. Without the sum it was eighty.
  expect((bought.grain ?? 0) + (bought.fish ?? 0)).toBeLessThan(40 + 5);
  live(MONTH);
  expect(allIn(quay)).toBe(0);
});

test('6: nobody buys for a store that no street reaches', () => {
  for (const kind of ['granary', 'quay'] as const) {
    const { t, ready, live, buy, done, order } = market();
    const remote = kind === 'quay' ? ready('quay', 25, 27) : ready('granary', 27, 17);
    if (kind === 'granary') remote.stock = { beans: 40 };
    const local = ready('granary', 12, 17);
    familyOf(t).stock = {};
    order(local, 'grain', 'takes', 10);
    t.remove(tileAt(t, 21, MAIN));
    const [good, partner] = kind === 'quay' ? (['grain', 'pisae'] as const) : (['beans', 'cortona'] as const);
    buy(good, 2, partner);
    live(2 * MONTH);
    // The far granary does not count as "You have enough", and a cut-off quay gets no barge.
    if (kind === 'granary') expect(local.stock.beans).toBe(2 * LOAD);
    else expect(remote.stock.grain ?? 0).toBe(0);
    expect(done(partner).bought[good] ?? 0).toBeLessThanOrEqual(2 * LOAD);
  }
});

test('7: a town buys or sells a good, never both', () => {
  const { t, sell, buy } = market();
  expect(buy('fish', 2)).toBe('');
  expect(sell('fish', 0, 'cortona')).toContain('fish');
  expect(t.state.freePlay!.trade.orders.cortona.fish).toBeUndefined();
  expect(t.setTrade('pisae', 'fish', { kind: 'none', loads: 0 })).toBe('');
  expect(sell('fish', 0, 'cortona')).toBe('');
  expect(buy('fish', 2)).toContain('fish');
});

// ---------- 8: work and wages ----------
test('8: who works for a moment makes the goods of a moment', () => {
  const yearOf = (kind: 'claypit' | 'farm' | 'beans', isPulsing: (tick: number) => boolean) => {
    const { t, ready, live } = market(14);
    const b = kind === 'claypit' ? ready('claypit', 5, 21) : ready(kind, 25, 33);
    ready(kind === 'claypit' ? 'store' : 'granary', 25, 21);
    delete t.state.coins;
    const good = { claypit: 'clay', farm: 'grain', beans: 'beans' }[kind] as Good;
    const before = flow(t, good).made;
    for (let i = 0; i < 5 * MONTH; i++) {
      t.pause(b.id, !isPulsing(t.state.tick + 1));
      live(1);
    }
    const wages = -(coinsOf(t).find(([kindOf]) => kindOf === 'wages')?.[1] ?? 0);
    return { made: flow(t, good).made - before, wages };
  };
  // The moments at which the rules looked: once for each unit of clay, and 21 times a month at a field.
  const atField = (tick: number) => (tick % MONTH) % 40 === 4;
  const pulses = { claypit: (tick: number) => tick % 28 === 0, farm: atField, beans: atField };
  for (const kind of ['claypit', 'farm', 'beans'] as const) {
    const always = yearOf(kind, () => true);
    const pulsed = yearOf(kind, pulses[kind]);
    expect(always.made, kind).toBeGreaterThan(20);
    expect(pulsed.made / always.made, kind).toBeLessThan(0.1);
  }
}, 20000);

// ---------- 17, 18 and 19: looks ahead ----------
test('17: the outlook buys nothing that finds no place', () => {
  for (const map of [VALLEY]) {
    const t = new Town(map);
    t.setTrade('cortona', 'beans', { kind: 'buy', loads: 12 });
    expect(inTime(t, 'cortona', 'beans', 12 * LOAD)).toEqual({ inTime: 0, late: 12 * LOAD });
    expect(yearAhead(t).coins).toBe(0);
  }
  const { ready, t, order, buy, live } = market();
  const granary = ready('granary', 12, 17);
  live(50);
  // Half a load is the least that is worth a trip.
  order(granary, 'beans', 'takes', 1);
  granary.stock = { beans: 14 };
  buy('beans', 5, 'cortona');
  expect(yearAhead(t).trips.filter(({ after }) => !after)).toEqual([]);
});

test('18: what leaves in December and arrives in January is late', () => {
  const { t, ready, live, sell } = market();
  const far = ready('store', 34, 21);
  live(9 * MONTH - (t.state.tick % (9 * MONTH)));
  expect(today(t).month).toBe(12);
  far.stock.pottery = 40;
  sell('pottery', 0, 'cortona');
  expect(inTime(t, 'cortona', 'pottery', 40)).toEqual({ inTime: 0, late: 40 });
  live(424);
  // Now it is promised, but it is still not at the gate.
  expect(inTime(t, 'cortona', 'pottery', 40)).toEqual({ inTime: 0, late: 40 });
  live(MONTH - 424);
  expect(flow(t, 'pottery').used).toBe(0);
});

test('18: what is on the way counts when it still arrives in time', () => {
  const { t, ready, until, sell, trader } = market();
  const near = ready('store', 8, 21);
  near.stock.pottery = 40;
  sell('pottery', 0, 'cortona');
  until(trader);
  const { month } = today(t);
  expect(inTime(t, 'cortona', 'pottery', 40, month + 1)).toEqual({ inTime: 40, late: 0 });
});

test('19: the forecast is old when an order of the player changes', () => {
  const { t, ready } = market();
  const granary = ready('granary', 12, 17);
  const isOldAfter = (change: () => unknown) => {
    forecast(t);
    expect(isForecastNew(t)).toBe(true);
    change();
    return !isForecastNew(t);
  };
  expect(isOldAfter(() => t.setTrade('pisae', 'grain', { kind: 'buy', loads: 15 }))).toBe(true);
  expect(isOldAfter(() => t.setOrder(granary.id, 'grain', { kind: 'takes', loads: 2 }))).toBe(true);
  const groups = ['services', 'food', 'stores', 'works', 'workshops'] as const;
  expect(isOldAfter(() => t.setStaffOrder([...groups]))).toBe(true);
});

test('8: a boat leaves only for fishers who were there', () => {
  const t = coast();
  const b = coastReady(t, 'landing', 6, BANK);
  // The moment of each boat falls on one of eight ticks.
  const moment = (10 + ((b.id * 13) % 50)) % 8;
  for (let i = 0; i < 8 * MONTH; i++) {
    const isMoment = ((t.state.tick + 1) % MONTH) % 8 === moment;
    if (b.paused === isMoment) t.pause(b.id, !isMoment);
    coastLive(t);
  }
  expect(flow(t, 'fish').made).toBeLessThanOrEqual(2 * FISHING.net);
});
