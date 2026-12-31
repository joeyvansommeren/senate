// The theatre is put together from parts: each of them is drawn, and who sits there is as many as came.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { VALLEY } from '../src/data/maps';
import { THEATRE } from '../src/data/theatre';
import { TILE_TICKS } from '../src/data/year';
import { stepCost } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Walker } from '../src/sim/types';
import { type GreatLook, heightOfHall, partsOfHall } from '../src/view/halls';
import { earlier, isOutOfSight, rollsIn } from '../src/view/showGoers';
import { figuresFor, keyOfTheatre, newTheatre, shadeOfTheatre, type TheatreLook } from '../src/view/theatre';
import { type TheatreGround, theatreHeight } from '../src/view/theatreGround';

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const LOOK: TheatreLook = { ...newTheatre(4, 1), phase: 'playing', hasCart: true, isOld: true, seated: 100 };

function missing(look: GreatLook) {
  const lost = new Set<string>();
  for (const side of SIDES) {
    const { parts, movers } = partsOfHall(look, side, 7);
    for (const { name } of parts) if (!names.has(name)) lost.add(name);
    for (const mover of movers)
      for (let clock = 0; clock < 60000; clock += 230) {
        const now = mover(clock);
        if (now && !names.has(now.name)) lost.add(now.name);
      }
  }
  return [...lost];
}
/** Those who sit there at a moment. */
const sitting = (look: TheatreLook, clock = 0) =>
  partsOfHall(look, 0, 3).movers.filter((mover) => /^P(seated|lawn)/.test(mover(clock)?.name ?? '')).length;

test('each stage has its pictures: on a hill and on level ground, in wood and in stone, while the next one rises', () => {
  for (const stage of [0, 1, 2, 3, 4])
    for (const variant of [0, 1, 2, 3])
      for (const isRunning of [false, true]) {
        const look = { ...LOOK, ...newTheatre(stage, variant), isRunning, hasBuilders: isRunning };
        expect(missing({ ...look, isOld: true, hasCart: true })).toEqual([]);
        for (const side of SIDES) {
          const shade = shadeOfTheatre(look, side);
          if (shade) expect(names.has(shade)).toBe(true);
        }
      }
});

test('each kind of show has its players, and none of them is there without the cart', () => {
  for (const stage of [1, 2, 4])
    for (const show of ['play', 'mime', 'reading'] as const)
      for (const phase of ['rehearsing', 'playing', 'leaving'] as const)
        expect(missing({ ...LOOK, stage, show, phase, seated: 40 })).toEqual([]);
  const players = (look: TheatreLook) =>
    partsOfHall(look, 1, 3).movers.filter((mover) =>
      /^P(mime|tragic|comic|piper|reader)_/.test(mover(0)?.name ?? ''),
    ).length;
  expect(players(LOOK)).toBe(3);
  expect(players({ ...LOOK, hasCart: false })).toBe(0);
  expect(players({ ...LOOK, phase: 'leaving' })).toBe(0);
});

test('as many sit there as came: all seats at a full house, few at the fourth play of a year', () => {
  expect(figuresFor(0, 4)).toBe(0);
  expect(figuresFor(1, 4)).toBe(1);
  expect(figuresFor(THEATRE.floors[4], 4)).toBe(100);
  // On the first grass everybody has his own figure.
  for (const people of [1, 17, 40]) expect(figuresFor(people, 1)).toBe(people);
  for (const [i, part] of THEATRE.turnout.entries())
    expect(figuresFor(THEATRE.floors[4] * part, 4)).toBe([100, 70, 45, 25][i]);
  for (const stage of [1, 2, 3, 4])
    for (const variant of [0, 2]) {
      const seated = figuresFor(THEATRE.floors[stage], stage);
      const look = { ...LOOK, stage, isFlat: variant > 1 };
      expect(sitting({ ...look, seated })).toBe(seated);
      expect(sitting({ ...look, seated: 3 })).toBe(3);
      expect(sitting({ ...look, seated: 0 })).toBe(0);
    }
});

test('people sit down and get up one after the other, and the building is not made again for them', () => {
  const look = { ...LOOK, seated: 0 };
  const { movers } = partsOfHall(look, 0, 3);
  const count = (clock: number) => movers.filter((mover) => /^Pseated/.test(mover(clock)?.name ?? '')).length;
  expect(count(0)).toBe(0);
  const key = keyOfTheatre(look);
  look.seated = 50;
  expect(keyOfTheatre(look)).toBe(key);
  let before = 0;
  for (let clock = 100; clock < 8000; clock += 100) {
    const now = count(clock);
    expect(now - before).toBeGreaterThanOrEqual(0);
    expect(now - before).toBeLessThanOrEqual(2);
    before = now;
  }
  expect(before).toBe(50);
});

