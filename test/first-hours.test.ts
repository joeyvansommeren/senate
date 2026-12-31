import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { foodWithinReach, localBakery, saveForBread } from '../src/sim/firstHours';
import { doorsAt, doorsOf, placeProblem, tileAt, tilesBetween, xyOf } from '../src/sim/ground';
import { homesOf } from '../src/sim/hawkers';
import { lookForGuide, lookOf } from '../src/sim/rankActs';
import { sceneOf } from '../src/sim/story/facts';
import { Town } from '../src/sim/town';
import { playFree } from './players/free';
import { varied } from './players/starts';
import { familyOf, MAIN, put, SMALL, settlers, valley } from './small-valley';
import { during, OLD_MONEY } from './switches';

function farStreet() {
  const t = valley('freePlay');
  const homes = settlers(t, 12, 2);
  const home = homes.find((b) => b.x === 39 && b.y === 3)!;
  home.hungry = 2;
  const house = familyOf(t);
  house.stock.grain = 200;
  const advice = () => foodWithinReach(sceneOf(t));
  return { t, home, house, advice };
}

test('the seller can reach the hungry door and the cart can reach the grain', () => {
  const { t, home, house, advice } = farStreet();
  const { size, fetch } = BUILDINGS.food;
  expect(tilesBetween(t, doorsOf(t, home), doorsOf(t, house), true)).toBeGreaterThan(fetch!);
  const offer = advice()!.offers![0];
  const [x, y] = xyOf(t, offer.place);
  expect(offer.tool).toBe('food');
  expect(placeProblem(t, 'food', x, y)).toBeUndefined();
  expect(tilesBetween(t, doorsAt(t, x, y, size), doorsOf(t, house), true)).toBeLessThanOrEqual(fetch!);
  const shop = put(t, 'food', x, y);
  expect(homesOf(t, shop)).toContain(home);
  expect(advice()).toBeUndefined();
});

test('the food offer follows stock, the street and Undo while time stands still', () => {
  const { t, house, advice } = farStreet();
  const before = advice();
  expect(before).toBeDefined();
  house.stock.grain = 0;
  expect(advice()).toBeUndefined();
  house.stock.grain = 200;
  expect(advice()).toEqual(before);
  expect(t.remove(tileAt(t, 29, 20))).toBe(true);
  expect(advice()).toBeUndefined();
  t.undo();
  expect(advice()).toEqual(before);
});

test('a nearby granary may be empty today, and the guide leaves later markets alone', () => {
  const { t, advice } = farStreet();
  t.state.freePlay!.rank = 2;
  expect(advice()).toBeUndefined();
  t.state.freePlay!.rank = 1;
  expect(advice()).toBeDefined();
  put(t, 'granary', 26, 17);
  expect(advice()).toBeUndefined();
  t.undo();
  expect(advice()).toBeDefined();
  t.state.money = BUILDINGS.food.cost - 1;
  expect(advice()).toBeUndefined();
});

test('the garden needs pottery in the store even if yesterday the same site was ready', () => {
  const t = valley('freePlay');
  settlers(t, 12, 2);
  const book = t.state.freePlay!;
  book.rank = 3;
  const store = put(t, 'store', 9, 17);
  store.staffed = true;
  store.site = 0;
  store.stock.pottery = 20;
  const advice = () => lookOf({ ...sceneOf(t), book }, 'pleasant');
  const ready = advice();
  expect(ready.tool).toBe('garden');
  store.stock.pottery = 0;
  expect(advice().tool).toBeNull();
  expect(advice().task).toContain('pottery');
  store.stock.pottery = 20;
  expect(advice()).toEqual(ready);
  const middle = ready.place! + t.map.size + 1;
  expect(t.pave([middle])).toBe(true);
  expect(advice().place).not.toBe(ready.place);
  t.undo();
  expect(advice()).toEqual(ready);
});

