// The plan of the town decides: a dense block, the same homes with gardens between them, and the block with a watchman.
import { expect, test } from 'bun:test';
import { FIRE } from '../src/data/fire';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { FIRE_NEWS, FIRE_WORDS } from '../src/data/text/fire';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { denseHome, fireDetails, fireStage, openRoofs, roofsSaved, stepFire, watchAt } from '../src/sim/fire';
import { doorsOf, tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { nextRank } from '../src/sim/rank';
import { buildAgain, clearRuin, homelessOf, ruinsOf } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, Kind, Walker } from '../src/sim/types';
import { tentsSay, topicOf } from '../src/ui/speech';

function put(t: Town, kind: Kind, x: number, y: number) {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`no ${kind} at ${x}, ${y}`);
  b.site = 0;
  if (kind === 'plot') Object.assign(b, { live: true, q: 1, floors: 2 });
  t.rebuild();
  return b;
}
/** Twelve homes on both sides of a street, wall to wall or each with open ground around it. */
function homesAt(between: number) {
  const t = new Town(VALLEY);
  t.state.money = 1e6;
  t.pave(Array.from({ length: 30 }, (_, i) => tileAt(t, i + 3, 24)));
  const homes: Bld[] = [];
  for (let x = 9; homes.length < 12; x += 2 + between)
    for (const y of [22, 25]) homes.push(put(t, 'plot', x, y));
  return { t, homes };
}
/** Only the rules of fire, month by month. "each" may do what a player or a watchman does. */
function years(t: Town, count: number, each?: (month: number) => void) {
  const warned: number[] = [];
  for (let i = 0; i < count * 12; i++) {
    t.state.tick += MONTH;
    if (i % 12 === 11) t.state.freePlay!.trade.year++;
    const before = t.state.freePlay!.fire?.id;
    stepFire(t);
    const now = t.state.freePlay!.fire?.id;
    if (now && now !== before && fireStage(t, t.bld(now)!) === 'smell') warned.push(t.month());
    each?.(t.month());
  }
  return { warned, roofs: ruinsOf(t).length };
}

test('a dense row warns in the third or fourth summer, and the same homes with ground between them never', () => {
  const dense = years(homesAt(0).t, 10);
  expect(dense.warned[0]).toBeGreaterThanOrEqual(26);
  expect(dense.warned[0]).toBeLessThanOrEqual(42);
  expect(dense.warned.length).toBeGreaterThanOrEqual(3);
  expect(dense.warned.length).toBeLessThanOrEqual(5);
  const loose = homesAt(1);
  expect(years(loose.t, 10)).toEqual({ warned: [], roofs: 0 });
  expect(Math.max(...loose.homes.map((b) => b.heat ?? 0))).toBeLessThan(FIRE.warm);
});

test('a watchman who passes twice a year keeps the dense row safe', () => {
  const { t, homes } = homesAt(0);
  const visit = () => {
    for (const home of homes) for (const door of doorsOf(t, home)) watchAt(t, door);
  };
  expect(years(t, 10, (month) => month % 6 === 0 && visit())).toEqual({ warned: [], roofs: 0 });
});