test('laughter is seldom, and never goes through the whole house', () => {
  const { movers } = partsOfHall(LOOK, 0, 3);
  let most = 0;
  let quiet = 0;
  let looks = 0;
  for (let clock = 0; clock < 300000; clock += 400) {
    const laughs = movers.filter((mover) => /^Pseated\d_\w+_1_\d$/.test(mover(clock)?.name ?? '')).length;
    most = Math.max(most, laughs);
    if (!laughs) quiet++;
    looks++;
  }
  expect(most).toBeGreaterThan(4);
  expect(most).toBeLessThan(45);
  expect(quiet / looks).toBeGreaterThan(0.6);
});

test('the land goes up from the place of the players to the last row, and meets the land around it without a step', () => {
  const ground: TheatreGround = { x: 10, y: 10, front: [0, 1], low: 1, isBank: false, grown: 1 };
  const behind = (y: number) => (y < 10 ? 2 : 1);
  expect(theatreHeight(ground, 10, 11.5, 1)).toBeCloseTo(1, 1);
  expect(theatreHeight(ground, 10, 7.7, 2)).toBeCloseTo(2, 1);
  let before = 0;
  for (let y = 12; y > 7.6; y -= 0.1) {
    const up = theatreHeight(ground, 10, y, behind(y));
    expect(up).toBeGreaterThanOrEqual(before - 0.001);
    before = up;
  }
  for (const natural of [1, 2]) {
    expect(theatreHeight(ground, 7.5, 9, natural)).toBeCloseTo(natural, 5);
    expect(theatreHeight({ ...ground, isBank: true }, 7.5, 9, natural)).toBeCloseTo(natural, 5);
  }
});

test('nobody stands before his door for weeks, and who has arrived sits inside', () => {
  const goer = { show: 900, wait: 0, job: 'resident' } as Walker;
  expect(isOutOfSight(goer)).toBe(false);
  expect(isOutOfSight({ ...goer, wait: 300 })).toBe(true);
  expect(isOutOfSight({ ...goer, wait: 30, left: 1 })).toBe(true);
  // The cart shows at the gate some days before it sets out, and not two months.
  expect(isOutOfSight({ ...goer, job: 'cart', wait: 40 })).toBe(false);
  expect(isOutOfSight({ ...goer, job: 'cart', wait: 1200 })).toBe(true);
  expect(isOutOfSight({ ...goer, show: undefined, wait: 300 })).toBe(false);
});

test('a household follows on the same way, and waits inside until it is its turn', () => {
  const t = new Town(VALLEY, 'freePlay');
  const w = { job: 'resident', show: 1, path: [100, 101, 102, 103], i: 1, t: 0, wait: 0 } as Walker;
  expect(earlier(t, { ...w, i: 0 }, 0.2, 0.46)).toBeUndefined();
  expect(earlier(t, w, 0.2, 0.46)).toMatchObject({ i: 0 });
  expect(earlier(t, w, 0.6, 0.46)).toMatchObject({ i: 1 });
});

test('the cart of the players rolls in below the gate, waits where one sees it, and never goes back or jumps', () => {
  const t = new Town(VALLEY, 'freePlay');
  const path = Array.from({ length: 24 }, (_, i) => 100 + i);
  const cart = { job: 'cart', show: 900, path, i: 0, t: 0, wait: 168 } as Walker;
  const far = (w: Walker, done = 0) => {
    const shown = rollsIn(t, w, done, 0);
    return shown === w
      ? w.i + done
      : shown.i + shown.t / (TILE_TICKS * stepCost(t, path[shown.i], path[shown.i + 1]));
  };
  let before = 0;
  const goesOn = (now: number) => {
    expect(now).toBeGreaterThanOrEqual(before - 1e-9);
    expect(now - before).toBeLessThan(0.15);
    before = now;
  };
  for (let wait = 168; wait >= 0; wait--) goesOn(far({ ...cart, wait }));
  expect(before).toBeCloseTo(3.4);
  for (let step = 0; step < 200; step++)
    goesOn(far({ ...cart, wait: 0, i: Math.floor(step / 10) }, (step % 10) / 10));
  // On the way home it goes as every cart.
  const home = { ...cart, wait: 0, left: 1 } as Walker;
  expect(rollsIn(t, home, 0.5, 0)).toBe(home);
});

test('the theatre is as high as its picture', () => {
  for (const stage of [1, 2, 3, 4])
    expect(heightOfHall(`theatre_${stage}_0_1`)).toBeGreaterThan(stage > 2 ? 100 : 50);
});
