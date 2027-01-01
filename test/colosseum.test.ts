// The Colosseum grows round the finished amphitheatre: the same building, the same day in May, and in the end every town comes.

import { expect, test } from 'bun:test';
import { FIRE } from '../src/data/fire';
import { sizeOf } from '../src/data/footprint';
import { LOAD } from '../src/data/goods';
import { BELOW_RING, GAMES, GIANT_GAMES, GREAT } from '../src/data/greatWorks';
import { FIRE_NEWS } from '../src/data/text/fire';
import { GIANT_WORDS } from '../src/data/text/giants';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { bedMonths, dayOf, guestOf, thanksFor } from '../src/sim/games';
import { giantProblem, giantSpot } from '../src/sim/giants';
import { isFinished, nextPlace, whyNotGiant } from '../src/sim/greatWorks';
import { neighbours, tileAt, tilesIn } from '../src/sim/ground';
import { seeksDoor, stepHomeless } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld, Good } from '../src/sim/types';
import { giantTown, wholeGiant } from './giant-town';
import { build, live } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const GOODS: Good[] = ['stone', 'brick', 'wood', 'bronze', 'marble', 'cloth', 'pottery', 'wine', 'oil'];
/** What the stage wants is there, so a test of 19 stages takes no lifetime. */
function supply(t: Town, id: number) {
  const b = t.bld(id)!;
  const stage = b.work!.running ? GREAT.colosseum.stages[b.work!.done] : undefined;
  for (const good of GOODS) if (stage?.goods[good]) b.work!.got[good] = stage.goods[good]!;
  for (const home of t.state.blds)
    if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
  for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 30 * LOAD;
}

test('it grows from the panel, keeps its number, its streets round it, and Undo makes it small again', () => {
  const { t, b } = giantTown();
  const before = structuredClone(b);
  const roads = [...t.state.roads];
  expect(whyNotGiant(t, b)).toBe('');
  expect(nextPlace(t)?.nth).toBe(2);
  expect(t.grow(b.id)).toBe('');
  expect(b).toMatchObject({ id: before.id, kind: 'colosseum', x: before.x - 2, y: before.y - 3 });
  expect(b.work).toMatchObject({ done: 0, running: true });
  for (const tile of tilesIn(t, b.x, b.y, sizeOf(b))) {
    expect(t.buildingAt[tile]).toBe(b.id);
    expect(t.state.roads[tile]).toBe(0);
  }
  // It counts for two.
  expect(nextPlace(t)?.nth).toBe(3);
  const again = loadTown(saveTown(t)).town!;
  expect(again.bld(b.id)!.work).toEqual(b.work);
  for (const town of [t, again]) {
    town.undo();
    const now = town.bld(b.id)!;
    if (town === again) continue;
    expect(now.kind).toBe('amphitheatre');
    expect(now.work).toEqual(before.work);
    expect([now.x, now.y]).toEqual([before.x, before.y]);
    expect(town.state.roads).toEqual(roads);
  }
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('it says what is in its way: a home, a street that the town needs, too few people', () => {
  const { t, b } = giantTown();
  const spot = giantSpot(b);
  const home = t.state.blds.find(({ kind }) => kind === 'plot')!;
  const was = [home.x, home.y];
  Object.assign(home, { x: spot.x, y: spot.y });
  t.rebuild(true);
  expect(whyNotGiant(t, b)).toBe(GIANT_WORDS.ground.building);
  Object.assign(home, { x: was[0], y: was[1] });
  t.rebuild(true);
  expect(whyNotGiant(t, b)).toBe('');
  for (const one of t.state.blds) if (one.kind === 'plot') one.floors = 1;
  expect(whyNotGiant(t, b)).toContain('2000');
  for (const one of t.state.blds) if (one.kind === 'plot') one.floors = 3;
  // A piece of street behind it that one reaches only over its ground. With a way round it nobody needs that.
  const ring = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)));
  const behind = [...ring]
    .flatMap((tile) => neighbours(t, tile))
    .find(
      (tile) =>
        !ring.has(tile) &&
        !t.buildingAt[tile] &&
        !t.state.roads[tile] &&
        neighbours(t, tile).every((next) => ring.has(next) || !t.state.roads[next]),
    )!;
  for (const tile of ring) if (!t.buildingAt[tile]) t.state.roads[tile] = 1;
  t.state.roads[behind] = 1;
  t.rebuild(true);
  expect(giantProblem(t, b)).toBe('streets');
  expect(whyNotGiant(t, b)).toBe(GIANT_WORDS.ground.streets);
  t.state.roads[behind] = 0;
  t.rebuild(true);
  expect(giantProblem(t, b)).toBeUndefined();
  expect(giantProblem(t, { ...b, x: 0, y: 0 })).toBe('outside');
});

