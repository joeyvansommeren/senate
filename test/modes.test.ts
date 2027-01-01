// The three modes, and the commands and questions that only free play has.
import { expect, test } from 'bun:test';
import { STAFF_GROUPS, STAFF_ORDER } from '../src/data/buildings';
import { GOOD_DEFS, GOODS, LOAD, ROOM } from '../src/data/goods';
import { ARRETIUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { TEST_MAPS } from '../src/data/maps/test';
import { FREE_PLAY_START, MODES } from '../src/data/modes';
import { PARTNER_DEFS } from '../src/data/trade';
import { today } from '../src/sim/calendar';
import { crossingLine } from '../src/sim/crossingLine';
import { buildCrossing, crossingOffers } from '../src/sim/crossings';
import { stockOf } from '../src/sim/goods';
import { loadTown, saveTown } from '../src/sim/save';
import { staffRows } from '../src/sim/staff';
import { orderOf } from '../src/sim/stores';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import type { State } from '../src/sim/types';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

const freeTown = () => new Town(VALLEY);

test('a map says how it is played, and a town remembers it', () => {
  expect(new Town(ARRETIUM).state.mode).toBe('story');
  expect(new Town(TEST_MAPS[0]).state.mode).toBe('test');
  for (const map of FREE_MAPS) expect(new Town(map).state.mode).toBe('freePlay');
  const { state } = freeTown();
  expect([state.mode, state.story, state.money]).toEqual(['freePlay', null, FREE_PLAY_START.coins]);
  expect(stockOf(freeTown(), 'grain')).toBe(FREE_PLAY_START.grainLoads * LOAD);
  expect(today(freeTown())).toMatchObject({ month: 3, year: FREE_PLAY_START.year });
  expect(tools(freeTown())).toContain('weaver');
});

test('free play can be saved and opened, and a damaged one is refused', () => {
  const t = freeTown();
  for (let i = 0; i < 2000; i++) t.step();
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 2 });
  const text = saveTown(t);
  expect(JSON.stringify(loadTown(text).town!.state)).toBe(JSON.stringify(t.state));
  const damage: ((state: State) => unknown)[] = [
    (state) => Object.assign(state, { freePlay: null }),
    (state) => Object.assign(state, { mode: 'war' }),
    (state) => Object.assign(state, { mode: 'story' }),
    (state) => Object.assign(state, { mode: 'test' }),
    (state) => state.freePlay!.staffOrder.pop(),
    (state) => Object.assign(state.freePlay!.felled, { '-4': 1 }),
    (state) => Object.assign(state.freePlay!.trade.orders.pisae, { gold: { kind: 'sell', loads: 1 } }),
    (state) => Object.assign(state.freePlay!.trade.orders.pisae, { wool: { kind: 'gift', loads: 1 } }),
    (state) => Object.assign(state.freePlay!.trade.done.cortona, { sold: { pork: 'all' } }),
    (state) => Object.assign(state.blds[0], { orders: { clay: { kind: 'eats', loads: 1 } } }),
    (state) => Object.assign(state.blds[0], { meals: ['stone'] }),
    (state) => Object.assign(state.blds[0], { land: [-1] }),
  ];
  damage.forEach((change, i) => {
    const save = JSON.parse(text);
    change(save.state);
    expect(loadTown(JSON.stringify(save)), `damage ${i}`).toEqual({ town: null, problem: 'damaged' });
  });
});

test('each good has a keeper, and the first orders fill each keeper once', () => {
  for (const good of GOODS) expect(GOOD_DEFS[good].keepers.length).toBeGreaterThan(0);
  for (const [kind, room] of Object.entries(MODES.freePlay.sharedRoom)) {
    const kept = GOODS.filter((good) => GOOD_DEFS[good].keepers.includes(kind as never));
    expect(kept.reduce((sum, good) => sum + GOOD_DEFS[good].share * LOAD, 0)).toBe(room);
  }
  // The gap between the two prices stops trade in circles.
  for (const [good, { sells = 0, costs }] of Object.entries(GOOD_DEFS))
    if (costs !== undefined) expect(costs).toBeGreaterThan(sells);
    // Nobody brings these, so there is no circle.
    else for (const { sells: brings } of Object.values(PARTNER_DEFS)) expect(brings).not.toHaveProperty(good);
  expect(Object.keys(ROOM)).toEqual(expect.arrayContaining(['beans', 'pigs', 'sheep', 'landing', 'weaver']));
});

test('every building with workers is in one group', () => {
  const all = Object.values(STAFF_GROUPS).flat();
  expect(new Set(all).size).toBe(all.length);
  for (const kind of STAFF_ORDER) expect(all).toContain(kind);
});

test(
  'the player gives orders in free play, and nowhere else',
  inOldMoney(() => {
    const t = freeTown();
    t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 2 });
    // Pisae does not sell pottery, and nobody trades bread.
    t.setTrade('pisae', 'pottery', { kind: 'buy', loads: 9 });
    t.setTrade('pisae', 'bread', { kind: 'sell', loads: 1 });
    const rows = tradeRows(t);
    expect(rows.find((row) => row.partner === 'pisae' && row.good === 'pottery')).toMatchObject({
      way: 'sell',
      order: { kind: 'sell', loads: 2 },
      price: 70,
      most: 4 * LOAD,
    });
    expect(rows.some((row) => row.good === 'bread')).toBe(false);

    t.setStaffOrder(['services', 'food', 'stores', 'works', 'workshops']);
    t.setStaffOrder(['services', 'services', 'stores', 'works', 'workshops']);
    expect(staffRows(t).map(({ group }) => group)).toEqual([
      'services',
      'food',
      'stores',
      'works',
      'workshops',
    ]);

    const story = new Town(ARRETIUM);
    story.setTrade('pisae', 'pottery', { kind: 'sell', loads: 2 });
    story.setStaffOrder(['services', 'food', 'stores', 'works', 'workshops']);
    expect([tradeRows(story), staffRows(story)]).toEqual([[], []]);
  }),
);

test('a store keeps the orders that it takes', () => {
  const t = freeTown();
  t.state.blds.push({ ...structuredClone(t.state.blds[0]), id: 90, kind: 'store', x: 20, y: 20 });
  t.rebuild();
  const store = t.bld(90)!;
  t.setOrder(90, 'clay', { kind: 'fetches', loads: 99 });
  t.setOrder(90, 'grain', { kind: 'takes', loads: 3 });
  expect(orderOf(store, 'clay')).toEqual({ kind: 'fetches', loads: 24 });
  expect(orderOf(store, 'wood')).toEqual({ kind: 'takes', loads: GOOD_DEFS.wood.share });
  expect(store.orders).toEqual({ clay: { kind: 'fetches', loads: 24 } });
});

test('beauty and crossings belong to free play', () => {
  const { story, freePlay, test: map } = MODES;
  expect([story.beauty, freePlay.beauty, map.beauty]).toEqual([false, true, false]);
  expect([story.crossings, freePlay.crossings, map.crossings]).toEqual([false, true, false]);
  const t = freeTown();
  const bank = t.map.terrain.findIndex(
    (_, tile) => !!crossingLine(t.map, tile, tile + 5 * t.map.size, 'ferry'),
  );
  expect(bank).toBeGreaterThan(0);
  const episode = new Town(ARRETIUM);
  expect(crossingOffers(episode, bank, bank + 5 * t.map.size)).toEqual([]);
  expect(buildCrossing(episode, bank, bank + 5 * t.map.size, 'ferry')).toBeNull();
  // A town without a crossing is saved as it always was.
  expect(t.state.freePlay).not.toHaveProperty('crossings');
});
