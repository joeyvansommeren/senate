// The ground without a seam: grass in moods, streets, clay, fields, sand, mud and the bed of the water, each as one patch of
// 12 x 12 tiles that repeats. They were one picture once, and a twelfth of the whole file. Now the page draws them when it
// opens, beside the game (see src/boot), and every computer finds the same numbers: only sums, products, quotients and roots
// stand here, because a sine may differ a little from one browser to another.
// A patch holds no colours but numbers from 0 to 15. The game mixes the patches with soft borders and gives each number a
// colour that changes with the season (land.ts, and GROUND_COLOURS in src/data/look.ts).
//
// Numbers in the grass: 0 (deep shade) to 7 (light tips), 8 earth, 9 light earth, 10 dark stone, 11 light stone, 12 to 14
// flowers or fallen leaves, 15 the heart of a flower or a last light.
//
// A new patch: write a function like the ones below, give it a name in PATCHES before "dressed", and add its row in
// GROUND_COLOURS and its place in MOODS or SURFACE. Each number for chance is a seed: another one gives another patch of the
// same kind.
import '../boot/pageParts';
import { noise, PATCH } from './groundNoise';
import { atRanks, Chance, roll } from './patternChance';

/** Tiles until the ground repeats. */
const TILES = 12;
const SIZE = PATCH * PATCH;
/** A number for each pixel of a patch. */
type Values = Float64Array;
type Patch = Uint8Array;

const values = (of: (i: number) => number): Values => {
  const all = new Float64Array(SIZE);
  for (let i = 0; i < SIZE; i++) all[i] = of(i);
  return all;
};
const patch = (of: (i: number) => number): Patch => {
  const all = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) all[i] = of(i);
  return all;
};
const limit = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));
const wrap = (n: number, size: number) => ((n % size) + size) % size;
/** 0 up to "a", 1 from "b" on. */
const soft = (n: number, a: number, b: number) => limit((n - a) / (b - a), 0, 1);
/** So many of these borders lie below. */
function step(n: number, borders: readonly number[]) {
  let count = 0;
  while (count < borders.length && n >= borders[count]) count++;
  return count;
}

// ---------- the building stones of a pattern ----------
/** The place on the tiles, both grow downwards. */
let places: { a: Values; b: Values } | undefined;
function onTiles() {
  places ??= {
    a: values((i) => (((i % PATCH) + 0.5) / 40 + (Math.floor(i / PATCH) + 0.5) / 20) / 2),
    b: values((i) => ((Math.floor(i / PATCH) + 0.5) / 20 - ((i % PATCH) + 0.5) / 40) / 2),
  };
  return places;
}

const dice = (seed: number): Values => roll(seed, SIZE);

/** The number of each value when it must come so often: with borders of .1 and .4 a tenth is 0, three tenths are 1, and the
 * rest is 2. */
function share(all: Values, borders: readonly number[]): Patch {
  const ranks = borders.map((border) => {
    // The first place in the row that lies at the border or behind it.
    let rank = Math.floor(border * SIZE);
    while (rank / SIZE < border) rank++;
    return rank;
  });
  const begins = atRanks(all, ranks);
  return patch((i) => step(all[i], begins));
}

/** Small stones, one in each cell: how far its middle is, the way from there, and four numbers of its own. */
interface Cells {
  far: Values;
  x: Values;
  y: Values;
  own: (i: number, nth: number) => number;
}
function cells(across: number, seed: number, loose = 0.6): Cells {
  const n = TILES * across;
  const chance = roll(seed, n * n * 4);
  const middle = Float64Array.from(
    { length: n * n * 2 },
    (_, i) => (chance[(i >> 1) * 4 + (i & 1)] - 0.5) * loose,
  );
  const { a, b } = onTiles();
  const [far, x, y] = [0, 0, 0].map(() => new Float64Array(SIZE));
  const who = new Int32Array(SIZE);
  // The pattern repeats: from one cell before the patch to one behind it, which cell is it?
  const around = Int32Array.from({ length: 4 * n }, (_, i) => i % n);
  for (let at = 0; at < SIZE; at++) {
    const u = a[at] * across;
    const v = b[at] * across;
    const ci = Math.floor(u);
    const cj = Math.floor(v);
    let least = 99 * 99;
    for (let p = -1; p <= 1; p++)
      for (let q = -1; q <= 1; q++) {
        const id = around[ci + p + n] * n + around[cj + q + n];
        const dx = u - (ci + p + 0.5 + middle[id * 2]);
        const dy = v - (cj + q + 0.5 + middle[id * 2 + 1]);
        const d = dx * dx + dy * dy;
        if (d >= least) continue;
        least = d;
        x[at] = dx;
        y[at] = dy;
        who[at] = id;
      }
    far[at] = Math.sqrt(least);
  }
  return { far, x, y, own: (i, nth) => chance[who[i] * 4 + nth] };
}

