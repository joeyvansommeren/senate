import { expect, test } from 'bun:test';
import { BUILDINGS, SITE_TICKS } from '../src/data/buildings';
import { BREAD_KEPT, CLAY_PER_MONTH, FIRING, FIRST_FIRING, GOODS, ROOM } from '../src/data/goods';
import { MONTH, SCHEDULE } from '../src/data/year';
import { flow, foodMonths, stockOf, waiting } from '../src/sim/goods';
import { doorsOf, pathBetween, tileAt } from '../src/sim/ground';
import { hasBreadEnough, hungryFloors } from '../src/sim/hawkers';
import { lostWith } from '../src/sim/places';
import { trouble } from '../src/sim/staff';
import type { Bld, Kind } from '../src/sim/types';
import {
  Books,
  familyOf,
  finishSites,
  inTown,
  MAIN,
  put,
  run,
  runFed,
  runMonths,
  settlers,
  valley,
  village,
} from './small-valley';
import { elbow } from './towns';

test('a building works only when its site is finished', () => {
  const t = valley();
  settlers(t, 6);
  const pit = put(t, 'claypit', 5, 21);
  const ticks = SITE_TICKS[BUILDINGS.claypit.size];
  expect(pit.site).toBe(ticks);
  run(t, ticks - 1);
  expect(trouble(t, pit)).not.toBe('');
  expect(pit.staffed).toBe(false);
  expect(stockOf(t, 'clay')).toBe(0);
  run(t, 1);
  expect(pit.site).toBe(0);
  expect(t.news.some((n) => n.what === 'built' && n.id === pit.id)).toBe(true);
  run(t, MONTH);
  expect(stockOf(t, 'clay')).toBeGreaterThan(0);
});

test('a clay pit makes what its table says', () => {
  const t = valley();
  const homes = settlers(t, 6);
  put(t, 'claypit', 5, 21);
  put(t, 'store', 8, 21);
  runFed(t, homes, 1);
  const before = inTown(t, 'clay');
  runFed(t, homes, 3);
  expect(inTown(t, 'clay') - before).toBe(3 * CLAY_PER_MONTH);
  expect(flow(t, 'clay').made).toBe(inTown(t, 'clay'));
});

test('goods are never made or lost without a reason', () => {
  const t = village();
  t.startEpisode(2);
  t.state.story!.card = -1;
  const books = new Books(t);
  const at = (kind: Kind) => t.state.blds.find((b) => b.kind === kind)!;
  for (let month = 0; month < 36; month++) {
    // Now and then the player pulls something down, at a moment when carts are on the road.
    if (month === 9) t.remove(tileAt(t, at('store').x, at('store').y));
    if (month === 10) t.undo();
    if (month === 15) t.remove(tileAt(t, 24, MAIN + 8));
    if (month === 16) t.pave([tileAt(t, 24, MAIN + 8)]);
    if (month === 20) t.remove(tileAt(t, at('granary').x, at('granary').y));
    if (month === 21) t.undo();
    if (month === 24) t.pause(at('bakery').id, true);
    if (month === 25) t.remove(tileAt(t, at('food').x, at('food').y));
    books.run(MONTH / 2 + month * 7);
    for (const good of GOODS) {
      const { there, should } = books.check(good);
      expect(`${month} ${good} ${there}`).toBe(`${month} ${good} ${should}`);
    }
    for (const b of t.state.blds)
      for (const good of GOODS) expect(b.stock[good] ?? 0).toBeGreaterThanOrEqual(0);
  }
  expect(t.state.story!.delivered).toBeGreaterThan(0);
});

/** A kiln town that is ready to fire. */
function kilnTown() {
  const t = valley();
  const homes = settlers(t, 8);
  const store = put(t, 'store', 8, 21);
  const kiln = put(t, 'kiln', 12, 21);
  t.pause(familyOf(t).id, true);
  finishSites(t);
  return { t, homes, store, kiln };
}

test('a kiln without clay waits and says so', () => {
  const { t, homes, store, kiln } = kilnTown();
  store.stock.wood = 40;
  runFed(t, homes, 2);
  expect(kiln.fire).toBeUndefined();
  expect(waiting(t, kiln)).toContain('clay');
  store.stock.clay = 40;
  runFed(t, homes, 1);
  expect(kiln.fire).toBeDefined();
  expect(waiting(t, kiln)).toBe('');
});

