// Paints the landscape of italyShape.ts: heights first, then every column from the front to the back, so that near ground hides
// what lies behind it, as relief.ts does for the cliffs of a town. The colours are those of our ground on a spring morning.
import { bendAt, clamp, dice, hills, mix, near, soft, toLine } from './italyChance';
import { plate, type Rock, raiseRock, toPlate } from './italyRock';
import {
  COAST,
  cornerOf,
  EDGES,
  ISLANDS,
  LAKE_BEND,
  LAKES,
  LATER,
  type Point,
  RIDGES,
  RIVERS,
  ROADS,
  SITES,
  VALLEYS,
} from './italyShape';

/** The highest top, in pixels. So much more ground lies below the lower edge, because high land could look over it. */
const HIGHEST = 260;
/** A little more is painted on both sides and cut away again: at the rim a slope does not know how it goes on. */
const RIM = 24;
/** The heights are worked out for every second pixel. */
const S = 2;
/** The picture that is painted now: its size, the place of its corner on the land, and the size of the lists. */
let [W, H, LEFT, TOP, ROWS, GW, GH] = [0, 0, 0, 0, 0, 0, 0];
function frame(width: number, height: number) {
  const [x, y] = cornerOf(width, height);
  [W, H, LEFT, TOP] = [width + (width & 1) + 2 * RIM, height, RIM - x, -y];
  ROWS = H + HIGHEST;
  GW = W / S + 1;
  GH = Math.floor(ROWS / S) + 1;
}

// Rows of GROUND_COLOURS.
const [PLAIN, LUSH, MEADOW, DRY, TRODDEN, WOOD, FARM] = [0, 1, 2, 3, 4, 7, 12];
const [SAND, WATER, SEA, PEAK, SNOW] = [6, 15, 16, 20, 21];

/** Sharp crests with valleys between them, 0 to 1. */
function crests(x: number, y: number, seed: number) {
  let [sum, much, all] = [0, 1, 0];
  let before = 1;
  for (let k = 0; k < 4; k++) {
    const crest = 1 - Math.abs(2 * hills(x, y, seed + k) - 1);
    sum += crest * crest * much * before;
    all += much;
    before = clamp(crest * 1.5);
    much *= 0.52;
    [x, y] = [x * 1.9 + y * 0.5 + 3.1, y * 1.9 - x * 0.5 + 7.7];
  }
  return sum / all;
}

// ---------- the shape ----------
/** 1 where land is, for every second pixel. */
function landMask() {
  const isLand = new Uint8Array(GW * GH);
  const cross: number[] = [];
  for (let j = 0; j < GH; j++) {
    const y = j * S - TOP + 0.01;
    cross.length = 0;
    COAST.forEach(([ax, ay], k) => {
      const [bx, by] = COAST[(k + 1) % COAST.length];
      if (ay > y !== by > y) cross.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    });
    cross.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cross.length; k += 2) {
      const from = Math.max(0, Math.ceil((cross[k] + LEFT) / S));
      const to = Math.min(GW - 1, Math.floor((cross[k + 1] + LEFT) / S));
      if (from <= to) isLand.fill(1, j * GW + from, j * GW + to + 1);
    }
    for (const [x, iy, wide, deep] of ISLANDS)
      for (let i = 0; i < GW; i++)
        if (((i * S - LEFT - x) / wide) ** 2 + ((y - iy) / deep) ** 2 < 1) isLand[j * GW + i] = 1;
  }
  return isLand;
}
/** For each place how far it is to the other kind, in pixels of the ground: more than 0 on land, less on water. */
function toCoast(isLand: Uint8Array) {
  const MOST = 400;
  const far = new Float32Array(GW * GH).fill(MOST);
  for (let at = 0; at < far.length - GW; at++)
    if (isLand[at] !== isLand[at + 1] || isLand[at] !== isLand[at + GW]) far[at] = 0;
  const [across, down, both] = [S, S * 2, S * 2.236];
  const look = (at: number, step: number, more: number) => {
    const next = far[at + step] + more;
    if (next < far[at]) far[at] = next;
  };
  for (let j = 1; j < GH; j++)
    for (let i = 1; i < GW - 1; i++) {
      const at = j * GW + i;
      look(at, -1, across);
      look(at, -GW, down);
      look(at, -GW - 1, both);
      look(at, -GW + 1, both);
    }
  for (let j = GH - 2; j >= 0; j--)
    for (let i = GW - 2; i > 0; i--) {
      const at = j * GW + i;
      look(at, 1, across);
      look(at, GW, down);
      look(at, GW + 1, both);
      look(at, GW - 1, both);
    }
  return far.map((n, at) => (isLand[at] ? n : -n));
}

