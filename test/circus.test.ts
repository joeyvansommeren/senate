import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { COLOURS, RACES } from '../src/data/circus';
import { GREAT } from '../src/data/greatWorks';
import { COMUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { CIRCUS_WORDS } from '../src/data/text/circus';
import { GREAT_WORDS } from '../src/data/text/greatWorks';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { monthsToFall, newHouse } from '../src/sim/elite';
import { whyNotBegin } from '../src/sim/greatWorks';
import { doorsOf, gapTo, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { gladHomes, partiesOf } from '../src/sim/races';
import { remembersRace, remembersShow } from '../src/sim/shows';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { build, greatTown, live } from './great-town';

/** The nearest strip for it, with a street to it. */
function layCircus(t: Town, near: [number, number]): Bld {
  const { size } = t.map;
  const spots = Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]).sort(
    ([a, b], [c, d]) => Math.hypot(a - near[0], b - near[1]) - Math.hypot(c - near[0], d - near[1]),
  );
  for (const [x, y] of spots)
    for (const front of [0, 1]) {
      if (placeProblem(t, 'circus', x, y, undefined, undefined, front)) continue;
      const gap = gapTo(t, new Set(tilesIn(t, x, y, front ? [12, 6] : [6, 12])));
      if (!gap || (gap.length && !t.pave(gap))) continue;
      const b = t.place('circus', x, y, undefined, front);
      if (b) return b;
    }
  throw new Error('no strip');
}
/** In November, with a circus of so many stages. */
function november(done: number, homes = 36) {
  const town = greatTown({ homes });
  const { t, near } = town;
  const b = layCircus(t, near);
  b.work!.done = done;
  t.state.tick = 10 * MONTH;
  while (today(t).month !== RACES.month) t.state.tick += MONTH;
  t.rebuild(true);
  return { ...town, b };
}

test('it lies on a strip of 6 by 12 at Arretium and Comum, and needs 700 people, and 1,000 for its gates', () => {
  expect([BUILDINGS.circus.size, BUILDINGS.circus.depth]).toEqual([6, 12]);
  expect(FREE_MAPS.filter(({ key }) => GREAT.circus.maps.includes(key))).toEqual([VALLEY, COMUM]);
  const { t, b, near } = november(0, 22);
  build(t, 'camp', near);
  expect(whyNotBegin(t, b)).toBe(GREAT_WORDS.people(700));
  const large = november(2, 32);
  build(large.t, 'camp', large.near);
  expect(whyNotBegin(large.t, large.b)).toContain('1000');
});

test('four colours: sides of the town drive, and guests take what is free', () => {
  const { t, b } = november(4);
  const parties = partiesOf(t, b);
  expect(parties.map(({ colour }) => colour)).toEqual([...COLOURS]);
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot').length;
  expect(parties.reduce((sum, one) => sum + one.homes.length, 0)).toBe(homes);
  for (const { homes: own, who } of parties) expect(who.length).toBeGreaterThan(own.length ? 3 : 4);
  // The largest sides sit first, and with all rows everybody does.
  const seated = parties.filter(({ hasSeats }) => hasSeats);
  expect(seated.length).toBe(Math.min(2, parties.filter(({ homes: own }) => own.length).length));
  b.work!.done = 5;
  expect(partiesOf(t, b).every(({ homes: own, hasSeats }) => hasSeats === own.length > 0)).toBe(true);
});

test('on 15 November it costs coins, and homes with a seat remember it from however far', () => {
  const { t, b } = november(5);
  const glad = gladHomes(t, b);
  expect(glad.size).toBeGreaterThan(20);
  const works = () => t.state.coins?.works?.reduce((sum, n) => sum + n, 0) ?? 0;
  const before = works();
  live(t, 0.6);
  expect(works() - before).toBe(-150);
  const { last } = b.races!;
  expect(last!.tick % MONTH).toBe(RACES.start);
  expect(COLOURS).toContain(last!.won);
  expect(last!.homes).toBe(glad.size);
  for (const [home, months] of glad) {
    expect(home.raceUntil).toBe(last!.tick + months * MONTH);
    expect(remembersRace(t, home)).toBe(true);
  }
  expect(t.state.walkers.some((w) => w.place === b.id || w.stays !== undefined)).toBe(true);
  expect(
    [...t.state.freePlay!.wall, ...t.state.freePlay!.queue].some(({ key }) => key.startsWith('races-')),
  ).toBe(true);
  expect(isWhole(t.state, t.map)).toBe(true);
  // Only once a year.
  live(t, 6);
  expect(b.races!.last).toEqual(last!);
  expect(works() - before).toBe(-150);
});

test('before there are seats only those near come, stand, and forget it sooner', () => {
  const { t, b } = november(1);
  const glad = gladHomes(t, b);
  for (const months of glad.values()) expect(months).toBe(RACES.joy.bank);
  live(t, 0.6);
  expect(b.races!.last!.homes).toBe(glad.size);
});