test('the first firing of a town gives half, the next a full load', () => {
  const { t, homes, store, kiln } = kilnTown();
  Object.assign(store.stock, { clay: 80, wood: 40 });
  const books = new Books(t);
  const live = (months: number) => {
    for (const b of homes) b.got.food = 3;
    books.run(months * MONTH);
  };
  while (!t.state.story!.cracked) live(0.25);
  expect(t.news.filter((n) => n.what === 'crack').map((n) => n.id)).toEqual([kiln.id]);
  const first = FIRING.pottery * FIRST_FIRING;
  expect(flow(t, 'pottery').made).toBe(first);
  for (let i = 0; i <= FIRING.months; i++) live(i ? 1 : 0.5);
  expect(flow(t, 'pottery').made).toBe(first + FIRING.pottery);
  expect(t.news.filter((n) => n.what === 'crack').length).toBe(1);
  expect(books.check('clay').there).toBe(books.check('clay').should);
});

test('removing a store with goods does not crash and frees the carts', () => {
  const t = village();
  runMonths(t, 4);
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  const goesThere = () => t.state.walkers.filter((w) => w.job === 'cart' && w.place === store.id);
  for (let i = 0; i < MONTH && !goesThere().length; i++) run(t, 1);
  expect(goesThere().length).toBeGreaterThan(0);
  const books = new Books(t);
  t.remove(tileAt(t, store.x, store.y));
  books.run(3 * MONTH);
  const carts = t.state.walkers.filter(
    (w) => w.carry === 'clay' || w.carry === 'wood' || w.carry === 'pottery',
  );
  expect(carts).toEqual([]);
  for (const good of GOODS) expect(books.check(good).there).toBe(books.check(good).should);
  const pit = t.state.blds.find((b) => b.kind === 'claypit')!;
  expect(waiting(t, pit)).toContain('clay');
});

test('a store that goes away gives its goods to the next one, and undo loses nothing', () => {
  const t = valley();
  const old = put(t, 'granary', 25, 21);
  finishSites(t);
  old.stock.grain = ROOM.granary!.grain;
  const all = inTown(t, 'grain');
  const family = familyOf(t);
  const roomLeft = ROOM.family!.grain! - family.stock.grain!;
  t.remove(tileAt(t, old.x, old.y));
  expect(family.stock.grain).toBe(ROOM.family!.grain!);
  expect(inTown(t, 'grain')).toBe(all - (ROOM.granary!.grain! - roomLeft));
  t.undo();
  expect(inTown(t, 'grain')).toBe(all);
});

test('goods on a cut street go to a store with room', () => {
  const { t, homes, store } = kilnTown();
  t.pause(familyOf(t).id, false);
  Object.assign(store.stock, { clay: 80, wood: 40 });
  const loaded = () => t.state.walkers.find((w) => w.job === 'cart' && w.bld === familyOf(t).id && w.units);
  for (const b of homes) b.got.food = 3;
  while (!loaded()) run(t, 1);
  const clay = inTown(t, 'clay');
  t.remove(tileAt(t, 7, MAIN));
  expect(loaded()).toBeUndefined();
  expect(inTown(t, 'clay')).toBe(clay);
});

test('months of food count stores, shops and carts, and an empty town shows 99', () => {
  const t = valley();
  expect(foodMonths(t)).toBe(99);
  settlers(t, 6, 2);
  expect(foodMonths(t)).toBeCloseTo(familyOf(t).stock.grain! / 12);
  familyOf(t).stock.grain = 0;
  expect(foodMonths(t)).toBe(0);
});

test('the food shop takes bread before grain', () => {
  const t = valley();
  const homes = settlers(t, 6);
  const granary = put(t, 'granary', 25, 21);
  const home = put(t, 'plot', 20, 21);
  const shop = put(t, 'food', 22, 21);
  finishSites(t);
  granary.stock = { grain: 200, bread: 200 };
  // A home that wants to stay Decent: it eats bread.
  Object.assign(home, { live: true, floors: 2, q: 2 });
  t.rebuild();
  // His first round is long. Such a home does not lose its quality before he comes.
  runFed(t, homes, 1.5);
  expect(shop.stock.bread).toBeGreaterThan(0);
  expect(home.got.bread).toBeGreaterThan(0);
  expect(home.got.food).toBeGreaterThan(0);
  const eaten = flow(t, 'grain').used;
  runFed(t, homes, 1);
  expect(flow(t, 'bread').used).toBeGreaterThan(0);
  // Only what spoils in the stores.
  expect(flow(t, 'grain').used - eaten).toBeLessThanOrEqual(6);
});

