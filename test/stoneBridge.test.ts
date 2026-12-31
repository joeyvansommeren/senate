import { expect, test } from 'bun:test';
import { CROSSINGS } from '../src/data/crossings';
import { LOAD } from '../src/data/goods';
import { MONTH, TILE_TICKS } from '../src/data/year';
import { masonryAt, stepCrossings } from '../src/sim/crossingSites';
import {
  bays,
  buildCrossing,
  crossingOffers,
  crossingSentence,
  crossingTraffic,
  damageCrossing,
} from '../src/sim/crossings';
import { flow } from '../src/sim/goods';
import { pathBetween } from '../src/sim/ground';
import { usualIncome } from '../src/sim/money';
import { send, stepWalkers } from '../src/sim/people';
import { staffRows } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { canSail } from '../src/sim/ways';
import { isWhole } from '../src/sim/whole';
import { river } from './crossing-town';
import { during, playWith } from './switches';

playWith({ stone: true });

function banks(width = 5, vertical = false) {
  const town = river(width, vertical);
  const { t, from, to, store } = town;
  store.stock = { wood: (width * LOAD) / 2, stone: Math.min(CROSSINGS.stone.stone * width, 16) * LOAD };
  const offer = () => crossingOffers(t, from, to).find(({ kind }) => kind === 'stone');
  const build = () => buildCrossing(t, from, to, 'stone');
  return { ...town, offer, build };
}

test('stone is optional and its cost, clearance and working months follow the span', () => {
  const { offer, build } = banks();
  during({ stone: false }, () => {
    expect(offer()).toBeUndefined();
    expect(build()).toBeNull();
  });
  for (let width = 1; width <= 14; width++) {
    const { t, from, to, offer } = banks(width);
    const arches = bays(width).length;
    expect(offer()).toMatchObject({
      cost: CROSSINGS.stone.coins * width,
      wood: width / 2,
      stone: CROSSINGS.stone.stone * width,
      hands: 10,
      arches,
      piers: arches - 1,
      months: arches * 2 - 1,
      stops: width < 3 ? 'boats' : 'ships',
    });
    const high = crossingOffers(t, from, to).find(({ kind }) => kind === 'timberHigh');
    if (high) expect(offer()!.capacity).toBe(2 * high.capacity);
  }
  expect(banks(15).offer()).toBeUndefined();
});

test('both goods must be within reach and free of promises, and undo returns both', () => {
  const { t, store, from, build, offer } = banks();
  const money = t.state.money;
  const before = { ...store.stock };
  send(t, 'cart', store.id, [from], { place: store.id, carry: 'stone', wanted: LOAD });
  expect(offer()!.why).toContain('1 load of stone');
  expect(build()).toBeNull();
  expect(store.stock).toEqual(before);
  t.state.walkers = [];
  t.state.roads[from - 2] = 0;
  t.rebuild(true);
  expect(build()).toBeNull();
  expect(store.stock).toEqual(before);
  t.state.roads[from - 2] = 1;
  t.rebuild(true);
  expect(build()).not.toBeNull();
  expect(t.state.money).toBe(money - 5 * CROSSINGS.stone.coins);
  expect(store.stock).toEqual({ wood: 0, stone: 0 });
  expect(flow(t, 'stone').used).toBe(5 * CROSSINGS.stone.stone * LOAD);
  expect(t.undo()).toBe(true);
  expect(store.stock).toEqual(before);
  expect(t.state.money).toBe(money);
  expect(flow(t, 'stone').used).toBe(0);
  expect(flow(t, 'wood').used).toBe(0);
});

// Keep the crew fixed. Only the season, the site and its payroll run here.
function work(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    t.state.tick++;
    stepCrossings(t);
  }
}

