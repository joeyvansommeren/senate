// What moves on the map of Italy: smoke over the towns that somebody plays, one boat between the Arno and the harbour, and the
// shade of one cloud. All of it is so slow that nobody waits for it, and it goes in whole pixels and small steps, like the
// water of a town. With reduced motion everything stands still.
import { hills } from './italyChance';
import { type Point, SAILS } from './italyShape';

/** Milliseconds between two pictures. */
export const LIFE_STEP = 190;

// ---------- the cloud ----------
const CLOUD = { wide: 600, high: 222, speed: 6.5, every: 2900, shade: [30, 42, 56, 42] };
let cloud: HTMLCanvasElement | undefined;
function cloudShade() {
  if (cloud) return cloud;
  cloud = Object.assign(document.createElement('canvas'), { width: CLOUD.wide, height: CLOUD.high });
  const pen = cloud.getContext('2d')!;
  const picture = pen.createImageData(CLOUD.wide, CLOUD.high);
  for (let y = 0; y < CLOUD.high; y++)
    for (let x = 0; x < CLOUD.wide; x++) {
      const far = Math.hypot((x / CLOUD.wide - 0.5) * 2, (y / CLOUD.high - 0.5) * 2);
      // Its edge must end before the canvas does, or it is cut off in a straight line.
      const much =
        0.95 - 1.55 * far + (hills(x / 58, y / 25, 7) - 0.5) * 0.9 + (hills(x / 15, y / 7, 8) - 0.5) * 0.22;
      // A thin hem, and then the whole shade.
      const thick = much > 0.12 ? 1 : much > 0 ? 0.5 : 0;
      if (thick)
        picture.data.set([...CLOUD.shade.slice(0, 3), CLOUD.shade[3] * thick], (y * CLOUD.wide + x) * 4);
    }
  pen.putImageData(picture, 0, 0);
  return cloud;
}

// ---------- the boat ----------
/** Pixels in a second, and seconds that it lies in the harbour before it goes back. */
const SAIL = { speed: 2.4, rests: 45 };
const lengths = SAILS.slice(1).map(([x, y], k) => Math.hypot(x - SAILS[k][0], y - SAILS[k][1]));
const whole = lengths.reduce((sum, one) => sum + one, 0);
/** Where the boat is, and whether it goes to the right. Nothing while it lies in the harbour. */
export function boatAt(seconds: number): { x: number; y: number; isRight: boolean } | undefined {
  const trip = whole / SAIL.speed;
  const now = seconds % (2 * (trip + SAIL.rests));
  const isBack = now >= trip + SAIL.rests;
  const gone = now - (isBack ? trip + SAIL.rests : 0);
  if (gone > trip) return undefined;
  let left = (isBack ? trip - gone : gone) * SAIL.speed;
  for (let k = 0; k < lengths.length; k++) {
    if (left > lengths[k] && k < lengths.length - 1) {
      left -= lengths[k];
      continue;
    }
    const part = Math.min(1, left / lengths[k]);
    const [[ax, ay], [bx, by]] = [SAILS[k], SAILS[k + 1]];
    return {
      x: Math.round(ax + (bx - ax) * part),
      y: Math.round(ay + (by - ay) * part),
      isRight: bx > ax !== isBack,
    };
  }
}
/** From the top of the mast to the water: from where to where, in which colour. "Right" is the way in which it goes. */
const BOAT: [from: number, to: number, colour: string][] = [
  [0, 0, '#5b4433'],
  [0, 1, '#efe6d2'],
  [0, 2, '#efe6d2'],
  [-1, 3, '#e9dec6'],
  [-1, 3, '#d9ccb0'],
  [-1, 4, '#d9ccb0'],
  [0, 0, '#5b4433'],
  [-4, 5, '#7a5236'],
  [-3, 4, '#4b3324'],
];
function drawBoat(pen: CanvasRenderingContext2D, seconds: number, [cx, cy]: Point) {
  const at = boatAt(seconds);
  if (!at) return;
  const [x, y] = [at.x - cx, at.y - cy];
  const side = at.isRight ? 1 : -1;
  BOAT.forEach(([from, to, colour], row) => {
    pen.fillStyle = colour;
    pen.fillRect(side > 0 ? x + from : x - to, y - BOAT.length + row, to - from + 1, 1);
  });
  // A little foam behind it.
  pen.fillStyle = 'rgb(214 228 220 / 45%)';
  pen.fillRect(side > 0 ? x - 12 : x + 5, y, 8, 1);
}

// ---------- the smoke ----------
const SMOKE = { puffs: 15, lives: 15, high: 38 };
function drawSmoke(pen: CanvasRenderingContext2D, seconds: number, spots: readonly Point[], [cx, cy]: Point) {
  spots.forEach(([sx, sy], n) => {
    for (let i = 0; i < SMOKE.puffs; i++) {
      const age = ((seconds + n * 4.7) / SMOKE.lives + i / SMOKE.puffs) % 1;
      const drift = Math.sin(age * 5 + n * 2 + seconds / 19) * 2 * age + age * age * 13;
      const wide = 2 + Math.floor(age * 4);
      // Three steps from thick to thin.
      pen.fillStyle = `rgb(233 226 212 / ${[78, 56, 30][Math.floor(age * 3)]}%)`;
      pen.fillRect(
        Math.round(sx - cx + drift - wide / 2),
        Math.round(sy - cy - age * SMOKE.high),
        wide,
        Math.max(1, wide - 1),
      );
    }
  });
}

/** One picture of all that moves, on a clear canvas over the land. "corner" is the place of its upper left corner, see
 * cornerOf(), and "chimneys" are the places of the land from which smoke comes. */
export function drawItalyLife(
  pen: CanvasRenderingContext2D,
  clock: number,
  corner: Point,
  chimneys: readonly Point[],
) {
  const seconds = (Math.floor(clock / LIFE_STEP) * LIFE_STEP) / 1000;
  pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
  drawBoat(pen, seconds, corner);
  drawSmoke(pen, seconds, chimneys, corner);
  // It comes from the sea, goes over the land, and then for a while there is none.
  const x = Math.round(((seconds * CLOUD.speed + 1500) % CLOUD.every) - CLOUD.wide - 560);
  pen.drawImage(cloudShade(), x - corner[0], Math.round(470 - x * 0.07) - corner[1]);
}
