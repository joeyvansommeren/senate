// What cut rock looks like, pixel by pixel: walls in courses of blocks with the strokes of the tools, a floor that is lighter
// than they are, and what the years do to it. Only numbers: GROUND_COLOURS in look.ts gives each rock its colours, and
// relief.ts puts them where pitShape.ts says. No pattern here follows the tiles.
import { tileHash } from '../data/hash';
import { FLOOR_DEEP, MOST_QUARTERS, PIT_PART, type PitLand } from './pitShape';

/** Marks in the place of a row of colours: the four rocks, see ROCKS in rockKinds.ts. */
export const PIT_ROCK = 26;
export const PIT_ROCKS = 4;
/** And the row after them: water that stands still. */
export const POND = PIT_ROCK + PIT_ROCKS;
/** The rows of GROUND_COLOURS that they stand for. */
export const PIT_ROWS = 23;

/** The numbers of a rock: a wall from dark to light, a floor from dark to light, moss, and wet rock. */
const WALL = { dark: 0, light: 8 };
const FLOOR = { dark: 9, light: 13 };
const MOSS = 14;
const WET = 15;
/** Paint that is no rock. */
export const PAINT = { grass: -1, water: -2, dark: -3 } as const;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
/** From 0 at "a" to 1 at "b". */
const soft = (n: number, a: number, b: number) => clamp((n - a) / (b - a), 0, 1);

/** Three courses of blocks make one floor. */
const COURSE = FLOOR_DEEP / 3;
/** How each rock breaks: the length of a block in pixels, how clear its joints are, how many blocks still show the tools,
 * and how much one block differs from the next. */
const BREAKS = [
  { long: 25, joint: 1.3, tools: 0.5, differs: 0.8 },
  { long: 34, joint: 1.0, tools: 0.35, differs: 0.65 },
  { long: 29, joint: 1.5, tools: 0.3, differs: 0.9 },
  { long: 41, joint: 1.1, tools: 0.2, differs: 0.6 },
] as const;

const [TUFA, SANDSTONE] = [0, 1];
/** What tells one rock from another besides its colour: tufa is full of small holes, and sandstone lies in thin layers. */
function grainOf(rock: number, along: number, deep: number, chance: WallPoint['chance']) {
  if (rock === TUFA) {
    const hole = chance(Math.floor(along / 2) + 900, Math.floor(deep / 2));
    return hole < 0.07 ? -1.7 : hole > 0.96 ? 1.1 : 0;
  }
  if (rock !== SANDSTONE) return 0;
  // Each layer runs on for a while, and then the next one takes its place.
  const layer = Math.floor((deep + 1.5 * chance(Math.floor(along / 23), 77)) / 2.5);
  return (chance(layer, 311) - 0.5) * 2.2;
}

