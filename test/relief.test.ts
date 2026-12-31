// The pictures of cliffs, without a browser.
import { beforeAll, expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { Town } from '../src/sim/town';
import { Relief } from '../src/view/relief';
import { loadFaces } from '../src/view/rocks';
import type { View } from '../src/view/view';

beforeAll(loadFaces);

const t = new Town(VALLEY, 'test');
const view = { turn: 0 } as View;
const pictureOf = (a0: number, b0: number) => {
  const relief = new Relief(view, t, { a0, b0, a1: a0 + 8, b1: b0 + 8 });
  expect(relief.choose()).toBe(true);
  for (const _ of relief.measure());
  return relief.paint(new Map());
};
const finish = (steps: ReturnType<typeof pictureOf>) => {
  while (true) {
    const { done, value } = steps.next();
    if (done) return value!;
  }
};

test('a picture that nobody finished leaves no lines in the next one', () => {
  const clean = finish(pictureOf(8, 8));
  // The player turned the map in the middle of another block.
  for (const steps of [4, 9, 16]) {
    const left = pictureOf(48, 8);
    for (let i = 0; i < steps; i++) left.next();
    const again = finish(pictureOf(8, 8));
    expect(again.width).toBe(clean.width);
    expect(again.height).toBe(clean.height);
    expect(Buffer.compare(again.pixels, clean.pixels)).toBe(0);
  }
});

test('the wooden steps of a ramp are lines, and never a whole dark place', () => {
  const town = new Town(VALLEY, 'freePlay');
  const street = (x: number, y: number) => y * VALLEY.size + x;
  town.pave([
    ...Array.from({ length: 7 }, (_, i) => street(3 + i, 24)),
    ...Array.from({ length: 13 }, (_, i) => street(9, 23 - i)),
    street(10, 13),
    street(10, 14),
  ]);
  const relief = new Relief(view, town, { a0: 8, b0: 8, a1: 16, b1: 16 });
  expect(relief.choose()).toBe(true);
  for (const _ of relief.measure());
  const { pixels, width, height } = finish(relief.paint(new Map()));
  // The numbers of the two browns of a step in the colours of a wall, see ramp() in relief.ts.
  const isStep = (at: number) =>
    pixels[at * 4] === 19 && pixels[at * 4 + 1] >= 14 && pixels[at * 4 + 1] <= 15;
  let count = 0;
  let longest = 0;
  for (let x = 0; x < width; x++)
    for (let y = 0, long = 0; y < height; y++) {
      long = isStep(y * width + x) ? long + 1 : 0;
      if (long) count++;
      longest = Math.max(longest, long);
    }
  expect(count).toBeGreaterThan(100);
  expect(longest).toBeLessThan(12);
});
