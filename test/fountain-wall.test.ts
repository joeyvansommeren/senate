// The wall of fountains: one fountain for 300 floors, which drinks from the day on which its pipes open.

import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { sidesOf } from '../src/data/footprint';
import { EVENINGS } from '../src/data/fountains';
import { FOUNTAIN_OPENS, GREAT } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { firstPipeSaves, waterFor, waterWith } from '../src/sim/aqueduct';
import { publicWater } from '../src/sim/beautyCare';
import { blockReach } from '../src/sim/blockReach';
import { today } from '../src/sim/calendar';
import { floorsServed, hasSecondRoom, isOpen, loadOf } from '../src/sim/errands';
import { openRoofs } from '../src/sim/fire';
import {
  drinkers,
  isEveningJoy,
  overflowGives,
  stepEvenings,
  tooLittleForBaths,
  waterForWall,
} from '../src/sim/fountains';
import { startGreat, whyNotBegin } from '../src/sim/greatWorks';
import { dryPlaces, placeProblem, tileAt } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { remembersShow } from '../src/sim/shows';
import { newBuilding, Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { waterSupply } from '../src/sim/works';
import { build, greatTown, live, withChannel } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const WALL = BUILDINGS.fountainWall;

/** On this map the old channel already brings water. */
function wallTown() {
  for (const map of FREE_MAPS) {
    if (!GREAT.fountainWall.maps.includes(map.key)) continue;
    const all = greatTown({ map, homes: 70 });
    const { t } = all;
    t.state.freePlay!.rank = 4;
    withChannel(t, all.near);
    if (waterSupply(t) < 2 * WALL.water!) continue;
    const b = build(t, 'fountainWall', all.near);
    build(t, 'camp', [b.x, b.y]);
    t.rebuild(true);
    return { ...all, b, map };
  }
  throw new Error('no map with water');
}

test('stakes and bricks drink nothing, and the open wall is a fountain for three hundred floors', () => {
  const { t, b } = wallTown();
  const before = publicWater(t);
  const count = () => t.state.blds.filter((one) => one.kind === 'plot' && hasNeed(t, one, 'fountain')).length;
  const had = count();
  for (const done of [0, 1, FOUNTAIN_OPENS]) {
    b.work!.done = done;
    if (done === FOUNTAIN_OPENS) b.work!.answer = 'frogs';
    t.rebuild(true);
    expect(isOpen(b)).toBe(false);
    expect(publicWater(t)).toBe(before);
    expect(count()).toBe(had);
  }
  b.work!.done = GREAT.fountainWall.stages.length;
  t.rebuild(true);
  expect(isOpen(b)).toBe(true);
  expect(publicWater(t)).toBeGreaterThan(before);
  expect(publicWater(t) - before).toBeLessThanOrEqual(WALL.water!);
  expect(dryPlaces(t).has(b.id)).toBe(false);
  expect(count()).toBeGreaterThan(had + 10);
  expect(floorsServed(t, b)).toBe(300);
  expect(loadOf(t, b.id)).toBeGreaterThanOrEqual(30);
  expect(loadOf(t, b.id)).toBeLessThanOrEqual(300);
  const { town } = loadTown(saveTown(t));
  expect(town?.state).toEqual(t.state);
  live(t, 1);
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('it asks for its water when it begins and again before the pipes open', () => {
  const { t, b, near } = wallTown();
  t.state.money = 9000;
  expect(whyNotBegin(t, b)).toBe('');
  // Small fountains take all that is left.
  while (waterSupply(t) - publicWater(t) >= WALL.water!) build(t, 'fountain', near);
  t.rebuild(true);
  expect(whyNotBegin(t, b)).toContain('water');
  expect(startGreat(t, b)).toContain('water');
  b.work!.done = 1;
  expect(whyNotBegin(t, b)).toBe('');
  Object.assign(b.work!, { done: FOUNTAIN_OPENS, answer: 'river' });
  expect(whyNotBegin(t, b)).toContain('water');
  // One of them goes: enough for the wall.
  for (const one of t.state.blds.filter(({ kind }) => kind === 'fountain').slice(0, 3))
    t.remove(one.y * t.map.size + one.x);
  expect(whyNotBegin(t, b)).toBe('');
});

test('a hill without water knows no wall of fountains', () => {
  const { t } = greatTown({ map: FREE_MAPS[0], homes: 40 });
  if (waterSupply(t)) return;
  for (let y = 0; y < t.map.size; y += 3)
    for (let x = 0; x < t.map.size; x += 3) expect(placeProblem(t, 'fountainWall', x, y)).toBeDefined();
});

test('its homes have a second room, and their roofs are as good as beside water', () => {
  const { t, b } = wallTown();
  Object.assign(b.work!, { done: GREAT.fountainWall.stages.length, answer: 'jar' });
  t.rebuild(true);
  const own = t.state.blds.filter((one) => one.kind === 'plot' && one.at.water === b.id);
  const other = t.state.blds.filter((one) => one.kind === 'plot' && one.at.water !== b.id);
  expect(own.length).toBeGreaterThan(5);
  for (const home of own) {
    Object.assign(home, { q: 4, live: true });
    expect(hasSecondRoom(t, home)).toBe(true);
    expect(openRoofs(t)).not.toContain(home);
  }
  expect(other.length).toBeGreaterThan(0);
  expect(loadOf(t, b.id)).toBeLessThanOrEqual(300);
});

test('on summer evenings its homes sit there, and then bear trouble a month longer', () => {
  const { t, b } = wallTown();
  Object.assign(b.work!, { done: GREAT.fountainWall.stages.length, answer: 'frogs' });
  t.rebuild(true);
  const at = (month: number) => {
    while (today(t).month !== month) t.state.tick += MONTH;
    t.state.walkers = [];
    stepEvenings(t, EVENINGS.start);
  };
  at(3);
  expect(t.state.walkers.length).toBe(0);
  t.state.tick = t.month() * MONTH + EVENINGS.start;
  at(6);
  const homes = drinkers(t, b);
  expect(homes.length).toBeGreaterThan(10);
  expect(homes.every((home) => remembersShow(t, home) && isEveningJoy(home))).toBe(true);
  expect(t.state.walkers.some((w) => w.place === b.id)).toBe(true);
  expect(isWhole(structuredClone(t.state), t.map)).toBe(true);
  const again = loadTown(saveTown(t)).town!;
  expect(drinkers(again, again.bld(b.id)!).every((home) => isEveningJoy(home))).toBe(true);
});

test('what runs over goes to the baths near it, so they take half of their water', () => {
  const { t, b, near } = wallTown();
  const bath = build(t, 'baths', near);
  t.rebuild(true);
  const own = BUILDINGS.baths.water!;
  const takes = () => waterFor(t, 'baths', bath.x, bath.y);
  expect(takes()).toBe(own);
  const before = publicWater(t);
  // The panel asks only for what the town really needs to have left.
  expect(waterForWall(t, b)).toBe(Math.max(0, waterFor(t, 'fountainWall', b.x, b.y) - own / 2));
  Object.assign(b.work!, { done: GREAT.fountainWall.stages.length, answer: 'frogs' });
  t.rebuild(true);
  expect(takes()).toBe(own / 2);
  expect(publicWater(t)).toBe(before + waterFor(t, 'fountainWall', b.x, b.y) - own / 2);
  const again = loadTown(saveTown(t)).town!;
  expect(publicWater(again)).toBe(publicWater(t));
});

test('the card of new homes promises its water when its pipes are open, from all four sides', () => {
  const { t, b } = wallTown();
  // No other water anywhere.
  t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'well' && kind !== 'fountain');
  const plots = t.state.blds.filter(({ kind }) => kind === 'plot');
  const [x, y] = [b.x, b.y];
  for (const front of [0, 1, 2, 3]) {
    Object.assign(b, { front });
    const [wide, deep] = sidesOf(b);
    // Its own street on the last tiles of each side, where a square of its width has no door.
    const lane = [tileAt(t, x + wide, y + deep - 1), tileAt(t, x + wide - 1, y + deep)];
    for (const home of plots) Object.assign(home, { live: false, floors: 0 });
    const site = { kind: 'plot' as const, x: x + wide + 1, y: y + deep - 1 };
    const streets = new Set(lane);
    for (const done of [0, FOUNTAIN_OPENS, GREAT.fountainWall.stages.length]) {
      b.work!.done = done;
      const own = new Town(t.map, {
        ...t.state,
        blds: t.state.blds.filter((one) => one === b || one.kind === 'conduit'),
        roads: t.state.roads.map(() => 0),
      });
      const promised = blockReach(own, [site], streets, []).get('water')!.size > 0;
      for (const tile of lane) own.state.roads[tile] = 1;
      const home = newBuilding(9999, 'plot', site.x, site.y);
      Object.assign(home, { live: true, floors: 1 });
      own.state.blds.push(home);
      own.rebuild(true);
      expect(promised, `side ${front}, ${done} stages`).toBe(home.at.water === b.id);
      expect(promised).toBe(done === GREAT.fountainWall.stages.length);
    }
  }
});

test('the tool and the panel say when a first bath would find too little water after it', () => {
  const { t, b, near } = wallTown();
  const left = waterSupply(t) - publicWater(t) - waterForWall(t, b);
  const own = BUILDINGS.baths.water!;
  expect(tooLittleForBaths(t, b)).toBe(left < own / 2 ? Math.max(0, Math.floor(left)) : undefined);
  // Other fountains drink all but a little.
  while (waterSupply(t) - publicWater(t) - waterForWall(t, b) >= own / 2) build(t, 'fountain', near);
  expect(tooLittleForBaths(t, b)).toBeLessThan(own / 2);
  // A town that has its bath needs no warning.
  const bath = newBuilding(9999, 'baths', 0, 0);
  t.state.blds.push(bath);
  t.rebuild(true);
  expect(tooLittleForBaths(t, b)).toBeUndefined();
});

test('a wall without water gives nothing to the baths, and gives again when its water is back', () => {
  const { t, b, near } = wallTown();
  const bath = build(t, 'baths', near);
  Object.assign(b.work!, { done: GREAT.fountainWall.stages.length, answer: 'frogs' });
  t.rebuild(true);
  const own = BUILDINGS.baths.water!;
  const takes = (town = t) => waterFor(town, 'baths', bath.x, bath.y);
  expect(takes()).toBe(own / 2);
  const conduit = t.state.blds.find(({ kind }) => kind === 'conduit')!;
  const { done } = conduit.work!;
  conduit.work!.done = 0;
  t.rebuild(true);
  expect(waterSupply(t)).toBe(0);
  expect([...dryPlaces(t)].sort()).toEqual(
    [b.id, bath.id, ...t.state.blds.filter(({ kind }) => kind === 'fountain').map(({ id }) => id)].sort(),
  );
  expect(takes()).toBe(own);
  expect(takes(loadTown(saveTown(t)).town!)).toBe(own);
  conduit.work!.done = done;
  t.rebuild(true);
  expect(takes()).toBe(own / 2);
  expect(dryPlaces(t).has(bath.id)).toBe(false);
});

test('a wall and the first pipe of an aqueduct promise only what each of them still saves', () => {
  // Who is first saves half, and the other one nothing more.
  for (const kind of ['baths', 'largeBaths'] as const) {
    const own = BUILDINGS[kind].water!;
    expect(waterWith(kind, false, false)).toBe(own);
    for (const [pipe, wall] of [
      [true, false],
      [false, true],
      [true, true],
    ] as const)
      expect(waterWith(kind, pipe, wall)).toBe(own / 2);
  }
  const { t, b, near } = wallTown();
  const bath = build(t, 'baths', near);
  t.rebuild(true);
  const own = BUILDINGS.baths.water!;
  const takes = () => waterFor(t, 'baths', bath.x, bath.y);
  const promised = overflowGives(t, b);
  const before = takes();
  Object.assign(b.work!, { done: GREAT.fountainWall.stages.length, answer: 'frogs' });
  t.rebuild(true);
  expect(before - takes()).toBe(promised);
  expect(promised).toBe(own / 2);
  // A tower that stands beside it now, and its first pipe leads to the baths.
  const tower = newBuilding(9999, 'aqueduct', bath.x - 4, bath.y);
  Object.assign(tower, {
    line: [tileAt(t, bath.x, bath.y)],
    work: { ...tower.work, done: 3, answer: 'streets' },
  });
  const saves = (town: typeof t) => firstPipeSaves(town, tower, 'baths');
  const withWall = saves(t);
  b.work!.done = 0;
  t.rebuild(true);
  const without = saves(t);
  expect(without).toBe(own / 2);
  expect(withWall).toBe(0);
});
