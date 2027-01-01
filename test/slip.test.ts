// The shipyard and the ships that it builds: goods, hands, seasons, mending, and the way over the sea.

import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GREAT } from '../src/data/greatWorks';
import { HULLS, type HullKind, MOST_OWN } from '../src/data/hulls';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { onTheWay, stockOf } from '../src/sim/goods';
import { doorsOf, placeProblem } from '../src/sim/ground';
import { boatsAshore } from '../src/sim/landing';
import { loadTown, saveTown } from '../src/sim/save';
import { boatsOf, isSound, leaks, shipsOf } from '../src/sim/ships';
import { shoreSide } from '../src/sim/shoreSide';
import { hullProblem, orderHull } from '../src/sim/slip';
import { jobsOf } from '../src/sim/staff';
import { newBuilding, rulesOf, Town } from '../src/sim/town';
import { setTrade } from '../src/sim/trade';
import type { Bld, Good } from '../src/sim/types';
import { isAway, setOctober, stormAtSea } from '../src/sim/voyages';
import { waterLayers } from '../src/view/waterPictures';
import { during, OLD_MONEY } from './switches';
import { harbour, live, ready, SEA } from './water-town';

/** A yard with a store that has everything, a landing and a quay. */
function yard() {
  const t = harbour();
  const store = ready(t, 'store', 12, 23, { wood: 14 * LOAD, cloth: 4 * LOAD });
  const slip = ready(t, 'slip', 20, SEA - 4);
  // What comes back finds room.
  store.orders = { wood: { kind: 'takes', loads: 20 } };
  store.stock.iron = 2 * LOAD;
  t.state.flows.iron ??= { made: new Array(12).fill(0), used: new Array(12).fill(0) };
  t.state.flows.iron.made[11] += 2 * LOAD;
  const landing = ready(t, 'landing', 12, SEA - 2);
  const quay = ready(t, 'quay', 30, SEA - 2);
  t.clearUndo();
  return { t, store, slip, landing, quay };
}
/** Made less used is what is there. */
const isWhole = (t: Town, good: Good) => {
  const { made, used } = t.state.flows[good]!;
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return Math.abs(sum(made) - sum(used) - stockOf(t, good) - onTheWay(t, good)) < 1e-6;
};
function build(t: Town, slip: Bld, kind: HullKind) {
  expect(orderHull(t, slip.id, kind)).toBe('');
  return live(t, 14, () => !slip.hull) / MONTH;
}

test('a yard stands with its stocks to deep water and beside a street, in an open town only', () => {
  const { t, slip } = yard();
  expect(shoreSide(t, slip)).toBe(0);
  expect(doorsOf(t, slip).length).toBeGreaterThan(0);
  expect(placeProblem(t, 'slip', 30, 21)).toBe('shore');
  const { ships } = rulesOf(t.state);
  expect(ships).toBe(true);
});

test('nobody hears of iron before the first yard, and everybody after it', () => {
  const t = harbour();
  expect(t.rules.goods).not.toContain('iron');
  expect(t.rules.partners.pisae.sells.iron).toBeUndefined();
  ready(t, 'slip', 20, SEA - 4);
  expect(t.rules.goods).toContain('iron');
  expect(t.rules.goods.length).toBeLessThanOrEqual(24);
  expect(t.rules.partners.pisae.sells.iron).toBe(10);
  // The same object each time.
  expect(t.rules).toBe(t.rules);
});

test('a boat takes its wood from the store, and the landing sends three', () => {
  const { t, slip, landing } = yard();
  const { coins } = HULLS.boat;
  const { money } = t.state;
  expect(boatsOf(t, landing)).toBe(2);
  const months = build(t, slip, 'boat');
  expect(months).toBeLessThan(2);
  expect(months).toBeGreaterThan(0.9);
  expect(shipsOf(t)).toHaveLength(1);
  expect(shipsOf(t)[0].home).toBe(landing.id);
  expect(boatsOf(t, landing)).toBe(3);
  expect(boatsAshore(t, landing)).toBeLessThanOrEqual(2);
  expect(money - t.state.money).toBeGreaterThanOrEqual(coins);
  expect(isWhole(t, 'wood')).toBe(true);
  expect(t.state.flows.wood.used.reduce((a, b) => a + b, 0)).toBe(1.25 * LOAD);
  // One more for each landing, and no more.
  expect(hullProblem(t, slip, 'boat')).not.toBe('');
});