// ---------- what grows and lies on it ----------
/** Adjacent patch columns start half a patch lower, as in land.ts. */
function inPatch(x: number, y: number) {
  let px = wrap(Math.floor(x), 2 * PATCH);
  let py = Math.floor(y);
  if (px >= PATCH) {
    px -= PATCH;
    py += PATCH / 2;
  }
  return wrap(py, PATCH) * PATCH + px;
}
function dot(on: Patch, x: number, y: number, value: number) {
  on[inPatch(x, y)] = value;
}
/** Points at about the same distance from each other, from back to front, and only where chance allows them. */
function scatter(
  apart: number,
  seed: number,
  often: (i: number) => number,
  put: (x: number, y: number, chance: Chance) => void,
) {
  const chance = new Chance(seed);
  const count = Math.floor(PATCH / apart);
  const all: [x: number, y: number][] = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j < count; j++)
      all.push([(i + chance.between(-0.1, 1.1)) * apart, (j + chance.between(-0.1, 1.1)) * apart]);
  all.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of all)
    if (often(wrap(Math.trunc(y), PATCH) * PATCH + wrap(Math.trunc(x), PATCH)) >= chance.part())
      put(x, y, chance);
}
/** From this number up to the one before the last. */
type Range = [from: number, end: number];
interface Tufts {
  high: Range;
  blades: Range;
  /** The numbers at the foot and at the tips. */
  low: number;
  tip: number;
  lean?: number;
}
/** Grass that stands up: dark at the foot, light at the tips, with a little shade on the right. */
function tufts(
  on: Patch,
  apart: number,
  seed: number,
  often: (i: number) => number,
  { high, blades, low, tip, lean = 0.35 }: Tufts,
) {
  scatter(apart, seed, often, (x, y, chance) => {
    const n = chance.whole(...blades);
    const wide = n * 1.15;
    for (let s = 0; s < Math.trunc(wide) + 2; s++)
      dot(on, x - wide / 2 + s + 1, y + 1, Math.trunc(Math.max(0, low - 1)));
    for (let i = 0; i < n; i++) {
      const h = chance.whole(...high);
      const bend = chance.between(-1, 1) * lean + ((i - (n - 1) / 2) / n) * 0.5;
      const light = chance.between(-0.7, 0.7);
      for (let z = 0; z <= h; z++)
        dot(
          on,
          x + (i - (n - 1) / 2) * 1.35 + bend * z,
          y - z,
          limit(Math.round(low + ((tip - low) * z) / h + light), 0, 7),
        );
    }
  });
}
function flowers(on: Patch, apart: number, seed: number, often: (i: number) => number, kinds: number[]) {
  scatter(apart, seed, often, (px, py, chance) => {
    const kind = kinds[chance.whole(0, kinds.length)];
    const n = chance.whole(2, 5);
    // A clump shares one root and one flowering season. The side buds open below the head.
    for (let j = 0; j < n; j++) {
      const h = chance.whole(3, 8);
      const side = j % 2 ? -1 : 1;
      const x = px + side * (j + 1);
      const y = py + chance.whole(-1, 2);
      dot(on, x + 1, y + 1, 0);
      for (let z = 0; z < h; z++) dot(on, x + (z < 2 ? 0 : side), y - z, z < 2 ? 1 : 4);
      dot(on, x + 2 * side, y - 2, 6);
      dot(on, x + side, y - h, kind);
      if (j === 0 || h > 5) {
        dot(on, x, y - h, kind);
        dot(on, x + 2 * side, y - h, kind);
        dot(on, x + side, y - h - 1, kind);
        if (kind === 12) dot(on, x + side, y - h, 15);
      }
    }
  });
}
function stones(
  on: Patch,
  apart: number,
  seed: number,
  often: (i: number) => number,
  size: Range = [1.4, 3.2],
) {
  scatter(apart, seed, often, (x, y, chance) => {
    const w = chance.between(...size);
    const h = w * 0.62;
    const isIn = (dx: number, dy: number) => (dx / w) * (dx / w) + (dy / h) * (dy / h) <= 1;
    for (let dy = -Math.trunc(h) - 1; dy <= Math.trunc(h) + 1; dy++)
      for (let dx = -Math.trunc(w) - 1; dx <= Math.trunc(w) + 2; dx++) {
        if (isIn(dx, dy)) dot(on, x + dx, y + dy, dx + 2 * dy < w * 0.35 ? 11 : 10);
        else if (isIn(dx - 1.2, dy - 0.9)) dot(on, x + dx, y + dy, 1);
      }
  });
}