test('a late pier waits unpaid through winter, even after a save, while arches can rise all year', () => {
  const { t, from, to, offer, build } = banks();
  t.state.tick = 6 * MONTH - 1; // Last tick of August, one summer month left.
  const plan = offer()!;
  expect(plan.waitTicks).toBe(8 * MONTH);
  const income = usualIncome(t);
  const c = build()!;
  const jobs = () => staffRows(t).find(({ group }) => group === 'works')!;
  expect(jobs().filled).toBe(10);
  expect(usualIncome(t)).toBeCloseTo(income - 10);
  work(t, MONTH + 1);
  expect(jobs()).toMatchObject({ jobs: 0, filled: 0 });
  expect(c.staffed).toBe(false);
  expect(usualIncome(t)).toBeCloseTo(income);
  expect(crossingSentence(t, c)).toContain('June');
  expect(masonryAt(t, c)).toEqual({ part: 'pier', number: 2, total: 2, waits: true });
  expect(isWhole(t.state, t.map)).toBe(true);
  const copy = new Town(t.map, structuredClone(t.state));
  const resumed = copy.state.freePlay!.crossings![0];
  work(t, 8 * MONTH - 1);
  expect(c.ticksLeft).toBe(4 * MONTH);
  work(t, MONTH);
  expect(masonryAt(t, c)?.part).toBe('arch');
  work(t, 3 * MONTH);
  work(copy, 12 * MONTH - 1);
  expect(resumed).toEqual(c);
  expect(c.ticksLeft).toBe(0);
  expect(pathBetween(t, [from], [to], true)).toHaveLength(7);
  expect(damageCrossing(t, c, 0)).toBe(false);
  expect(usualIncome(t)).toBeCloseTo(income);
});

test('a stone arch needs no river crew if both ends rest on the banks', () => {
  for (const width of [1, 2, 3]) {
    const { t, from, build, offer } = banks(width);
    expect(offer()!.waitTicks).toBe(0);
    const c = build()!;
    work(t, MONTH);
    expect(c.ticksLeft).toBe(0);
    expect(canSail(t, from + 1)).toBe(width === 3);
    expect(canSail(t, from + 1, true)).toBe(false);
    expect(isWhole(t.state, t.map)).toBe(true);
    c.damagedBay = 0;
    expect(isWhole(t.state, t.map)).toBe(false);
  }
});

test('three stores supply the widest bridge and its five piers take two summers', () => {
  const { t, home, build, offer, store } = banks(14);
  home.floors = 8;
  const others = [t.place('store', 2, 13)!, t.place('store', 6, 13)!];
  store.stock.stone = 4 * LOAD;
  for (const other of others) Object.assign(other, { site: 0, stock: { stone: 5 * LOAD } });
  t.rebuild();
  const plan = offer()!;
  expect(plan.why).toBe('');
  expect(plan.waitTicks).toBe(11 * MONTH - 1);
  const c = build()!;
  expect([store, ...others].map((s) => s.stock.stone)).toEqual([0, 0, 0]);
  work(t, plan.ticks + plan.waitTicks! - 1);
  expect(c.ticksLeft).toBe(1);
  work(t, 1);
  expect(c.ticksLeft).toBe(0);
});

test('opposing carts meet over a boat, while a second cart in the same lane waits', () => {
  for (const vertical of [false, true]) {
    const { t, home, from, to, build } = banks(5, vertical);
    const c = build()!;
    c.ticksLeft = 0;
    t.rebuild(true);
    const path = pathBetween(t, [from], [to], true)!;
    const outward = send(t, 'cart', home.id, path);
    const behind = send(t, 'cart', home.id, path);
    const inward = send(t, 'merchant', home.id, [...path].reverse());
    for (let i = 0; i < TILE_TICKS * 4; i++) stepWalkers(t);
    expect(outward.i).toBeGreaterThan(0);
    expect(inward.i).toBe(outward.i);
    expect(behind.i).toBe(0);
    expect(crossingTraffic(t, c).cartsWaiting).toBe(1);
    expect(canSail(t, path[outward.i])).toBe(true);
    expect(path[outward.i]).toBe(inward.path[inward.i]);
  }
});
