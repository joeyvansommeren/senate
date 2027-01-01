import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { pierOffers, waterAt } from '../src/sim/aqueduct';
import { stepCarts } from '../src/sim/carts';
import { travelTicks } from '../src/sim/crossingTraffic';
import { flow, onTheWay, stockOf } from '../src/sim/goods';
import { gapTo, placeProblem, tileAt, tilesIn } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { yieldAt } from '../src/sim/land';
import { paveWithStone, pavingOffer } from '../src/sim/paving';
import { send, stepWalkers } from '../src/sim/people';
import { quarryAt, stoneAt, yearOfWork } from '../src/sim/quarry';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { jobsOf } from '../src/sim/staff';
import { bankAt } from '../src/sim/stoneLand';
import { has } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import { loadsWith, tradeRows } from '../src/sim/trade';
import { isWhole } from '../src/sim/whole';
import { lackingGoods, stepWorks } from '../src/sim/works';
import { aqueductTown } from './aqueduct-town';
import { openBank, quietStreet } from './players/stone';
import { MAIN, put, run, runFed, SMALL, settlers } from './small-valley';
import { inOldMoney, playWith } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

playWith({ stone: true, pit: false, bigTown: true, beauty: true });

function hillside() {
  const map = { ...SMALL, key: VALLEY.key, terrain: SMALL.terrain.slice(), height: SMALL.height.slice() };
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 10000;
  const at = (x: number) => tileAt(t, x, MAIN);
  t.pave(Array.from({ length: 39 }, (_, i) => at(i + 2)));
  const homes = settlers(t, 10, 3);
  t.listOf('conduit', ['conduit'])[0].work!.done = 3;
  const store = put(t, 'store', 8, 17);
  store.site = 0;
  t.setOrder(store.id, 'stone', { kind: 'takes', loads: 12 });
  const tile = tileAt(t, 26, 18);
  for (const i of tilesIn(t, 25, 17, 3)) map.height[i] = 1;
  map.terrain[tile] = TERRAIN.rock;
  const home = put(t, 'plot', 15, 18);
  Object.assign(home, { live: true, floors: 1 });
  t.rebuild();
  return { t, map, home, homes, store, tile, at };
}

test('real hills take quarries, including the small sandstone bank, and leave the map unchanged', () => {
  for (const [map, x, y, rock] of [
    [VALLEY, 1, 14, 'tufa'],
    [RIVER_MOUTH, 59, 57, 'sandstone'],
  ] as const) {
    const t = new Town(map, 'freePlay');
    const before = map.terrain.slice();
    const road = gapTo(t, new Set(tilesIn(t, x, y, 3)))!;
    expect(road.length).toBeGreaterThan(0);
    t.pave(road);
    expect(quarryAt(t, x, y)).toMatchObject({ rock, gate: true, problem: undefined });
    // Nobody lives here yet, so nobody helps in winter: half of what a full crew cuts.
    expect(yieldAt(t, 'quarry', x, y)!.units).toBe(Math.round(bankAt(map, x, y)!.perYear / 2) * LOAD);
    const b = t.place('quarry', x, y)!;
    expect(b).toBeTruthy();
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
    expect(map.terrain).toEqual(before);
  }
  const lake = FREE_MAPS.find((m) => m.key === 'comum');
  if (lake) {
    const rocks = new Set(
      Array.from(
        lake.terrain.keys(),
        (tile) => bankAt(lake, tile % lake.size, Math.floor(tile / lake.size))?.rock,
      ),
    );
    expect(rocks.has('marble') && rocks.has('limestone')).toBe(true);
  }
});