export interface WallPoint {
  rock: number;
  /** Pixels along the wall, as they lie in the picture. */
  along: number;
  /** Pixels below the turf, and above the foot of this wall. */
  down: number;
  above: number;
  /** It looks to the light. */
  isLit: boolean;
  /** Slow changes and small ones in the rock, -1 to 1. */
  slow: number;
  fine: number;
  quarters: number;
  chance: (a: number, b: number) => number;
}
/** The number of the colour of a cut wall. */
export function wallNumber({ rock, along, down, above, isLit, slow, fine, quarters, chance }: WallPoint) {
  const { long, joint, tools, differs } = BREAKS[rock];
  // The courses sink and rise a little, so that no line runs through the whole pit.
  const deep = down + 1.6 * slow;
  const course = Math.floor(deep / COURSE);
  const row = along / long + 0.5 * (course % 2) + 0.35 * chance(course, 5);
  const block = Math.floor(row);
  const part = row - block;
  const own = chance(block, course * 7 + 1);
  let n = (isLit ? 4.7 : 2.7) + (own - 0.5) * 2 * differs + slow * 0.9 + fine * 0.45;
  // Joints are open here and there, and closed in other places.
  const isOpen = chance(block * 3 + 1, course) > 0.3;
  if (isOpen && (part * long < 1 || deep - course * COURSE < 1)) n -= joint;
  else if (deep - course * COURSE < 2) n += 0.5;
  // Strokes of the pick, in some blocks, each with a slant of its own. They break off.
  if (own < tools) {
    const slant = 1.4 + chance(block, course + 40) * 1.6;
    const way = chance(block, course + 80) < 0.5 ? 1 : -1;
    const stroke = (((along * way + deep * slant) % 6) + 6) % 6;
    if (stroke < 1 && chance(Math.floor((along * way + deep * slant) / 6), block) > 0.45) n -= 0.9;
  }
  n += grainOf(rock, along, deep, chance);
  // The light fades on the way down, and the foot stands in its own shade.
  n -= 1.5 * soft(above, FLOOR_DEEP * 0.8, 0) + 1.5 * soft(above, 5 + 2 * slow, 0);
  const isOld = soft(quarters, 4, MOST_QUARTERS);
  // Plants hold on first in the joints and in the shade, and then in patches that melt away at their edge.
  const green = slow * 0.5 + 0.5 + 0.22 * fine + (isLit ? 0 : 0.06);
  if (isOld && green > 1.12 - 0.36 * isOld) return PAINT.grass;
  if (isOld && green > 1.03 - 0.36 * isOld && chance(along, down) < 0.6) return MOSS;
  return clamp(Math.round(n - 0.7 * isOld), WALL.dark, WALL.light);
}

export interface FloorPoint {
  rock: number;
  part: number;
  /** Floors below the turf. */
  floor: number;
  /** Tiles to the nearest wall. */
  wall: number;
  /** Places on the map in tiles. */
  x: number;
  y: number;
  /** 0 to 1. */
  cloud: number;
  grain: number;
  quarters: number;
  /** The channel round the next block. */
  isTrench: boolean;
  chance: (a: number, b: number) => number;
}
/** Blocks that left the floor were so large, in tiles. */
const PIECE = 0.46;
/** The number of the colour of a floor, or PAINT for grass and water. */
export function floorNumber(p: FloorPoint) {
  const { part, floor, wall, x, y, cloud, grain, quarters, chance } = p;
  if (part === PIT_PART.water) return PAINT.water;
  // Grass comes back from the walls and in the low places. A deep floor stays bare the longest.
  const green = soft(quarters, 1, floor > 1 ? 34 : 20);
  const near = 0.3 * soft(wall, 0.35, 0);
  if (green && cloud * 0.75 + grain * 0.25 < 0.12 + 0.72 * green + near - 0.1) {
    return PAINT.grass;
  }
  if (part === PIT_PART.opened) {
    // The turf is away. Its edge is torn, and roots hang on.
    if (cloud * 0.6 + grain * 0.4 > 0.5 + wall * 1.6) return PAINT.grass;
  }
  let n = 11.4 + (cloud - 0.5) * 2.4 + (grain - 0.5) * 1.2;
  // Where a block was cut loose its outline stays as a shallow channel, but never as a net over the whole floor.
  const [px, py] = [
    x / PIECE + 0.13 * chance(Math.floor(y / PIECE), 3),
    y / PIECE + 0.13 * chance(Math.floor(x / PIECE), 9),
  ];
  const [i, j] = [Math.floor(px), Math.floor(py)];
  const [a, b] = [(px - i) * PIECE, (py - j) * PIECE];
  const line = 0.026;
  const hasX = chance(i * 5 + 2, j) < 0.42;
  const hasY = chance(i, j * 5 + 4) < 0.42;
  if ((hasX && a < line) || (hasY && b < line)) n -= part === PIT_PART.opened ? 2.6 : 1.5;
  else if ((hasX && a < line * 2) || (hasY && b < line * 2)) n += 0.7;
  if (p.isTrench) return grain > 0.72 ? 5 : cloud > 0.5 ? 2 : 3;
  // Dust and chips lie at the foot of the walls, in heaps and not as a hem.
  const heap = soft(wall, 0.34, 0.04) * soft(cloud, 0.32, 0.62);
  if (heap > 0.12 && part !== PIT_PART.bench) {
    const chip = chance(Math.floor(x * 26), Math.floor(y * 26));
    if (chip < 0.3 * heap) return 13;
    if (chip < 0.55 * heap) return 6;
    n = 11 + 1.6 * heap + (grain - 0.5) * 2;
  } else if (chance(Math.floor(x * 24) + 7, Math.floor(y * 24)) < 0.012) return grain > 0.5 ? 13 : 7;
  // Here feet and sledges went, and earth came in with them.
  if (cloud < 0.3) n -= 2.2 * soft(cloud, 0.3, 0.12);
  if (wall < 0.05) n -= 1.4;
  // On the floor the holes of tufa show too.
  if (p.rock === TUFA) n += 0.8 * grainOf(TUFA, x * 40, y * 40, chance);
  if (part === PIT_PART.bench) n += 0.6;
  return clamp(Math.round(n), FLOOR.dark, FLOOR.light);
}