interface Land {
  /** Pixels above the sea. */
  up: Float32Array;
  /** Pixels to the coast, less than 0 in the sea. */
  coast: Float32Array;
  /** Pixels to a lake, less than 0 in it. */
  lake: Float32Array;
  /** How much a place belongs to a site where a town can stand, 0 to 1. */
  site: Float32Array;
  /** The same heights without their small things: they tell on which side a slope lies. */
  broad: Float32Array;
  /** The large mountains, face by face. */
  rock: Rock;
}
/** Calls "at" for all places near the parts of a line, with near.far and near.part. A line touches only few of them. */
function along<Spot extends readonly number[]>(
  line: readonly Spot[],
  reach: (a: Spot, b: Spot) => number,
  bend: { x: Float32Array; y: Float32Array; much: number },
  at: (place: number, a: Spot, b: Spot) => void,
) {
  // No place is bent further than this.
  const MORE = 24 * bend.much;
  for (let k = 0; k + 1 < line.length; k++) {
    const [a, b] = [line[k], line[k + 1]];
    const wide = reach(a, b);
    const cell = (n: number, most: number) => Math.round(clamp(n / S, 0, most));
    const i0 = cell(Math.min(a[0], b[0]) - wide - MORE + LEFT, GW - 1);
    const i1 = cell(Math.max(a[0], b[0]) + wide + MORE + LEFT, GW - 1);
    const j0 = cell(Math.min(a[1], b[1]) - wide / 2 - MORE + TOP, GH - 1);
    const j1 = cell(Math.max(a[1], b[1]) + wide / 2 + MORE + TOP, GH - 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const place = j * GW + i;
        toLine(i * S - LEFT + bend.x[place] * bend.much, j * S - TOP + bend.y[place] * bend.much, a, b);
        if (near.far < wide) at(place, a, b);
      }
  }
}
/** Further from a lake nothing asks for it. */
const SHORE = 60;
function shapeLand(): Land {
  const flat = toCoast(landMask());
  const count = GW * GH;
  const [up, coast, site, bendX, bendY] = [0, 0, 0, 0, 0].map(() => new Float32Array(count));
  const lake = new Float32Array(count).fill(1e3);
  // No coast and no foot of a mountain is as smooth as a line.
  for (let j = 0, at = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, at++) {
      const [x, y] = [i * S - LEFT, j * S - TOP];
      const [wx, wy] = bendAt(x, y);
      bendX[at] = wx;
      bendY[at] = wy;
      const from = Math.round(clamp(j + wy / S, 0, GH - 1)) * GW + Math.round(clamp(i + wx / S, 0, GW - 1));
      coast[at] = flat[from];
    }
  for (const { x, y, wide, deep } of SITES)
    for (let j = Math.floor((y - 1.4 * deep + TOP) / S); j < (y + 1.4 * deep + TOP) / S; j++)
      for (let i = Math.floor((x - 1.4 * wide + LEFT) / S); i < (x + 1.4 * wide + LEFT) / S; i++) {
        const d = Math.hypot((i * S - LEFT - x) / wide, (j * S - TOP - y) / deep);
        site[j * GW + i] = Math.max(site[j * GW + i], 1 - soft(d, 0.72, 1.35));
      }
  const bend = (much: number) => ({ x: bendX, y: bendY, much });
  for (const line of LAKES)
    along(
      line,
      () => SHORE,
      bend(LAKE_BEND),
      (at, a, b) => {
        lake[at] = Math.min(lake[at], near.far - mix(a[2], b[2], near.part));
      },
    );
  for (const ridge of RIDGES)
    along(
      ridge,
      (a, b) => Math.max(a[3], b[3]),
      bend(1.6),
      (at, a, b) => {
        const wide = mix(a[3], b[3], near.part);
        if (near.far >= wide) return;
        const own = mix(a[2], b[2], near.part) * (1 - near.far / wide) ** 1.2;
        if (own > up[at]) up[at] = own;
      },
    );
  /** How much is left of a mountain in a valley. */
  const left = new Float32Array(count).fill(1);
  for (const { wide, line } of VALLEYS)
    along(
      line,
      () => 2.4 * wide,
      bend(1),
      (at) => {
        left[at] = Math.min(left[at], 1 - 0.8 * Math.exp(-((near.far / wide) ** 2)));
      },
    );
  for (let j = 0, at = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, at++) {
      if (coast[at] <= 0) {
        up[at] = 0;
        continue;
      }
      const [x, y] = [i * S - LEFT, j * S - TOP];
      let high = up[at] * left[at];
      // Broad backs first, then valleys that water cut into them.
      if (high)
        high *=
          0.52 +
          0.62 * crests(x / 118, y / 59, 20) +
          0.2 * (crests(x / 40, y / 20, 27) - 0.4) * soft(high, 20, 70);
      // Low waves everywhere, but not in the great plain, and never close to the water.
      const roll = hills(x / 54, y / 27, 8) * 0.65 + hills(x / 21, y / 11, 9) * 0.35;
      high += (3 + 13 * soft(y, 470, 560)) * roll * soft(coast[at], 4, 60);
      up[at] = high * (1 - 0.94 * site[at]) * soft(lake[at], 1, 26) * soft(coast[at], 0, 14);
    }
  const rock = raiseRock(up, (at) => coast[at] > 6 && lake[at] > 5, {
    wide: W,
    high: H,
    left: LEFT,
    top: TOP,
    across: GW,
    down: GH,
  });
  return { up, coast, lake, site, broad: smooth(up, 2), rock };
}
/** Each place takes the mean of those around it, so many on each side. */
function smooth(from: Float32Array, reach: number) {
  const pass = (list: Float32Array, step: number, lines: number, next: number, count: number) => {
    const to = new Float32Array(list.length);
    for (let line = 0; line < lines; line++) {
      const at = (n: number) => line * next + clamp(n, 0, count - 1) * step;
      let sum = 0;
      for (let n = -reach; n <= reach; n++) sum += list[at(n)];
      for (let n = 0; n < count; n++) {
        to[at(n)] = sum / (2 * reach + 1);
        sum += list[at(n + reach + 1)] - list[at(n - reach)];
      }
    }
    return to;
  };
  return pass(pass(from, 1, GH, GW, GW), GW, GW, 1, GH);
}

