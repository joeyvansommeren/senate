// Makes the patterns of cliffs and walls: numbers and no colours, as groundPatches.ts does for the ground. rocks.ts runs
// this beside the page. Only sums, products and roots stand here: a sine may differ a little from one browser to another.
// All patterns repeat.
import { tileHash } from '../data/hash';
import { FACE_HIGH, FACE_KINDS, FACE_WIDE, type FaceKind } from './rockSizes';

const chance = (x: number, y: number, seed: number) =>
  (tileHash(x + seed * 131, y + seed * 57) % 4096) / 4095;
const wrap = (n: number, size: number) => ((n % size) + size) % size;

type Pattern = (x: number, y: number) => number;
/** Soft waves, 0 to 1. "wide" and "high" are the pixels of one wave, and must fit into the pattern. */
function noise(wide: number, high: number, seed: number): Pattern {
  const [n, m] = [FACE_WIDE / wide, FACE_HIGH / high];
  // One column and one row more, so that the last wave goes on in the first one.
  const row = n + 1;
  const table = Float32Array.from({ length: row * (m + 1) }, (_, i) =>
    chance((i % row) % n, Math.floor(i / row) % m, seed),
  );
  return (x, y) => {
    let px = x / wide;
    let py = y / high;
    if (px < 0) px += n;
    else if (px >= n) px -= n;
    if (py < 0) py += m;
    else if (py >= m) py -= m;
    const i = px | 0;
    const j = py | 0;
    let f = px - i;
    let g = py - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const at = j * row + i;
    return (
      (table[at] * (1 - f) + table[at + 1] * f) * (1 - g) +
      (table[at + row] * (1 - f) + table[at + row + 1] * f) * g
    );
  };
}
/** Another number for each pixel. */
function grain(seed: number): Pattern {
  // The eye finds no repeat in such fine grains, so a small table is enough.
  const SIZE = 64;
  const table = Float32Array.from({ length: SIZE * SIZE }, (_, i) => chance(i % SIZE, i >> 6, seed));
  return (x, y) => table[(y & 63) * SIZE + ((x + (y >> 6) * 23) & 63)];
}

/** Blocks that lie against each other: the way to the middle of the nearest one, the gap to the next, and its number. */
const block = { x: 0, y: 0, gap: 0, id: 0 };
function blocks(wide: number, high: number, loose: number, seed: number) {
  const [n, m] = [FACE_WIDE / wide, FACE_HIGH / high];
  const count = n * m;
  const [middleX, middleY] = [new Float32Array(count), new Float32Array(count)];
  for (let b = 0; b < m; b++)
    for (let a = 0; a < n; a++) {
      // Every other row begins half a block later.
      middleX[b * n + a] = 0.5 + (chance(a, b, seed) - 0.5) * loose + (b % 2) * 0.35;
      middleY[b * n + a] = 0.5 + (chance(a, b, seed + 1) - 0.5) * loose;
    }
  return (x: number, y: number) => {
    const px = x / wide;
    const py = y / high;
    const ci = Math.floor(px);
    const cj = Math.floor(py);
    let first = 9;
    let second = 9;
    for (let q = -1; q <= 1; q++) {
      let b = cj + q;
      b = b < 0 ? b + m : b >= m ? b - m : b;
      for (let p = -1; p <= 1; p++) {
        let a = ci + p;
        a = a < 0 ? a + n : a >= n ? a - n : a;
        const id = b * n + a;
        const dx = px - ci - p - middleX[id];
        const dy = py - cj - q - middleY[id];
        const far = Math.max(Math.abs(dx) * 0.9, Math.abs(dy)) * 0.6 + Math.sqrt(dx * dx + dy * dy) * 0.4;
        if (far < first) {
          second = first;
          first = far;
          block.x = dx;
          block.y = dy;
          block.id = id;
        } else if (far < second) second = far;
      }
    }
    block.gap = second - first;
  };
}
/** Numbers from 0 to 1 that belong to each block. "nth" gives another one for the same block. */
function ownNumbers(count: number, nth: number, seed: number) {
  return Float32Array.from({ length: count }, (_, id) => chance(id, nth, seed));
}

