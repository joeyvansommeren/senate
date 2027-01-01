// Stores, orders and carts in free play.
import { expect, test } from 'bun:test';
import { GOODS, LOAD, ROOM } from '../src/data/goods';
import { MODES } from '../src/data/modes';
import { MONTH, SCHEDULE } from '../src/data/year';
import { waiting } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { comingTo, countPromises, goingFrom } from '../src/sim/promises';
import { orderOf, roomFor, storeRows } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import type { Bld, Good, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import {
  Books,
  familyOf,
  finishSites,
  inTown,
  MAIN,
  put,
  run,
  runFed,
  SMALL,
  settlers,
  valley,
  village,
} from './small-valley';

const cartsOf = (t: Town, b: Bld) => t.state.walkers.filter((w) => w.job === 'cart' && w.bld === b.id);
const twoLooks = 2 * SCHEDULE.cartEvery;

/** Two stores and nothing that makes goods. */
function twoStores(people = 10) {
  const t = valley('freePlay');
  const homes = settlers(t, people);
  t.pause(familyOf(t).id, true);
  const [near, far] = [put(t, 'store', 8, 21), put(t, 'store', 20, 17)];
  finishSites(t);
  return { t, homes, near, far };
}

test('all goods of a store share its room, and no order goes over it', () => {
  const { t, near } = twoStores();
  const room = MODES.freePlay.sharedRoom.store!;
  near.stock = { clay: room - 30 };
  t.setOrder(near.id, 'pottery', { kind: 'takes', loads: 24 });
  expect(roomFor(t, near, 'pottery')).toBe(30);
  expect(roomFor(t, near, 'clay')).toBe(0);
  t.setOrder(near.id, 'pottery', { kind: 'takes', loads: 1 });
  expect(roomFor(t, near, 'pottery')).toBe(LOAD);
  t.setOrder(near.id, 'pottery', { kind: 'refuses', loads: 0 });
  expect(roomFor(t, near, 'pottery')).toBe(0);
  expect(storeRows(t, near).map(({ good }) => good)).toEqual([
    'clay',
    'wood',
    'pottery',
    'wool',
    'cloth',
    'stone',
    'wine',
    'oil',
    'brick',
    'bronze',
    'marble',
  ]);
});

test('two carts never take the same load, and a need may come from two stores', () => {
  const { t, homes, near, far } = twoStores();
  const kilns = [put(t, 'kiln', 12, 21), put(t, 'kiln', 14, 21)];
  finishSites(t);
  for (const kiln of kilns) kiln.stock = { wood: ROOM.kiln!.wood };
  near.stock = { clay: 25 };
  far.stock = { clay: 35 };
  run(t, twoLooks);
  // One goes to the near store, the other one to the far store.
  const trips = kilns.map((kiln) => cartsOf(t, kiln)[0]).map(({ place, wanted }) => [place, wanted]);
  expect(trips).toContainEqual([near.id, 25]);
  expect(trips).toContainEqual([far.id, 35]);
  expect([goingFrom(t, near.id, 'clay'), goingFrom(t, far.id, 'clay')]).toEqual([25, 35]);
  runFed(t, homes, 1);
  expect(kilns.every((kiln) => kiln.fire)).toBe(true);
  expect([near.stock.clay, far.stock.clay]).toEqual([0, 0]);
});

test('two loads never go for the same room', () => {
  const { t, near, far } = twoStores();
  const kilns = [put(t, 'kiln', 12, 21), put(t, 'kiln', 14, 21)];
  finishSites(t);
  t.setOrder(far.id, 'pottery', { kind: 'refuses', loads: 0 });
  t.setOrder(near.id, 'pottery', { kind: 'takes', loads: 1 });
  for (const kiln of kilns) kiln.stock = { pottery: 20 };
  run(t, twoLooks);
  expect(kilns.map((kiln) => cartsOf(t, kiln).length).sort()).toEqual([0, 1]);
  expect(comingTo(t, near.id, 'pottery')).toBe(20);
  expect(roomFor(t, near, 'pottery')).toBe(0);
});

test('what was promised is free again when the trip ends early', () => {
  const start = () => {
    const { t, near } = twoStores();
    const kiln = put(t, 'kiln', 14, 21);
    finishSites(t);
    near.stock = { clay: 40 };
    run(t, twoLooks);
    expect(goingFrom(t, near.id, 'clay')).toBe(40);
    return { t, near, kiln };
  };
  for (const end of [
    (t: Town) => t.remove(tileAt(t, 11, MAIN)),
    (t: Town, kiln: Bld) => t.remove(tileAt(t, kiln.x, kiln.y)),
  ]) {
    const { t, near, kiln } = start();
    end(t, kiln);
    expect(goingFrom(t, near.id, 'clay')).toBe(0);
    expect(near.stock.clay).toBe(40);
  }
  // The store itself goes away: the cart turns round, and does not walk to a place that is gone.
  const { t, near, kiln } = start();
  t.remove(tileAt(t, near.x, near.y));
  expect(cartsOf(t, kiln)[0].place).toBeUndefined();
  expect(comingTo(t, kiln.id, 'clay')).toBe(0);
});

test('a store that fetches takes from others, but never from one that fetches too', () => {
  const { t, homes, near, far } = twoStores();
  near.stock = { clay: 100 };
  t.setOrder(far.id, 'clay', { kind: 'fetches', loads: 3 });
  t.setOrder(near.id, 'clay', { kind: 'fetches', loads: 5 });
  runFed(t, homes, 1);
  expect([near.stock.clay, far.stock.clay ?? 0]).toEqual([100, 0]);
  t.setOrder(near.id, 'clay', { kind: 'takes', loads: 5 });
  runFed(t, homes, 1);
  expect([near.stock.clay, far.stock.clay]).toEqual([40, 60]);
});

test('a store clears a good out to the last unit, and refuses it from then on', () => {
  const { t, homes, near, far } = twoStores();
  near.stock = { clay: 87, wood: 20 };
  t.setOrder(near.id, 'clay', { kind: 'clears', loads: 0 });
  t.setOrder(far.id, 'clay', { kind: 'takes', loads: 10 });
  runFed(t, homes, 2);
  expect([near.stock.clay, near.stock.wood, far.stock.clay]).toEqual([0, 20, 87]);
  expect(orderOf(near, 'clay').kind).toBe('refuses');
});

test('a cart keeps its promise when the order changes on the way', () => {
  const { t, homes, near, far } = twoStores();
  const kiln = put(t, 'kiln', 14, 21);
  finishSites(t);
  t.setOrder(far.id, 'pottery', { kind: 'refuses', loads: 0 });
  kiln.stock = { pottery: 40 };
  run(t, twoLooks);
  expect(comingTo(t, near.id, 'pottery')).toBe(40);
  t.setOrder(near.id, 'pottery', { kind: 'refuses', loads: 0 });
  runFed(t, homes, 0.5);
  expect(near.stock.pottery).toBe(40);
});

test('who waits because of an order says which place refuses the good', () => {
  const { t, homes, near, far } = twoStores();
  const pit = put(t, 'claypit', 5, 21);
  const kiln = put(t, 'kiln', 14, 21);
  finishSites(t);
  for (const store of [near, far]) t.setOrder(store.id, 'clay', { kind: 'refuses', loads: 0 });
  runFed(t, homes, 3);
  expect(waiting(t, pit)).toBe('The store refuses clay');
  expect(waiting(t, kiln)).toBe('The store refuses clay');
  // A store that is only full does not refuse.
  t.setOrder(near.id, 'clay', { kind: 'takes', loads: 1 });
  near.stock.clay = LOAD;
  expect(waiting(t, pit)).toContain('No store has room');
});

test('new producers need no code for their carts', () => {
  const { t, homes, near } = twoStores(16);
  const granary = put(t, 'granary', 25, 21);
  const beans = put(t, 'beans', 25, 33);
  const weaver = put(t, 'weaver', 12, 21);
  finishSites(t);
  beans.stock = { beans: 60 };
  near.stock = { wool: 40 };
  runFed(t, homes, 1);
  expect(granary.stock.beans).toBe(60);
  expect(weaver.stock.wool).toBeGreaterThan(20);
  runFed(t, homes, 2);
  expect(inTown(t, 'cloth')).toBeGreaterThanOrEqual(20);
});

// ---------- every unit, whatever the player does ----------
/** The same numbers each time. */
function dice(seed: number) {
  let now = seed;
  return (below: number) => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((now / 0x7fffffff) * below) % below;
  };
}
/** One thing that a restless player could do now. */
function doSomething(t: Town, roll: (below: number) => number) {
  const { blds } = t.state;
  const b = blds[roll(blds.length)];
  const good = GOODS[roll(GOODS.length)];
  const kinds = ['takes', 'fetches', 'refuses', 'clears'] as const;
  const what = roll(11);
  if (what === 0) t.remove(tileAt(t, b.x, b.y));
  if (what === 1) t.remove(tileAt(t, 3 + roll(36), MAIN));
  if (what === 2) t.pave(Array.from({ length: 38 }, (_, i) => tileAt(t, 3 + i, MAIN)));
  if (what === 3 || what === 4) t.undo();
  if (what === 5) t.pause(b.id, !b.paused);
  if (what === 6)
    for (const store of blds)
      t.setOrder(store.id, GOODS[roll(GOODS.length)], { kind: kinds[roll(4)], loads: roll(12) });
  if (what === 7)
    for (const kind of ['store', 'granary', 'kiln', 'weaver'] as const) t.place(kind, 5 + roll(30), MAIN + 1);
  if (what === 9) t.place('quay', 25, 27);
  if (what === 10)
    for (const partner of ['pisae', 'cortona'] as const)
      t.setTrade(partner, good, { kind: (['none', 'sell', 'buy'] as const)[roll(3)], loads: roll(9) });
  if (what === 8) for (const o of blds) o.paused = false;
  return good;
}
function checkStores(t: Town, when: string) {
  const fresh = countPromises(t.state.walkers);
  for (const b of t.state.blds) {
    for (const good of GOODS) {
      expect(b.stock[good] ?? 0, `${when}: ${good} in ${b.kind} ${b.id}`).toBeGreaterThanOrEqual(0);
      expect(comingTo(t, b.id, good), when).toBe(fresh.coming.get(b.id)?.[good] ?? 0);
      expect(goingFrom(t, b.id, good), when).toBe(fresh.going.get(b.id)?.[good] ?? 0);
      expect(goingFrom(t, b.id, good), when).toBeLessThanOrEqual(b.stock[good] ?? 0);
    }
    const room = t.rules.sharedRoom[b.kind];
    if (!room) continue;
    const all = GOODS.reduce((sum, good) => sum + (b.stock[good] ?? 0) + comingTo(t, b.id, good), 0);
    expect(all, `${when}: ${b.kind} ${b.id}`).toBeLessThanOrEqual(room);
  }
}

