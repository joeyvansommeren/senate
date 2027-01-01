// The wall of fountains: one fountain for 300 floors, which drinks from the day on which its pipes open.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { sidesOf } from '../src/data/footprint';
import { FOUNTAIN_OPENS, GREAT } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { publicWater } from '../src/sim/beautyCare';
import { blockReach } from '../src/sim/blockReach';
import { floorsServed, hasSecondRoom, isOpen, loadOf } from '../src/sim/errands';
import { openRoofs } from '../src/sim/fire';
import { startGreat, whyNotBegin } from '../src/sim/greatWorks';
import { dryPlaces, placeProblem, tileAt } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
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
