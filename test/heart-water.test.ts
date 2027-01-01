// The heart of a town: who walks to which well, warm baths, and the air at a door. Each test is a fault that a review found:
// docs/review/36.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { loadOf, shareErrands } from '../src/sim/errands';
import { hasNeed } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { COAST, coast, MAIN, put, ready } from './small-coast';
import { valley } from './small-valley';
import { during } from './switches';

const room = BUILDINGS.well.maxFloors!;
const plot = (t: Town, x: number, y = MAIN - 2) => put(t, 'plot', x, y);
const family = (t: Town, x: number, floors: number) =>
  Object.assign(plot(t, x), { live: true, q: 1, floors, pantry: { grain: 90 }, meals: [] });

test('a second well takes the neighbours who can walk to it, so that the last home gets water too', () => {
  const [west, east] = [12, 20];
  for (const order of [
    [west, east],
    [east, west],
  ]) {
    const t = coast(0);
    const wells = [ready(t, 'well', order[0], MAIN + 1)];
    // These five fill the western well. The last two can walk to the eastern one, and the family of before cannot.
    const homes = [8, 10, 12, 14, 16].map((x) => family(t, x, 2));
    shareErrands(t);
    const last = Object.assign(family(t, 6, 2), { q: 0 });
    shareErrands(t);
    expect(hasNeed(t, last, 'water')).toBe(false);
    wells.push(ready(t, 'well', order[1], MAIN + 1));
    for (let i = 0; i < 12 * MONTH; i++) {
      for (const home of [...homes, last]) home.pantry = { grain: 90 };
      t.step();
    }
    expect([...homes, last].map((home) => hasNeed(t, home, 'water'))).toEqual(new Array(6).fill(true));
    for (const b of wells) expect(loadOf(t, b.id)).toBeLessThanOrEqual(room);
    expect(last.q).toBe(1);
  }
});

test('thirteen empty plots share two wells once, and stay there', () => {
  const t = coast(0);
  const plots = [5, 7, 9, 11, 13, 15, 17]
    .map((x) => plot(t, x))
    .concat([3, 5, 13, 15, 17, 19].map((x) => plot(t, x, MAIN + 1)));
  const wells = [9, 11].map((x) => ready(t, 'well', x, MAIN + 1));
  const where = () => plots.map((home: Bld) => home.at.water).join();
  shareErrands(t);
  const first = where();
  for (let i = 0; i < 5; i++) {
    shareErrands(t);
    expect(wells.map((b) => loadOf(t, b.id) <= room)).toEqual([true, true]);
    expect(where()).toBe(first);
  }
});

test('nobody becomes Comfortable through baths whose fire went out', () => {
  for (const wood of [0, 12]) {
    const t = valley('freePlay');
    t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
    const home = put(t, 'plot', 30, MAIN - 2);
    Object.assign(home, { live: true, q: 2, floors: 2 });
    const baths = put(t, 'baths', 26, MAIN + 1);
    baths.site = 0;
    t.rebuild();
    baths.staffed = true;
    // Between two shares of the errands nobody looks at the stove.
    t.state.tick = 10 * MONTH + 580;
    baths.heatedUntil = t.state.tick + 1;
    baths.stock.wood = wood;
    shareErrands(t);
    expect(hasNeed(t, home, 'baths')).toBe(true);
    for (let i = 0; i < 20; i++) {
      baths.staffed = true;
      t.step();
      expect([wood, i, hasNeed(t, home, 'baths')]).toEqual([wood, i, wood > 0]);
    }
  }
});

test('smoke reaches equally far on all four sides, and an older town keeps its homes', () => {
  // Each with the homes at the last smoky tile, and one tile farther: left, right, above and below.
  const around = (t: Town, kind: Kind, free: number) => {
    const [x, y, size] = [20, 8, BUILDINGS[kind].size];
    const smoky = newBuilding(900, kind, x, y);
    t.state.blds.push(smoky);
    t.rebuild();
    const homes = [
      [x - 2 - free, y],
      [x + size + free, y],
      [x, y - 2 - free],
      [x, y + size + free],
    ].map(([a, b]) => newBuilding(901, 'plot', a, b));
    const air = homes.map((home) => hasNeed(t, home, 'air'));
    t.state.blds.pop();
    t.rebuild();
    return air;
  };
  const all = (is: boolean) => [is, is, is, is];
  const t = new Town(COAST);
  for (const kind of ['kiln', 'family', 'ironworks', 'sauceyard'] as const) {
    expect([kind, around(t, kind, 2)]).toEqual([kind, all(false)]);
    expect([kind, around(t, kind, 3)]).toEqual([kind, all(true)]);
  }
  const old = loadTown(during({ evenSmoke: false }, () => saveTown(new Town(VALLEY)))).town!;
  expect(old.state.freePlay!.evenSmoke).toBeUndefined();
  expect(around(old, 'ironworks', 2)).toEqual([false, true, false, true]);
  expect(around(old, 'kiln', 2)).toEqual(all(false));
  const now = loadTown(saveTown(new Town(VALLEY))).town!;
  expect(around(now, 'ironworks', 2)).toEqual(all(false));
});

test('the whole town is counted for a victory only on a map that has one', () => {
  const looks = (comfortGoal: number) => {
    const t = new Town({ ...COAST, comfortGoal });
    const family = t.state.blds.find((b) => b.kind === 'family')!;
    let seen = 0;
    Object.defineProperty(family, 'q', {
      get: () => {
        seen++;
        return 0;
      },
    });
    // No first of the month, no judges, no errands: only the tick.
    t.state.tick = 9;
    for (let i = 0; i < 6; i++) t.step();
    return { seen, won: t.state.won };
  };
  expect(looks(Number.POSITIVE_INFINITY)).toEqual({ seen: 0, won: 0 });
  expect(looks(100).seen).toBeGreaterThanOrEqual(6);
  expect(looks(0).won).toBe(10);
});
