import { describe, expect, test } from 'bun:test';
import { FIGHT, FINE } from '../../src/data/war/rules';
import { BAND, type Unit } from '../../src/data/war/units';
import { ourCaptain, THEIR_CAPTAINS } from '../../src/sim/war/captain';
import { type Captain, type Fight, fallenOf, isThere, menOf, stepBeat } from '../../src/sim/war/fight';
import { flatLand, type Land } from '../../src/sim/war/land';
import { type Comes, type Ground, lineUp, playOut } from '../../src/sim/war/line';

const GROUND: Ground = { x: 10, y: 10, wide: 24, deep: 16, ours: 0 };
const flat = flatLand(GROUND);
/** Our end lies a level higher. */
const hill = { ...flat, height: Uint8Array.from({ length: 24 * 16 }, (_, i) => (i < 24 * 4 ? 1 : 0)) };
const goes: Captain = (f) => f.bands.map(() => ({ manner: 'go' }));
const of = (unit: Unit, n: number): Comes[] => Array.from({ length: n }, () => ({ unit }));
const play = (seed: number, ours: Comes[], theirs: Comes[], land: Land = flat, isHungry = false) =>
  playOut(lineUp(GROUND, seed, ours, theirs, isHungry), THEIR_CAPTAINS.road, land);
function many(ours: Comes[], theirs: Comes[], land: Land = flat, isHungry = false) {
  let [won, fell] = [0, 0];
  for (let seed = 1; seed <= 300; seed++) {
    const f = play(seed * 7919, ours, theirs, land, isHungry);
    if (f.winner === 0) won++;
    fell += fallenOf(f, 0) / menOf(f, 0);
  }
  return { won: won / 300, fell: fell / 300 };
}

describe('the rule of a fight', () => {
  test('the same seed gives the same end, also after a save in the middle', () => {
    for (let seed = 1; seed < 40; seed++) {
      const whole = play(seed, of('levy', 2), of('roadman', 2));
      let half = lineUp(GROUND, seed, of('levy', 2), of('roadman', 2));
      while (half.winner === undefined) {
        stepBeat(half, [ourCaptain, THEIR_CAPTAINS.road], flat);
        half = JSON.parse(JSON.stringify(half)) as Fight;
      }
      expect(half).toEqual(whole);
    }
  });

  test('two equal sides win as often as each other, and no more than four of ten fall', () => {
    for (const unit of ['levy', 'spearman', 'roadman'] as const)
      for (const n of [1, 2, 4]) {
        let first = 0;
        for (let seed = 1; seed <= 600; seed++) {
          const f = playOut(lineUp(GROUND, seed * 7919, of(unit, n), of(unit, n)), goes, flat, goes);
          if (f.winner === 0) first++;
          const lost = fallenOf(f, f.winner!) / menOf(f, f.winner!);
          expect(lost).toBeLessThan(0.65);
        }
        expect(first / 600).toBeWithin(0.44, 0.58);
      }
    const { fell } = many(of('levy', 2), of('roadman', 2));
    expect(fell).toBeLessThan(0.4);
  });

  test('all numbers stay whole and everybody stays on the ground', () => {
    for (let seed = 1; seed < 60; seed++) {
      const f = lineUp(GROUND, seed, of('spearman', 3), of('roadman', 4));
      while (f.winner === undefined) {
        const before = f.bands.map((b) => ({ ...b }));
        stepBeat(f, [ourCaptain, THEIR_CAPTAINS.road], flat);
        f.bands.forEach((b, i) => {
          for (const n of [b.x, b.y, b.heart, b.hurt, b.tired, b.men])
            expect(Number.isSafeInteger(n)).toBe(true);
          expect(b.x).toBeWithin(f.x * FINE, (f.x + f.wide) * FINE + 1);
          expect(b.y).toBeWithin(f.y * FINE, (f.y + f.deep) * FINE + 1);
          expect(b.men).toBeLessThanOrEqual(before[i].men);
          expect(b.tired).toBeWithin(0, FIGHT.tired.most + 1);
          // Who went home does not come back, and nobody fights somebody who is gone.
          if (!isThere(before[i])) expect(isThere(b)).toBe(false);
        });
      }
      expect(f.beat).toBeLessThanOrEqual(FIGHT.mostBeats);
    }
  });

  test('two bands never walk through each other', () => {
    for (let seed = 1; seed < 60; seed++) {
      const f = lineUp(GROUND, seed, of('levy', 1), of('roadman', 1));
      while (f.winner === undefined) {
        stepBeat(f, [goes, goes], flat);
        const [ours, theirs] = f.bands;
        if (isThere(ours) && isThere(theirs)) expect(theirs.y - ours.y).toBeGreaterThan(FIGHT.gap.front / 2);
      }
    }
  });

  test('a hill helps, hunger harms, drill and one more band decide', () => {
    const even = many(of('levy', 2), of('roadman', 2));
    const above = many(of('levy', 2), of('roadman', 2), hill);
    const hungry = many(of('levy', 2), of('roadman', 2), flat, true);
    const drilled = many(of('spearman', 2), of('roadman', 2));
    expect(above.fell).toBeLessThan(even.fell - 0.03);
    expect(hungry.won).toBeLessThan(even.won - 0.15);
    expect(drilled.fell).toBeLessThan(even.fell - 0.05);
    expect(many(of('levy', 1), of('roadman', 2)).won).toBeLessThan(0.05);
  });

  test('who draws back goes home in order, and loses fewer men than who stays to the end', () => {
    let [left, stayed] = [0, 0];
    for (let seed = 1; seed < 100; seed++) {
      const f = lineUp(GROUND, seed, of('levy', 1), of('roadman', 2));
      for (let i = 0; i < 14; i++) stepBeat(f, [ourCaptain, THEIR_CAPTAINS.road], flat);
      f.bands[0].order = { manner: 'back' };
      playOut(f, THEIR_CAPTAINS.road, flat);
      expect(f.winner).toBe(1);
      left += fallenOf(f, 0);
      stayed += fallenOf(play(seed, of('levy', 1), of('roadman', 2)), 0);
    }
    expect(left).toBeLessThan(stayed);
  });

  test('a band has at most sixteen men, and a small one fights too', () => {
    const f = play(5, [{ unit: 'spearman', men: 9 }], [{ unit: 'roadman', men: 4 }]);
    expect(menOf(f, 0)).toBe(9);
    expect(f.winner).toBe(0);
    expect(BAND).toBe(16);
  });
});