test('the third boat brings half as much again in a year', () => {
  const catchOf = (extra: boolean) => {
    const { t, landing } = yard();
    const granary = ready(t, 'granary', 16, 23);
    granary.orders = { fish: { kind: 'takes', loads: 30 } };
    if (extra) t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'boat', since: 0, home: landing.id }];
    live(t, 8);
    return t.state.flows.fish.made.reduce((a, b) => a + b, 0);
  };
  const [two, three] = [catchOf(false), catchOf(true)];
  expect(two).toBeGreaterThan(100);
  expect(three / two).toBeGreaterThan(1.4);
  expect(three / two).toBeLessThan(1.6);
});

test('a coaster grows in six steps, and each of them has a picture of its own', () => {
  const { t, slip, quay } = yard();
  expect(orderHull(t, slip.id, 'coaster')).toBe('');
  const seen: string[] = [];
  const hands = new Set<number>();
  live(t, 14, () => {
    const [layer = ''] = waterLayers(slip);
    if (seen.at(-1) !== layer) seen.push(layer);
    hands.add(jobsOf(t, slip));
    return !slip.hull;
  });
  expect(seen.filter(Boolean)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `slip_coaster_${n}_0`));
  expect([...hands].sort((a, b) => a - b)).toEqual([4, 10]);
  const [ship] = shipsOf(t);
  expect(ship).toMatchObject({ kind: 'coaster', home: quay.id });
  for (const good of ['wood', 'cloth', 'iron'] as const) expect(isWhole(t, good), good).toBe(true);
  expect(t.state.flows.wood.used.reduce((a, b) => a + b, 0)).toBe(10 * LOAD);
});

test('no hull goes into the water in winter', () => {
  const { t, slip } = yard();
  live(t, 7.5);
  expect(today(t).month).toBe(10);
  expect(orderHull(t, slip.id, 'barge')).toBe('');
  live(t, 6, () => !slip.hull);
  expect(today(t).month).toBeGreaterThanOrEqual(3);
  expect(today(t).month).toBeLessThan(5);
  expect(shipsOf(t)).toHaveLength(1);
});

test('Undo gives coins and wood back until the first step is ready', () => {
  const { t, slip } = yard();
  const { money } = t.state;
  const wood = stockOf(t, 'wood');
  orderHull(t, slip.id, 'barge');
  expect(t.state.money).toBe(money - HULLS.barge.coins);
  live(t, 0.2);
  const spent = money - HULLS.barge.coins - t.state.money;
  t.undo();
  expect(slip.hull).toBeUndefined();
  expect(t.state.money).toBeCloseTo(money - spent, 5);
  expect(stockOf(t, 'wood') + onTheWay(t, 'wood')).toBe(wood);
  expect(isWhole(t, 'wood')).toBe(true);
  orderHull(t, slip.id, 'barge');
  live(t, 1.5);
  expect(slip.work!.done).toBeGreaterThan(0);
  t.undo();
  expect(slip.hull?.kind).toBe('barge');
});

test('she leaks in her last year, the yard mends her in winter, and without it she rests', () => {
  const { t, slip, quay } = yard();
  const years = HULLS.barge.soundYears;
  t.state.tick = (years - 1) * 12 * MONTH + 1;
  t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'barge', since: 0, home: quay.id }];
  const [ship] = shipsOf(t);
  expect(leaks(t, ship)).toBe(true);
  expect(isSound(t, ship)).toBe(true);
  t.pause(slip.id, true);
  live(t, 13);
  expect(isSound(t, ship)).toBe(false);
  expect(isAway(t, ship)).toBe(false);
  t.pause(slip.id, false);
  live(t, 11, () => ship.since > 0);
  expect([11, 12, 1, 2, 3]).toContain(today(t).month);
  expect(isSound(t, ship)).toBe(true);
});

test('our barge sails in the place of the partner, and saves the way', () => {
  const sale = (own: boolean) => {
    const { t, store, quay } = yard();
    store.stock = { pottery: 8 * LOAD };
    if (own) t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'barge', since: 0, home: quay.id }];
    expect(setTrade(t, 'pisae', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
    let ours = 0;
    let coins = 0;
    live(t, 6, () => {
      ours = Math.max(ours, t.state.walkers.filter(({ trip }) => trip?.own !== undefined).length);
      return false;
    });
    coins = t.state.coins?.sold?.reduce((a, b) => a + b, 0) ?? 0;
    const sold = t.state.freePlay!.trade.done.pisae.sold.pottery ?? 0;
    return { ours, coins, sold, t };
  };
  // At prices that stand still, so that only the carriage is between them.
  const [his, ours] = during(OLD_MONEY, () => [sale(false), sale(true)]);
  expect(his.ours).toBe(0);
  expect(ours.ours).toBe(1);
  expect(ours.sold).toBe(his.sold);
  expect(ours.coins - his.coins).toBeCloseTo((ours.sold / LOAD) * 6, 5);
});

