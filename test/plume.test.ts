import { expect, test } from 'bun:test';
import { FLUE_X, FLUE_Y, FRAMES, HEIGHT, plumePixels, WIDTH } from '../src/view/plume';

test('both smoke colours stay on the flue and fade before the edge of every frame', () => {
  for (let frame = 0; frame < FRAMES; frame++) {
    const [smoke, steam] = plumePixels(frame / FRAMES);
    const foot = 4 * (FLUE_Y * WIDTH + FLUE_X);
    expect(smoke[foot + 3]).toBeGreaterThan(110);
    expect(steam[foot + 3]).toBe(smoke[foot + 3]);
    expect(steam[foot]).toBeGreaterThan(smoke[foot]);
    expect(smoke.some((value, i) => i % 4 === 3 && i < WIDTH * 4 && value > 0)).toBeFalse();
    for (let y = 0; y < HEIGHT; y++) {
      expect(smoke[y * WIDTH * 4 + 3]).toBe(0);
      expect(smoke[(y + 1) * WIDTH * 4 - 1]).toBeLessThan(3);
    }
  }
});

test('the wind makes a continuous loop', () => {
  expect(plumePixels(0)).toEqual(plumePixels(1));
  expect(plumePixels(0)).not.toEqual(plumePixels(0.5));
});
