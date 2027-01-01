// The guide and the fire of a town: what he says must still help. Each test is a fault that a review found: docs/review/36.
import { expect, test } from 'bun:test';
import { TOWER_STAGE } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { FIRE } from '../src/data/fire';
import { GREAT } from '../src/data/greatWorks';
import { VALLEY } from '../src/data/maps';
import { BURNT_PLACE } from '../src/data/text/fire';
import { FREE_STEP_WORDS } from '../src/data/text/freePlay';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { MONTH } from '../src/data/year';
import { leastWater, leftForBaths, waterLeft } from '../src/sim/bigPlans';
import { buildSites } from '../src/sim/buildSites';
import { shareErrands } from '../src/sim/errands';
import { helpInTime, warningOf, watchSite } from '../src/sim/fire';
import { freeGuide } from '../src/sim/freePlay';
import { goodStreet } from '../src/sim/goodStreet';
import { placeProblem, tileAt, xyOf } from '../src/sim/ground';
import { buildAgain, burnDown, clearRuin, ruinsOf } from '../src/sim/ruins';
import { sceneOf } from '../src/sim/story/facts';
import { newBuilding, type Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { freeTown } from './free-town';
import { MAIN, put, settlers, valley } from './small-valley';
import { during } from './switches';
import { elbow } from './towns';

const PLAN = { homes: 40, makers: [], granaries: 1, stores: 1, bakeries: 1, kilns: 0 };
/** A town with one of each, well past its first Decent home. */
function town(granaries = 1) {
  const t = freeTown(VALLEY, { ...PLAN, granaries });
  for (const b of t.state.blds) {
    b.site = 0;
    b.staffed = true;
    if (b.kind === 'plot') Object.assign(b, { live: true, q: 2, floors: 2, pantry: { bread: 6 } });
  }
  t.rebuild();
  return t;
}
const first = (t: ReturnType<typeof town>, kind: Kind) => t.state.blds.find((b) => b.kind === kind)!;

test('when the only granary, store or bakery burns down he asks to build it again, until its builders are there', () => {
  for (const kind of ['granary', 'store', 'bakery'] as const) {
    const t = town();
    expect(freeGuide(t)?.id).not.toBe('build-again');
    const b = first(t, kind);
    burnDown(t, b);
    t.rebuild();
    const step = freeGuide(t);
    expect(step).toMatchObject({ id: 'build-again', place: tileAt(t, b.x, b.y) });
    expect(step!.task).toBe(BURNT_PLACE.task(kind, BUILDINGS[kind].cost / 2));
    expect(buildAgain(t, b.id)).not.toBeNull();
    expect(freeGuide(t)?.id).not.toBe('build-again');
  }
});

test('he asks for no granary that would serve nobody, and for none that the chest cannot pay', () => {
  const t = town(2);
  const b = first(t, 'granary');
  burnDown(t, b);
  t.rebuild();
  // The other one stands beside it, and every shop reaches it.
  expect(freeGuide(t)?.id).not.toBe('build-again');
  const poor = town();
  burnDown(poor, first(poor, 'granary'));
  poor.rebuild();
  poor.state.money = -400;
  expect(freeGuide(poor)?.id).not.toBe('build-again');
});

test('who cleared the ruin of the granary hears that he needs another one', () => {
  const t = town();
  const b = first(t, 'granary');
  burnDown(t, b);
  clearRuin(t, b.id);
  expect(freeGuide(t)).toMatchObject({ id: 'rank-granary', say: FREE_STEP_WORDS.granary.again });
});

// ---------- water for the baths ----------
const ready = (...[t, kind, x, y]: Parameters<typeof put>) => {
  const b = put(t, kind, x, y);
  b.site = 0;
  t.rebuild();
  return b;
};
/** A street at the last rank. Its channel gives 40, and each fountain has a home that only it can serve. */
function dryStreet(fountains: number) {
  const t = valley('freePlay');
  const book = t.state.freePlay!;
  book.rank = 3;
  t.state.money = 20000;
  first(t, 'conduit').work!.done = 3;
  // Each pair stands on a street of its own, seven steps and more from the next one.
  for (let i = 0; i < fountains; i++) {
    const x = 6 + (i % 4) * 9;
    const y = i < 4 ? 4 : 13;
    t.pave(elbow(t, x, MAIN, x, y));
    const home = put(t, 'plot', x + 1, y);
    Object.assign(home, { live: true, q: 2, floors: 3, pantry: { bread: 90 }, meals: [] });
    ready(t, 'fountain', x + 1, y + 2);
  }
  first(t, 'family').stock.grain = 1000;
  t.rebuild();
  shareErrands(t);
  const advice = () => goodStreet({ ...sceneOf(t), book });
  return { t, advice };
}

test('when no fountain can go he speaks of the water that the baths lack, and of the next spring', () => {
  const { t, advice } = dryStreet(8);
  expect(waterLeft(t)).toBe(8);
  expect(advice()).toMatchObject({ id: 'street-water', tool: 'aqueduct', task: STREET_WORDS.newWater(8) });
  // The aqueduct is begun: then he sends the player there for the next stage, and is quiet while its builders work.
  const { place } = advice();
  const tower = t.place('aqueduct', ...xyOf(t, place!))!;
  expect(advice()).toMatchObject({ task: STREET_WORDS.waterStage, place });
  tower.work!.running = true;
  expect(advice().id).not.toBe('street-water');
});

test('without another spring he names the fountain with the fewest homes', () => {
  during({ bigTown: false }, () => {
    const { t, advice } = dryStreet(8);
    expect(waterLeft(t)).toBe(8);
    expect(advice()).toMatchObject({ id: 'street-water', task: STREET_WORDS.noWater(8, 4, 1) });
    expect(advice().tool).toBeUndefined();
  });
});

test('beside an open wall of fountains he lets a small one go, and beside its building site he does not', () => {
  for (const [done, tool] of [
    [GREAT.fountainWall.stages.length, 'remove'],
    [1, 'aqueduct'],
  ] as const) {
    const { t, advice } = dryStreet(8);
    // North of the street at the far end: its water reaches the last home of that row.
    const wall = newBuilding(t.state.next++, 'fountainWall', 34, 7);
    wall.work = { done, running: false, ticksLeft: 0, got: {} };
    t.state.blds.push(wall);
    t.rebuild();
    shareErrands(t);
    expect([done, advice().tool]).toEqual([done, tool]);
  }
});

test('before a fountain takes the water of the baths, the note at the pointer says so', () => {
  const { t } = dryStreet(6);
  expect([waterLeft(t), leftForBaths(t, 20, 19)]).toEqual([16, undefined]);
  ready(t, 'fountain', 20, 19);
  expect(leftForBaths(t, 21, 19)).toBe(8);
  ready(t, 'fountain', 21, 19);
  // It is too late for a warning now, and after the baths nobody needs one.
  expect(leftForBaths(t, 22, 19)).toBeUndefined();
});

test('beside a tower whose first pipe is for baths he knows that they take half', () => {
  const { t, advice } = dryStreet(2);
  const tower = t.place('aqueduct', 28, 18)!;
  Object.assign(tower.work!, { done: TOWER_STAGE, answer: 'baths' });
  const home = put(t, 'plot', 26, MAIN - 2);
  Object.assign(home, { live: true, q: 2, floors: 3, pantry: { bread: 90 }, meals: [] });
  ready(t, 'shrine', 25, MAIN - 1).staffed = true;
  ready(t, 'fountain', 25, MAIN + 1);
  shareErrands(t);
  // Fountains take all but eight.
  while (waterLeft(t) >= BUILDINGS.baths.water!)
    ready(t, 'fountain', ...xyOf(t, buildSites(t, 'fountain')[0]));
  expect(waterLeft(t)).toBeGreaterThanOrEqual(leastWater(t, 'baths'));
  expect(waterLeft(t)).toBeLessThan(BUILDINGS.baths.water!);
  const step = advice();
  expect(step.tool).not.toBe('remove');
  const { tool, place } = step.offers![0];
  expect(tool).toBe('baths');
  expect(placeProblem(t, 'baths', ...xyOf(t, place))).toBeUndefined();
});

// ---------- a roof that warns ----------
/** A hot roof in the twentieth summer of a street, so many ticks before its flames. The player does what "build" says. */
function warmRoof(before: number, build: (t: Town, roof: Bld) => void) {
  const t = valley('freePlay');
  t.state.money = 9000;
  first(t, 'conduit').work!.done = 3;
  const homes = settlers(t, 8, 3);
  first(t, 'family').stock.grain = 5000;
  const roof = homes[0];
  const free = t.state.freePlay!;
  const month = 12 * 4 + 3;
  free.fireFrom = 24;
  free.seen.push('fire-before');
  free.fire = { month, id: roof.id };
  roof.heat = FIRE.limit;
  const flames = (month + warningOf(free)) * MONTH;
  t.state.tick = flames - before;
  t.rebuild();
  build(t, roof);
  const { id } = roof;
  while (t.state.tick <= flames + MONTH) {
    for (const home of homes) home.pantry = { grain: 90 };
    t.step();
  }
  return !ruinsOf(t).some((ruin) => ruin.id === id);
}

test('the panel of a hot roof offers a watch post only while its watchman can still come', () => {
  const told: boolean[] = [];
  for (const before of [700, 400, 215, 190, 60, 0, -100]) {
    let inTime = false;
    const isSaved = warmRoof(before, (t, roof) => {
      inTime = helpInTime(t, roof).watch;
      const site = watchSite(t, roof);
      expect(site).toBeDefined();
      expect(t.place('watch', ...xyOf(t, site!))).not.toBeNull();
    });
    told.push(inTime);
    // He may be a little careful. He never promises what does not come.
    if (inTime) expect([before, isSaved]).toEqual([before, true]);
    if (before <= 60) expect([before, isSaved]).toEqual([before, false]);
  }
  expect(told).toEqual([true, true, true, false, false, false, false]);
});

test('when the roof burns already, a fountain close by saves the walls until the last days', () => {
  for (const [after, isOffered] of [
    [1, true],
    [MONTH - 100, true],
    [MONTH - 60, false],
  ] as const) {
    let site: number | undefined;
    const isSaved = warmRoof(-after, (t, roof) => {
      site = helpInTime(t, roof).fountain;
      if (site !== undefined) expect(t.place('fountain', ...xyOf(t, site))).not.toBeNull();
    });
    expect([after, site !== undefined, isSaved]).toEqual([after, isOffered, isOffered]);
  }
});
