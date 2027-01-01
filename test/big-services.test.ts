import { expect, test } from 'bun:test';
import { FUEL, HALL, MARKET_DAY, MARKET_HALL } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { STAGE_PROBLEMS } from '../src/data/text';
import { SECOND_WATER } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { aqueductLine, springsOf } from '../src/sim/aqueduct';
import { today } from '../src/sim/calendar';
import { floorsServed } from '../src/sim/errands';
import { flow, stockOf, waiting } from '../src/sim/goods';
import { dryPlaces, tileAt, towerReaches, waterUsed } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { marketDay } from '../src/sim/marketDay';
import { sendRound } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { jobsOf } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { stagesOf, stepWorks, waterSupply } from '../src/sim/works';
import { inOldMoney, playWith } from './switches';
import { elbow } from './towns';

// It counts coins to the last one, at prices and taxes that stand still.

playWith({ bigTown: true });

function street() {
  const t = new Town(VALLEY);
  t.state.money = 10000;
  t.pave(elbow(t, 2, 24, 44, 24));
  t.pause(1, true);
  const old = t.bld(2)!;
  old.work!.done = 3;
  const store = t.place('store', 9, 25)!;
  const homes = [14, 16, 18, 20, 22, 24, 26, 28, 30, 32].map((x) => t.place('plot', x, 22)!);
  for (const h of homes) Object.assign(h, { live: true, q: 1, floors: 2, hungry: -100 });
  store.site = 0;
  t.rebuild();
  return { t, store, homes, old };
}

/** The first tick of the next month with this number. */
function monthTick(t: Town, month: number) {
  let tick = Math.ceil(t.state.tick / MONTH) * MONTH;
  const now = t.state.tick;
  for (; ; tick += MONTH) {
    t.state.tick = tick;
    if (today(t).month === month) break;
  }
  t.state.tick = now;
  return tick;
}

function ticks(t: Town, count: number) {
  for (let i = 0; i < count; i++) t.step();
}

test('the survey crosses a lake on arches, leaves streets open and goes around a mountain', () => {
  const size = 128;
  const terrain = new Uint8Array(size * size);
  const height = new Uint8Array(terrain.length);
  const springs = [{ tile: 10 * size + 10, water: 60 }];
  const map = { ...VALLEY, size, terrain, height, springs, channel: [], start: [], fixed: [] };
  height[springs[0].tile] = 1;
  const t = new Town(map);
  for (let y = 0; y < size; y++) terrain[y * size + 40] = TERRAIN.water;
  terrain[10 * size + 35] = TERRAIN.mountain;
  height[10 * size + 30] = 2;
  t.pave([11 * size + 100]);
  const b = t.place('aqueduct', 100, 9)!;
  expect(b.line!.some((tile) => terrain[tile] === TERRAIN.water)).toBe(true);
  expect(b.line!.every((tile) => height[tile] <= 1 && terrain[tile] !== TERRAIN.mountain)).toBe(true);
  // The mountain in the way costs at most four corners.
  const { line } = b;
  const isCorner = (tile: number, i: number) => i && line![i + 1] - tile !== tile - line![i - 1];
  expect(line!.slice(0, -1).filter(isCorner).length).toBeLessThanOrEqual(4);
  for (let y = 0; y < size; y++) terrain[y * size + 35] = TERRAIN.mountain;
  expect(aqueductLine(t, 99, 15)).toBeNull();
});