test('one unit of food for each floor and month', () => {
  const t = village();
  runMonths(t, 26);
  const before = flow(t, 'grain').used + flow(t, 'bread').used;
  const floors = t.state.blds.filter((b) => b.live && b.got.food > 0).reduce((sum, b) => sum + b.floors, 0);
  // In a year: what is eaten, and a little more that spoils or fills an empty pantry one time.
  expect(before / 12).toBeGreaterThan(floors * 0.95);
  expect(before / 12).toBeLessThan((floors * (12 + BUILDINGS.food.visitMonths!)) / 12);
});

test('test maps have no goods and no waiting', async () => {
  const { valleyLoop, play } = await import('./towns');
  const { town, wishes, area } = valleyLoop();
  play(town, wishes, area, 6);
  expect(foodMonths(town)).toBe(99);
  expect(GOODS.every((good) => stockOf(town, good) === 0)).toBe(true);
  expect(town.state.blds.every((b: Bld) => !b.site && !waiting(town, b))).toBe(true);
  expect(elbow(town, 0, 0, 1, 0).length).toBe(2);
});

test('a shop fetches what it asked for, and a cart passes a store that is nearly empty', () => {
  const t = valley();
  t.pause(familyOf(t).id, true);
  const homes = settlers(t, 10);
  const near = put(t, 'store', 8, 21);
  const far = put(t, 'store', 20, 17);
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  near.stock.clay = 5;
  far.stock.clay = 100;
  kiln.stock = { clay: ROOM.kiln!.clay! - 30, wood: ROOM.kiln!.wood };
  run(t, 2 * SCHEDULE.cartEvery);
  const cart = t.state.walkers.find((w) => w.job === 'cart' && w.bld === kiln.id)!;
  expect([cart.place, cart.wanted]).toEqual([far.id, 30]);
  runFed(t, homes, 1);
  expect(kiln.fire).toBeDefined();
  // The kiln used some, but the cart never took more than it was sent for.
  cart.wanted = 4;
  expect(near.stock.clay).toBe(5);
});

test('kiln carts at the gate earn nothing, only the merchant pays', () => {
  const t = valley();
  const homes = settlers(t, 10);
  const kiln = put(t, 'kiln', 4, 21);
  finishSites(t);
  const gate = [t.map.gate];
  const way = pathBetween(t, doorsOf(t, kiln), gate)!;
  const cart = {
    id: 9999,
    job: 'cart' as const,
    path: [...way, ...way.slice(0, -1).reverse()],
    i: 0,
    t: 0,
    wait: 0,
  };
  t.state.walkers.push({ ...cart, bld: kiln.id, carry: 'pottery', units: 0 });
  t.news = [];
  runFed(t, homes, 0.4);
  expect(t.news.some((n) => n.what === 'coin')).toBe(false);
});

test('bread in a shop that nobody can use does not stop the bakery', () => {
  const t = village();
  runMonths(t, 3);
  const [first, second] = t.state.blds.filter((b) => b.kind === 'food');
  const eater = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
  eater.q = 2;
  for (const b of t.state.blds) b.stock.bread = 0;
  first.stock.bread = BREAD_KEPT.atLeast;
  first.beats = [];
  expect(hasBreadEnough(t)).toBe(false);
  // Nor in a shop that the player paused, although people wait on its round.
  first.beats = [...second.beats];
  first.staffed = true;
  expect(hungryFloors(t, first).bread).toBeGreaterThan(0);
  expect(hasBreadEnough(t)).toBe(true);
  first.paused = true;
  expect(hasBreadEnough(t)).toBe(false);
  first.stock.bread = 0;
  second.stock.bread = 100;
  expect(hungryFloors(t, second).bread > 0).toBe(hasBreadEnough(t));
});

test('what goes with a building is known before, with the goods on its carts', () => {
  const t = valley();
  const store = put(t, 'store', 8, 21);
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  t.state.walkers = [];
  store.stock = { clay: 150, wood: 160 };
  kiln.stock = { clay: 5, wood: 3 };
  const way = [11, 12].map((x) => tileAt(t, x, MAIN));
  const cart = { id: 900, job: 'cart' as const, path: way, i: 0, t: 0, wait: 50, bld: kiln.id };
  t.state.walkers.push({ ...cart, carry: 'clay', units: 20 });
  // The family house keeps clay for itself, so the store is the only place.
  expect(lostWith(t, kiln)).toEqual([
    ['clay', 15],
    ['wood', 3],
  ]);
  const before = inTown(t, 'clay');
  t.remove(tileAt(t, kiln.x, kiln.y));
  expect(before - inTown(t, 'clay')).toBe(15);
});
