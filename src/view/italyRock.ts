// The large mountains of the map of Italy. Each of them is a body with flat faces, like a stone that somebody cut, and not a
// soft hill: so a light side and a dark side meet in a sharp line that runs down from the top. The faces are drawn pixel for
// pixel, because a face that is only as fine as the heights of the land becomes a curtain of upright lines.
import { dice, hills, mix } from './italyChance';
import { type Form, LAKES, PEAKS, type Peak, RANGES, VALLEYS } from './italyShape';

/** The picture for which the mountains are drawn: its size, and where the middle of the land lies in it. */
export interface Frame {
  /** The size of the picture. */
  wide: number;
  high: number;
  left: number;
  top: number;
  /** The size of the list of heights, one for every second pixel. */
  across: number;
  down: number;
}
export interface Rock {
  /** Which face each pixel of the picture shows, and 0 where there is none. */
  face: Uint16Array;
  /** The row of the ground on which that face stands there. A higher number is nearer to the eye. */
  row: Float32Array;
  /** For each face how much light it gets, 0 to 1. */
  light: number[];
  /** For each face how flat it is: 1 lies like a floor, 0 stands like a wall. */
  flat: number[];
  /** For each face the way in which its layers of stone run. */
  tilt: number[];
  /** The faces of white marble. */
  isMarble: boolean[];
}

/** From the top to the foot: how high the body still is, and how far out. */
const FORMS: Record<Form, [high: number, out: number][]> = {
  // A thin tooth on a broad foot.
  horn: [
    [0.7, 0.13],
    [0.42, 0.33],
    [0.18, 0.62],
    [-0.06, 1],
  ],
  // A heavy block: a white roof that slopes, and walls under it.
  block: [
    [0.88, 0.27],
    [0.46, 0.44],
    [0.2, 0.68],
    [-0.06, 1],
  ],
  // An old, broad back.
  back: [
    [0.76, 0.24],
    [0.5, 0.5],
    [0.22, 0.76],
    [-0.06, 1],
  ],
};

/** The peaks of the far ranges. Nobody looks at one of them for long, so chance puts them in their rows. */
function farPeaks(): Peak[] {
  const far: Peak[] = [];
  RANGES.forEach(({ from, to, high, step }, range) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let n = 0; n * step < long; n++) {
      const chance = (k: number) => dice(n, k, 200 + range);
      const part = ((n + chance(1) * 0.7) * step) / long;
      const x = mix(from[0], to[0], part);
      const y = mix(from[1], to[1], part) + (chance(2) - 0.5) * 46;
      // The way over the pass stays open.
      if (VALLEYS.some(({ line, wide }) => line.some(([a, b]) => Math.hypot(a - x, 2 * (b - y)) < wide + 62)))
        continue;
      const form: Form = chance(3) < 0.4 ? 'horn' : chance(3) < 0.7 ? 'block' : 'back';
      far.push({
        x,
        y,
        high: high * (0.62 + 0.62 * chance(4) ** 1.4),
        wide: high * (1.05 + 0.5 * chance(5)),
        form,
      });
    }
  });
  return far;
}

/** Does the foot of this mountain reach into a lake? */
const isInWater = ({ x, y, wide }: Peak) =>
  LAKES.some((lake) => lake.some(([a, b, much]) => Math.hypot(a - x, 2 * (b - y)) < much + 0.86 * wide));

/** A mountain is more than its top: lower shoulders lie beside it along the range, and spurs come down towards the eye. */
function withShoulders(main: Peak, n: number): Peak[] {
  const { x, y, high, wide, run = 0 } = main;
  const chance = (k: number) => dice(Math.round(x), k, 250 + n);
  const forms: Form[] = ['back', 'horn', 'block'];
  const part = (k: number, across: number, down: number, much: number, foot: number): Peak => ({
    ...main,
    x: x + across * wide * (0.8 + 0.4 * chance(k)),
    y: y + (across * run + down) * wide * (0.7 + 0.6 * chance(k + 1)),
    high: high * much * (0.82 + 0.36 * chance(k + 2)),
    wide: wide * foot,
    form: forms[Math.floor(chance(k + 3) * 3)],
  });
  const lean = chance(1) < 0.5 ? 1 : -1;
  return [
    main,
    part(10, 0.52 * lean, -0.08, 0.76, 0.74),
    part(20, -0.62 * lean, 0.05, 0.6, 0.7),
    part(30, 0.2 * lean, 0.2, 0.5, 0.56),
    part(40, 1.02 * lean, 0.04, 0.48, 0.6),
  ].filter((one) => one === main || (one.high > (main.isMarble ? 20 : 58) && !isInWater(one)));
}

type Corner = [x: number, y: number, high: number];

