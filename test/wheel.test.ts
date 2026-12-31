// Two fingers on a trackpad always move the map. Only a wheel that gives itself away zooms.
import { expect, test } from 'bun:test';
import { wheelGesture } from '../src/ui/wheel';

type Step = { deltaX?: number; deltaY: number; ctrlKey?: boolean; deltaMode?: number; wheelDeltaY?: number };
/** All steps in one gesture, so many milliseconds apart. */
function play(steps: Step[], apart: number) {
  const gesture = wheelGesture();
  return steps.map((step, i) =>
    gesture({
      deltaX: 0,
      deltaMode: 0,
      ctrlKey: false,
      metaKey: false,
      timeStamp: 1000 + i * apart,
      ...step,
    }),
  );
}
/** Whole pixels, and three times as much in the old number: a trackpad on a Mac. */
const fingers = (deltaY: number, deltaX = 0): Step => ({ deltaX, deltaY, wheelDeltaY: -3 * deltaY });
/** One notch of a mouse on a Mac, in tenths of a line. */
const notch = (tenths: number): Step => {
  const deltaY = (Math.round((tenths / 10) * 65536) / 65536) * 40;
  return { deltaY, wheelDeltaY: -Math.trunc(3 * deltaY) };
};

test('two fingers move the map: slow, fast, gliding, straight up and with a game that misses pictures', () => {
  const slow = [1, 1, 2, 1, 3, 2, 1].map((n) => fingers(n));
  const fast = [4, 22, 80, 120, 240, 400, 310, 120, 80, 40, 9, 1].map((n) => fingers(n));
  const slanted = [3, 40, 120, 100].map((n) => fingers(-n, 2));
  // One step for many: 80, 100, 120 and 400 pixels at once, a third of a second apart.
  const joined = [120, 400, 100, 80, 40, 1200].map((n) => fingers(n));
  for (const steps of [slow, fast, slanted, joined])
    for (const apart of [8, 16, 90, 300, 500, 2000])
      expect([...new Set(play(steps, apart))], `${steps[0]?.deltaY} ${apart}`).toEqual(['pan']);
  // Without the old number, and with a page that is larger or smaller in the browser.
  for (const zoom of [0.5, 0.67, 0.75, 0.8, 0.9, 1.1, 1.25, 1.5, 1.75, 2])
    for (let n = 1; n < 600; n++)
      for (const deltaY of [n / zoom, Math.fround(n / zoom), n / Math.fround(zoom)])
        for (const wheelDeltaY of [undefined, -3 * n])
          expect(play([{ deltaY, wheelDeltaY }], 0), `${n} at ${zoom}`).toEqual(['pan']);
});
test('a wheel zooms on a Mac, on Windows and in Firefox', () => {
  expect(play([notch(1), notch(1), notch(3), notch(17), notch(10)], 120)).toEqual(Array(5).fill('wheel'));
  expect(play([notch(-1)], 0)).toEqual(['wheel']);
  expect(
    play(
      [
        { deltaY: 100, wheelDeltaY: -120 },
        { deltaY: -100, wheelDeltaY: 120 },
      ],
      700,
    ),
  ).toEqual(['wheel', 'wheel']);
  expect(play([{ deltaY: 120, wheelDeltaY: -120 }], 0)).toEqual(['wheel']);
  expect(play([{ deltaY: 3, deltaMode: 1 }], 0)).toEqual(['wheel']);
});
test('a pinch always zooms, and a glide stays a glide', () => {
  expect(play([{ deltaY: 4, ctrlKey: true }], 0)).toEqual(['pinch']);
  expect(play([fingers(30), notch(1)], 100)).toEqual(['pan', 'pan']);
});