test('one local good, limited by height, ground, road, season and the size of the crew', () => {
  const { t, map, tile, at, homes } = hillside();
  expect(t.rules.goods.filter((g) => g === 'stone')).toHaveLength(1);
  expect(placeProblem(t, 'quarry', 21, 17)).toBe('rock');
  map.height[tile] = 0;
  expect(t.place('quarry', 25, 17)).toBeNull();
  map.height[tile] = 1;
  const lake = { ...map, key: 'comum' };
  expect(bankAt(lake, 25, 17)?.rock).toBe('limestone');
  for (const i of tilesIn(t, 25, 17, 3)) lake.height[i] = 4;
  expect(bankAt(lake, 25, 17)).toMatchObject({ rock: 'marble', perYear: 3 });
  lake.terrain[tile] = TERRAIN.mountain;
  expect(bankAt(lake, 25, 17)).toBeUndefined();
  lake.terrain[tile] = TERRAIN.rock;
  for (const i of tilesIn(t, 25, 17, 3)) map.height[i] = 1;
  const b = put(t, 'quarry', 25, 17);
  b.site = 0;
  t.rebuild();
  expect([jobsOf(t, b), b.helpers]).toEqual([4, undefined]);
  t.state.tick = 9 * MONTH;
  t.rebuild();
  expect([jobsOf(t, b), b.helpers]).toEqual([4, 12]);
  t.remove(at(20));
  runFed(t, homes, 1);
  expect(has(b, 'stone')).toBe(0);
  expect(jobsOf(t, b)).toBe(0);
  t.pave([at(20)]);
  t.pause(b.id, true);
  run(t, 50);
  expect(b.effort ?? 0).toBe(0);
  t.pause(b.id, false);
  runFed(t, homes, 1);
  expect(flow(t, 'stone').made).toBe(LOAD);
});

test('the last block rides alone, the land remembers through undo, demolition and reload', () => {
  const { t, tile, store, homes } = hillside();
  const b = put(t, 'quarry', 25, 17);
  b.site = 0;
  const { loads } = stoneAt(t, tile)!;
  t.state.freePlay!.cut = { [tile]: loads - 1 };
  b.effort = yearOfWork - 1;
  t.rebuild();
  run(t, 21);
  const cart = t.state.walkers.find((w) => w.bld === b.id && w.carry === 'stone');
  expect(cart?.units).toBe(LOAD);
  expect(stoneAt(t, tile)?.face).toBe('bare');
  expect(t.state.freePlay!.bare).toEqual({ [tile]: t.month() });
  expect(isWhole(t.state, t.map)).toBe(true);
  const copy = new Town(t.map, structuredClone(t.state));
  run(copy, 500);
  run(t, 500);
  expect(copy.state).toEqual(t.state);
  expect(has(store, 'stone')).toBe(LOAD);
  runFed(t, homes, 1);
  expect(flow(t, 'stone').made).toBe(stockOf(t, 'stone') + onTheWay(t, 'stone'));
  expect(jobsOf(t, b)).toBe(0);
  expect(t.carts.has(b.id)).toBe(false);
  t.remove(tile);
  expect(placeProblem(t, 'quarry', 25, 17)).toBe('spent');
  t.undo();
  expect(stoneAt(t, tile)?.left).toBe(0);
  expect(stoneAt(new Town(t.map, 'freePlay'), tile)?.left).toBe(loads);
});

