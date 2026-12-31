// The shape of the mountains. A map only says on which tiles rock stands that nobody climbs. Here each such place grows
// peaks, ridges and screes of its own: it is put together from parts, so no mountain looks like another one.
import { tileHash } from '../data/hash';
import { waves } from '../data/maps/shape';
import { TERRAIN } from '../data/terrain';
import type { MapDef } from '../sim/types';

/** Points of the shape in one tile. */
const FINE = 10;
/** Pixels of height for each tile that a peak stands away from the side of its mountain. */
const STEEP = 56;
const HIGHEST = 380;

export interface Mountains {
  /** Pixels above the ground at a point of the map. */
  at(x: number, y: number): number;
  /** The highest point of each tile, in pixels. */
  tops: Float32Array;
}
const known = new WeakMap<MapDef, Mountains>();
export function mountainsOf(map: MapDef): Mountains {
  let mountains = known.get(map);
  if (!mountains) {
    mountains = grow(map);
    known.set(map, mountains);
  }
  return mountains;
}

interface Peak {
  x: number;
  y: number;
  high: number;
  /** Tiles from the top to the foot. */
  wide: number;
  seed: number;
  /** So many ridges run down from it. */
  ridges: number;
}

function grow(map: MapDef): Mountains {
  const { size, terrain } = map;
  const isRock = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && terrain[y * size + x] === TERRAIN.mountain;
  const wide = size * FINE + 1;
  const far = distances(size, wide, isRock);
  const farAt = (x: number, y: number) => far[Math.round(y * FINE) * wide + Math.round(x * FINE)];
  const own = mountainOf(size, isRock);
  const peaks = findPeaks(map, isRock, farAt);
  const grid = new Float32Array(wide * wide);
  const tops = new Float32Array(size * size);
  for (let ty = 0; ty < size; ty++)
    for (let tx = 0; tx < size; tx++) {
      if (!isRock(tx, ty)) continue;
      // All peaks of this mountain, so that two tiles agree about the line between them.
      const mountain = own[ty * size + tx];
      const near = peaks.filter((p) => own[Math.floor(p.y) * size + Math.floor(p.x)] === mountain);
      for (let j = 0; j <= FINE; j++)
        for (let i = 0; i <= FINE; i++) {
          const at = (ty * FINE + j) * wide + tx * FINE + i;
          if (grid[at]) continue;
          grid[at] = heightAt(near, tx + i / FINE, ty + j / FINE, far[at]);
          tops[ty * size + tx] = Math.max(tops[ty * size + tx], grid[at]);
        }
    }
  const at = (x: number, y: number) => {
    const [px, py] = [
      Math.min(wide - 1.001, Math.max(0, x * FINE)),
      Math.min(wide - 1.001, Math.max(0, y * FINE)),
    ];
    const [i, j] = [Math.floor(px), Math.floor(py)];
    const [f, g] = [px - i, py - j];
    const k = j * wide + i;
    return (
      (grid[k] * (1 - f) + grid[k + 1] * f) * (1 - g) +
      (grid[k + wide] * (1 - f) + grid[k + wide + 1] * f) * g
    );
  };
  return { at, tops };
}

/** Gives all tiles of rock that touch each other the same number. */
function mountainOf(size: number, isRock: (x: number, y: number) => boolean) {
  const own = new Int32Array(size * size);
  let count = 0;
  for (let first = 0; first < own.length; first++) {
    if (own[first] || !isRock(first % size, Math.floor(first / size))) continue;
    own[first] = ++count;
    const list = [first];
    for (const tile of list) {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const next = (y + dy) * size + x + dx;
          if (!isRock(x + dx, y + dy) || own[next]) continue;
          own[next] = count;
          list.push(next);
        }
    }
  }
  return own;
}