// ---------- grass ----------
/** Short grass: the floor of all grass patches. */
function turf(seed: number, borders: number[]): Patch {
  const [wide, middle, fine, grain] = [
    noise(3, seed),
    noise(5, seed + 1),
    noise(9, seed + 2),
    dice(seed + 3),
  ];
  const on = share(
    values((i) => wide[i] * 0.09 + middle[i] * 0.18 + fine[i] * 0.43 + grain[i] * 0.48),
    borders,
  );
  // Sunlit tips sit one pixel above their own shade. Lay these pairs down
  // before the tall grass so that they never cut a hole in a leaf or flower.
  for (let i = 0; i < SIZE; i++) {
    const level = on[i] + 1;
    const rise = fine[i] - fine[wrap(i + PATCH, SIZE)];
    const reach = middle[i] + grain[i] > 1.16 ? 2 : 1;
    on[i] = limit(level + (rise > 0.12 ? reach : rise < -0.12 ? -reach : 0), 0, 7);
  }
  return on;
}
/** Bent stems in pockets of longer grass. The seed heads follow the same breeze within a clump. */
function seedHeads(on: Patch, groups: Values, seed: number, dry = false) {
  scatter(
    17,
    seed,
    (i) => soft(groups[i], 0.4, 0.85) * 0.72,
    (x, y, chance) => {
      const lean = chance.part() < 0.25 ? -1 : 1;
      const tips = chance.whole(2, 6);
      for (let j = 0; j < tips; j++) {
        const h = chance.whole(3, 7);
        const a = x + j * 2;
        dot(on, a + 1, y + 1, 2);
        for (let z = 0; z < h; z++) dot(on, a + lean * (z >> 1), y - z, z < 2 ? 2 : 5);
        const ear = a + lean * (h >> 1);
        dot(on, ear, y - h, dry ? 9 : 7);
        if (j % 2 === 0) dot(on, ear + lean, y - h - 1, dry ? 9 : 6);
      }
    },
  );
}

