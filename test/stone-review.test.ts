// What the review of the quarry found. Each test failed before its repair.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { newTowerReaches, waterAt } from '../src/sim/aqueduct';
import { flow, stockOf } from '../src/sim/goods';
import { tileAt, tilesIn } from '../src/sim/ground';
import { usualIncome } from '../src/sim/money';
import { quarryAt } from '../src/sim/quarry';
import { buildAgain, burnDown, clearRuin, ruinsOf } from '../src/sim/ruins';
import { countJobs, countWorkers, filledJobs, jobsOf } from '../src/sim/staff';
import { bankAt } from '../src/sim/stoneLand';
import { has, mostKept } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { aqueductTown } from './aqueduct-town';
import { ready, run as runTown } from './crossing-town';
import { MAIN, put, runFed, SMALL, settlers } from './small-valley';
import { during, playWith } from './switches';

playWith({ stone: true, pit: false, bigTown: true });

/** A quarry on a hill beside the main street, with a store that has no orders from the player. */
function hill(homes = 10, floors = 3) {
  const map = { ...SMALL, key: VALLEY.key, terrain: SMALL.terrain.slice(), height: SMALL.height.slice() };
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 10000;
  t.pave(Array.from({ length: 39 }, (_, i) => tileAt(t, i + 2, MAIN)));
  const people = settlers(t, homes, floors);
  t.listOf('conduit', ['conduit'])[0].work!.done = 3;
  const store = put(t, 'store', 8, 17);
  store.site = 0;
  for (const i of tilesIn(t, 25, 17, 3)) map.height[i] = 1;
  map.terrain[tileAt(t, 26, 18)] = TERRAIN.rock;
  const quarry = put(t, 'quarry', 25, 17);
  quarry.site = 0;
  t.rebuild();
  return { t, people, store, quarry };
}

test('a first quarry finds a store that takes its stone, without an order of the player', () => {
  const { t, people, store } = hill();
  expect(mostKept(t, store, 'stone')).toBeGreaterThanOrEqual(LOAD);
  runFed(t, people, 12);
  expect(has(store, 'stone')).toBeGreaterThanOrEqual(LOAD);
});

test('in winter it takes as many helpers as are free, and never the hands of a store or a shop', () => {
  for (const floors of [1, 2, 3]) {
    const { t, people, store, quarry } = hill(5, floors);
    t.state.tick = 10 * MONTH;
    t.rebuild();
    // Behind the workshops in the order of the player.
    const watch = put(t, 'watch', 12, 18);
    watch.site = 0;
    t.rebuild();
    const spare = countWorkers(t) - countJobs(t);
    if (spare < 0) continue;
    expect([store.staffed, watch.staffed, quarry.staffed]).toEqual([true, true, true]);
    expect(jobsOf(t, quarry)).toBe(4);
    expect(quarry.helpers ?? 0).toBe(Math.min(12, spare));
    expect(filledJobs(t)).toBeLessThanOrEqual(countWorkers(t));
    expect(isWhole(t.state, t.map)).toBe(true);
    runFed(t, people, 1);
  }
});

test('a small crew cuts less, and does not stand still', () => {
  const cut = [2, 5].map((homes) => {
    const { t, people } = hill(homes, 3);
    for (let month = 0; month < 12; month++) {
      // Nobody serves these homes, so they would go.
      for (const home of people) Object.assign(home, { live: true, floors: 3 });
      t.rebuild();
      runFed(t, people, 1);
    }
    return flow(t, 'stone').made / LOAD;
  });
  expect(cut[0]).toBeGreaterThanOrEqual(3);
  expect(cut[1]).toBeGreaterThan(cut[0]);
});