test('fitted paving quiets just the doors on its route and saves four ticks for a cart', () => {
  const { t, home, at, store } = hillside();
  expect(quarryAt(t, 25, 17)?.losesQuiet).toContain(home.id);
  const b = put(t, 'quarry', 25, 17);
  b.site = 0;
  t.rebuild();
  expect(hasNeed(t, home, 'quiet')).toBe(false);
  const tiles = [at(15), at(16)];
  expect(pavingOffer(t, tiles)).toMatchObject({
    quieter: [home.id],
    routes: [b.id],
    coins: 6,
    units: 20,
    short: 20,
  });
  expect(paveWithStone(t, tiles)).toBe(false);
  store.stock.stone = LOAD;
  expect(pavingOffer(t, [at(15), at(19)])).toBeUndefined();
  expect(paveWithStone(t, tiles)).toBe(true);
  expect(hasNeed(t, home, 'quiet')).toBe(true);
  expect(has(store, 'stone')).toBe(0);
  expect(isWhole(t.state, t.map)).toBe(true);
  expect(travelTicks(t, at(15), at(16))).toBe(12);
  const cart = send(t, 'cart', b.id, [...tiles, at(17)]);
  const walker = send(t, 'resident', home.id, [...tiles, at(17)]);
  for (let i = 0; i < 12; i++) stepWalkers(t);
  expect([cart.i, walker.i]).toEqual([1, 0]);
  t.undo();
  expect(hasNeed(t, home, 'quiet')).toBe(false);
  expect(has(store, 'stone')).toBe(LOAD);
  expect(flow(t, 'stone').used).toBe(0);
});

test(
  'Cortona buys by choice within ordinary export places, and the same stone cannot be paved',
  inOldMoney(() => {
    const { t, store, at } = hillside();
    expect(loadsWith(t, 'cortona', 'stone', 'sell')).toBe(4);
    expect(t.setTrade('pisae', 'stone', { kind: 'sell', loads: 0 })).not.toBe('');
    expect(tradeRows(t).find((r) => r.good === 'stone' && r.way === 'sell')).toMatchObject({
      price: 39,
      partner: 'cortona',
    });
    store.stock.stone = LOAD;
    t.setTrade('cortona', 'stone', { kind: 'sell', loads: 0 });
    store.stock.stone = LOAD / 2;
    expect(tradeRows(t).find((r) => r.good === 'stone' && r.way === 'sell')!.why).not.toBe('');
    store.stock.stone = LOAD;
    run(t, 423);
    expect(pavingOffer(t, [at(15)])?.canPay).toBe(false);
    expect(t.state.freePlay!.trade.done.cortona.sold.stone).toBe(LOAD);
    run(t, 400);
    expect(flow(t, 'stone').used).toBe(LOAD);
  }),
);

test('stone replaces only the timber piers, brings a quarter more water, and survives the first pipe choice', () => {
  const { t, b } = aqueductTown({});
  b.work!.done = 2;
  t.state.money = 10000;
  const [wood, stone] = pierOffers(t, b);
  expect([wood.water, stone.water]).toEqual([60, 75]);
  // The reader of saves uses the family house as the example of a plain building.
  const family = put(t, 'family', 42, 27);
  t.map.fixed.unshift({ kind: family.kind, x: family.x, y: family.y });
  const store = put(t, 'store', 42, 23);
  store.site = 0;
  t.setOrder(store.id, 'stone', { kind: 'takes', loads: 12 });
  store.stock = { stone: stone.goods.stone!, pottery: 3 * LOAD, wood: 2 * LOAD };
  t.pave(Array.from({ length: 20 }, (_, i) => tileAt(t, 41, 21 - i)));
  const homes = [3, 5, 7, 9, 11, 13].map((y) => put(t, 'plot', 42, y));
  for (const home of homes) Object.assign(home, { live: true, floors: 3 });
  t.state.freePlay!.card = -1;
  t.rebuild(true);
  expect(t.startStage(b.id, undefined, 'marble')).not.toBe('');
  expect(t.startStage(b.id, undefined, 'stone')).toBe('');
  expect(lackingGoods(b)).toEqual([
    ['pottery', LOAD],
    ['stone', stone.goods.stone!],
  ]);
  stepCarts(t, b);
  expect(t.state.walkers.find((w) => w.carry === 'stone')?.wanted).toBe(LOAD);
  expect(isWhole(t.state, t.map)).toBe(true);
  run(t, 160);
  expect(b.work!.got.stone).toBeGreaterThan(0);
  expect(t.undo()).toBe(true);
  expect(b.work!.stone).toBeUndefined();
  expect(has(store, 'stone')).toBe(stone.goods.stone!);
  expect(t.startStage(b.id, undefined, 'stone')).toBe('');
  // Advance the builders and carriers alone. The fixture has no food or water network.
  function finishStage() {
    for (let tick = 0; tick < 8 * MONTH && b.work!.running; tick++) {
      if (!(tick % 20)) stepCarts(t, b);
      stepWalkers(t);
      stepWorks(t, tick % MONTH);
    }
  }
  finishStage();
  expect(b.work!.done).toBe(3);
  expect(b.work!.got.stone).toBe(stone.goods.stone!);
  expect(isWhole(t.state, t.map)).toBe(true);
  b.work!.got.stone!++;
  expect(isWhole(t.state, t.map)).toBe(false);
  b.work!.got.stone!--;
  expect(t.startStage(b.id, undefined, 'baths')).toBe('');
  finishStage();
  expect(b.work).toMatchObject({ done: 4, stone: true, answer: 'baths' });
  expect(isWhole(t.state, t.map)).toBe(true);
  expect(t.startStage(b.id)).toBe('');
  t.undo();
  expect(b.work?.answer).toBe('baths');
  expect(waterAt(t, b, 4)).toBe(60);
  expect(waterAt(t, b, 5)).toBe(stone.water);
});