test('she stays at home in October, unless the player lets her go, and a storm takes half', () => {
  const inOctober = (goes: boolean) => {
    const { t, store, quay } = yard();
    store.stock = { pottery: 8 * LOAD };
    t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'coaster', since: 0, home: quay.id }];
    const [ship] = shipsOf(t);
    setOctober(t, ship.id, goes);
    t.state.tick = 6 * MONTH;
    setTrade(t, 'pisae', 'pottery', { kind: 'sell', loads: 0 });
    const w = () => t.state.walkers.find(({ trip }) => trip?.own === ship.id);
    live(t, 1.4, () => !!w() && w()!.i > 2);
    return { t, ship, w };
  };
  expect(inOctober(false).w()).toBeUndefined();
  const { t, ship, w } = inOctober(true);
  const loaded = w()!.trip!.load.pottery!;
  expect(loaded).toBeGreaterThan(0);
  const sold = () => t.state.freePlay!.trade.done.pisae.sold.pottery;
  expect(sold()).toBe(loaded);
  stormAtSea(t);
  // He never had what lies in the sea, so it counts for no limit.
  expect(sold()).toBe(loaded - Math.floor(loaded / 2));
  expect(w()!.trip!.load.pottery).toBe(loaded - Math.floor(loaded / 2));
  expect(ship.torn).toBe(true);
  live(t, 2, () => !w());
  expect(isAway(t, ship)).toBe(false);
  expect(isSound(t, ship)).toBe(false);
});

test('with the light for the ships the storm takes nothing from her', () => {
  const { t, store, quay } = yard();
  store.stock = { pottery: 8 * LOAD };
  t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'coaster', since: 0, home: quay.id }];
  const [ship] = shipsOf(t);
  setOctober(t, ship.id, true);
  t.state.tick = 6 * MONTH;
  setTrade(t, 'pisae', 'pottery', { kind: 'sell', loads: 0 });
  const w = () => t.state.walkers.find(({ trip }) => trip?.own === ship.id);
  live(t, 1.4, () => !!w() && w()!.i > 2);
  const loaded = w()!.trip!.load.pottery!;
  const light = newBuilding(9999, 'lighthouse', 0, 0);
  Object.assign(light.work!, { done: GREAT.lighthouse.stages.length, answer: 'ships' });
  t.state.blds.push(light);
  t.rebuild(true);
  stormAtSea(t);
  expect(w()!.trip!.load.pottery).toBe(loaded);
  expect(ship.torn).toBeUndefined();
  light.work!.answer = 'boats';
  stormAtSea(t);
  expect(w()!.trip!.load.pottery).toBeLessThan(loaded);
});

test('a quay has room for two, and a lake for no coaster', () => {
  const { t, slip, quay } = yard();
  t.state.freePlay!.ships = Array.from({ length: MOST_OWN }, () => ({
    id: t.state.next++,
    kind: 'barge' as const,
    since: 0,
    home: quay.id,
  }));
  expect(hullProblem(t, slip, 'coaster')).not.toBe('');
  expect(new Town(VALLEY, 'freePlay').map.terrain).not.toContain(12);
});

test('a town in the middle of it all opens again and goes on the same', () => {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 50000;
  let place: [number, number] | undefined;
  for (let y = 0; y < 60 && !place; y++)
    for (let x = 0; x < 60 && !place; x++) if (placeProblem(t, 'slip', x, y) === 'street') place = [x, y];
  const [x, y] = place!;
  t.state.roads[(y + 1) * 64 + x - 1] = 1;
  t.rebuild(true);
  const slip = t.place('slip', x, y)!;
  slip.site = 0;
  slip.hull = { kind: 'coaster' };
  Object.assign(slip.work!, { done: 1, running: true, ticksLeft: 900, got: { wood: 20 } });
  t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'boat', since: 0, home: slip.id, october: true }];
  const text = saveTown(t);
  const { town: copy } = loadTown(text);
  if (!copy) throw new Error('It does not open');
  expect(saveTown(copy)).toBe(text);
  for (let i = 0; i < 2 * MONTH; i++) {
    t.step();
    copy.step();
  }
  expect(saveTown(copy)).toBe(saveTown(t));
  // What another version wrote is dropped, and the town stays.
  const strange = JSON.parse(text);
  const state = strange.state ?? strange;
  state.freePlay.ships.push({ id: 'x', kind: 'raft' });
  state.freePlay.wares.push('ambergris');
  expect(loadTown(JSON.stringify(strange)).town).toBeTruthy();
});
