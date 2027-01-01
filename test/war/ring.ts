// The cheapest line of wall that closes a town, for measuring and for tests. It asks the game which tiles can carry a wall or a gate, and
// then finds the fewest that part the road from everything that shall be behind them.

import { expect } from 'bun:test';
import { BUILDINGS } from '../../src/data/buildings';
import { NO_WAY, OPEN_GROUND, WALL_GROUND } from '../../src/data/war/walls';
import { MONTH } from '../../src/data/year';
import { pieceAt } from '../../src/sim/beautyLayout';
import { canClear } from '../../src/sim/clearing';
import { crossingAt } from '../../src/sim/crossingLine';
import { inside, tileAt, tilesOf, xyOf } from '../../src/sim/ground';
import { loadTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import { isGrown } from '../../src/sim/trees';
import type { Bld } from '../../src/sim/types';
import { warOf } from '../../src/sim/war/book';
import {
  buildWalls,
  fromRoadSide,
  holdsAt,
  nearRoadSide,
  planWall,
  sideOfRoad,
  type WallPlan,
  wallsOf,
} from '../../src/sim/war/walls';

const MUCH = 1e6;
/** Clears the trees on the line, as a player does, and gives the wall that stands there then. Undefined if no wall can do it. */
export function planRing(
  t: Town,
  behind: Bld[],
  room = 1,
  kind: 'wall' | 'fence' = 'wall',
): WallPlan | undefined {
  for (let round = 0; round < 6; round++) {
    const line = findRing(t, behind, room);
    if (!line) return undefined;
    const beside = line.flatMap((tile) => (t.state.roads[tile] ? (gateSides(t, tile) ?? []) : [tile]));
    let isNew = false;
    for (const tile of beside) {
      if (!planWall(t, [tile]).why) continue;
      // Where a shop goes, the line may have a hole.
      if (t.bld(t.buildingAt[tile])) isNew = true;
      t.remove(tile);
    }
    if (!isNew) return planWall(t, line, kind);
  }
  return undefined;
}
/** The homes that a wall can hold. Who lives right at the road stays outside. */
export const homesToHold = (t: Town, others = 0) =>
  t.state.blds.filter(
    (b) =>
      b.kind === 'plot' &&
      b.live &&
      Math.min(fromRoadSide(t, tileAt(t, b.x, b.y)), fromRoadSide(t, tileAt(t, b.x + 1, b.y + 1))) >=
        OPEN_GROUND + 3 + others,
  );
/** In a town for tests the houses stand right at the road. The homes nearest to it go, and the shops move along the street, so that a gate
 * has room. */
export function leaveTheRoad(t: Town) {
  let x = 24;
  for (const b of [...t.state.blds]) {
    if (fromRoadSide(t, tileAt(t, b.x, b.y)) >= 2 * OPEN_GROUND) continue;
    if (b.kind === 'plot') t.remove(tileAt(t, b.x, b.y));
    else if (b.y === 25) {
      b.x = x;
      x += BUILDINGS[b.kind].size;
    }
  }
  t.rebuild(true);
  t.clearUndo();
}
/** Nothing stands here, or something that a player takes away for a wall: a tree, a bench, a shop. Never a home. */
function canClearFor(t: Town, tile: number): boolean {
  if (t.state.roads[tile] || nearRoadSide(t, tile)) return false;
  if (!planWall(t, [tile]).why) return true;
  if (isGrown(t, tile)) return canClear(t.map, tile);
  const b = t.bld(t.buildingAt[tile]);
  if (b) return b.kind !== 'plot' && BUILDINGS[b.kind].cost <= 250 && !t.isFixed(b);
  return !!pieceAt(t, tile) && WALL_GROUND.includes(t.map.terrain[tile]);
}
/** The two tiles beside a street that a gate would take. */
function gateSides(t: Town, tile: number): number[] | undefined {
  const { size, height, gate } = t.map;
  if (tile === gate || nearRoadSide(t, tile) || crossingAt(t, tile)) return undefined;
  const ways = [1, size].map((step) => [tile - step, tile + step]);
  return ways.find((sides) => sides.every((side) => canClearFor(t, side) && height[side] === height[tile]));
}
function findRing(t: Town, behind: Bld[], room: number): number[] | undefined {
  const { size, terrain, height } = t.map;
  const count = size * size;
  const safe = new Set<number>();
  for (const b of behind)
    for (const tile of tilesOf(t, b)) {
      const [x, y] = xyOf(t, tile);
      for (let j = -room; j <= room; j++)
        for (let i = -room; i <= room; i++) if (inside(t, x + i, y + j)) safe.add(tileAt(t, x + i, y + j));
    }
  // Each tile is a door from its first point to its second one, and the wall shuts doors.
  const [source, sink] = [2 * count, 2 * count + 1];
  const to: number[] = [];
  const left: number[] = [];
  const edges: number[][] = Array.from({ length: 2 * count + 2 }, () => []);
  const link = (a: number, b: number, much: number) => {
    edges[a].push(to.length);
    to.push(b);
    left.push(much);
    edges[b].push(to.length);
    to.push(a);
    left.push(0);
  };
  const costOf = (tile: number) => {
    if (!t.state.roads[tile]) return canClearFor(t, tile) ? 1 : MUCH;
    const sides = gateSides(t, tile);
    return sides ? 4 + 12 * sides.filter((side) => t.buildingAt[side] > 0).length : MUCH;
  };
  const isWay = (tile: number) =>
    (safe.has(tile) || !t.bld(t.buildingAt[tile])) &&
    (!NO_WAY.includes(terrain[tile]) || !!t.state.roads[tile]);
  for (let tile = 0; tile < count; tile++) {
    if (!isWay(tile)) continue;
    if (holdsAt(t, tile)) continue;
    link(2 * tile, 2 * tile + 1, safe.has(tile) ? MUCH : costOf(tile));
    if (safe.has(tile)) link(2 * tile + 1, sink, MUCH);
    const [x, y] = xyOf(t, tile);
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        if ((!i && !j) || !inside(t, x + i, y + j)) continue;
        const next = tileAt(t, x + i, y + j);
        if (isWay(next) && Math.abs(height[next] - height[tile]) <= 1) link(2 * tile + 1, 2 * next, MUCH);
      }
  }
  for (const tile of sideOfRoad(t)) link(source, 2 * tile, MUCH);
  let sum = 0;
  let from = new Int32Array(edges.length);
  for (;;) {
    from = new Int32Array(edges.length).fill(-1);
    from[source] = -2;
    const list = [source];
    for (const at of list) {
      if (from[sink] !== -1) break;
      for (const e of edges[at])
        if (left[e] > 0 && from[to[e]] === -1) {
          from[to[e]] = e;
          list.push(to[e]);
        }
    }
    if (from[sink] === -1) break;
    let much = MUCH;
    for (let at = sink; at !== source; at = to[from[at] ^ 1]) much = Math.min(much, left[from[at]]);
    for (let at = sink; at !== source; at = to[from[at] ^ 1]) {
      left[from[at]] -= much;
      left[from[at] ^ 1] += much;
    }
    sum += much;
    if (sum >= MUCH) return undefined;
  }
  const cut: number[] = [];
  for (let tile = 0; tile < count; tile++)
    if (isWay(tile) && !holdsAt(t, tile) && from[2 * tile] !== -1 && from[2 * tile + 1] === -1)
      cut.push(tile);
  return inLines(t, cut);
}
/** One after the other, so that a stretch is a line. */
function inLines(t: Town, tiles: number[]): number[] {
  const rest = new Set(tiles);
  const all: number[] = [];
  while (rest.size) {
    let [at] = rest;
    while (at !== undefined) {
      rest.delete(at);
      all.push(at);
      const [x, y] = xyOf(t, at);
      at = [...rest].find((one) => Math.abs(xyOf(t, one)[0] - x) + Math.abs(xyOf(t, one)[1] - y) === 1)!;
    }
  }
  return all;
}
/** Homes and stores. */
export const toHold = (t: Town) => [
  ...homesToHold(t),
  ...t.state.blds.filter(({ kind }) => kind === 'granary' || kind === 'store'),
];

export const read = (text: string): Town => {
  const { town } = loadTown(text);
  if (!town) throw new Error('This town does not open');
  return town;
};
/** A ring round what they want, ready at once. */
export function close(t: Town) {
  t.state.money = 20_000;
  leaveTheRoad(t);
  const plan = planRing(t, toHold(t), 0)!;
  expect(plan.why).toBe('');
  expect(buildWalls(t, plan)).toBe('');
  for (const w of wallsOf(t)) w.ticksLeft = 0;
  warOf(t)!.walls = [...wallsOf(t)];
  t.rebuild(true);
  return plan;
}
export const until = (t: Town, is: () => boolean) => {
  for (let i = 0; i < 5 * MONTH && !is(); i++) t.step();
  expect(is()).toBe(true);
};