test('a mayor buys quiet only where it helps, even after a fire changes another cart route', () => {
  const { t, home, at, homes, store } = hillside();
  openBank(t, 'quiet');
  expect(quietStreet(t)).toBeUndefined();
  runFed(t, [...homes, home], 5);
  expect(has(store, 'stone')).toBeGreaterThanOrEqual(LOAD);
  expect(t.state.freePlay!.trade.orders.cortona.stone).toBeUndefined();
  expect(quietStreet(t)?.quieter).toContain(home.id);
  expect(flow(t, 'stone').used).toBe(20);
  expect(hasNeed(t, home, 'quiet')).toBe(true);
  const other = put(t, 'store', 8, 21);
  other.site = 0;
  t.rebuild();
  burnDown(t, other);
  expect(t.busy[at(15)]).toBe(0);
  expect(hasNeed(t, home, 'quiet')).toBe(true);
  expect(quietStreet(t)).toBeUndefined();
});

test('a 3 by 3 quarry raises dust equally on both sides until the last cut', () => {
  const { t, tile } = hillside();
  const quarry = put(t, 'quarry', 25, 17);
  quarry.site = 0;
  const west = put(t, 'plot', 21, 18);
  const east = put(t, 'plot', 30, 18);
  t.rebuild();
  for (const home of [west, east]) expect(hasNeed(t, home, 'air')).toBe(false);
  t.state.freePlay!.cut = { [tile]: stoneAt(t, tile)!.loads };
  for (const home of [west, east]) expect(hasNeed(t, home, 'air')).toBe(true);
});

test('a diverted ox cart returns the remaining half block, which can still leave the quarry', () => {
  const { t, store, at } = hillside();
  const other = put(t, 'store', 12, 17);
  const quarry = put(t, 'quarry', 25, 17);
  other.site = quarry.site = 0;
  t.setOrder(store.id, 'stone', { kind: 'takes', loads: 1 });
  t.setOrder(other.id, 'stone', { kind: 'takes', loads: 1 });
  t.rebuild();
  store.stock.stone = LOAD / 2;
  quarry.stock.stone = LOAD;
  stepCarts(t, quarry);
  t.setOrder(other.id, 'stone', { kind: 'refuses', loads: 0 });
  t.remove(at(20));
  expect(has(quarry, 'stone')).toBe(LOAD / 2);
  expect(isWhole(t.state, t.map)).toBe(true);
  t.pave([at(20)]);
  t.setOrder(store.id, 'stone', { kind: 'takes', loads: 2 });
  stepCarts(t, quarry);
  expect(t.state.walkers.find((w) => w.bld === quarry.id)?.units).toBe(LOAD / 2);
});