// ---------- what lies on the ground ----------
const NOTHING = 0;
const RIVER = 1;
const BANK = 2;
const ROAD = 3;
/** Rivers and roads, for each pixel of the ground. */
function drawLines() {
  const on = new Uint8Array(W * ROWS);
  const dot = (x: number, y: number, wide: number, kind: number) => {
    for (let j = Math.floor(-wide / 2); j <= wide / 2; j++)
      for (let i = Math.floor(-wide); i <= wide; i++) {
        if (i * i + 4 * j * j > wide * wide) continue;
        const [px, py] = [Math.round(x + LEFT + i), Math.round(y + TOP + j)];
        if (px < 0 || py < 0 || px >= W || py >= ROWS) continue;
        const at = py * W + px;
        if (kind === RIVER || !on[at]) on[at] = kind;
      }
  };
  const follow = (
    line: Point[],
    bend: number,
    seed: number,
    draw: (x: number, y: number, part: number) => void,
  ) => {
    const steps = 26;
    for (let k = 0; k + 1 < line.length; k++) {
      const at = (n: number) => line[clamp(n, 0, line.length - 1)];
      const [p, a, b, q] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      const long = Math.max(steps, Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6);
      for (let n = 0; n < long; n++) {
        const t = n / long;
        const curve = (c: 0 | 1) =>
          0.5 *
          (2 * a[c] +
            (b[c] - p[c]) * t +
            (2 * p[c] - 5 * a[c] + 4 * b[c] - q[c]) * t * t +
            (3 * a[c] - p[c] - 3 * b[c] + q[c]) * t ** 3);
        const [x, y] = [curve(0), curve(1)];
        const part = (k + t) / (line.length - 1);
        draw(
          x + (hills(x / 17, y / 9, seed) - 0.5) * bend * 2,
          y + (hills(x / 17, y / 9, seed + 1) - 0.5) * bend,
          part,
        );
      }
    }
  };
  RIVERS.forEach(({ wide, line }, k) => {
    for (const [more, kind] of [
      [1.6, BANK],
      [0, RIVER],
    ])
      follow(line, 9, 30 + k, (x, y, part) => dot(x, y, wide * (0.35 + 0.65 * part) * 0.62 + more, kind));
  });
  ROADS.forEach((line, k) => {
    follow(line, 3, 50 + k, (x, y) => dot(x, y, 0.8, ROAD));
  });
  return on;
}

// ---------- the picture ----------
export interface ItalyPicture {
  width: number;
  height: number;
  /** Red, green, blue and thickness of each pixel. */
  pixels: Uint8ClampedArray;
}
const SNOW_LINE = 84;
/** The place in the year: the middle of April. */
export const MORNING = 3.5;
/** The morning takes some colour away, and what lies far behind takes on the colour of the air. */
const AIR = [214, 214, 204];
const MIST = [236, 230, 216];
/** The air is painted in so many steps, as all shade in this game. */
const AIR_STEPS = 20;
const MIST_STEPS = 14;

/** The land for a window of this size, in the colours of groundColours() on that morning. They come from outside, so that a
 * worker can paint without the calendar and all that hangs on it.
 * A larger window sees more of it, up to the mist at its edges. */
