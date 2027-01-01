// People and carts go through the arch, so one picture is not enough: something of it lies behind them and something before them. What
// lies before them is cut out of the same picture: the pier that is nearer to us, and all that is over the way.
import { sidesOf } from '../data/footprint';
import { isStaked } from '../sim/greatWorks';
import type { Town } from '../sim/town';
import { type Point, TILE_X, TILE_Y } from './camera';

/** In tiles from its middle: half of the arch, half of the way, half of its depth, and heights. The table of the artist has the same. */
const ARCH = { half: 1.7, way: 0.62, deep: 0.72, springs: 1.1, top: 3.2 };
/** Pixels of a wall as high as a tile is wide. */
const HIGH = 46;
/** The whole picture goes behind whoever is on its floor. */
export const ARCH_BEHIND = 1.55;

/** Leaves only the part that lies before the way. Sides 1 and 3 are the mirror of 0 and 2 here: only the outline counts. */
export function cutArchFront(pen: CanvasRenderingContext2D, footX: number, footY: number, side: number) {
  const mirror = side % 2 ? -1 : 1;
  /** "a" goes to the right and down, "b" to the left and down. */
  const at = (a: number, b: number, up: number): [number, number] => [
    footX + mirror * (a - b) * TILE_X,
    footY + (a + b) * TILE_Y - up * HIGH,
  ];
  const { half, way, deep, springs, top } = ARCH;
  /** The outline of a block, as we see it: we look at its front, its right side and its top. */
  const block = (left: number, right: number, low: number) => {
    const path = new Path2D();
    const line = [
      at(left, deep, low),
      at(right, deep, low),
      at(right, -deep, low),
      at(right, -deep, top),
      at(left, -deep, top),
      at(left, deep, top),
    ];
    for (const [i, [x, y]] of line.entries()) i ? path.lineTo(x, y) : path.moveTo(x, y);
    path.closePath();
    return path;
  };
  const opening = new Path2D();
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const turn = (Math.PI * i) / steps;
    const [x, y] = at(-way * Math.cos(turn), deep, springs + way * Math.sin(turn));
    i ? opening.lineTo(x, y) : opening.moveTo(x, y);
  }
  opening.lineTo(...at(way, deep, 0));
  opening.lineTo(...at(-way, deep, 0));
  opening.closePath();

  const { width, height } = pen.canvas;
  const mask = Object.assign(document.createElement('canvas'), { width, height });
  const cut = mask.getContext('2d')!;
  cut.fill(block(-half, half, springs));
  cut.fill(block(way, half, 0));
  cut.globalCompositeOperation = 'destination-out';
  cut.fill(opening);
  pen.globalCompositeOperation = 'destination-in';
  pen.drawImage(mask, 0, 0);
  pen.globalCompositeOperation = 'source-over';
}

/** Tiles before and behind the arch in which people come together. */
const COMES = 1;
/** So much nearer to the middle of the way they walk below it, or else they would scrape along the pier. */
const NEARER = 0.55;
/** Where somebody walks who would be here on an open street. */
export function belowArch(t: Town, x: number, y: number): Point {
  for (const b of t.listOf('greatArch', ['greatArch'])) {
    const [wide, deep] = sidesOf(b);
    const [a, c] = [x - b.x - wide / 2, y - b.y - deep / 2];
    const [across, along] = wide > deep ? [a, c] : [c, a];
    const part = Math.min(1, (1 + COMES - Math.abs(along)) / COMES);
    if (part <= 0 || Math.abs(across) >= 1 || isStaked(b)) continue;
    const less = across * NEARER * part;
    return wide > deep ? [x - less, y] : [x, y - less];
  }
  return [x, y];
}