test('all 19 stages, with a save in each of them, and the games go on every year', () => {
  const { t, b, near } = giantTown();
  const shop = build(t, 'goods', near);
  const open = (town: Town) => {
    supply(town, b.id);
    const one = town.bld(shop.id)!;
    one.staffed = true;
    one.stock.pottery = 1200;
  };
  const guests = new Map<number, number>();
  expect(t.grow(b.id)).toBe('');
  const { stages } = GREAT.colosseum;
  let asked = 0;
  for (const [i, stage] of stages.entries()) {
    if (i) expect(t.startStage(b.id, undefined, stage.asks && BELOW_RING[asked++ % 3]), stage.id).toBe('');
    let ticks = 0;
    while (b.work!.done === i && ticks++ < 30 * MONTH) {
      open(t);
      t.step();
      t.news.length = 0;
      if (b.games?.last?.tick === t.state.tick) guests.set(today(t).year, b.games.last.strangers);
      if (ticks === MONTH) {
        const text = saveTown(t);
        const { town } = loadTown(text);
        expect(town, `${stage.id} does not open`).toBeTruthy();
        expect(JSON.parse(saveTown(town!)).state).toEqual(JSON.parse(text).state);
        expect(compareFuture(t, 100)?.wrong, stage.id).toBeUndefined();
      }
    }
    expect(b.work!.done, stage.id).toBe(i + 1);
    expect(loadTown(saveTown(t)).town, stage.id).toBeTruthy();
  }
  expect(isFinished(b)).toBe(true);
  expect(b.work!.quarters).toEqual(['stalls', 'stairs', 'beds', 'stalls']);
  expect(b.work!.small).toBeUndefined();
  expect(guests.size).toBeGreaterThan(3);
  const counts = [...guests.values()];
  expect(counts).toEqual([...counts].sort((one, other) => one - other));
  expect(bedMonths(t)).toBe(GIANT_GAMES.beds);
  const day = dayOf(b);
  expect(day).toEqual({
    coins: GIANT_GAMES.price,
    strangers: GIANT_GAMES.all + GIANT_GAMES.stairs,
    stalls: 2 * GIANT_GAMES.stalls + GIANT_GAMES.seats,
  });
  // The next May everybody comes, and everybody thanks us.
  const last = b.games!.last!.tick;
  while (b.games!.last!.tick === last) {
    open(t);
    t.step();
    t.news.length = 0;
  }
  expect(b.games!.last).toMatchObject({ all: true, strangers: day.strangers });
  expect(b.games!.last!.sales).toBeGreaterThan(800);
  for (const partner of partnersOf(t.map)) expect(thanksFor(t, partner)).toBe(true);
  expect(guestOf(t, b)).toBeDefined();
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  // Who takes it away has his meadow again.
  expect(t.remove(tileAt(t, b.x, b.y))).toBe(true);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
}, 120000);

test('the prices of the day in the years of work are never below those of the small one', () => {
  const { t, b } = giantTown();
  const small = dayOf(b as Bld);
  t.grow(b.id);
  expect(dayOf(b).strangers).toBeGreaterThanOrEqual(small.strangers);
  expect(small.strangers).toBe(GAMES.strangers.at(-1)!);
  live(t, 0.1);
});

test('a family without a home looks for a door as long as the town says it does, with beds and after they are gone', () => {
  for (const beds of [0, 1, 4]) {
    const { t, b } = wholeGiant();
    b.work!.quarters = [0, 1, 2, 3].map((i) => (i < beds ? 'beds' : 'stalls'));
    t.rebuild(true);
    const all = FIRE.seeksDoor + beds * GIANT_GAMES.beds;
    expect(seeksDoor(t)).toBe(all);
    // No home has room for them.
    for (const home of t.state.blds)
      if (home.kind === 'plot') Object.assign(home, { live: true, floors: 99 });
    t.state.freePlay!.homeless = [{ id: 9999, floors: 1, month: t.month() }];
    const waits = (months: number) => {
      t.state.tick += months * MONTH;
      stepHomeless(t);
      return t.state.freePlay!.homeless?.length;
    };
    expect(waits(all - 1)).toBe(1);
    expect(waits(1)).toBe(0);
    const text = FIRE_NEWS.left(all);
    expect(t.state.freePlay!.queue.some((notice) => notice.text === text)).toBe(true);
    expect(text).toContain(`${all} months`);
  }
  const { t, b } = wholeGiant();
  b.work!.quarters = ['beds', 'beds', 'beds', 'beds'];
  t.rebuild(true);
  t.remove(tileAt(t, b.x, b.y));
  expect(seeksDoor(t)).toBe(FIRE.seeksDoor);
});