/** Dark water that stands still, a number of its own row: 0 to 5 from the shade of the walls to the sky, then the rim of wet
 * rock, two greens of what floats on it, and one light. */
export function pondNumber({ wall, cloud, grain, quarters, x, y, chance }: FloorPoint) {
  const high = quarters / MOST_QUARTERS;
  const from = wall + (cloud - 0.5) * 0.05;
  if (from < 0.035) return 6;
  // Weed gathers at one side, where the wind leaves it.
  if (cloud > 0.66 && grain > 0.52 - high * 0.1 && from < 0.3) return grain > 0.66 ? 8 : 7;
  if (grain > 0.965 && chance(Math.floor(x * 9), Math.floor(y * 9)) > 0.7) return 9;
  return clamp(Math.round(1 + 4 * soft(from, 0.05, 0.75) + (cloud - 0.5) * 2 + (grain - 0.5) * 0.9), 0, 5);
}
export const wetRock = WET;

// ---------- rock that nobody cuts yet ----------
const chanceIn = (x: number, y: number, more: number) => (tileHash(x * 3 + more, y * 7 - more) % 1000) / 1000;
const isField = ({ size, field }: PitLand, x: number, y: number) =>
  x >= 0 && y >= 0 && x < size && y < size && field[Math.floor(y) * size + Math.floor(x)] === 1;