test('each stage pays for pipes and timber by cart, and the answer remains on reload', () => {
  const { t, store } = street();
  const b = t.place('aqueduct', 13, 25)!;
  ticks(t, b.site);
  const stages = stagesOf(t, b);
  const water = [0, 7, 15, 24, 35, 44];
  expect(springsOf(VALLEY)[0].water).toBe(44);
  let used = 0;
  for (const [i, stage] of stages.entries()) {
    if (stage.asks) expect(t.startStage(b.id)).toBe(STAGE_PROBLEMS.answer);
    expect(t.startStage(b.id, undefined, stage.asks && 'streets')).toBe('');
    expect(jobsOf(t, b)).toBe(0);
    expect(waiting(t, b)).toContain('pottery');
    Object.assign(store.stock, stage.goods);
    ticks(t, 45);
    expect(t.state.walkers.some((w) => w.bld === b.id && w.job === 'cart')).toBe(true);
    const loaded = loadTown(saveTown(t)).town!;
    ticks(t, 300);
    ticks(loaded, 300);
    expect(saveTown(loaded) === saveTown(t)).toBe(true);
    expect(jobsOf(t, b)).toBe(stage.hands);
    used += stage.goods.wood!;
    expect(flow(t, 'wood').used).toBe(used);
    b.work!.ticksLeft = 1;
    stepWorks(t, 0);
    expect(waterSupply(t)).toBe(SECOND_WATER + water[i + 1]);
    expect(towerReaches(t, 4, 26)).toBe(i >= 3);
  }
  expect(b.work!.answer).toBe('streets');
  expect(t.startStage(b.id)).toBe(STAGE_PROBLEMS.finished);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('removing the tower closes newer fountains first, with wells as a fallback and normal decline', () => {
  const { t, old, homes } = street();
  const a = t.place('aqueduct', 13, 25)!;
  old.work!.done = 0;
  a.site = 0;
  a.work!.done = 5;
  const [h] = homes;
  const f = t.place('fountain', 12, 25)!;
  f.site = 0;
  h.q = 2;
  h.floors = 3;
  const well = t.place('well', 11, 23)!;
  well.site = 0;
  t.rebuild();
  expect(h.at.water).toBe(f.id);
  expect(t.remove(tileAt(t, a.x, a.y))).toBe(true);
  expect(dryPlaces(t).has(f.id)).toBe(true);
  expect(waterUsed(t)).toBe(0);
  expect(h.at.water).toBe(well.id);
  expect(h.q).toBe(2);
  expect(t.undo()).toBe(true);
  expect(h.at.water).toBe(f.id);
  t.remove(tileAt(t, a.x, a.y));
  ticks(t, MONTH * 2);
  expect(h.q).toBe(1);
});

test('a large bath heats 300 floors with less wood and water per floor and goes cold without wood', () => {
  const { t, homes, store } = street();
  const b = t.place('largeBaths', 15, 25)!;
  b.site = 0;
  t.rebuild();
  expect(floorsServed(t, b)).toBe(300);
  expect(waterUsed(t)).toBe(24);
  expect(24 / 300).toBeLessThan(BUILDINGS.baths.water! / BUILDINGS.baths.maxFloors!);
  expect(FUEL.largeBaths / 300).toBeLessThan(FUEL.baths / BUILDINGS.baths.maxFloors!);
  expect(hasNeed(t, homes[0], 'baths')).toBe(false);
  store.stock.wood = FUEL.largeBaths;
  ticks(t, 400);
  expect(hasNeed(t, homes[0], 'baths')).toBe(true);
  expect(flow(t, 'wood').used).toBe(FUEL.largeBaths);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  ticks(t, MONTH);
  expect(hasNeed(t, homes[0], 'baths')).toBe(false);
});

test(
  'a hall sends two sellers down different streets and gets paid grain only up to the reserve',
  inOldMoney(() => {
    const { t, homes } = street();
    const first = t.addBeat([14, 15, 16, 17, 18, 17, 16, 15].map((x) => tileAt(t, x, 24)))!;
    const second = t.addBeat([24, 25, 26, 27, 28, 27, 26, 25].map((x) => tileAt(t, x, 24)))!;
    const b = t.place('marketHall', 18, 25)!;
    b.site = 0;
    const granary = t.place('granary', 25, 25)!;
    granary.site = 0;
    t.rebuild();
    expect(b.beats).toEqual([]);
    for (const [i, stage] of MARKET_HALL.entries()) {
      expect(t.startStage(b.id, undefined, stage.asks && 'weights')).toBe('');
      b.work!.got = { ...stage.goods };
      b.work!.ticksLeft = 1;
      t.rebuild();
      stepWorks(t, 0);
      expect(b.beats.length).toBe(HALL[i + 1].sellers);
      expect(jobsOf(t, b)).toBe(HALL[i + 1].hands);
    }
    expect(b.beats).toEqual([first.id, second.id]);
    const before = t.state.money;
    t.state.tick = monthTick(t, 9);
    marketDay(t, MARKET_DAY.tick);
    expect(t.state.money).toBe(before);
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 13 });
    marketDay(t, MARKET_DAY.tick);
    expect(before - t.state.money).toBe(30);
    expect(flow(t, 'grain').made).toBe(LOAD);
    expect(stockOf(t, 'grain')).toBe(12 * LOAD);
    Object.assign(b.stock, { grain: 100, pottery: 50 });
    sendRound(t, b, 0);
    expect(t.state.walkers.filter((w) => w.job === 'round')).toHaveLength(2);
    ticks(t, 170);
    expect(homes[0].got.food).toBeGreaterThan(0);
    expect(homes[5].got.food).toBeGreaterThan(0);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
  }),
);

test('one hall at the stores leaves more homes quiet than two pairs of shops on the same rounds', () => {
  function serve(hall: boolean) {
    const { t, homes } = street();
    for (const start of [14, 24]) {
      const tiles = elbow(t, start, 24, start + 8, 24);
      t.addBeat([...tiles, ...tiles.slice(1, -1).reverse()]);
    }
    const shops = hall
      ? [t.place('marketHall', 12, 25)!]
      : [18, 28].flatMap((x) => [t.place('food', x, 25)!, t.place('goods', x + 1, 25)!]);
    for (const b of shops) {
      b.site = 0;
      if (b.work) b.work.done = 4;
    }
    t.rebuild();
    const served = new Set(shops.flatMap((b) => b.beats));
    expect(served.size).toBe(2);
    return {
      jobs: shops.reduce((sum, b) => sum + jobsOf(t, b), 0),
      quiet: homes.filter((h) => hasNeed(t, h, 'quiet')).length,
    };
  }
  const pairs = serve(false),
    hall = serve(true);
  expect(hall.jobs).toBe(8);
  expect(pairs.jobs).toBe(12);
  expect(hall.quiet).toBeGreaterThan(pairs.quiet);
});

test('dry baths keep their fuel until water returns', () => {
  const { t, old } = street();
  const b = t.place('largeBaths', 15, 25)!;
  b.site = 0;
  b.stock.wood = FUEL.largeBaths;
  old.work!.done = 2;
  t.rebuild();
  ticks(t, 100);
  expect(b.heatedUntil).toBeUndefined();
  expect(b.stock.wood).toBe(FUEL.largeBaths);
  old.work!.done = 3;
  t.rebuild();
  t.step();
  expect(b.heatedUntil).toBe(t.state.tick + MONTH);
});