const PATTERNS: Record<FaceKind, () => Pattern> = {
  rock,
  crags,
  rubble,
  fitted,
  cut: () => cut,
  masses,
  tufts,
  patches,
};
/** Nobody sees finer steps than these, and without them the page is smaller. */
const STEP = 4;
/** One pattern, by its place in FACE_KINDS, with 128 for the middle. */
export function makeFace(number: number) {
  const { kind, times, from } = FACE_KINDS[number];
  const face = new Uint8Array(FACE_WIDE * FACE_HIGH);
  const pattern = PATTERNS[kind]();
  for (let y = 0, at = 0; y < FACE_HIGH; y++)
    for (let x = 0; x < FACE_WIDE; x++, at++) {
      const n = Math.round((pattern(x, y) * times + from) / STEP) * STEP;
      face[at] = Math.max(0, Math.min(255, n));
    }
  return face;
}

function patches(): Pattern {
  const [wide, narrow] = [noise(60, 64, 21), noise(20, 32, 22)];
  return (x, y) => 0.62 * wide(x, y) + 0.38 * narrow(x, y);
}

/** Folds that run down the cliff, each with a light left side and a dark right side. */
function masses(): Pattern {
  const bends = noise(80, 64, 101);
  const [large, small] = [noise(96, 128, 102), noise(40, 128, 103)];
  const light = (at: number) => {
    const part = at - Math.floor(at);
    return part < 0.62 ? 1 - part * 0.7 : 0.1 + part * 0.3;
  };
  return (x, y) => {
    const bend = x + 26 * (bends(x, y) - 0.5);
    return Math.min(
      1,
      0.6 * light(bend / 48 + 0.6 * large(x, y)) + 0.4 * light(bend / 20 + 0.6 * small(x, y)),
    );
  };
}
/** Flat patches that hang over their lower edge. */
function tufts(): Pattern {
  const [edge, wide, slow, fine] = [noise(4, 4, 104), noise(20, 8, 105), noise(48, 32, 106), grain(107)];
  return (x, y) => 0.55 * wide(x, y + 3 * edge(x, y)) + 0.3 * slow(x, y) + 0.15 * fine(x >> 1, y >> 1);
}

/** Pale rock that broke along steep cracks. Each piece is a flat face that looks its own way. Most edges are only a
 * change of light; the dark gaps come and go. "y" goes up. */
function rock(): Pattern {
  const [x1, x2, y1, y2] = [noise(40, 32, 1), noise(12, 16, 2), noise(48, 32, 3), noise(16, 16, 4)];
  const [opens, fine, grains] = [noise(24, 32, 13), noise(5, 8, 11), grain(12)];
  const [large, middle, small] = [blocks(24, 32, 0.95, 5), blocks(12, 16, 0.95, 10), blocks(8, 8, 0.95, 15)];
  const most = (FACE_WIDE / 8) * (FACE_HIGH / 8);
  const [tiltX, tiltY, own] = [ownNumbers(most, 2, 7), ownNumbers(most, 3, 8), ownNumbers(most, 4, 9)];
  const [breaks, breaksAgain] = [ownNumbers(most, 1, 6), ownNumbers(most, 5, 14)];
  const piece = (scale: number, open: number) => {
    const { x, y, gap, id } = block;
    let n = (own[id] - 0.5) * 1.7 - x * (tiltX[id] - 0.3) * 4 + y * (tiltY[id] - 0.25) * 3.4;
    n *= scale;
    if (gap < 0.1 * open * open) return n - (y < 0.1 ? 2.2 : 1.2);
    return gap < 0.14 && y > 0.05 ? n + 0.9 * scale : n;
  };
  return (x, y) => {
    const bentX = x + 17 * (x1(x, y) - 0.5) + 8 * (x2(x, y) - 0.5);
    const bentY = y + 13 * (y1(x, y) - 0.5) + 7 * (y2(x, y) - 0.5);
    const open = opens(x, y);
    large(bentX, bentY);
    let n = piece(1, open);
    if (breaks[block.id] > 0.4) {
      middle(bentX + 7, bentY);
      n += piece(0.8, open);
    }
    if (breaksAgain[block.id] > 0.55) {
      small(bentX, bentY + 5);
      n += piece(0.5, open);
    }
    // Bedding runs across the steep cracks. It vanishes where the face is sheared away.
    const seam = wrap(bentY + bentX / 12, 16);
    const lip = open > 0.32 && seam < 2.7 ? (seam < 1.15 ? -1.32 : 1.04) : 0;
    // The thin second bed breaks off before the long one.
    if (open > 0.58 && seam > 4 && seam < 6) n += seam < 5 ? -0.77 : 0.7;
    return n + lip + (fine(x, y) - 0.5) * 1.4 + (grains(x, y) - 0.5) * 0.4;
  };
}

