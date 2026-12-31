// Goats on the mountains. They stand on the ledges where nobody else can come, so no street ever drives them away.
import { tileHash } from '../data/hash';
import { xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { drawBeast } from './beasts';
import { isHidden, LEVEL } from './camera';
import { shapeOf } from './height';
import { chance, isNear } from './life';
import type { View } from './view';

interface Ledge {
  x: number;
  y: number;
  up: number;
  seed: number;
}
/** Tiles between two groups, goats in a group, and the pixels above the ground between which they stand. */
const GROUPS = { apart: 7, most: 3, from: 45, to: 190 };
/** So many pixels the rock may rise or fall over a small step. */
const FLAT = 5;
const STEP = 0.12;

const known = new WeakMap<MapDef, Ledge[]>();
function ledgesOf(t: Town): Ledge[] {
  const found = known.get(t.map);
  if (found) return found;
  const ledges: Ledge[] = [];
  const { mountain, level } = shapeOf(t);
  mountain?.tops.forEach((top, tile) => {
    if (top < GROUPS.from) return;
    const [tx, ty] = xyOf(t, tile);
    if (
      ledges
        .filter(({ x, y }) => Math.hypot(x - tx, y - ty) > 1.5)
        .some(({ x, y }) => Math.hypot(x - tx, y - ty) < GROUPS.apart)
    )
      return;
    for (let i = 0; i < 12; i++) {
      const hash = tileHash(tile, i + 60);
      const [x, y] = [tx + (hash % 97) / 97, ty + ((hash >>> 8) % 97) / 97];
      const rock = mountain.at(x, y);
      if (rock < GROUPS.from || rock > GROUPS.to) continue;
      const isFlat = [STEP, -STEP].every(
        (step) =>
          Math.abs(mountain.at(x + step, y) - rock) < FLAT &&
          Math.abs(mountain.at(x, y + step) - rock) < FLAT,
      );
      if (!isFlat || ledges.filter((one) => Math.hypot(one.x - x, one.y - y) < 2.5).length >= GROUPS.most)
        continue;
      if (ledges.some((one) => Math.hypot(one.x - x, one.y - y) < 0.35)) continue;
      ledges.push({ x, y, up: level[tile] * LEVEL + rock, seed: hash });
    }
  });
  known.set(t.map, ledges);
  return ledges;
}

/** Which of them you can see from this side of the map. */
const seen = new WeakMap<Ledge[], { turn: number; ledges: Ledge[] }>();
export function drawGoats(v: View, t: Town) {
  const all = ledgesOf(t);
  let now = seen.get(all);
  if (now?.turn !== v.turn) {
    now = { turn: v.turn, ledges: all.filter(({ x, y, up }) => !isHidden(v, t, x, y, up + 12)) };
    seen.set(all, now);
  }
  for (const { x, y, up, seed } of now.ledges) {
    if (!isNear(v, t, x, y, 6)) continue;
    // Now and then it looks the other way.
    const way = Math.floor(v.life.clock / 21000 + chance(seed)) + seed;
    const [dx, dy] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][tileHash(way, 3) % 4];
    drawBeast(v, t, `goat ${seed}`, 'goat', seed, { x, y, up, dx, dy, way: 0 });
  }
}
