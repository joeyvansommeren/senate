import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { closeCrossing } from '../src/sim/crossings';
import { countMade } from '../src/sim/goods';
import { paveWithStone } from '../src/sim/paving';
import { send } from '../src/sim/people';
import { buildAgain, burnDown, clearRuin, ruinsOf } from '../src/sim/ruins';
import { checkRefund, checkTruths } from '../tools/random-truths';
import { ready, river, run } from './crossing-town';

test('a roll of both books drops old entries, keeps the closing month and catches unrecorded changes', () => {
  const { t, store } = river(5);
  t.state.coins!.building![0] = -46;
  t.state.flows.wood.used[0] = 17;
  t.state.flows.wood.made[11] = 40;
  const before = structuredClone(t.state);
  run(t, MONTH + 1);
  checkTruths(t, before, 'time 841');
  t.state.money += 0.1;
  expect(() => checkTruths(t, before, 'time 841')).toThrow('Money changed');
  t.state.money -= 0.1;
  store.stock.wood! -= 1;
  expect(() => checkTruths(t, before, 'time 841')).toThrow('wood changed');
  store.stock.wood! += 1;
  t.state.flows.wood.used[0]++;
  expect(() => checkTruths(t, before, 'time 841')).toThrow('closed month');
});

test('the trader brings his own grain but our goods in his cart count until the gate', () => {
  const { t, store, from } = river(5);
  store.stock = { wool: 13, pottery: 9 };
  const before = structuredClone(t.state);
  const trip = { partner: 'pisae' as const, load: { wool: 13, pottery: 9 }, stops: [], year: -27 };
  store.stock = {};
  send(t, 'merchant', 0, [from], { trip, carry: 'wool', units: 22 });
  const incoming = {
    ...trip,
    load: {},
    stops: [{ place: store.id, good: 'grain' as const, way: 'in' as const, units: LOAD }],
  };
  send(t, 'merchant', 0, [from], { trip: incoming, place: store.id, carry: 'grain', units: LOAD });
  checkTruths(t, before, 'trade');
  trip.load.pottery--;
  expect(() => checkTruths(t, before, 'trade')).toThrow('pottery changed');
});

test('stone leaves the book at a fire, comes back from the ruin, and is never cut twice', () => {
  const { t, store } = river(5);
  store.stock.stone = LOAD;
  const before = structuredClone(t.state);
  burnDown(t, store);
  checkTruths(t, before, 'fire');
  const burnt = structuredClone(t.state);
  const risen = buildAgain(t, store.id)!;
  checkTruths(t, burnt, 'rebuild');
  risen.stock.stone! += LOAD;
  countMade(t, 'stone', LOAD);
  expect(() => checkTruths(t, burnt, 'rebuild')).toThrow('Stone cut');
});

test('an immediate refund must give back the stone even if the book balances without it', () => {
  const { t, store, from } = river(5);
  store.stock.stone = LOAD;
  const before = structuredClone(t.state);
  expect(paveWithStone(t, [from])).toBe(true);
  checkTruths(t, before, 'fit');
  expect(() => checkRefund(before, t.state, 'fit')).toThrow('stone');
  const paved = structuredClone(t.state);
  t.undo();
  checkTruths(t, paved, 'undo');
  checkRefund(before, t.state, 'fit');
});

test('even while paused, salvaged blocks can fill the room for a later refund', () => {
  const { t, store, from } = river(5);
  const lost = t.place('store', 6, 13)!;
  lost.site = 0;
  lost.stock.stone = 2 * LOAD;
  store.stock = { stone: 4 * LOAD, wood: t.rules.sharedRoom.store! - 4 * LOAD };
  t.rebuild();
  burnDown(t, lost);
  const before = structuredClone(t.state);
  expect(paveWithStone(t, [from])).toBe(true);
  checkTruths(t, before, 'fit');
  const paid = structuredClone(t.state);
  expect(clearRuin(t, lost.id)).toBe(true);
  checkTruths(t, paid, 'clear');
  const cleared = structuredClone(t.state);
  t.undo();
  checkTruths(t, cleared, 'undo');
  checkRefund(paid, t.state, 'clear');
  const full = structuredClone(t.state);
  expect(store.stock.stone).toBe(4 * LOAD);
  expect(ruinsOf(t)[0].lost.stone!).toBeLessThan(2 * LOAD);
  // The salvage stays on the shelves. The earlier purchase returns its coins and only
  // the materials that fit. Its unreturned blocks remain in the book as used.
  t.undo();
  checkTruths(t, full, 'undo');
  expect(t.state.tick).toBe(before.tick);
  expect(t.state.money).toBe(before.money);
  expect(t.state.roads[from]).toBe(before.roads[from]);
  expect(store.stock.stone).toBe(4 * LOAD);
  expect(ruinsOf(t)[0].lost.stone).toBe(full.freePlay!.ruins![0].lost.stone);
});

test('a ferry may close mid-trip, but nobody walks on bare water, a lost street or a building', () => {
  const { t, c, from, at, home } = ready('ferry');
  const w = send(t, 'resident', home.id, [from, from + 1, from + 2], { i: 1, t: 1 });
  const before = structuredClone(t.state);
  closeCrossing(t, c, true);
  expect(t.state.walkers).toContain(w);
  checkTruths(t, before, 'close');
  w.t = 0;
  for (const tile of [at(11, 19), at(4, 17), at(1, 17)]) {
    w.path[w.i] = tile;
    expect(() => checkTruths(t, before, 'move')).toThrow('cannot stand');
  }
  w.path = [at(2, 16), at(2, 15)];
  w.i = 0;
  w.t = 1;
  expect(() => checkTruths(t, before, 'move')).toThrow('cannot step');
});

test('a home needs a real well, a cart a real stop, and an order a store that keeps that good', () => {
  const { t, home, store, from } = river(5);
  const before = structuredClone(t.state);
  home.at.water = store.id;
  expect(() => checkTruths(t, before, 'build')).toThrow('lost its water');
  delete home.at.water;
  const cart = send(t, 'cart', store.id, [from], { place: 999 });
  expect(() => checkTruths(t, before, 'build')).toThrow('no destination');
  cart.place = undefined;
  store.orders = { grain: { kind: 'takes', loads: 2 } };
  expect(() => checkTruths(t, before, 'store')).toThrow('Invalid order for grain');
});