/** Draws all mountains: their heights into "up", and what the eye sees of them into the picture. */
export function raiseRock(up: Float32Array, isFree: (at: number) => boolean, frame: Frame): Rock {
  const { wide: W, high: H, left: LEFT, top: TOP, across: GW, down: GH } = frame;
  const face = new Uint16Array(W * H);
  const row = new Float32Array(W * H).fill(-1e4);
  const rock: Rock = { face, row, light: [0], flat: [1], tilt: [0], isMarble: [false] };

  /** Calls "at" for each whole point in a triangle, with how much each corner counts there. */
  const fill = (
    [ax, ay]: number[],
    [bx, by]: number[],
    [cx, cy]: number[],
    [wide, high]: [number, number],
    at: (place: number, a: number, b: number, c: number) => void,
  ) => {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) return;
    const [x0, x1] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx))), Math.min(wide - 1, Math.max(ax, bx, cx))];
    const [y0, y1] = [Math.max(0, Math.ceil(Math.min(ay, by, cy))), Math.min(high - 1, Math.max(ay, by, cy))];
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const b = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
        const c = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
        const a = 1 - b - c;
        if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) at(y * wide + x, a, b, c);
      }
  };
  const raise = (a: Corner, b: Corner, c: Corner, isMarble: boolean) => {
    // The slope of the face, in pixels of the ground: a step down the picture is two of them.
    const [ux, uy, uh] = [b[0] - a[0], (b[1] - a[1]) * 2, b[2] - a[2]];
    const [vx, vy, vh] = [c[0] - a[0], (c[1] - a[1]) * 2, c[2] - a[2]];
    let [nx, ny, nh] = [uy * vh - uh * vy, uh * vx - ux * vh, ux * vy - uy * vx];
    const long = Math.hypot(nx, ny, nh) * Math.sign(nh || 1) || 1;
    [nx, ny, nh] = [nx / long, ny / long, nh / long];
    const own = rock.light.length;
    // The morning sun stands on the left, a little in front.
    rock.light.push(Math.max(0, Math.min(1, (-0.78 * nx + 0.26 * ny + 0.57 * nh + 0.16) / 0.98)));
    rock.flat.push(nh);
    rock.tilt.push((nx > 0 ? 1 : -1) * (0.3 + 0.45 * dice(own, 1, 210)));
    rock.isMarble.push(isMarble);
    const onGround = ([x, y]: Corner) => [(x + LEFT) / 2, (y + TOP) / 2];
    fill(onGround(a), onGround(b), onGround(c), [GW, GH], (at, p, q, r) => {
      const high = p * a[2] + q * b[2] + r * c[2];
      if (high > up[at] && isFree(at)) up[at] = high;
    });
    const seen = ([x, y, high]: Corner) => [x + LEFT, y + TOP - high];
    fill(seen(a), seen(b), seen(c), [W, H], (at, p, q, r) => {
      const near = p * a[1] + q * b[1] + r * c[1] + TOP;
      if (near <= row[at]) return;
      row[at] = near;
      face[at] = own;
    });
  };

  [...farPeaks(), ...PEAKS]
    .flatMap(withShoulders)
    .forEach(({ x, y, high, wide, form, isMarble = false }, n) => {
      if (x + wide < -LEFT || x - wide > W - LEFT || y - high > H - TOP || y + wide < -TOP) return;
      const chance = (k: number, m = 0) => dice(Math.round(x), k * 7 + m, 220 + n);
      const spokes = 6 + Math.floor(chance(1) * 3);
      const turn = chance(2) * 6.283;
      // The top does not stand in the middle, so one side is long and one is short.
      const [leanX, leanY] = [(chance(3) - 0.5) * 0.5 * wide, (chance(4) - 0.5) * 0.24 * wide];
      const top: Corner = [x + leanX, y + leanY, high];
      const rings = FORMS[form].map(([much, out], ring) =>
        Array.from({ length: spokes }, (_, k): Corner => {
          const angle = turn + ((k + (chance(5, k) - 0.5) * 0.55) / spokes) * 6.283;
          // Edges that run out, and gullies between them.
          const long = wide * out * (k % 2 ? 0.8 : 1.14) * (0.84 + 0.32 * chance(6 + ring, k));
          const lean = (1 - out) ** 1.5;
          return [
            x + leanX * lean + Math.cos(angle) * long,
            y + leanY * lean + (Math.sin(angle) * long) / 2,
            high * (much + (ring < 3 ? (chance(12 + ring, k) - 0.5) * 0.13 : 0)),
          ];
        }),
      );
      for (let k = 0; k < spokes; k++) {
        const next = (k + 1) % spokes;
        raise(top, rings[0][k], rings[0][next], isMarble);
        for (let ring = 1; ring < rings.length; ring++) {
          const [a, b, c, d] = [rings[ring - 1][k], rings[ring - 1][next], rings[ring][k], rings[ring][next]];
          // The fold in a face goes one way or the other.
          if (chance(20 + ring, k) < 0.5) {
            raise(a, b, c, isMarble);
            raise(b, d, c, isMarble);
          } else {
            raise(a, d, c, isMarble);
            raise(a, b, d, isMarble);
          }
        }
      }
    });
  return rock;
}

/** The small broken plane of a face in which a pixel lies: how it stands, and whether a crack runs here. */
export const plate = { much: 0, isCrack: false };
export function toPlate(x: number, y: number, tilt: number) {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const u = (x * cos + y * sin) / 21 + (hills(x / 7, y / 7, 230) - 0.5) * 0.3;
  const v = (y * cos - x * sin) / 10 + (hills(x / 7, y / 7, 231) - 0.5) * 0.3;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  let [first, second] = [9, 9];
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      const far = Math.hypot(a + dice(a, b, 232) - u, b + dice(a, b, 233) - v);
      if (far < first) {
        second = first;
        first = far;
        plate.much = dice(a, b, 234);
      } else if (far < second) second = far;
    }
  plate.isCrack = plate.much > 0.55 && second - first < 0.06;
}
