// A save tells of the last day of a giant. What no giant can have seen does not open, and what a small work brought along does.
import { expect, test } from 'bun:test';
import { RACES } from '../src/data/circus';
import { GAMES, GIANT_GAMES, GIANT_RACES, GREAT } from '../src/data/greatWorks';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { wholeGiant } from './giant-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const go = (t: Town, month: number, tick: number) => {
  while (today(t).month !== month || t.state.tick % MONTH !== tick) {
    t.step();
    t.news.length = 0;
  }
  return t.state.tick;
};
const opens = (t: Town, b: Bld, last: object) => {
  Object.assign(b, { [b.kind === 'colosseum' ? 'games' : 'races']: { last } });
  return !!loadTown(saveTown(t)).town;
};

test('guests of the Colosseum: as many as its stages brought, and all the towns only when it is open', () => {
  const { t, b } = wholeGiant();
  const tick = go(t, 5, GAMES.start);
  t.step();
  const one = { tick, partner: 'pisae', strangers: 120, sales: 90, thanks: true };
  const stages = GREAT.colosseum.stages.length;
  const at = (done: number, quarters?: string[]) => {
    b.work = { done, running: false, ticksLeft: 0, got: {}, ...(quarters && { quarters }) } as never;
    t.rebuild(true);
  };
  at(stages, ['stairs', 'stairs', 'beds', 'stalls']);
  const all = { ...one, strangers: GIANT_GAMES.all + 2 * GIANT_GAMES.stairs, all: true };
  expect(opens(t, b, all)).toBe(true);
  for (const wrong of [
    { strangers: 1 },
    { strangers: 400 },
    { thanks: undefined },
    { all: undefined, strangers: 401 },
  ])
    expect(opens(t, b, { ...all, ...wrong }), JSON.stringify(wrong)).toBe(false);
  // From before it was open, and from the small ring.
  expect(opens(t, b, { ...one, strangers: 120 + 10 * 10 + 2 * 40 })).toBe(true);
  expect(opens(t, b, { ...one, strangers: 80 })).toBe(true);
  expect(opens(t, b, { ...one, strangers: 15, sales: 20, thanks: undefined })).toBe(true);
  at(4, ['stairs', 'stalls']);
  expect(opens(t, b, { ...one, strangers: 120 + 4 * 10 + 40 })).toBe(true);
  for (const wrong of [
    { all: true, strangers: 1 },
    { all: true, strangers: 440 },
    { strangers: 120 + 5 * 10 + 40 },
    { strangers: 120 + 4 * 10 + 80 },
    { tick: tick - MONTH },
  ])
    expect(opens(t, b, { ...one, ...wrong }), JSON.stringify(wrong)).toBe(false);
}, 60000);

test('races in November only, and guests in the book of a small circus only if a giant can have grown round it', () => {
  const { t, b } = wholeGiant('circus');
  const tick = go(t, 11, RACES.start);
  t.step();
  const one = { tick, won: 'red', homes: 5 };
  expect(opens(t, b, one)).toBe(true);
  expect(opens(t, b, { ...one, sales: 80 })).toBe(true);
  expect(opens(t, b, { ...one, tick: tick - MONTH })).toBe(false);
  // Four coins is the most that a guest pays, and the houses with meals bring more guests.
  const { quarters } = b.work!;
  for (const meals of [0, 1, 4]) {
    b.work!.quarters = Array.from({ length: 4 }, (_, i) => (i < meals ? 'meals' : 'stalls'));
    const most = 4 * (GIANT_RACES.guests + meals * GIANT_RACES.meals);
    expect(opens(t, b, { ...one, sales: most }), `${meals}`).toBe(true);
    expect(opens(t, b, { ...one, sales: most + 1 }), `${meals}`).toBe(false);
  }
  b.work!.quarters = quarters;
  Object.assign(b, { kind: 'circus', x: b.x + 1, y: b.y + 6 });
  b.work = { done: 5, running: false, ticksLeft: 0, got: {} } as never;
  t.rebuild(true);
  expect(opens(t, b, { ...one, sales: 640 })).toBe(true);
  expect(opens(t, b, { ...one, sales: 641 })).toBe(false);
  Object.assign(b.work!, { done: 3 });
  expect(opens(t, b, one)).toBe(true);
  expect(opens(t, b, { ...one, sales: 80 })).toBe(false);
}, 60000);
