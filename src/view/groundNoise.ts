// Four patterns of pure chance for the ground: ripples, waves, clouds and grains. They were pictures once and took a quarter
// of a megabyte. Now each page makes them when it opens, beside the picture, and every computer finds the same numbers.
// They repeat like the patches of groundPatches.ts, and lie on the slanted tiles in the same way.

import '../boot/pageParts';
import { atRanks, roll } from './patternChance';

/** The side of a patch in pixels, and the tiles until it repeats. */
export const PATCH = 480;
const TILES = 12;

// ---------- the patterns ----------
/** Soft hills, 0 to 1: so many points in one tile, and another number of them along the first side. */
export function noise(points: number, seed: number, along = points): Float64Array {
  const [n, m] = [along, points].map((k) => Math.max(1, Math.round(TILES * k)));
  const heights = roll(seed, n * m);
  // Only few places along each side are different, so each is worked out once: a goes with x + 2y, and b with 2y - x.
  const side = (count: number, first: number, half: number) => {
    const from = new Int32Array(3 * PATCH);
    const next = new Int32Array(3 * PATCH);
    const part = new Float64Array(3 * PATCH);
    for (let i = 0; i < from.length; i++) {
      const at = (((i + first + half) / 80) * count) / TILES;
      const low = Math.floor(at);
      const f = at - low;
      from[i] = ((low % count) + count) % count;
      next[i] = (from[i] + 1) % count;
      part[i] = f * f * (3 - 2 * f);
    }
    return { from, next, part };
  };
  const a = side(n, 0, 1.5);
  const b = side(m, -PATCH, 0.5);
  const all = new Float64Array(PATCH * PATCH);
  for (let y = 0, at = 0; y < PATCH; y++)
    for (let x = 0; x < PATCH; x++, at++) {
      // Plain variables: this runs for a hundred patterns of a quarter of a million pixels.
      const p = x + 2 * y;
      const q = 2 * y - x + PATCH;
      const f = a.part[p];
      const g = b.part[q];
      const i0 = a.from[p] * m;
      const i1 = a.next[p] * m;
      const j0 = b.from[q];
      const j1 = b.next[q];
      all[at] =
        (heights[i0 + j0] * (1 - f) + heights[i1 + j0] * f) * (1 - g) +
        (heights[i0 + j1] * (1 - f) + heights[i1 + j1] * f) * g;
    }
  return all;
}
/** So many points in one tile, how strong, the seed, and another number of points along the first side. */
type Hills = [points: number, much: number, seed: number, along?: number];
/** Numbers from 0 to 15, each of them equally often. */
const NUMBERS = 16;
const SHARE = 15.99;
/** The values are put into so many slots. Only in those in which a number begins it must look twice. */
const SLOTS = 4096;
function evenly(values: Float64Array): Uint8Array {
  const { length } = values;
  const begins = atRanks(
    values,
    Array.from({ length: NUMBERS - 1 }, (_, i) => Math.ceil(((i + 1) * length) / SHARE)),
  );
  const slots = begins.map((value) => (value * SLOTS) | 0);
  const isSplit = new Uint8Array(SLOTS);
  for (const slot of slots) isSplit[slot] = 1;
  /** The number in which a slot begins. */
  const first = Uint8Array.from({ length: SLOTS }, (_, slot) => slots.filter((one) => one < slot).length);
  const numbers = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    const slot = (values[i] * SLOTS) | 0;
    let number = first[slot];
    if (isSplit[slot]) while (number < begins.length && values[i] >= begins[number]) number++;
    numbers[i] = number;
  }
  return numbers;
}
function pattern(hills: Hills[], grains?: [much: number, seed: number]) {
  const values = new Float64Array(PATCH * PATCH);
  for (const [points, much, seed, along] of hills) {
    const heights = noise(points, seed, along);
    for (let i = 0; i < values.length; i++) values[i] += heights[i] * much;
  }
  if (grains) {
    const dice = roll(grains[1], values.length);
    for (let i = 0; i < values.length; i++) values[i] += dice[i] * grains[0];
  }
  return evenly(values);
}

/** The order of the four colours of the noise picture. The programs of the ground call them 15 to 18, see PATTERNS in land.ts. */
export const NOISES = ['ripple', 'wave', 'cloud', 'grain'] as const;
export function makeNoises(): Uint8Array[] {
  return [
    // Short thin lines along the stream. The water lets two of these glide over each other.
    pattern([
      [13, 0.57, 121, 3.8],
      [19, 0.31, 122, 7],
      [6, 0.12, 123, 3],
    ]),
    // The sea: longer, and without one direction.
    pattern([
      [7, 0.57, 131, 1.8],
      [13, 0.31, 132, 5],
      [1, 0.12, 133],
    ]),
    // Soft clouds shape the borders of the ground, and grains make them fray.
    pattern([
      [1.5, 0.6, 141],
      [4, 0.4, 142],
    ]),
    pattern([[16, 0.45, 151]], [0.55, 152]),
  ];
}

/** The pixel of a patch for a place on the ground, in pixels. The same way as inPatch() in the programs of land.ts. */
export function inPatch(x: number, y: number) {
  const across = ((x % (2 * PATCH)) + 2 * PATCH) % (2 * PATCH);
  const isSecond = across >= PATCH;
  const down = (((y + (isSecond ? PATCH / 2 : 0)) % PATCH) + PATCH) % PATCH;
  return down * PATCH + (isSecond ? across - PATCH : across);
}
export interface GroundNoise {
  /** The four patterns, one in each colour. */
  noise: Uint8Array;
  /** Four numbers of chance for each pixel, three patches below each other: one for each grass, and then a cloud and three
   * grains. Read together they cost the graphics card one look instead of four. */
  chances: Uint8Array;
}
export function makeGroundNoise(): GroundNoise {
  const patterns = makeNoises();
  const count = PATCH * PATCH;
  const noise = new Uint8Array(count * 4);
  patterns.forEach((numbers, colour) => {
    for (let i = 0; i < count; i++) noise[i * 4 + colour] = numbers[i] * 17;
  });
  const [, , cloud, grain] = patterns;
  const chances = new Uint8Array(count * 3 * 4);
  for (let y = 0; y < PATCH; y++)
    for (let x = 0; x < PATCH; x++) {
      const to = (y * PATCH + x) * 4;
      for (let i = 0; i < 8; i++) {
        const from = inPatch(x + i * 173, y + i * 91);
        // Turn and shorten the clumps, leaving banks and wheel tracks at their
        // original scale. Both patch periods (480, 240) and (0, 480) still wrap.
        const clump = inPatch(3 * x - 2 * y + i * 173, x + 2 * y + i * 91);
        chances[(i < 4 ? to : to + count * 4) + (i % 4)] = cloud[clump] * 17 * 0.28 + grain[from] * 17 * 0.72;
      }
      const last = to + count * 8;
      chances[last] = cloud[inPatch(x, y)] * 17;
      chances[last + 1] = grain[inPatch(x, y)] * 17;
      chances[last + 2] = grain[inPatch(x + 131, y + 131)] * 17;
      chances[last + 3] = grain[inPatch(x + 19, y + 19)] * 17;
    }
  return { noise, chances };
}

// ---------- for the game ----------
let made: GroundNoise | undefined;
/** The first program of the page has it made beside the page, see src/boot. */
export async function loadGroundNoise() {
  made ??= (await globalThis.pageParts?.ground?.catch(() => undefined)) ?? makeGroundNoise();
}
export function groundNoise(): GroundNoise {
  made ??= makeGroundNoise();
  return made;
}
