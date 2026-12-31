// Which part of the map the pictures of the annals show.
import { expect, test } from 'bun:test';
import { PICTURE_SCALES } from '../src/data/annals';
import { frameWithStone, nextFrame } from '../src/ui/annalFrame';
import type { Rect } from '../src/view/camera';
import type { Frame } from '../src/view/snapshot';

const [W, H] = [1200, 750];
const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  left,
  top,
  right,
  bottom,
});
const shown = ({ x, y, scale }: Frame) =>
  rect(x - (W * scale) / 2, y - (H * scale) / 2, x + (W * scale) / 2, y + (H * scale) / 2);
const holds = (a: Rect, b: Rect) =>
  a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom;

test('a small change of the town leaves the frame as it was, also when homes go', () => {
  const first = nextFrame(rect(0, 0, 600, 300), undefined, W, H);
  expect(first).toEqual({ x: 300, y: 150, scale: PICTURE_SCALES[0]! });
  expect(nextFrame(rect(-50, -40, 700, 380), first, W, H)).toBe(first);
  expect(nextFrame(rect(100, 100, 200, 150), first, W, H)).toBe(first);
});

test('a picture with a damaged frame cannot stop next June or move the town off the page', () => {
  const homes = rect(0, 0, 600, 300);
  const fresh = nextFrame(homes, undefined, W, H);
  for (const old of [{}, { x: 1, y: 1 }, { x: 0, y: 0, scale: 0 }, { x: 40000, y: 5, scale: 8 }])
    expect(nextFrame(homes, old as Frame, W, H)).toEqual(fresh);
});

test('a town that grows gets a wider frame, which always holds the old one', () => {
  let homes = rect(0, 0, 400, 200);
  let frame = nextFrame(homes, undefined, W, H);
  let changes = 0;
  for (let year = 0; year < 40; year++) {
    homes = rect(homes.left - 20, homes.top - 5, homes.right + 60, homes.bottom + 40);
    const next = nextFrame(homes, frame, W, H);
    expect(next.scale).toBeGreaterThanOrEqual(frame.scale);
    expect(holds(shown(next), shown(frame)), `year ${year}`).toBe(true);
    if (next !== frame) changes++;
    if (next.scale < PICTURE_SCALES.at(-1)!) expect(holds(shown(next), homes)).toBe(true);
    frame = next;
  }
  // The film stands still for some years after each change.
  expect(changes).toBeGreaterThan(2);
  expect(changes).toBeLessThan(PICTURE_SCALES.length);
});

test('the stone at the gate comes into the picture only when the town stays large in it', () => {
  const homes = rect(0, 0, 900, 500);
  const old = nextFrame(homes, undefined, W, H);
  const near = rect(-500, 100, -500, 100);
  expect(holds(shown(frameWithStone(homes, near, old, W, H)), near)).toBe(true);
  expect(frameWithStone(homes, rect(-3000, 100, -3000, 100), old, W, H)).toBe(old);
});