/** Grazed grass, the calm one. */
function plain() {
  const on = turf(1, [0.06, 0.3, 0.62, 0.88]);
  const slow = noise(3, 5);
  const far = (i: number) => soft(slow[i], 0.35, 0.75);
  stones(on, 21, 908, (i) => 0.39 * (1 - far(i)), [1.1, 2.8]);
  tufts(on, 10, 6, (i) => 0.15 + 0.72 * far(i), { high: [2, 6], blades: [3, 7], low: 1, tip: 7 });
  seedHeads(on, slow, 909);
  flowers(on, 23, 7, (i) => 0.48 * far(i), [12, 12, 13]);
  return on;
}
/** Long, dense and dark, near the water. */
function lush() {
  const on = turf(11, [0.16, 0.42, 0.74, 0.95]);
  const [far, groups] = [noise(3.2, 15), noise(2.6, 18)];
  tufts(on, 7, 16, (i) => 0.35 + 0.75 * far[i], {
    high: [3, 7],
    blades: [3, 6],
    low: 1.2,
    tip: 6,
    lean: 0.5,
  });
  seedHeads(on, groups, 910);
  flowers(on, 19, 17, (i) => soft(groups[i], 0.43, 0.8) * 0.8, [12, 14, 15]);
  return on;
}
/** Tall and thin, with flowers in groups. */
function meadow() {
  const on = turf(21, [0.1, 0.34, 0.66, 0.9]);
  const [far, some, others] = [noise(3, 25), noise(3.2, 28), noise(2.8, 29)];
  tufts(on, 8, 26, (i) => 0.3 + 0.7 * far[i], { high: [3, 7], blades: [2, 5], low: 1.8, tip: 7, lean: 0.6 });
  seedHeads(on, far, 911);
  flowers(on, 9, 27, (i) => soft(some[i], 0.48, 0.88) * 0.67, [12, 12, 15]);
  flowers(on, 9, 30, (i) => soft(others[i], 0.51, 0.86) * 0.62, [13, 13, 14]);
  return on;
}
/** Pale straw that thins out into earth, with stones. */
function dry() {
  const on = turf(31, [0.08, 0.28, 0.58, 0.86]);
  const [slow, small, grain] = [noise(4, 34), noise(9, 35), dice(36)];
  const bare = values((i) => slow[i] * 0.39 + small[i] * 0.38 + grain[i] * 0.23);
  for (let i = 0; i < SIZE; i++) if (bare[i] > 0.62) on[i] = grain[i] > 0.35 ? 8 : 9;
  const straw = { high: [2, 6], blades: [3, 6], low: 2, tip: 7, lean: 0.7 } satisfies Tufts;
  tufts(on, 9, 37, (i) => 0.75 - 0.5 * soft(bare[i], 0.5, 0.65), straw);
  seedHeads(on, slow, 912, true);
  stones(on, 19, 38, (i) => soft(bare[i], 0.45, 0.7) * 0.8 + 0.08);
  return on;
}
/** Feet and wheels keep it short, and the earth shows. */
function trodden() {
  const on = turf(41, [0.08, 0.34, 0.7, 0.94]);
  const [slow, small, grain, light, lightGrain] = [
    noise(1.4, 44),
    noise(4, 45),
    dice(46),
    noise(6, 47),
    dice(48),
  ];
  const bare = values((i) => slow[i] * 0.5 + small[i] * 0.28 + grain[i] * 0.22);
  for (let i = 0; i < SIZE; i++)
    if (bare[i] > 0.46) on[i] = light[i] * 0.6 + lightGrain[i] * 0.4 > 0.5 ? 9 : 8;
  const short = { high: [2, 3], blades: [3, 5], low: 2, tip: 5 } satisfies Tufts;
  tufts(on, 15, 49, (i) => 0.6 - 0.6 * soft(bare[i], 0.4, 0.5), short);
  stones(on, 18, 50, (i) => soft(bare[i], 0.45, 0.65) * 0.65, [1, 2.3]);
  return on;
}
/** Dark wet grass around pools. 8 to 10 are water here, 11 is its light, 12 to 14 are moss and rust. */
function marsh() {
  const on = turf(53, [0.2, 0.5, 0.8, 0.97]);
  const [slow, small, rust, light] = [noise(1, 51), noise(3, 52), noise(1.3, 54), noise(3, 57)];
  const [some, dark, breaks] = [dice(55), dice(56), dice(59)];
  const pool = values((i) => slow[i] * 0.72 + small[i] * 0.28);
  for (let i = 0; i < SIZE; i++) {
    if (rust[i] > 0.6 && some[i] > 0.45) on[i] = dark[i] > 0.6 ? 13 : 12;
    if (pool[i] > 0.56) {
      on[i] = 8 + step(pool[i], [0.61, 0.69]);
      if (light[i] > 0.66 && breaks[i] > 0.12 && Math.floor(i / PATCH + rust[i] * 4) % 5 === 0) on[i] = 11;
    } else if (pool[i] > 0.545) on[i] = 0;
  }
  const reeds = { high: [3, 8], blades: [3, 6], low: 1, tip: 6.6, lean: 0.45 } satisfies Tufts;
  tufts(on, 8, 58, (i) => (pool[i] > 0.575 ? 0.05 : 0.7), reeds);
  return on;
}
/** Short wind-scoured hollows, broken shells and dry weed. */
function sand() {
  // Light and shade pick out opposite lips of each hollow.
  const [hollow, small, much] = [noise(4, 61), noise(9, 64), noise(4, 66)];
  const [grain, weed] = [dice(65), noise(3, 69)];
  const on = patch((i) => {
    const lip = hollow[i] - hollow[wrap(i + PATCH, SIZE)];
    if (much[i] > 0.54 && Math.abs(lip) > 0.09) return lip > 0 ? 7 : 8;
    return 3 + step(hollow[i] * 0.14 + small[i] * 0.43 + grain[i] * 0.43, [0.34, 0.5, 0.66]);
  });
  // Fragments collect on the lee side of a ridge.
  scatter(
    22,
    67,
    (i) => soft(much[i], 0.37, 0.82),
    (x, y, chance) => {
      const turn = chance.part() < 0.5 ? -1 : 1;
      // The lip and the hollow of a little broken shell. Sand drifts up behind it.
      dot(on, x + 1, y + 1, 2);
      dot(on, x, y, 10);
      dot(on, x - turn, y, 11);
      dot(on, x, y - 1, 11);
      dot(on, x + turn, y, 7);
      dot(on, x + turn * chance.whole(2, 6), y - 1, 10);
    },
  );
  const stalks = { high: [3, 8], blades: [3, 6], low: 1, tip: 2.6, lean: 0.8 } satisfies Tufts;
  tufts(on, 24, 68, (i) => soft(weed[i], 0.5, 0.75), stalks);
  return on;
}
/** The floor of a wood: shade, old leaves, moss, ferns. */
function wood() {
  const on = turf(71, [0.22, 0.52, 0.82, 0.97]);
  const [slow, small, far] = [noise(1.5, 74), noise(8, 75), noise(1.5, 80)];
  // Curled leaves catch against one another. The high tips turn gold in autumn.
  scatter(
    5,
    76,
    (i) => soft(slow[i] * 0.55 + small[i] * 0.45, 0.35, 0.62),
    (x, y, chance) => {
      const count = chance.whole(1, 5);
      for (let j = 0; j < count; j++) {
        const a = x + chance.whole(-4, 5);
        const b = y + chance.whole(-2, 3);
        const side = chance.part() < 0.5 ? 1 : -1;
        dot(on, a, b + 1, 0);
        dot(on, a + side, b + 1, 1);
        dot(on, a + side, b - 1, 14);
        dot(on, a, b, 12);
        dot(on, a + side, b, 13);
        dot(on, a + 2 * side, b - 1, chance.part() < 0.18 ? 15 : 14);
      }
    },
  );
  tufts(on, 11, 79, (i) => 0.2 + 0.6 * far[i], { high: [2, 5], blades: [3, 6], low: 1, tip: 5.5, lean: 0.9 });
  stones(on, 26, 81, () => 0.5, [1.2, 3.2]);
  return on;
}

