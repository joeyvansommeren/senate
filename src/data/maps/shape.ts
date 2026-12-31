// Small helpers to draw land with soft, irregular edges. The same numbers always give the same land.
import { tileHash } from '../hash';
import { TREE } from '../terrain';

/** A rectangle of tiles: left, top, width, height. */
export type Rect = [x: number, y: number, w: number, h: number];

export const inRect = ([rx, ry, w, h]: Rect, x: number, y: number, margin = 0) =>
  x >= rx - margin && y >= ry - margin && x < rx + w + margin && y < ry + h + margin;

const smooth = (n: number) => n * n * (3 - 2 * n);
const chance = (x: number, y: number) => (tileHash(x, y) % 1024) / 1023;

/** Slow waves between -1 and 1. "size" is the width of one wave in tiles, "seed" picks another pattern. */
export function waves(x: number, y: number, size: number, seed: number): number {
  const left = Math.floor(x / size);
  const top = Math.floor(y / size);
  const across = smooth(x / size - left);
  const down = smooth(y / size - top);
  const corner = (i: number, j: number) => chance(left + i + seed * 31, top + j + seed * 57);
  const upper = corner(0, 0) * (1 - across) + corner(1, 0) * across;
  const lower = corner(0, 1) * (1 - across) + corner(1, 1) * across;
  return (upper * (1 - down) + lower * down) * 2 - 1;
}

/** 1 in the middle of an oval, 0 on its edge, less than 0 outside. */
export const oval = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  1 - Math.hypot((x - cx) / rx, (y - cy) / ry);

/** 1 on this line, falling to 0 at "width" tiles to each side. */
export const bump = (x: number, middle: number, width: number) =>
  smooth(Math.max(0, 1 - Math.abs(x - middle) / width));

/** How far a tile lies from a line with corners. */
export function farFrom(line: [x: number, y: number][], x: number, y: number) {
  let least = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [dx, dy] = [line[i][0] - ax, line[i][1] - ay];
    const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    least = Math.min(least, Math.hypot(x - ax - along * dx, y - ay - along * dy));
  }
  return least;
}

/** Large and small waves together: for edges that nobody drew with a ruler. */
export const rough = (x: number, y: number, seed: number) =>
  0.4 * waves(x, y, 5, seed) + 0.25 * waves(x, y, 2.4, seed + 1) + 0.36 * (chance(x + seed, y) - 0.5);

/** Lowers the land until no step is higher than one level, so that a street can climb wherever nothing stands. */
export function softenSteps(height: Uint8Array, size: number) {
  for (let changed = true; changed; ) {
    changed = false;
    for (let tile = 0; tile < height.length; tile++) {
      const x = tile % size;
      const around = [
        x > 0 ? height[tile - 1] : height[tile],
        x < size - 1 ? height[tile + 1] : height[tile],
        height[tile - size] ?? height[tile],
        height[tile + size] ?? height[tile],
      ];
      const most = Math.min(...around) + 1;
      if (height[tile] <= most) continue;
      height[tile] = most;
      changed = true;
    }
  }
}

/** The tiles of a line with corners. It goes first left or right, then up or down. */
export function lineAlong(corners: [x: number, y: number][], size: number): number[] {
  const tiles: number[] = [];
  let [x, y] = corners[0];
  for (const [toX, toY] of corners)
    while (true) {
      if (tiles.at(-1) !== y * size + x) tiles.push(y * size + x);
      if (x === toX && y === toY) break;
      if (x !== toX) x += Math.sign(toX - x);
      else y += Math.sign(toY - y);
    }
  return tiles;
}

/** Lists of trees as one number for each tile, for MapDef.trees. */
export function treeMap(tiles: number, lists: Partial<Record<keyof typeof TREE, number[]>>): Uint8Array {
  const trees = new Uint8Array(tiles);
  for (const [kind, list] of Object.entries(lists))
    for (const tile of list) trees[tile] = TREE[kind as keyof typeof TREE];
  return trees;
}

/** A small bank of clay. Rocks and trees close it on all sides but one, so it has room for only one pit. */
export interface ClayBank {
  clay: [x: number, y: number][];
  /** The open side: three tiles beside each other. */
  front: Rect;
}
/** The place of the pit and the street before it. */
export const isBeforeClay = (banks: ClayBank[], x: number, y: number) =>
  banks.some(({ front: [fx, fy, w] }) => inRect([fx, fy, w, 3], x, y));
export const isClay = (banks: ClayBank[], x: number, y: number) =>
  banks.some(({ clay }) => clay.some(([a, b]) => a === x && b === y));
/** What closes it: every side of the clay that is not the front, and both ends of the front. */
export const isClayRim = (banks: ClayBank[], x: number, y: number) =>
  banks.some(({ clay, front }) => {
    const [fx, fy, w] = front;
    const isEnd = y === fy && (x === fx - 1 || x === fx + w);
    const isBeside = clay.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1);
    return isEnd || (isBeside && !inRect(front, x, y));
  });
