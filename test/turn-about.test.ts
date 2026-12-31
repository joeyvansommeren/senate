import { expect, test } from 'bun:test';
import { goOnTurning, posesOf } from '../src/view/turnAbout';

const headings = (age: number, turn = 0) => posesOf({ from: 3, age }, turn).map(({ heading }) => heading);

test('the driver turns first, then the donkey, then the cart, and each one shows its side', () => {
  const [east, side, west] = [3, 2, 1];
  // In the order of the parts: cart, donkey, driver.
  expect(headings(0)).toEqual([east, east, east]);
  expect(headings(0.3)).toEqual([east, east, side]);
  expect(headings(0.5)).toEqual([east, side, west]);
  expect(headings(0.7)).toEqual([side, west, west]);
  expect(headings(1)).toEqual([west, west, west]);
  expect(headings(0.3, 1)).toEqual([0, 0, 3]);
  expect(posesOf({ from: 3, age: 0.5 }, 0, 1).map(({ heading }) => heading)).toEqual([side]);
});

test('nobody jumps: it begins and ends where they stand, and no step is large', () => {
  for (const age of [0, 1]) for (const { off } of posesOf({ from: 0, age }, 0)) expect(off).toEqual([0, 0]);
  // The middle of a picture lies half a tile before the cart, so the place on the screen counts and not only "off".
  const depths = Array.from({ length: 53 }, (_, i) =>
    posesOf({ from: 0, age: i / 52 }, 0).map((p) => p.depth),
  );
  for (let i = 1; i < depths.length; i++)
    depths[i].forEach((depth, part) => {
      expect(Math.abs(depth - depths[i - 1][part])).toBeLessThan(0.1);
    });
});

test('a quick town has less time for it', () => {
  const time = (speed: number) => {
    const turning = { from: 0, age: 0 };
    let ms = 0;
    for (; turning.age < 1; ms++) goOnTurning(turning, 1, speed);
    return ms;
  };
  expect([1, 2, 4].map((speed) => Math.round(time(speed) / 10))).toEqual([52, 33, 19]);
});