/** Soft hills of chance, 0 to 1. */
function waves(x: number, y: number, more: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, w] = [x - i, y - j];
  const [p, q] = [u * u * (3 - 2 * u), w * w * (3 - 2 * w)];
  const upper = chanceIn(i, j, more) * (1 - p) + chanceIn(i + 1, j, more) * p;
  const lower = chanceIn(i, j + 1, more) * (1 - p) + chanceIn(i + 1, j + 1, more) * p;
  return upper * (1 - q) + lower * q;
}
/** No rock shows nearer to the border of its field, in tiles. */
const BORDER = 0.07;
const AROUND = [
  [-BORDER, 0],
  [BORDER, 0],
  [0, -BORDER],
  [0, BORDER],
];
/** How wide a plate is, in tiles: a small one, and a larger one that varies by so much. */
const [SMALL, LARGE, VARIES] = [0.27, 0.32, 0.4];
/** So far a plate lies from the middle of its tile at most, so that no two rows of them show. */
const [SMALL_MOVES, LARGE_MOVES] = [0.12, 0.34];
/** How far the rock stands above its turf. Below 0 it lies under it. */
function bareAt(pit: PitLand, x: number, y: number) {
  const { size, plates } = pit;
  const [tx, ty] = [Math.floor(x), Math.floor(y)];
  let bare = -1;
  for (let j = Math.max(0, ty - 1); j <= Math.min(size - 1, ty + 1); j++)
    for (let i = Math.max(0, tx - 1); i <= Math.min(size - 1, tx + 1); i++) {
      const plate = plates[j * size + i];
      if (!plate) continue;
      const moves = 2 * (plate === 1 ? SMALL_MOVES : LARGE_MOVES);
      const u = x - i - 0.5 - moves * (chanceIn(i, j, 21) - 0.5);
      const w = y - j - 0.5 - moves * (chanceIn(i, j, 22) - 0.5);
      // The layers lie a little aslant, so each plate is longer one way than the other.
      const [a, b] = [u * 0.86 + w * 0.4, w * 1.2 - u * 0.36];
      const wide = plate === 1 ? SMALL : LARGE + VARIES * chanceIn(i, j, 23) ** 2;
      bare = Math.max(bare, (wide - Math.hypot(a, b)) * 0.6);
    }
  if (bare < -0.12) return bare;
  // A torn edge, with tongues of turf.
  bare += 0.2 * (waves(x * 3.1, y * 3.1, 12) - 0.5) + 0.1 * (waves(x * 9, y * 9, 13) - 0.5);
  if (bare > 0) for (const [dx, dy] of AROUND) if (!isField(pit, x + dx, y + dy)) return -0.02;
  return bare;
}
/** Cracks part the rock in plates. Gives a number of the plate from 0 to 1, or -1 in a crack. */
const PLATE = 0.68;
function plateAt(x: number, y: number) {
  const [i, j] = [Math.floor(x / PLATE), Math.floor(y / PLATE)];
  let [best, next, own] = [9, 9, 0];
  for (let q = j - 1; q <= j + 1; q++)
    for (let p = i - 1; p <= i + 1; p++) {
      const cx = (p + chanceIn(p, q, 1)) * PLATE;
      const cy = (q + chanceIn(p, q, 2)) * PLATE;
      const away = Math.abs(x - cx) + Math.abs(y - cy) * 0.8 + 0.3 * Math.hypot(x - cx, y - cy);
      if (away < best) {
        next = best;
        best = away;
        own = chanceIn(p, q, 4);
      } else if (away < next) next = away;
    }
  return next - best < 0.045 ? -1 : own;
}
/** Loose pieces lie near the rock. */
const CHIP = 0.19;
/** A field of rock with its turf. "placeAt" gives the place on the map so many pixels further down in the picture. */
export function plateNumber(
  pit: PitLand,
  placeAt: (down: number) => [x: number, y: number],
  grain: number,
  fine: number,
) {
  const [x, y] = placeAt(0);
  const bare = bareAt(pit, x, y);
  if (bare > 0) {
    // Turf thins out towards the rock: single blades still stand on its edge.
    if (bare < 0.035 && grain > 0.5) return PAINT.grass;
    const own = plateAt(x, y);
    if (own < 0) return grain > 0.55 ? PAINT.dark : 3;
    // Only close to its edge does the rock need to know what lies beside it.
    const isNear = bare < 0.1;
    if (isNear && bareAt(pit, ...placeAt(2)) <= 0) return 3;
    if (own > 0.62 && grain > 0.6) return MOSS;
    const isEdge = (isNear && bareAt(pit, ...placeAt(-1)) <= 0) || plateAt(...placeAt(-1)) < 0;
    return clamp(Math.round(4.9 + (own - 0.5) * 1.5 + fine * 0.6 + (isEdge ? 1.1 : 0)), 3, 7);
  }
  if (bare > -0.05) return grain > 0.44 ? PAINT.dark : PAINT.grass;
  if (bare < -0.12) return PAINT.grass;
  const [i, j] = [Math.floor(x / CHIP), Math.floor(y / CHIP)];
  if (chanceIn(i, j, 5) > 0.2) return PAINT.grass;
  const [cx, cy] = [(i + 0.3 + 0.4 * chanceIn(i, j, 7)) * CHIP, (j + 0.3 + 0.4 * chanceIn(i, j, 8)) * CHIP];
  const wide = 0.03 + 0.03 * chanceIn(i, j, 6);
  const isIn = (down: number) => {
    const [px, py] = placeAt(down);
    return Math.abs(px - cx) + Math.abs(py - cy) < wide * 1.3;
  };
  if (isIn(0)) return isIn(-1) ? (isIn(1) ? 5 : 3) : 6;
  return isIn(-1) ? PAINT.dark : PAINT.grass;
}
