import { expect, test } from 'bun:test';
import { STORM } from '../src/data/weather';
import { MONTH } from '../src/data/year';
import { stormPuddles } from '../src/view/ground';
import { makeGroundNoise, PATCH } from '../src/view/groundNoise';
import { makePatch, PATCH_NAMES } from '../src/view/groundPatches';
import { groundColours } from '../src/view/season';

test('only a recorded storm fills the ruts, then the puddles dry after the rain', () => {
  const month = 24 + STORM.month;
  const at = (age: number) => Math.round((month + age) * MONTH);
  expect(stormPuddles(at(STORM.from - 0.01), month)).toBe(0);
  expect(stormPuddles(at(STORM.to))).toBe(0);
  expect(stormPuddles(at(STORM.to), month - 12)).toBe(0);
  expect(stormPuddles(at(STORM.from + STORM.fades * 2), month)).toBe(1);
  expect(stormPuddles(at(STORM.to + 0.125), month)).toBeCloseTo(0.5, 2);
  expect(stormPuddles(at(STORM.to + 0.26), month)).toBe(0);
});

test('flowers open in place and the winter colours leave only stems', () => {
  const meadow = PATCH_NAMES.indexOf('meadow');
  const on = makePatch(meadow);
  const colour = (place: number, number: number) => {
    const start = (16 * meadow + number) * 4;
    return groundColours(place).colours.slice(start, start + 4);
  };
  for (const n of [12, 13, 14, 15]) {
    expect(on.includes(n)).toBe(true);
    expect(colour(4, n)).not.toEqual(colour(4, 5));
    expect(colour(0.5, n)).toEqual(colour(0.5, 5));
  }
});

test('both kinds of stone have moss in connected joints', () => {
  for (const name of ['pave', 'dressed'] as const) {
    const on = makePatch(PATCH_NAMES.indexOf(name));
    expect(on.some((n, i) => n === 13 && on[i + 1] === 13 && on[i + 2] === 13)).toBe(true);
  }
});

test('every street chip joins a face or joint, even across a patch seam', () => {
  for (const name of ['gravel', 'pave', 'dressed'] as const) {
    const on = makePatch(PATCH_NAMES.indexOf(name));
    const at = (x: number, y: number) => {
      if (x < 0 || x >= PATCH) y += PATCH / 2;
      return on[((y + PATCH) % PATCH) * PATCH + ((x + PATCH) % PATCH)];
    };
    const isolated = on.findIndex((tone, i) => {
      const x = i % PATCH;
      const y = Math.floor(i / PATCH);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && at(x + dx, y + dy) === tone) return false;
        }
      }
      return true;
    });
    expect(isolated).toBe(-1);
  }
});

test('grass keeps its fine light without large islands of sun and shade', () => {
  const { chances } = makeGroundNoise();
  // Compare the spread of 20-pixel squares with that of single blades.
  // The old broad shading kept over 60% of its contrast at this scale.
  const side = 20;
  for (let channel = 0; channel < 4; channel++) {
    let fine = 0;
    let broad = 0;
    for (let y = 0; y < PATCH; y += side)
      for (let x = 0; x < PATCH; x += side) {
        let sum = 0;
        for (let j = y; j < y + side; j++)
          for (let i = x; i < x + side; i++) {
            const light = chances[(j * PATCH + i) * 4 + channel] - 127.5;
            sum += light;
            fine += light * light;
          }
        broad += (sum / side) ** 2;
      }
    expect(Math.sqrt(fine) / PATCH).toBeGreaterThan(50);
    expect(Math.sqrt(broad / fine)).toBeLessThan(0.3);
  }
});