// ---------- streets and bare ground ----------
/** The smallest grain of streets and clay is the same. */
const fineGrain = () => noise(11, 31);
/** Trodden earth: calm, warm, with some small stones. 0 to 4 = earth. */
function earth() {
  const [slow, middle, fine, { far, x, y, own }] = [noise(0.75, 32), noise(3, 33), fineGrain(), cells(6, 34)];
  return patch((i) => {
    const isStone = own(i, 2) > 0.85 - 0.32 * middle[i];
    const radius = 0.1 + 0.24 * own(i, 3);
    if (isStone && far[i] < radius) return x[i] + y[i] > 0.03 ? 1 : 4;
    if (isStone && isNear(x[i] - 0.1, y[i] - 0.1, radius)) return 0;
    return step(slow[i] * 0.24 + middle[i] * 0.36 + fine[i] * 0.4, [0.31, 0.54, 0.74]) + 1;
  });
}
/** Join a lone chip to the face or seam around it. A diagonal joint
 * may have no horizontal or vertical neighbour of the same colour. */
function stonePatch(of: (i: number) => number) {
  const tones = patch(of);
  const count = new Uint8Array(16);
  pixel: for (let i = 0; i < SIZE; i++) {
    const x = i % PATCH;
    if ((x && tones[i - 1] === tones[i]) || (x + 1 < PATCH && tones[i + 1] === tones[i])) continue;
    const y = Math.floor(i / PATCH);
    count.fill(0);
    let common = tones[i];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const tone = tones[inPatch(x + dx, y + dy)];
        if (tone === tones[i]) continue pixel;
        if (++count[tone] > count[common]) common = tone;
      }
    }
    tones[i] = common;
  }
  return tones;
}
/** Light and grey, all small stones. 0 to 3 = stone, 4 and 5 = earth. */
function gravel() {
  const [{ far, x, y, own }, slow] = [cells(15, 35, 0.72), noise(2, 36)];
  return stonePatch((i) => {
    // A flint has one lit face and a short shadow. The bed stays close
    // in tone, so even the smaller stones read as a single piece.
    const height = own(i, 3);
    const slope = x[i] + y[i];
    if (height < 0.27 && far[i] < 0.5) return slope < -0.07 ? 3 : slope > 0.39 ? 1 : 2;
    if (height > 0.89) return own(i, 2) > 0.48 ? 5 : 4;
    const light = own(i, 2) + (slow[i] - 0.5) * 0.51;
    return light < 0.045 ? 0 : light < 0.46 ? 1 : 2;
  });
}
/** One uneven stone in each cell. 0 to 7 = stone, 8 to 12 = cool stone, 13 = grass in the joints. */
function pave() {
  const ACROSS = 5;
  const n = TILES * ACROSS;
  const chance = roll(9, n * n * 3);
  const { a, b } = onTiles();
  const damp = noise(4, 91);
  return stonePatch((i) => {
    const u = a[i] * ACROSS;
    const v = b[i] * ACROSS;
    const ci = Math.floor(u);
    const cj = Math.floor(v);
    let first = 81;
    let second = 81;
    let x = 0;
    let y = 0;
    let who = 0;
    for (let p = -2; p <= 2; p++)
      for (let q = -2; q <= 2; q++) {
        const id = (wrap(ci + p, n) * n + wrap(cj + q, n)) * 3;
        const dx = u - (ci + p + 0.18 + 0.64 * chance[id]);
        const dy = v - (cj + q + 0.18 + 0.64 * chance[id + 1]);
        const d = dx * dx + dy * dy;
        if (d < first) {
          second = first;
          first = d;
          x = dx;
          y = dy;
          who = id;
        } else if (d < second) second = d;
      }
    const gap = Math.sqrt(second) - Math.sqrt(first);
    // Packed dust fills most joints. Moss grows in the wider, chipped ones.
    const moss = chance[who] > 0.76 && y + x < 0.2;
    if (moss && gap < 0.07 + 0.18 * damp[i]) return 13;
    if (gap < 0.108) return gap < 0.043 && damp[i] > 0.58 ? 2 : 3;
    const own = chance[who + 2];
    // A worn slab keeps its own colour. Only its bevel breaks the light.
    const isLit = gap < 0.26 && x - y < -0.25 && x + y < 0.1;
    const isDark = gap < 0.28 && x + y > 0.22;
    const tone = 4 + step(own, [0.35, 0.8]) - Number(own < 0.1) + Number(isLit) - Number(isDark);
    const stone = limit(tone, 2, 7);
    return own > 0.55 && own < 0.72 ? 8 + limit(stone - 1, 0, 4) : stone;
  });
}
/** Fitted paving for carts: long flat stones in even rows, three rows on a tile, with thin joints. The numbers are those of
 * the walls in GROUND_COLOURS, from dark to light, so it is paler and calmer than the round stones. */