test('"No races this year" costs nothing and is over after that year', () => {
  const { t, b } = november(5);
  t.holdRaces(b.id, false);
  t.undo();
  expect(b.races?.off).toBeUndefined();
  t.holdRaces(b.id, false);
  t.step();
  expect(isWhole(t.state, t.map)).toBe(true);
  live(t, 1);
  expect(b.races).toEqual({});
  expect(t.state.blds.some((home) => home.raceUntil !== undefined)).toBe(false);
  expect(CIRCUS_WORDS.offSays).toContain('nobody is angry');
});

test('an empty chest and a cut street mean no race, and hunger stays at home', () => {
  const { t, b } = november(5);
  live(t, 0.55, () => {
    t.state.money = t.creditLimit + 100;
  });
  expect(b.races?.last).toBeUndefined();
  const other = november(5);
  const [home] = gladHomes(other.t, other.b).keys();
  home.hungry = 1;
  expect(gladHomes(other.t, other.b).has(home)).toBe(false);
  for (const door of doorsOf(other.t, other.b)) other.t.state.roads[door] = 0;
  other.t.rebuild(true);
  expect(gladHomes(other.t, other.b).size).toBe(0);
});

test('a play and a race day are two memories, and a save that tells nonsense is refused', () => {
  const { t, b } = november(5);
  const [home] = gladHomes(t, b).keys();
  const long = t.state.tick + 8 * MONTH;
  home.joyUntil = long;
  live(t, 0.6);
  expect(home.joyUntil).toBe(long);
  expect([remembersShow(t, home), remembersRace(t, home)]).toEqual([true, true]);
  home.raceUntil = t.state.tick + 5 * MONTH;
  expect(isWhole(t.state, t.map)).toBe(false);
  home.raceUntil = t.state.tick + MONTH;
  const { races } = b;
  for (const wrong of [
    { off: false },
    { last: { ...races!.last!, won: 'purple' } },
    { last: { ...races!.last!, tick: t.state.tick + MONTH } },
    { last: races!.last, more: 1 },
  ]) {
    b.races = wrong as never;
    expect(isWhole(t.state, t.map)).toBe(false);
  }
  b.races = races;
  b.work!.done = 0;
  expect(isWhole(t.state, t.map)).toBe(false);
});

test('a rich family remembers the races too, by the same seats and steps, and bears one bad month more', () => {
  const { t, b } = november(5);
  const [x, y] = xyOf(t, doorsOf(t, b)[0]);
  const near = build(t, 'store', [x, y]);
  // A house with nobody in it, and one that no street joins to the circus.
  const [empty, alone] = [build(t, 'store', [x, y]), build(t, 'store', [x, y])];
  const house = (one: Bld, level: 0 | 2) =>
    Object.assign(one, { kind: 'elite', stock: {}, house: { ...newHouse(), level } });
  house(near, 2);
  house(empty, 0);
  house(alone, 2);
  Object.assign(alone, { x: 1, y: 1 });
  t.rebuild(true);
  expect(doorsOf(t, alone)).toEqual([]);
  const usual = monthsToFall(t, near);
  expect(gladHomes(t, b).get(near)).toBe(RACES.joy.seat);
  live(t, 0.6);
  const day = b.races!.last!.tick;
  expect(near.raceUntil).toBe(day + RACES.joy.seat * MONTH);
  expect([empty.raceUntil, alone.raceUntil]).toEqual([undefined, undefined]);
  expect(monthsToFall(t, near)).toBe(usual + 1);
  // The theatre is another memory, and this one is over after its months.
  expect(near.joyUntil).toBeUndefined();
  t.state.tick = near.raceUntil!;
  expect(monthsToFall(t, near)).toBe(usual);
  // Only those who walk there as people of the street do are seen on the way.
  expect(t.state.walkers.every((w) => w.job !== 'resident' || t.bld(w.bld)?.kind === 'plot')).toBe(true);
});

test('one cancelled year is one year, also when no street leads to the circus on that day', () => {
  const { t, b } = november(5);
  const streets = [...t.state.roads];
  const works = () => t.state.coins?.works?.reduce((sum, n) => sum + n, 0) ?? 0;
  t.holdRaces(b.id, false);
  for (const door of doorsOf(t, b)) t.state.roads[door] = 0;
  t.rebuild(true);
  expect(doorsOf(t, b)).toEqual([]);
  live(t, 0.6);
  expect(b.races?.off).toBeUndefined();
  expect(b.races?.last).toBeUndefined();
  t.state.roads = streets;
  t.state.tick += 12 * MONTH - 0.6 * MONTH;
  t.rebuild(true);
  const before = works();
  live(t, 0.6);
  expect(b.races!.last).toBeDefined();
  expect(works() - before).toBe(-150);
});