for (const seed of [3, 14, 159, 2653])
  test(`every unit has its place under any mix of commands, saves and loads (${seed})`, () => {
    const roll = dice(seed);
    let t = village('freePlay');
    for (const [kind, x, y] of [
      ['store', 30, 17],
      ['granary', 30, 21],
      ['weaver', 34, 21],
      ['quay', 25, 27],
      ['pigs', 22, 26],
      ['beans', 21, 21],
    ] as const)
      put(t, kind, x, y);
    t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 1 });
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
    t.setTrade('cortona', 'cloth', { kind: 'sell', loads: 0 });
    t.setTrade('cortona', 'beans', { kind: 'buy', loads: 3 });
    const books = new Books(t);
    books.run(2 * MONTH);
    for (let turn = 0; turn < 150; turn++) {
      const when = `turn ${turn}`;
      if (turn % 10 === 0) {
        // Goods that no building here makes yet.
        const good = (['wool', 'cloth'] as Good[])[roll(2)];
        const store = t.state.blds.find((b) => b.kind === 'store' && roomFor(t, b, good) >= 30);
        if (store) {
          store.stock[good] = (store.stock[good] ?? 0) + 30;
          t.state.flows[good].made[11] += 30;
        }
      }
      doSomething(t, roll);
      checkStores(t, when);
      books.run(20 + roll(400));
      checkStores(t, when);
      for (const good of GOODS) {
        const { there, should } = books.check(good);
        expect(`${when} ${good} ${there}`).toBe(`${when} ${good} ${should}`);
      }
      if (turn % 7 === 0) {
        const state: State = JSON.parse(JSON.stringify(t.state));
        expect(isWhole(state, SMALL), when).toBe(true);
        books.t = t = new Town(SMALL, state);
      }
    }
  }, 20000);