function dressed() {
  const n = TILES * 3;
  const { a, b } = onTiles();
  const [chance, small] = [roll(95, n * n), noise(4, 96, 7)];
  return stonePatch((i) => {
    const row = Math.floor(a[i] * 3);
    const along = b[i] * 1.5 + (row % 2) * 0.5 + 0.24 * chance[wrap(row, n)];
    const own = chance[wrap(row, n) * n + wrap(Math.floor(along), n / 2)];
    const [p, q] = [wrap(a[i] * 3, 1), wrap(along, 1)];
    const joint = Math.min(Math.min(p, 1 - p) / 3, Math.min(q, 1 - q) / 1.5);
    const g = small[i];
    const corner = Math.min(p, 1 - p) + 2 * Math.min(q, 1 - q);
    // Only capillary joints take moss. A chipped corner exposes the bedding.
    if (corner < 0.18 && g < 0.43) return 2;
    if (joint < 0.03 && g > 0.65) return 13;
    if (joint < 0.013) return g > 0.56 ? 4 : 3;
    const stone = 5 + Number(own > 0.67) - Number(own < 0.13);
    if (joint < 0.033) return p < 0.1 || q > 0.95 ? stone + 1 : stone - 1;
    if (own < 0.24 && Math.abs(q - 0.3 - p * 0.21) < 0.033 && p < 0.56) return 3;
    // The mason's last passes survive at the ends. Wheels polish the middle.
    if (q > 0.16 && q < 0.84) return stone;
    const cut = wrap(4 * p + q * 1.5 + own * 4, 1);
    return stone + Number(cut < 0.36 && g > 0.55) - Number(cut > 0.68 && g < 0.44);
  });
}
/** The clay bank: smooth, with dry cracks and grass here and there. 0 to 3 = clay, 4 and 5 = grass. */
function clay() {
  const [slow, middle, fine, crack, where] = [
    noise(0.5, 37),
    noise(2, 38),
    fineGrain(),
    noise(3, 39),
    noise(1.5, 40),
  ];
  const [green, edge] = [noise(1, 41), noise(5, 54)];
  const on = patch((i) => {
    if (green[i] * 0.6 + edge[i] * 0.4 > 0.74) return 4 + Number(fine[i] > 0.5);
    // One lip dries and curls up. Break the line where damp clay still binds it.
    if (where[i] > 0.41) {
      const split = crack[i] + (fine[i] - 0.5) * 0.11;
      if (Math.abs(split - 0.5) < 0.027) return 0;
      if (split > 0.527 && split < 0.57 && middle[i] > 0.32) return 3;
    }
    return step(slow[i] * 0.3 + middle[i] * 0.32 + fine[i] * 0.38, [0.28, 0.47, 0.69]);
  });
  // Cracks hold water long enough for small paired leaves to take root.
  scatter(
    12,
    405,
    (i) => soft(green[i], 0.39, 0.82),
    (x, y, chance) => {
      const n = chance.whole(2, 5);
      for (let j = 0; j < n; j++) {
        const a = x + j * 2;
        const b = y + chance.whole(-1, 2);
        dot(on, a + 1, b + 1, 0);
        dot(on, a, b, 4);
        dot(on, a - 1, b - 1, 5);
        dot(on, a + 1, b - 2, 5);
      }
    },
  );
  return on;
}
/** Good farmland that nobody works: old furrows, weeds on the ridges. 0 to 3 = soil, 4 and 5 = weeds. */
function farmland() {
  const { a, b } = onTiles();
  const [bend, fine, { far, x, y, own }, slow] = [
    noise(1, 42),
    fineGrain(),
    cells(7, 44, 0.3),
    noise(0.75, 45),
  ];
  return patch((i) => {
    // The plough turns. Ridges break into warm clods where the ploughman steps.
    const heel = wrap(a[i] * 2 + slow[i] * 0.4, 1);
    const row = wrap(b[i] * 7 + (bend[i] - 0.5) * 0.88, 1);
    if (heel < 0.16 && bend[i] > 0.62) return fine[i] < 0.42 ? 0 : 2;
    if (own(i, 2) + (slow[i] - 0.5) * 0.9 > 0.72 && row > 0.29 && far[i] < 0.17 + 0.4 * fine[i])
      return x[i] + y[i] < -0.05 ? 5 : 4;
    // A clod rises out of the furrow, with its lighter face towards the sun.
    if (far[i] < 0.32 && own(i, 3) > 0.65) return x[i] + y[i] > 0.08 ? 0 : 3;
    const furrow = row < 0.36 ? Number(fine[i] >= 0.45) : 2;
    return furrow + Number(fine[i] > 0.66 && row > 0.5) - Number(fine[i] < 0.3 && row > 0.36);
  });
}