/** The side of a mountain: soft folds that run down. Its edges come from its shape. */
function crags(): Pattern {
  const [bends, folds, fine, grains] = [noise(60, 64, 91), noise(24, 64, 92), noise(8, 8, 93), grain(96)];
  return (x, y) => {
    const fold = folds(x + 16 * (bends(x, y) - 0.5), y);
    const face = fine(x, y);
    // Short, broken shelves catch light across a fold of the mountain.
    const edge = wrap(y + 7 * fold + 3 * face, 16);
    const shelf = face > 0.38 && edge < 3 ? (edge < 1 ? -1.08 : 0.75) : 0;
    return (fold - 0.5) * 2.2 + (face - 0.5) * 1.4 + (grains(x, y) - 0.5) * 0.6 + shelf;
  };
}

/** Field stones without mortar. */
function rubble(): Pattern {
  const [bends, stones, grains] = [noise(40, 32, 31), blocks(12, 8, 0.6, 32), grain(34)];
  const own = ownNumbers((FACE_WIDE / 12) * (FACE_HIGH / 8), 3, 33);
  return (x, y) => {
    stones(x + 3 * bends(x, y), y);
    if (block.gap < 0.17) return block.y < 0 ? -3.2 : -1.8;
    return (own[block.id] - 0.5) * 2.2 + block.y * 1.6 - block.x * 0.8 + (grains(x, y) - 0.5) * 0.4;
  };
}

/** Small stones set in mortar, with a line of flat bricks now and then. */
function fitted(): Pattern {
  const [stones, bricks] = [blocks(8, 8, 0.5, 42), grain(41)];
  const own = ownNumbers((FACE_WIDE / 8) * (FACE_HIGH / 8), 4, 43);
  return (x, y) => {
    const row = y % 32;
    if (row < 2) return (x + (row ? 5 : 0)) % 10 < 1 ? -1.6 : -0.7 + (bricks(x >> 3, y) - 0.5) * 0.8;
    stones(x, y);
    return block.gap < 0.16 ? -1.1 : (own[block.id] - 0.5) * 1.5 + 0.4 + block.y * 0.9;
  };
}

/** Large cut blocks in level rows. */
const ROW = 8;
const cutOwn = new Float32Array((FACE_WIDE / 20) * (FACE_HIGH / ROW)).fill(-1);
function cut(x: number, y: number) {
  const row = Math.floor(y / ROW);
  const up = y % ROW;
  const shift = (row % 2 ? 10 : 0) + (row % 3) * 4;
  // Blocks of 16 and 24 pixels in turn.
  const along = wrap(x + shift, FACE_WIDE);
  const place = along % 40;
  const isShort = place < 16;
  const from = isShort ? place : place - 16;
  if (up === 0 || from === 0) return -1.7 + (up ? 0.5 : 0);
  const id = Math.floor(along / 40) * 2 + (isShort ? 0 : 1);
  const at = row * (FACE_WIDE / 20) + id;
  if (cutOwn[at] < 0) cutOwn[at] = chance(id, row, 51);
  const own = (cutOwn[at] - 0.5) * 1.3;
  return up === ROW - 1 ? own + 0.9 : own;
}