test('stone does not burn: it lies in the ruin until somebody clears it or builds again', () => {
  for (const way of ['again', 'clear'] as const) {
    const { t, store } = hill();
    const other = put(t, 'store', 12, 17);
    other.site = 0;
    store.stock = { stone: 4 * LOAD, wood: 30 };
    other.stock = { wood: 60 };
    t.rebuild();
    burnDown(t, store);
    const [ruin] = ruinsOf(t);
    const notice = [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].find(
      ({ key }) => key === 'fire-ruin',
    )!;
    expect(notice.text).not.toContain('110');
    if (way === 'again') {
      const b = buildAgain(t, ruin.id)!;
      expect(has(b, 'stone')).toBe(4 * LOAD);
      expect(has(b, 'wood')).toBe(0);
    } else clearRuin(t, ruin.id);
    expect(stockOf(t, 'stone')).toBe(4 * LOAD);
    expect(isWhole(t.state, t.map)).toBe(true);
    // Undo and once more: not one block more, not one less.
    t.undo();
    const inRuin = ruinsOf(t)[0]?.lost.stone ?? 0;
    expect(stockOf(t, 'stone') + inRuin).toBe(4 * LOAD);
    expect(isWhole(t.state, t.map)).toBe(true);
    clearRuin(t, ruinsOf(t)[0].id);
    expect(stockOf(t, 'stone')).toBe(4 * LOAD);
  }
});

test('an aqueduct on timber loses nothing on the day that stone comes, and piers of stone bring more water', () => {
  const { t, b } = aqueductTown({});
  b.work!.done = 4;
  t.rebuild(true);
  const look = () => ({
    water: waterAt(t, b, 4),
    income: usualIncome(t),
    reach: [...t.state.roads.keys()].filter((tile) =>
      newTowerReaches(t, tile % t.map.size, Math.floor(tile / t.map.size)),
    ).length,
  });
  const old = during({ stone: false }, look);
  expect(look()).toEqual(old);
  b.work!.stone = true;
  expect(look().water).toBeGreaterThan(old.water);
});

test('a timber deck wears out after some years, and one that stood before the quarries does not', () => {
  const { t, c } = ready('timberLow');
  c.since = 0;
  t.state.tick = 7 * 12 * MONTH;
  runTown(t, 2);
  expect(c.damagedBay).toBeUndefined();
  t.state.tick = 8 * 12 * MONTH - 1;
  runTown(t, 2);
  expect(c.damagedBay).toBeDefined();
  expect(isWhole(t.state, t.map)).toBe(true);
  const old = ready('timberLow');
  delete old.c.since;
  old.t.state.tick = 20 * 12 * MONTH - 1;
  runTown(old.t, 2);
  expect(old.c.damagedBay).toBeUndefined();
});

test('before a quarry is built, the town says how much is there, for how long, and whom it disturbs', () => {
  const { t, people, quarry } = hill(10, 3);
  t.remove(tileAt(t, quarry.x, quarry.y));
  t.pave([tileAt(t, 29, 19), tileAt(t, 29, 18)]);
  const [near, far] = [put(t, 'plot', 30, 17), put(t, 'plot', 12, 18)];
  for (const home of [near, far]) Object.assign(home, { live: true, floors: 1 });
  t.rebuild();
  const plan = quarryAt(t, 25, 17)!;
  expect(plan).toMatchObject({ rock: 'tufa', left: 64, losesAir: [near.id], losesQuiet: [far.id] });
  expect(plan.yearly).toBeCloseTo(8);
  expect(plan.years).toBeCloseTo(8);
  // A smaller town has fewer hands to spare in winter.
  for (const home of people.slice(2)) Object.assign(home, { live: false, floors: 0 });
  t.rebuild();
  const poor = quarryAt(t, 25, 17)!;
  expect(poor.yearly).toBeLessThan(plan.yearly);
  expect(poor.years).toBeGreaterThan(plan.years);
  expect(poor.yearly).toBeGreaterThanOrEqual(4);
});

test('a boulder in an open field is no quarry', () => {
  const { t, quarry } = hill();
  const tile = tileAt(t, 26, 18);
  expect(bankAt(t.map, quarry.x, quarry.y)?.tile).toBe(tile);
  const flat = { ...t.map, height: t.map.height.map(() => 1) };
  expect(bankAt(flat, quarry.x, quarry.y)).toBeUndefined();
});