// ---------- the water ----------
/** The mud of the bank: 0 to 4 = earth, 5 = roots, 8 to 11 = pebbles from dark to light. */
function mud() {
  const [slow, small, grain, root] = [noise(1.5, 101), noise(5, 102), dice(103), noise(3, 104, 1.2)];
  const [{ far, x, y, own }, where] = [cells(7, 105, 0.7), noise(0.9, 106)];
  const floor = share(
    values((i) => slow[i] * 0.4 + small[i] * 0.35 + grain[i] * 0.25),
    [0.12, 0.45, 0.8],
  );
  return patch((i) => {
    if (own(i, 2) < soft(where[i], 0.3, 0.7) * 0.9) {
      const size = 0.19 + 0.32 * own(i, 3);
      const side = x[i] + y[i];
      if (far[i] < size)
        return limit(
          9 + Number(own(i, 0) > 0.5) - (Math.abs(side) > 0.1 ? Math.sign(side + 0.08) : 0),
          8,
          11,
        );
      if (isNear(x[i] - 0.1, y[i] - 0.1, size)) return 0;
    }
    if (root[i] > 0.46 && root[i] < 0.52 && slow[i] > 0.42) return 5;
    if (root[i] > 0.43 && root[i] < 0.46 && slow[i] > 0.61) return 4;
    if (root[i] >= 0.52 && root[i] < 0.56 && slow[i] > 0.55) return 4;
    return floor[i] + 1;
  });
}
const isNear = (x: number, y: number, size: number) => Math.sqrt(x * x + y * y) < size;
/** What lies below clear water: sand and flat stones. 0 to 4 = sand under water, 5 to 8 = stones under water. */
function bed() {
  const [slow, small, grain, where] = [noise(1.5, 111), noise(6, 112), dice(113), noise(1, 115)];
  const { far, x, y, own } = cells(5, 114, 0.7);
  const floor = share(
    values((i) => slow[i] * 0.45 + small[i] * 0.3 + grain[i] * 0.25),
    [0.2, 0.5, 0.8],
  );
  return patch((i) => {
    if (own(i, 2) < 0.15 + 0.6 * where[i]) {
      const size = 0.2 + 0.32 * own(i, 3);
      if (far[i] < size) {
        const slope = x[i] + y[i];
        if (slope > size * 0.55) return 5;
        return slope < -0.12 ? 8 : own(i, 1) > 0.5 ? 7 : 6;
      }
      // Sand is scoured away downstream, leaving a crescent of deeper water.
      if (isNear(x[i] - 0.18, y[i] - 0.12, size)) return 0;
      if (isNear(x[i] + 0.08, y[i] + 0.08, size)) return 4;
    }
    return floor[i] + 1;
  });
}

