// The ground of a fight, tile by tile: how high it is, where trees stand, and where nobody can go. Everything that ground does to a band
// follows from this: a street between two houses is only ground with a wall on both sides.
import { FIGHT, FINE } from '../../data/war/rules';

export const OPEN = 0;
export const WOOD = 1;
export const SHUT = 2;
/** A wall that holds. Ours walk on it, and theirs do not pass. */
export const WALL = 3;
/** Part of the wall, and nobody walks through it: a tower, or the middle of a gate. */
export const TOWER = 4;

export interface Land {
  /** The first tile, and tiles along x and y. */
  x: number;
  y: number;
  wide: number;
  deep: number;
  height: ArrayLike<number>;
  /** OPEN, WOOD, SHUT, WALL or TOWER for each tile, row by row. */
  kind: ArrayLike<number>;
  /** With a wall: 1 for each tile behind it. */
  inside?: ArrayLike<number>;
}
export const flatLand = ({ x, y, wide, deep }: Pick<Land, 'x' | 'y' | 'wide' | 'deep'>): Land => ({
  x,
  y,
  wide,
  deep,
  height: new Uint8Array(wide * deep),
  kind: new Uint8Array(wide * deep),
});

/** The same ground as one side sees it while a wall stands on it. "fallen" are tiles of the wall that hold no more. */
export function seenFrom(land: Land, side: 0 | 1, fallen: ReadonlySet<number>): Land {
  const { inside, kind } = land;
  if (!inside) return land;
  const own = Uint8Array.from(kind, (what, i) => {
    if (what === WALL || what === TOWER) {
      if (fallen.has(i)) return OPEN;
      return side === 0 && what === WALL ? OPEN : SHUT;
    }
    // Nobody of ours jumps down on the other side.
    return side === 0 && !inside[i] ? SHUT : what;
  });
  return { ...land, kind: own };
}

/** The number of the tile under a place in sixteenths. What lies on the last edge belongs to the last tile. */
export function tileOf(land: Land, x: number, y: number) {
  const clamp = (n: number, most: number) => Math.max(0, Math.min(most - 1, n));
  const a = clamp(Math.floor(x / FINE) - land.x, land.wide);
  return clamp(Math.floor(y / FINE) - land.y, land.deep) * land.wide + a;
}
export const isInside = ({ x, y, wide, deep }: Land, px: number, py: number) =>
  px >= x * FINE && py >= y * FINE && px <= (x + wide) * FINE && py <= (y + deep) * FINE;
export const heightAt = (land: Land, x: number, y: number) => land.height[tileOf(land, x, y)];
export const isWood = (land: Land, x: number, y: number) => land.kind[tileOf(land, x, y)] === WOOD;
export const isOpenAt = (land: Land, x: number, y: number) =>
  isInside(land, x, y) && land.kind[tileOf(land, x, y)] !== SHUT;

/** Free tiles beside each other at one height, under a band that looks along this axis, its own tile included. Five are as good as an open
 * field. Nobody stands with one foot on a bank. */
export function widthAt(land: Land, x: number, y: number, looksAlongX: boolean) {
  let width = 1;
  for (const way of [-1, 1])
    for (let i = 1; i <= 2; i++) {
      const aside = way * i * FINE;
      const [px, py] = looksAlongX ? [x, y + aside] : [x + aside, y];
      if (!isOpenAt(land, px, py) || heightAt(land, px, py) !== heightAt(land, x, y)) break;
      width++;
    }
  return width;
}
/** Men beside each other in the first row: eight in the open, two in a gate. */
export const filesFor = (width: number) => (width >= 4 ? FIGHT.files : Math.max(2, 2 * width));

/** From one tile to the next one: not into a house, and not up a wall. */
function canStep(land: Land, from: number, to: number) {
  return land.kind[to] !== SHUT && Math.abs(land.height[from] - land.height[to]) <= 1;
}
const WAYS = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];
/** The tile that lies this way, or -1 outside of the field and behind a wall. */
function next(land: Land, tile: number, [dx, dy]: number[]) {
  const [x, y] = [tile % land.wide, Math.floor(tile / land.wide)];
  const [a, b] = [x + dx, y + dy];
  if (a < 0 || b < 0 || a >= land.wide || b >= land.deep) return -1;
  const to = b * land.wide + a;
  if (!canStep(land, tile, to)) return -1;
  // On the slant both corners must be free, or a man would walk through the edge of a house.
  if (dx && dy) {
    const [one, other] = [y * land.wide + a, b * land.wide + x];
    if (!canStep(land, tile, one) || !canStep(land, tile, other)) return -1;
  }
  return to;
}
/** Is the straight way free? It looks every half tile. */
function isStraight(land: Land, x: number, y: number, toX: number, toY: number) {
  const [dx, dy] = [toX - x, toY - y];
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (FINE / 2));
  let last = tileOf(land, x, y);
  for (let i = 1; i <= steps; i++) {
    const [px, py] = [x + Math.round((dx * i) / steps), y + Math.round((dy * i) / steps)];
    if (!isOpenAt(land, px, py)) return false;
    const tile = tileOf(land, px, py);
    if (tile !== last) {
      const way = [
        (tile % land.wide) - (last % land.wide),
        Math.floor(tile / land.wide) - Math.floor(last / land.wide),
      ];
      if (next(land, last, way) !== tile) return false;
    }
    last = tile;
  }
  return true;
}
/** Steps from each tile to this one. -1: no way. */
function stepsTo(land: Land, goal: number) {
  const steps = new Int16Array(land.wide * land.deep).fill(-1);
  steps[goal] = 0;
  const list = [goal];
  for (const tile of list)
    for (const way of WAYS) {
      const to = next(land, tile, way);
      if (to < 0 || steps[to] >= 0) continue;
      steps[to] = steps[tile] + 1;
      list.push(to);
    }
  return steps;
}
/** Where a band goes first on its way to that place. Undefined: no way leads there. */
export function wayTo(
  land: Land,
  x: number,
  y: number,
  toX: number,
  toY: number,
): [number, number] | undefined {
  if (isStraight(land, x, y, toX, toY)) return [toX, toY];
  const [here, goal] = [tileOf(land, x, y), tileOf(land, toX, toY)];
  const steps = stepsTo(land, goal);
  if (steps[here] < 0) return undefined;
  if (here === goal) return [toX, toY];
  let best = -1;
  for (const way of WAYS) {
    const to = next(land, here, way);
    if (to >= 0 && steps[to] >= 0 && (best < 0 || steps[to] < steps[best])) best = to;
  }
  return [
    (land.x + (best % land.wide)) * FINE + FINE / 2,
    (land.y + Math.floor(best / land.wide)) * FINE + FINE / 2,
  ];
}
/** Can a band walk from one tile of the field to the other? */
export const isJoined = (land: Land, from: number, to: number) => stepsTo(land, to)[from] >= 0;