test('the far granary needs its own bakery only while its sellers cannot fetch bread', () => {
  const { t } = farStreet();
  t.state.freePlay!.rank = 2;
  for (const home of t.state.blds.filter((b) => b.live)) home.q = 2;
  const open = (kind: 'food' | 'granary' | 'bakery', x: number, y: number) => {
    const b = put(t, kind, x, y);
    b.site = 0;
    b.staffed = true;
    return b;
  };
  const near = open('granary', 6, 17);
  near.stock.bread = 200;
  open('bakery', 9, 18);
  const far = open('granary', 39, 12);
  far.stock.grain = 50;
  const shop = open('food', 39, 2);
  const advice = () => localBakery(sceneOf(t));
  expect(tilesBetween(t, doorsOf(t, shop), doorsOf(t, near), true)).toBeGreaterThan(BUILDINGS.food.fetch!);
  const step = advice();
  expect(step?.tool).toBe('bakery');
  expect(placeProblem(t, 'bakery', ...xyOf(t, step!.place!))).toBeUndefined();
  far.stock.bread = 1;
  expect(advice()).toBeUndefined();
  far.stock.bread = 0;
  expect(advice()).toEqual(step);
  open('bakery', ...xyOf(t, step!.place!));
  expect(advice()).toBeUndefined();
});

test('the first winter on credit does not send the mayor back for farms before the harvest', () => {
  // The credit of this winter is counted to the coin, so its prices stand still.
  const town = during(OLD_MONEY, () => varied(new Town(VALLEY, 'freePlay', 'stern'), 3));
  const farms: number[] = [];
  const failures: string[] = [];
  playFree(town, 25, 0, (log) => {
    if (log.failed) failures.push(log.failed);
    farms.push(log.built.filter((kind) => kind === 'farmhouse').length);
  });
  expect(farms[22]).toBeGreaterThan(0);
  expect(farms[24]).toBe(farms[23]);
  expect(failures).toEqual([]);
}, 30000);

test('a short turn can open a plot when a full side street no longer fits', () => {
  const t = new Town({ ...SMALL, terrain: SMALL.terrain.slice() }, 'freePlay');
  t.pave(Array.from({ length: 36 }, (_, i) => tileAt(t, i + 3, MAIN)));
  const homes = settlers(t, 12, 2);
  for (const home of homes) home.q = 2;
  const book = t.state.freePlay!;
  book.rank = 2;
  book.corner = { act: 'plots', plots: homes.length + 6, month: 0 };
  // Only the single tile beside the street and a square beyond it are still free.
  const granary = put(t, 'granary', 33, 9);
  granary.site = 0;
  granary.staffed = true;
  const turn = tileAt(t, 31, 9);
  for (let tile = 0; tile < t.map.terrain.length; tile++)
    if (!t.state.roads[tile] && !t.buildingAt[tile]) t.map.terrain[tile] = TERRAIN.mountain;
  t.map.terrain[turn] = TERRAIN.grass;
  for (const x of [29, 30]) for (const y of [9, 10]) t.map.terrain[tileAt(t, x, y)] = TERRAIN.grass;
  const advice = () => lookForGuide({ ...sceneOf(t), book }, 'plots');
  expect(advice().tool).toBeNull();
  t.state.tick += 6 * MONTH;
  expect(lookOf({ ...sceneOf(t), book }, 'plots').tool).toBeNull();
  expect(advice()).toMatchObject({ id: 'street-for', tool: 'street', place: turn });
  granary.paused = true;
  expect(advice().tool).toBeNull();
  granary.paused = false;
  expect(advice().place).toBe(turn);
  expect(t.pave([turn])).toBe(true);
  expect(advice()).toMatchObject({ tool: 'plot', place: tileAt(t, 29, 9) });
  t.undo();
  expect(advice().place).toBe(turn);
});

test('the first bakery can wait for savings on grain only while the town has enough food', () => {
  const t = valley('freePlay');
  settlers(t, 10, 2);
  const family = familyOf(t);
  family.stock.grain = 5 * LOAD;
  t.state.money = -40;
  const advice = () => saveForBread(sceneOf(t));
  expect(advice()).toBeUndefined();
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 4 })).toBe('');
  expect(advice()).toBeUndefined();
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 })).toBe('');
  const order = advice();
  expect(order?.good).toBe('grain');
  expect(order?.task).toContain('under 1');
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 1 })).toBe('');
  expect(advice()).toBeUndefined();
  t.undo();
  expect(advice()).toEqual(order);
  family.stock.grain = LOAD;
  expect(advice()).toBeUndefined();
  family.stock.grain = 5 * LOAD;
  t.state.money = 0;
  expect(advice()).toBeUndefined();
});