export function paintItaly(colours: Uint8Array, width = 1440, height = 900): ItalyPicture {
  frame(width, height);
  const { up, coast, lake, site, broad, rock } = shapeLand();
  const lines = drawLines();
  const pixels = new Uint8ClampedArray(W * H * 4);
  /** The row of the ground that each pixel shows. */
  const shown = new Int16Array(W * H).fill(-1);
  /** Where rock, snow or stones lie, so that no tree grows there. */
  const bare = new Uint8Array(W * H);

  // The height that the sun just misses. It stands on the left in front, as in our towns.
  const shade = new Float32Array(GW * GH);
  for (let j = GH - 2; j >= 0; j--)
    for (let i = 2; i < GW; i++) {
      const from = (j + 1) * GW + i - 2;
      shade[j * GW + i] = Math.max(up[from], shade[from]) - 3.4;
    }

  const put = (x: number, y: number, row: number, number: number, light: number, air: number, mist = 0) => {
    const from = (row * 16 + number) * 4;
    const to = (y * W + x) * 4;
    const [r, g, b] = [colours[from], colours[from + 1], colours[from + 2]];
    const grey = r * 0.3 + g * 0.59 + b * 0.11;
    // Low sun: what it reaches is warm, and all shade is a little blue.
    const isShade = light < 0.95;
    const own = [
      mix(r, grey, 0.24) * (isShade ? 0.95 : 1.05),
      mix(g, grey, 0.24) * 0.99,
      mix(b, grey, 0.24) * (isShade ? 1.06 : 0.96),
    ];
    for (let c = 0; c < 3; c++) pixels[to + c] = mix(mix(own[c] * light, AIR[c], air), MIST[c], mist);
    pixels[to + 3] = 255;
  };
  /** How much air lies before a place, and how much mist lies on it. Both in clear steps, with no grain. */
  const airAt = (x: number, y: number) => {
    const wave = (hills(x / 90, y / 24, 70) - 0.5) * 0.1;
    const much = 0.64 * soft(330 - y, -120, 600) + wave * soft(330 - y, -160, 60);
    return Math.round(clamp(much) * AIR_STEPS) / AIR_STEPS;
  };
  /** At its edges the land ends in mist, and only there. It comes and goes in bays, so that nobody sees a rim. */
  const edgeAt = (x: number, y: number) => {
    const bay = (hills(x / 120, y / 64, 75) - 0.5) * 100 + (hills(x / 38, y / 17, 76) - 0.5) * 40;
    const [px, py] = [x + bay, y + bay * 0.5];
    const [far, high] = [
      Math.max(EDGES.left + 150 - px, px - EDGES.right + 150) / 130,
      Math.max(EDGES.top + 100 - py, py - EDGES.bottom + 100) / 80,
    ];
    // Both together in a corner, so that it is round.
    return soft(Math.hypot(Math.max(0, far), Math.max(0, high)), 0, 1);
  };
  const mistAt = (x: number, y: number) => {
    const isFar = y < 60 || y > 800 || x < 0 || x > 1440;
    if (!isFar && (y < 300 || y > 490)) return 0;
    const wisp = hills(x / 74 + 9, y / 11, 72) * 0.6 + hills(x / 23, y / 5, 73) * 0.4;
    const low =
      0.55 * soft(y, 822, 930) * (1 - soft(y, 930, 1010)) * (1 - soft(x, 1240, 1420)) * soft(x, 640, 1000);
    const valley =
      0.42 * soft(wisp, 0.6, 0.86) * soft(1 - Math.abs(y - 398) / 70, 0, 1) * (1 - soft(x, 1120, 1210));
    const edge = edgeAt(x, y);
    const much = Math.max(
      valley,
      low * (0.55 + 0.75 * wisp),
      edge + (wisp - 0.5) * 0.9 * edge * (1 - edge) * 2,
    );
    return Math.round(clamp(much) * MIST_STEPS) / MIST_STEPS;
  };
  /** Single tufts in the turf, as in our towns: 1 = a light blade, -1 = the dark under it. */
  const tuftAt = (c: number, r: number) => {
    const [i, j] = [Math.floor(c / 7 + (r >> 2) * 0.5), r >> 2];
    if (dice(i, j, 60) > 0.34) return 0;
    const [x, y] = [c - Math.ceil((i - (r >> 2) * 0.5) * 7), r & 3];
    const from = Math.floor(dice(i, j, 61) * 4);
    if (x < from || x > from + 1 + Math.round(dice(i, j, 62))) return 0;
    return y === 1 ? 1 : y === 2 ? -1 : 0;
  };

  for (let c = 0; c < W; c++) {
    let top = H;
    const i = c >> 1;
    const isHalf = c & 1;
    const x = c - LEFT;
    for (let r = ROWS - 2; r >= 0 && top > 0; r--) {
      const j = r >> 1;
      const at = j * GW + i;
      const next = at + (isHalf ? 1 : 0);
      const upper = (up[at] + up[next]) / 2;
      const high = r & 1 ? (upper + (up[at + GW] + up[next + GW]) / 2) / 2 : upper;
      const y0 = Math.round(r - high);
      if (y0 >= top) continue;
      const y = r - TOP;
      const [sea, still] = [coast[at], lake[at]];
      const what = lines[r * W + c];
      // Turf frays where one kind meets the next, as on the ground of our towns.
      const fray = (hills(x / 2.4, y / 1.4, 79) - 0.5) * 0.17 + (hills(x / 6, y / 3, 78) - 0.5) * 0.1;
      const cloud = hills(x / 34, y / 15, 81);
      const [across, down] = [
        (broad[at + 1] - broad[Math.max(0, at - 1)]) / 4,
        (broad[at + GW] - broad[Math.max(0, at - GW)]) / 8,
      ];
      const steep = Math.hypot(across, down * 2);
      // The light comes from the left, a little from the front, and from above.
      const lit = clamp(
        (0.72 * -across + 0.5 * down * 2 + 0.66) / Math.hypot(across, down * 2, 1),
        -0.4,
        1.2,
      );
      const isDark = shade[at] > high + 2;
      /** The shade of clouds in two clear steps. A place where a town can stand lies in the sun. */
      const passing =
        hills(x / 260 + 3, y / 105, 89) * 0.78 +
        hills(x / 70, y / 30, 90) * 0.16 +
        hills(x / 14, y / 7, 91) * 0.06 +
        fray * 0.12;
      const under = passing - 0.3 * site[at] > 0.66 ? 1 : passing - 0.3 * site[at] > 0.6 ? 0.55 : 0;
      let [row, number, light] = [PLAIN, 4, (isDark ? 0.86 : 1) * (1 - 0.13 * under) * (1 + 0.05 * site[at])];
      if (sea <= 0 || still <= 0) {
        const deep = sea <= 0 ? -sea * 0.8 : -still * 5;
        const ripple = hills(x / 13 + y / 9, y / 3.2 - x / 40, 82) * 0.6 + hills(x / 6, y / 1.8, 83) * 0.4;
        row = sea <= 0 ? SEA : WATER;
        number = clamp(Math.round(8.4 - Math.sqrt(deep) * 0.72 + (cloud - 0.5) * 1.6), 1, 9);
        if (ripple > 0.74) number = Math.min(9, number + 1);
        if (deep < 2.4 && sea <= 0 && cloud > 0.46) number = 11;
        // The morning lies on the open water like silver, in long bands.
        light =
          1.04 +
          (0.16 *
            Math.round(
              3 * soft(hills(x / 150 + (hills(x / 44, y / 9, 87) - 0.5) * 0.9, y / 13, 88), 0.45, 0.8),
            )) /
            3;
      } else if (what === RIVER && sea > 1) {
        row = WATER;
        number = tuftAt(c + 3, r) > 0 ? 8 : 6;
      } else {
        const wild = hills(x / 46, y / 23, 84) + fray;
        const isPlain = 1 - soft(high, 3, 16);
        row =
          site[at] > 0.55 && wild > 0.42
            ? MEADOW
            : high > 26 + 20 * wild
              ? DRY
              : wild > 0.62
                ? MEADOW
                : wild < 0.3 && isPlain > 0.4
                  ? LUSH
                  : PLAIN;
        number = Math.round(clamp(1.5 + lit * 4.2 + (cloud - 0.5) * 1.6, 1, 6));
        const tuft = tuftAt(c, r);
        number = clamp(number + tuft * (tuft > 0 ? 1 : 2), 0, 7);
        // Fields: the great plain was measured out in squares, and each farm in the south has a few.
        const [u, v] = [(x + 2 * y) / 15, (2 * y - x) / 15];
        const [p, q] = [Math.floor(u), Math.floor(v)];
        // None where a town can stand, and many round it.
        const round =
          0.42 * soft(site[at], 0, 0.3) * (1 - soft(site[at], 0.35, 0.8)) - soft(site[at], 0.5, 0.9);
        const farmed = soft(isPlain, 0.5, 1) * (hills(p / 5, q / 5, 85) + round - 0.02);
        if (farmed > 0.5 && dice(p, q, 86) < 0.72) {
          const kind = dice(p, q, 87);
          const isRim = u - p < 0.09 || v - q < 0.09;
          if (isRim) number = Math.max(0, number - 2);
          else if (kind < 0.24) {
            row = FARM;
            number = (p + q) % 2 ? 2 : 3;
          } else if (kind < 0.55) {
            row = LUSH;
            number = clamp(number + 1, 0, 7);
          } else if (kind < 0.75) {
            row = DRY;
            number = clamp(number, 3, 7);
          }
        }
        // At the mouth of the Arno the sand lies broad.
        const spit = 17 * Math.exp(-(((x - 326) / 52) ** 2) - ((y - 682) / 24) ** 2);
        if (sea < 5 + spit && steep < 0.5) {
          row = SAND;
          number = clamp(4 + tuftAt(c, r + 1), 3, 6);
        }
        if (what === ROAD) {
          row = TRODDEN;
          number = 9;
        } else if (what === BANK) number = Math.max(0, number - 2);
      }
      const bottom = top;
      top = Math.max(0, y0);
      const [air, mist] = [airAt(x, y), mistAt(x, y0 - TOP)];
      const isTurf = high > 9 && row !== TRODDEN;
      for (let k = top; k < bottom; k++) {
        shown[k * W + c] = r;
        if (high > 14 && paintRock(c, k, r, light, air, mist)) continue;
        // A slope shows more than one pixel of each place, so its grass has its own grain: else it hangs down in lines.
        const grain = isTurf ? Math.round((hills(x / 3.1, (k - TOP) / 1.7, 77) - 0.5) * 2.4) : 0;
        put(c, k, row, isTurf ? clamp(number + grain, 0, 7) : number, light, air, mist);
      }
    }
  }
  plantWoods();
  buildHints();
  const cut = new Uint8ClampedArray(width * height * 4);
  for (let r = 0; r < height; r++)
    cut.set(pixels.subarray((r * W + RIM) * 4, (r * W + RIM + width) * 4), r * width * 4);
  return { width, height, pixels: cut };

  // ---------- rock ----------
  /** Paints a pixel of a large mountain, if the eye meets one there. The woods and the grass at its foot are no rock. */
  function paintRock(c: number, k: number, r: number, light: number, air: number, mist: number) {
    const here = k * W + c;
    if (!rock.face[here] || rock.row[here] < r - 5) return false;
    // At the head of a lake no stone looks out of the woods.
    if (lake[(r >> 1) * GW + (c >> 1)] < 32 + 18 * (hills(c / 9, k / 7, 246) - 0.5)) return false;
    const [x, y] = [c - LEFT, k - TOP];
    // No edge of stone is as straight as a ruler.
    const [i, j] = [
      clamp(c + Math.round((hills(x / 9, y / 8, 240) - 0.5) * 9), 0, W - 1),
      clamp(k + Math.round((hills(x / 9, y / 8, 241) - 0.5) * 7), 0, H - 1),
    ];
    const own = rock.face[j * W + i] || rock.face[here];
    const flat = rock.flat[own];
    toPlate(x, y, rock.tilt[own]);
    const high = rock.row[here] - k;
    const isSouth = r - TOP > 400;
    const wave = hills(x / 26, y / 15, 242) - 0.5;
    const small = hills(x / 6, y / 4, 243) - 0.5;
    /** From here on a mountain is bare. */
    const woods = (rock.isMarble[own] ? 24 : isSouth ? 62 : 40) + wave * 34 + small * 9 - (0.62 - flat) * 26;
    if (high < woods - 9) return false;
    // Stones that fell from the walls lie in fans at their foot, thinner and thinner.
    if (high < woods) {
      if (dice(x, y, 244) > 0.2 + ((high - woods + 9) / 9) * 0.55) return false;
      put(c, k, PEAK, 3 + Math.floor(dice(x, y, 245) * 3), light, air, mist);
      bare[here] = 1;
      return true;
    }
    bare[here] = 1;
    // Each plane has one tone, and the small broken plates in it stand a little to this or that side.
    const tone = rock.light[own] + (plate.much - 0.5) * 0.24;
    const crack = plate.isCrack && rock.light[own] < 0.8 ? 1 : 0;
    // Snow stays where the rock is flat, and slides off where it is steep.
    const cold = high + (flat - 0.6) * 95 + (plate.much - 0.5) * 34 + wave * 22 + small * 6;
    const isDark = light < 0.95 && tone < 0.6;
    if (!rock.isMarble[own] && cold > (isSouth ? 98 : SNOW_LINE)) {
      put(c, k, SNOW, Math.round(clamp(0.9 + tone * 7.2, 1, 7)), isDark ? 0.95 : 1, air, mist);
      return true;
    }
    const pale = rock.isMarble[own] ? 2 : 0;
    const number = Math.round(clamp(0.5 + tone * 4.6 + pale - crack + small * 0.8, 0, 7));
    put(c, k, PEAK, number, isDark ? 0.95 : 1, air, mist);
    return true;
  }

  // ---------- woods and roofs ----------
  function groundAt(x: number, y: number) {
    return ((y + TOP) >> 1) * GW + ((x + LEFT) >> 1);
  }
  /** Is this place of the ground open to the eye? Gives the row of the picture, or HIDDEN. */
  function rowOf(x: number, y: number) {
    const [c, r] = [x + LEFT, y + TOP];
    if (c < 4 || c >= W - 4 || r < 4 || r >= ROWS - 4) return HIDDEN;
    const k = Math.round(r - up[groundAt(x, y)]);
    return k > 5 && k < H - 1 && Math.abs(shown[k * W + c] - r) < 4 ? k - TOP : HIDDEN;
  }
  function plantWoods() {
    for (let gy = -TOP / 3; gy < (H - TOP) / 3; gy++)
      for (let gx = -LEFT / 5; gx < (W - LEFT) / 5; gx++) {
        const [jx, jy] = [Math.floor(gx), Math.floor(gy)];
        const x = Math.round(jx * 5 + dice(jx, jy, 90) * 5);
        const y = Math.round(jy * 3 + dice(jx, jy, 91) * 3);
        const at = groundAt(x, y);
        if (!(coast[at] > 7) || lake[at] < 5) continue;
        const high = up[at];
        const wild = hills(x / 40, y / 20, 92) * 0.7 + hills(x / 13, y / 7, 93) * 0.3;
        // Thick on the lower slopes, in groups on the plain, and none on the heights and where a town can stand.
        const slope = soft(high, 7, 24) * (1 - soft(high, y < 330 ? 60 : 84, y < 330 ? 96 : 122));
        const much =
          (0.86 * slope * soft(wild, 0.3, 0.52) + 0.5 * (1 - slope) * soft(wild, 0.62, 0.76)) *
          (1 - 1.1 * site[at]);
        if (Math.hypot((x - 350) / 40, (y - 686) / 14) < 1) continue;
        // The vines stand in the sun.
        if (Math.hypot((x - LATER.vines[0]) / 62, (y - LATER.vines[1]) / 24) < 1) continue;
        if (dice(jx, jy, 94) > much) continue;
        if (lines[(y + TOP) * W + x + LEFT] !== NOTHING) continue;
        const k = rowOf(x, y);
        if (k === HIDDEN || bare[(k + TOP) * W + x + LEFT]) continue;
        tree(x, k, y, jx, jy, high);
      }
  }
  function tree(x: number, k: number, y: number, a: number, b: number, high: number) {
    const [air, mist] = [airAt(x, y), mistAt(x, k)];
    const isTall = dice(a, b, 95) < (high < 30 && y > 520 ? 0.12 : 0);
    const isLit = shade[groundAt(x, y)] <= high + 2;
    const base = isLit ? 1 : 0.84;
    const dot = (i: number, j: number, number: number, light = base) =>
      put(x + LEFT + i, k + TOP + j, WOOD, number, light, air, mist);
    if (isTall) {
      for (let j = -6; j <= 0; j++) dot(0, j, j < -3 ? 3 : 2);
      dot(-1, -2, 3);
      dot(1, 0, 0);
      return;
    }
    const wide = 1 + (dice(a, b, 96) > 0.45 ? 1 : 0);
    for (let i = 0; i <= wide + 1; i++) dot(i + 1, 1, 0, 0.92);
    for (let j = -wide - 1; j <= 0; j++)
      for (let i = -wide; i <= wide; i++) {
        if (Math.abs(i) + Math.abs(j + 1) > wide + 1) continue;
        dot(i, j, clamp(Math.round(3.4 - i * 0.9 - j * 0.9 - 1.6), 0, 7));
      }
  }

  // ---------- signs of people, far away ----------
  /** One pixel of any colour, with the light, the air and the mist of its place. */
  function dab(x: number, k: number, colour: number, light = 1, more = 0) {
    const [c, row] = [Math.round(x) + LEFT, Math.round(k) + TOP];
    if (c < 0 || row < 0 || c >= W || row >= H) return;
    const [air, mist] = [
      airAt(Math.round(x), Math.round(k)),
      clamp(mistAt(Math.round(x), Math.round(k)) + more),
    ];
    for (let i = 0; i < 3; i++) {
      const own = ((colour >> (16 - 8 * i)) & 255) * light;
      pixels[(row * W + c) * 4 + i] = mix(mix(own, AIR[i], air), MIST[i], mist);
    }
  }
  /** A house of three or four pixels: a roof in the sun, a roof in the shade, and a pale wall. */
  function house(x: number, k: number, n: number, more = 0, roof = ROOFS[n % ROOFS.length]) {
    const wide = 2 + (n % 2);
    for (let i = 0; i <= wide; i++) {
      dab(x + i, k - 2, roof, i < 1 ? 1.06 : 0.94, more);
      dab(x + i, k - 1, roof, i < 1 ? 0.98 : 0.84, more);
      dab(x + i, k, i < wide ? WALL_LIT : WALL_SHADE, 1, more);
    }
    dab(x + wide + 1, k, 0x4a4a3a, 1, more + 0.35);
  }
  function buildHints() {
    // Lonely farms between the fields.
    for (let n = 0; n < 420; n++) {
      const x = Math.round(mix(-LEFT + 20, W - LEFT - 20, dice(n, 1, 110)));
      const y = Math.round(mix(180, H - TOP - 60, dice(n, 2, 110)));
      const at = groundAt(x, y);
      if (coast[at] < 14 || lake[at] < 10 || up[at] > 9 || site[at] > 0.12) continue;
      if (lines[(y + TOP) * W + x + LEFT] !== NOTHING || hills(x / 60, y / 30, 111) < 0.45) continue;
      const k = rowOf(x, y);
      if (k !== HIDDEN) house(x, k, n);
    }
    // Rome lies on its hills in the last light mist: many roofs, a few temples, and no edge.
    const [rx, ry] = LATER.rome;
    const roofs: { x: number; y: number; n: number }[] = [];
    for (let n = 0; n < 900; n++) {
      const [turn, far] = [dice(n, 3, 110) * 6.283, dice(n, 4, 110) ** 0.8];
      const [x, y] = [rx + Math.cos(turn) * far * 170, ry + Math.sin(turn) * far * 27];
      // It grew along its streets and between its hills, so it has no rim.
      if (hills(x / 26, y / 9, 112) < 0.2 + 0.5 * far) continue;
      roofs.push({ x, y: y - 9 * hills(x / 34, y / 16, 113) * (1 - far), n });
    }
    roofs.sort((a, b) => a.y - b.y);
    for (const { x, y, n } of roofs) {
      const out = Math.hypot((x - rx) / 170, (y - ry) / 30);
      const more = 0.2 + 0.42 * soft(out, 0.25, 0.95);
      if (n % 37 === 0) {
        // A temple, and beside it nothing.
        for (let i = 0; i < 8; i++) {
          for (let j = 0; j < 4; j++) dab(x + i, y - j, i % 2 ? 0xcfc8b6 : 0xeee8da, 1, more);
          dab(x + i, y - 4, 0xb87a5c, 1, more);
          if (i > 1 && i < 6) dab(x + i, y - 5, 0xc4876a, 1, more);
        }
      } else house(x, y, n, more);
    }
    // A harbour: houses above the water, a mole, and masts.
    const [hx, hy] = LATER.harbour;
    for (let n = 0; n < 30; n++) {
      const [x, back] = [hx - 46 + Math.round(dice(n, 5, 110) * 86), Math.floor(n / 10)];
      house(x, hy - 13 + back * 4 + Math.round(dice(n, 6, 110) * 2), n);
    }
    for (let i = 0; i < 34; i++)
      for (let j = 0; j < 3; j++) dab(hx + 4 + i, hy + 12 + i * 0.36 + j, j === 2 ? 0x7d776a : 0xc4bca8);
    for (const n of [0, 1, 2, 3])
      for (let j = 0; j < 9; j++)
        dab(
          hx - 26 + n * 9,
          hy + 19 - j + (n % 2) * 3,
          j < 2 ? 0x5a4636 : j > 3 && j < 7 && n % 2 ? 0xe9dfc8 : 0x6b563f,
        );
    // The mouth of the Arno is free, and it calls: a hut on the sand, and a boat that somebody drew up.
    const [bx, by] = [340, 689];
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 5; j++) dab(bx + i, by - j, i < 6 ? 0xc9b48c : 0x94815e);
      const peak = Math.min(i, 8 - i) + 1;
      for (let j = 0; j < peak; j++) dab(bx + i, by - 5 - j, i < 5 ? 0xb89b5e : 0x8f7746);
    }
    for (let j = 0; j < 4; j++) dab(bx + 3, by - j, 0x4a3a2a);
    for (let i = 0; i < 6; i++) dab(bx + 9 + i, by + 1, 0x8a7a55);
    for (let i = 0; i < 13; i++) {
      const low = i < 2 || i > 10 ? 0 : 1;
      dab(bx - 26 + i, by - 2 + low, 0x7a5236);
      dab(bx - 26 + i, by - 3 + low, i % 12 ? 0x4b3324 : 0xa9774e);
      if (i > 1 && i < 11) dab(bx - 26 + i, by, 0x5d3f2b);
    }
    for (let j = 0; j < 9; j++) dab(bx - 20, by - 4 - j, 0x6b4c34);
    // The pass: a watch tower with its little wall where the road goes into the snow.
    const [px, py] = LATER.pass;
    const foot = rowOf(px + 8, py);
    if (foot !== HIDDEN) {
      for (let j = 0; j < 11; j++)
        for (let i = 0; i < 5; i++) dab(px + 8 + i, foot - j, i < 3 ? 0xe0d5bd : 0xa39884);
      for (let i = -1; i < 6; i++) dab(px + 8 + i, foot - 11, 0xb06a4e);
      for (let i = 0; i < 4; i++) dab(px + 9 + i, foot - 12, 0xb8745a);
      for (let i = -9; i < 0; i++) for (const j of [0, 1, 2]) dab(px + 8 + i, foot - j, 0xc4b9a2);
    }
    // Rows of vines on the side of a hill, and the house to which they belong.
    const [vx, vy] = LATER.vines;
    for (let a = 0; a < 9; a++)
      for (let b = 0; b < 40; b++) {
        const [x, y] = [Math.round(vx - 52 + b * 2 + a * 5), Math.round(vy - 12 + b * 0.6)];
        if (Math.hypot((x - vx) / 54, (y - vy) / 19) > 1) continue;
        const k = rowOf(x, y);
        if (k === HIDDEN) continue;
        for (const i of [0, 1]) {
          dab(x + i, k - 1, 0x7f9a4a, 1.05);
          dab(x + i, k, 0x4f6630);
          dab(x + i, k + 1, 0xb09a6a);
        }
      }
    const k = rowOf(vx + 44, vy + 4);
    if (k !== HIDDEN) {
      house(vx + 44, k, 1);
      house(vx + 48, k + 2, 3);
      for (const n of [0, 1, 2])
        for (let j = 0; j < 8; j++) dab(vx + 55 + n * 3, k + n - j, j < 5 ? 0x34472a : 0x3f5632);
    }
  }
}
const HIDDEN = -1e4;
const ROOFS = [0xb5684f, 0xa85f48, 0xc07a5a, 0x9c5a46, 0xb87050];
const WALL_LIT = 0xe8dcc2;
const WALL_SHADE = 0xb9ab92;