/** The numbers of the patches in land.ts are their places here. The patterns of groundNoise.ts are 15 to 18 there, and
 * "dressed" is always the last. */
const PATCHES = {
  plain,
  lush,
  meadow,
  dry,
  trodden,
  marsh,
  sand,
  wood,
  earth,
  gravel,
  pave,
  clay,
  farmland,
  mud,
  bed,
  dressed,
};
export const PATCH_NAMES = Object.keys(PATCHES) as (keyof typeof PATCHES)[];
export const makePatch = (number: number): Uint8Array => PATCHES[PATCH_NAMES[number]]();

// ---------- for the game ----------
/** Each byte holds two patches at the same pixel, with two pairs of patches in each row. See land.ts. */
const ACROSS = 2;
export const SHEET = { width: ACROSS * PATCH, height: Math.ceil(PATCH_NAMES.length / (ACROSS * 2)) * PATCH };
let sheet: Uint8Array | undefined;
/** The first program of the page has them made beside the page, see src/boot. */
export async function loadGroundPatches() {
  const made = await globalThis.pageParts?.patches?.catch(() => undefined);
  sheet ??= toSheet((number) => made?.[number] ?? makePatch(number));
  // Nobody needs the single patches after that, and they are as large as the picture.
  if (globalThis.pageParts) globalThis.pageParts.patches = undefined;
  globalThis.patterns = undefined;
}
function toSheet(patchOf: (number: number) => Uint8Array) {
  const all = new Uint8Array(SHEET.width * SHEET.height);
  for (let number = 0; number < PATCH_NAMES.length; number++) {
    const numbers = patchOf(number);
    const corner = cornerOf(number);
    const shift = (number & 1) * 4;
    for (let i = 0; i < SIZE; i++) all[corner + placeOf(i)] |= numbers[i] << shift;
  }
  return all;
}
function cornerOf(number: number) {
  const pair = number >> 1;
  return Math.floor(pair / ACROSS) * ACROSS * SIZE + (pair % ACROSS) * PATCH;
}
const placeOf = (i: number) => Math.floor(i / PATCH) * SHEET.width + (i % PATCH);
export function groundSheet(): Uint8Array {
  sheet ??= toSheet(makePatch);
  return sheet;
}
/** The numbers of one patch, for a page of the handbook. Alone it needs only the few patches that it shows. */
export function patchNumbers(number: number): Uint8Array {
  const made = sheet;
  if (!made) return makePatch(number);
  const corner = cornerOf(number);
  const shift = (number & 1) * 4;
  return patch((i) => (made[corner + placeOf(i)] >> shift) & 15);
}