test('the wall speaks about the watch in the second year, once, before any danger', () => {
  const said = (t: Town) =>
    [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter(({ key }) => key === 'fire-before');
  const { t } = homesAt(0);
  expect(denseHome(t)).toBeDefined();
  years(t, 1, (month) => month < FIRE.saysAfter && expect(said(t)).toEqual([]));
  years(t, 2);
  expect(said(t).map(({ text }) => text)).toEqual([FIRE_NEWS.before]);
  expect(said(t)[0].tick / MONTH).toBe(FIRE.saysAfter);
  const loose = homesAt(1).t;
  years(loose, 3);
  expect(said(loose)).toEqual([]);
  const watched = homesAt(0).t;
  put(watched, 'watch', 28, 25);
  years(watched, 3);
  expect(said(watched)).toEqual([]);
});

/** One home that has burnt, and nobody else in the town. */
function burnt() {
  const t = new Town(VALLEY);
  t.state.money = 1e6;
  t.pave(Array.from({ length: 30 }, (_, i) => tileAt(t, i + 3, 24)));
  const home = put(t, 'plot', 9, 25);
  t.state.tick = 27 * MONTH;
  t.state.freePlay!.trade.year += 2;
  home.heat = FIRE.limit;
  for (let i = 0; i < 6; i++) {
    stepFire(t);
    t.state.tick += MONTH;
  }
  return { t, id: home.id };
}
const month = (t: Town) => {
  t.state.tick += MONTH;
  // The year of trade begins in January.
  if (t.month() % 12 === 10) t.state.freePlay!.trade.year++;
  stepFire(t);
};

test('a round, a fountain and a basin make the roofs safe that they reach, and only those in danger count', () => {
  const { t, homes } = homesAt(0);
  const all = openRoofs(t).map(({ id }) => id);
  expect(all.length).toBe(12);
  expect(openRoofs(homesAt(1).t)).toEqual([]);
  const street = Array.from({ length: 6 }, (_, i) => tileAt(t, i + 9, 24));
  expect(roofsSaved(t, { walk: street }).sort()).toEqual(
    homes
      .filter(({ x }) => x < 15)
      .map(({ id }) => id)
      .sort(),
  );
  const [home] = homes;
  // Three tiles of ground between them are near enough, and four are not.
  expect(roofsSaved(t, { water: [{ x: home.x - 3, y: home.y }] })).toContain(home.id);
  expect(roofsSaved(t, { water: [{ x: home.x - 4, y: home.y }] })).not.toContain(home.id);
  // With a post that has no workers nothing changes yet.
  const post = put(t, 'watch', 28, 25);
  post.staffed = false;
  expect(openRoofs(t).length).toBe(12);
  post.staffed = true;
  expect(openRoofs(t).length).toBeLessThan(12);
});

test('a pool keeps the roof beside it cool as long as it has water', () => {
  const { t, homes } = homesAt(0);
  const home = homes.at(-2)!;
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  conduit.work!.done = 3;
  t.map = { ...t.map, waterReach: 60 };
  t.rebuild();
  expect(placePiece(t, 'trough', tileAt(t, home.x + 3, home.y))).not.toBeNull();
  expect(fireDetails(t, home).reason).toBe(FIRE_WORDS.young(24));
  t.state.tick = 30 * MONTH;
  expect(fireDetails(t, home).reason).toBe(FIRE_WORDS.water);
  conduit.work!.done = 0;
  t.rebuild();
  expect(fireDetails(t, home).reason).not.toBe(FIRE_WORDS.water);
});

test('a family without a ruin looks for a door for three months, and then goes on', () => {
  const { t, id } = burnt();
  expect(countPeople(t)).toBe(20);
  expect(clearRuin(t, id)).toBe(true);
  expect(homelessOf(t)).toEqual([{ id, floors: 2, month: t.month() }]);
  for (let i = 0; i < FIRE.seeksDoor - 1; i++) {
    month(t);
    expect(countPeople(t)).toBe(20);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
  }
  month(t);
  expect(countPeople(t)).toBe(0);
  expect(t.state.freePlay!.queue.at(-1)?.text).toBe(FIRE_NEWS.left(FIRE.seeksDoor));
});

test('a free plot in time takes them, one floor in each home, and nobody is counted twice', () => {
  const { t, id } = burnt();
  clearRuin(t, id);
  const [a, b] = [15, 20].map((x) => t.place('plot', x, 25)!);
  month(t);
  expect([a.live, a.floors, b.live, b.floors]).toEqual([true, 1, true, 1]);
  expect(homelessOf(t)).toEqual([]);
  expect(countPeople(t)).toBe(20);
  // Undo of the plots, and then of the clearing: the same people, and never more.
  while (t.canUndo) {
    t.undo();
    expect(countPeople(t)).toBeLessThanOrEqual(20);
  }
});

test('Undo of the clearing brings the tents back while the family still looks', () => {
  const { t, id } = burnt();
  clearRuin(t, id);
  t.undo();
  expect(homelessOf(t)).toEqual([]);
  expect(ruinsOf(t).map(({ floors }) => floors)).toEqual([2]);
  expect(countPeople(t)).toBe(20);
});

test('the rank counts the people in tents and those who look for a door', () => {
  const { t, id } = burnt();
  const people = () => nextRank(t)!.steps.find(({ what }) => what === 'people')!.now;
  expect(people()).toBe(20);
  clearRuin(t, id);
  expect(people()).toBe(20);
});

test('the people speak about the smoke, the roof they lost, the tents and the new roof', () => {
  const { t, homes } = homesAt(0);
  const resident = (home: Bld): Walker => ({
    id: 900,
    job: 'resident',
    path: [0],
    i: 0,
    t: 0,
    wait: 0,
    bld: home.id,
  });
  t.state.tick = 27 * MONTH;
  t.state.freePlay!.trade.year += 2;
  homes[0].heat = FIRE.limit;
  stepFire(t);
  expect(topicOf(t, resident(homes[2]), 0)).toBe('smellsSmoke');
  expect(topicOf(t, resident(homes[11]), 0)).not.toBe('smellsSmoke');
  for (let i = 0; i < 5; i++) month(t);
  const [ruin] = ruinsOf(t);
  expect(ruin.month).toBeGreaterThan(27);
  const talk = [1, 3, 5, 7, 9, 11].map((turn) => topicOf(t, resident(homes[11]), turn));
  expect(talk).toContain('sawTents');
  expect(tentsSay(ruin)).not.toBe(tentsSay(ruin));
  Object.assign(put(t, 'store', 28, 25), { staffed: true, stock: { wood: LOAD } });
  const again = buildAgain(t, ruin.id)!;
  expect(topicOf(t, resident(again), 0)).toBe('lostRoof');
  again.site = 0;
  expect(topicOf(t, resident(again), 0)).toBe('builtAgain');
});

test('the watchman speaks about the fire that he found, and not when water did it', () => {
  for (const by of ['watch', 'water']) {
    const { t, homes } = homesAt(0);
    const post = put(t, 'watch', 28, 25);
    t.state.tick = 27 * MONTH;
    t.state.freePlay!.trade.year += 2;
    homes[0].heat = FIRE.limit;
    stepFire(t);
    if (by === 'watch') for (const door of doorsOf(t, homes[0])) watchAt(t, door);
    else {
      t.map = { ...t.map, terrain: t.map.terrain.slice() };
      t.map.terrain[tileAt(t, 8, 21)] = TERRAIN.water;
      month(t);
    }
    expect(fireDetails(t, homes[0]).stage).toBeUndefined();
    const watchman: Walker = { id: 901, job: 'round', path: [0], i: 0, t: 0, wait: 0, bld: post.id };
    expect(topicOf(t, watchman)).toBe(by === 'watch' ? 'cameInTime' : 'watches');
  }
});

test('each notice has at most 25 words, and the words for a panel at most 14', () => {
  const ruin = FIRE_NEWS.ruin(60, 23, { coins: 60, wood: 1 });
  const lines = Object.values(FIRE_NEWS).map((line) => {
    if (typeof line === 'string') return line;
    if (line === FIRE_NEWS.smell) return line(5, true);
    if (line === FIRE_NEWS.afterJump) return line(ruin);
    if (line === FIRE_NEWS.ruin) return ruin;
    if (line === FIRE_NEWS.left) return FIRE_NEWS.left(27);
    throw new Error('Give the new fire notice an example.');
  });
  for (const line of lines) expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(25);
  for (const [key, line] of Object.entries(FIRE_WORDS)) {
    const text =
      typeof line === 'string' ? line : (line as (a: unknown) => string)(key === 'hearth' ? 'kiln' : 3);
    expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(14);
  }
});