/** Tiles from each point to the side of its mountain. */
function distances(size: number, wide: number, isRock: (x: number, y: number) => boolean) {
  const far = new Float32Array(wide * wide);
  // The side of a mountain does not follow the tiles: corners are cut off softly.
  const part = (n: number) => [0.5 * (1 - n) * (1 - n), 0.5 + n - n * n, 0.5 * n * n];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!isRock(x, y)) continue;
      const around = [-1, 0, 1].map((dy) => [-1, 0, 1].map((dx) => (isRock(x + dx, y + dy) ? 1 : 0)));
      for (let j = 0; j <= FINE; j++)
        for (let i = 0; i <= FINE; i++) {
          const [wx, wy] = [part(i / FINE), part(j / FINE)];
          let much = 0;
          for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) much += around[q][p] * wx[p] * wy[q];
          const edge = 0.55 + 0.07 * waves(x + i / FINE, y + j / FINE, 0.8, 69);
          far[(y * FINE + j) * wide + x * FINE + i] = much > edge ? 99 : 0;
        }
    }
  const [straight, slanted] = [1 / FINE, Math.SQRT2 / FINE];
  const pull = (at: number, other: number, step: number) => {
    if (far[other] + step < far[at]) far[at] = far[other] + step;
  };
  for (let y = 1; y < wide - 1; y++)
    for (let x = 1; x < wide - 1; x++) {
      const at = y * wide + x;
      if (!far[at]) continue;
      pull(at, at - 1, straight);
      pull(at, at - wide, straight);
      pull(at, at - wide - 1, slanted);
      pull(at, at - wide + 1, slanted);
    }
  for (let y = wide - 2; y > 0; y--)
    for (let x = wide - 2; x > 0; x--) {
      const at = y * wide + x;
      if (!far[at]) continue;
      pull(at, at + 1, straight);
      pull(at, at + wide, straight);
      pull(at, at + wide + 1, slanted);
      pull(at, at + wide - 1, slanted);
    }
  return far;
}

/** The first peak stands where the mountain is widest, the next ones where there is still room. */
function findPeaks(
  { size, terrain }: MapDef,
  isRock: (x: number, y: number) => boolean,
  farAt: (x: number, y: number) => number,
) {
  const places: { x: number; y: number; far: number }[] = [];
  terrain.forEach((_, tile) => {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    if (!isRock(x, y)) return;
    const far = farAt(x + 0.5, y + 0.5);
    if (far > 0.9) places.push({ x: x + 0.5, y: y + 0.5, far: far + (tileHash(x, y) % 100) / 260 });
  });
  places.sort((a, b) => b.far - a.far);
  const peaks: Peak[] = [];
  for (const { x, y, far } of places) {
    if (peaks.some((p) => Math.hypot(p.x - x, p.y - y) < 1.1 + 0.42 * p.wide)) continue;
    const chance = tileHash(x * 2 + 5, y * 2 + 9);
    const part = (shift: number) => ((chance >>> shift) % 64) / 63;
    peaks.push({
      x: x + part(2) * 0.5 - 0.25,
      y: y + part(8) * 0.5 - 0.25,
      high: Math.min(HIGHEST, 34 + STEEP * far * (0.82 + 0.36 * part(14))),
      wide: far * 1.28,
      seed: chance % 97,
      ridges: 3 + (chance % 3),
    });
  }
  return peaks;
}

const soft = (n: number) => {
  const p = Math.min(1, Math.max(0, n));
  return p * p * (3 - 2 * p);
};
/** Sharp above and round below, as rock is. */
const sharp = (x: number, y: number, size: number, seed: number) => 1 - Math.abs(waves(x, y, size, seed)) * 2;

function heightAt(peaks: Peak[], x: number, y: number, far: number) {
  if (far <= 0) return 0;
  const [bx, by] = [x + 0.5 * waves(x, y, 1.7, 61), y + 0.5 * waves(x, y, 1.7, 62)];
  let high = 0;
  let second = 0;
  for (const p of peaks) {
    const [dx, dy] = [bx - p.x, by - p.y];
    const away = Math.hypot(dx, dy);
    const turn = Math.atan2(dy, dx) + 0.35 * waves(away * 1.4, p.seed, 1.5, 63);
    // Between two ridges the side falls back.
    const ridge = Math.abs(Math.cos((turn * p.ridges) / 2 + p.seed)) ** 0.8;
    // 1 on the top, 0 at the side of the mountain, whatever its form is.
    const part = far / (far + away);
    const here = p.high * part ** (1.5 - 0.75 * ridge) * (away < p.wide ? 1 : (p.wide / away) ** 0.6);
    if (here > high) [high, second] = [here, high];
    else if (here > second) second = here;
  }
  const body = high + 0.12 * second;
  // Edges and gullies, finer and finer, and stronger the higher the rock stands.
  const crags =
    0.5 * sharp(x, y, 1.5, 64) + 0.3 * sharp(x + 9, y, 0.7, 65) + 0.16 * sharp(x, y + 9, 0.33, 66) - 0.3;
  const rough = body + crags * Math.min(46, body * 0.27);
  // Hard layers stand out as steps.
  const layer = 21 + 5 * waves(x, y, 3, 67);
  const steps = (Math.floor(rough / layer) + soft((rough / layer) % 1) ** 1.4) * layer;
  return Math.max(0, (rough * 0.6 + steps * 0.4) * soft((far + 0.1) / 1.3));
}
