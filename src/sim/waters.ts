// What kind of water lies where, counted from the ground alone: how much room a ship has, and if she can leave. So each new map has it for
// free, and no list of places can go wrong. See docs/plan/38-the-coast-is-real.md.

import { SALT_STEPS, WATERS, type Water, WIDE_WATER } from '../data/shore';
import { DEEP, TERRAIN } from '../data/terrain';
import type { MapDef } from './types';

/** Nobody asks for more room than this, so more is not counted. */
const MOST_ROOM = 16;
/** From so much room on it is a large river, a lake or the sea, and from so much on it is a river. */
const WIDE = 6;
const RIVER = 3;

type Ground = Pick<MapDef, 'size' | 'terrain' | 'height'>;
interface Chart {
  /** For each tile the side of the largest square of deep and level water that holds it. 0 on land. */
  room: Uint8Array;
  kind: (Water | undefined)[];
}
const charts = new WeakMap<Uint8Array, Chart>();
function chartOf(map: Ground): Chart {
  let chart = charts.get(map.terrain);
  if (!chart) {
    chart = survey(map);
    charts.set(map.terrain, chart);
  }
  return chart;
}

function survey({ size, terrain, height }: Ground): Chart {
  const room = new Uint8Array(size * size);
  const isDeep = (tile: number) => DEEP.includes(terrain[tile]);
  /** The side of the largest square that ends in this tile, at its lower right corner. */
  const ends = new Uint8Array(size * size);
  for (let tile = 0; tile < terrain.length; tile++) {
    if (!isDeep(tile)) continue;
    const [x, y] = [tile % size, Math.floor(tile / size)];
    const before = x && y ? [tile - 1, tile - size, tile - size - 1] : [];
    const isLevel = before.length > 0 && before.every((one) => isDeep(one) && height[one] === height[tile]);
    const side = Math.min(MOST_ROOM, 1 + (isLevel ? Math.min(...before.map((one) => ends[one])) : 0));
    ends[tile] = side;
    for (let b = 0; b < side; b++)
      for (let a = 0; a < side; a++) {
        const one = tile - b * size - a;
        if (room[one] < side) room[one] = side;
      }
  }

  const flows = flowingIn({ size, terrain, height }, room);
  const kind: Chart['kind'] = new Array(size * size).fill(undefined);
  const seen = new Uint8Array(size * size);
  for (let first = 0; first < terrain.length; first++) {
    if (seen[first] || !isDeep(first)) continue;
    seen[first] = 1;
    const all = [first];
    let leaves = false;
    let isSalt = false;
    // The list grows while we walk over it.
    for (const tile of all) {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      if (!x || !y || x === size - 1 || y === size - 1) leaves = true;
      if (terrain[tile] === TERRAIN.sea) isSalt = true;
      for (const next of besideOf(size, tile))
        if (!seen[next] && isDeep(next) && height[next] === height[tile]) {
          seen[next] = 1;
          all.push(next);
        }
    }
    for (const tile of all)
      kind[tile] = !leaves
        ? 'closed'
        : terrain[tile] === TERRAIN.sea || (isSalt && room[tile] >= WIDE && !flows.has(tile))
          ? 'sea'
          : room[tile] >= WIDE
            ? flows.has(tile)
              ? 'wideRiver'
              : 'lake'
            : room[tile] >= RIVER
              ? 'river'
              : 'stream';
  }
  return { room, kind };
}

/** A river is so many times as long as it is wide. A lake is not, and it lies inside the land, or at one edge of the map only. */
const LONG = 4;
/** All tiles of large rivers: wide water that comes over one edge of the map and goes over another one, or into the sea. */
function flowingIn({ size, terrain, height }: Ground, room: Uint8Array): ReadonlySet<number> {
  const flows = new Set<number>();
  const seen = new Uint8Array(size * size);
  const isWide = (tile: number) => room[tile] >= WIDE;
  for (let first = 0; first < terrain.length; first++) {
    if (seen[first] || !isWide(first)) continue;
    seen[first] = 1;
    const all = [first];
    for (const tile of all)
      for (const next of besideOf(size, tile))
        if (!seen[next] && isWide(next) && height[next] === height[tile]) {
          seen[next] = 1;
          all.push(next);
        }
    const sea = all.filter((tile) => terrain[tile] === TERRAIN.sea);
    if (sea.length) {
      // So far from the salt water it is the river, and nearer its mouth.
      const near = new Map(sea.map((tile) => [tile, 0]));
      const inside = new Set(all);
      for (const [tile, steps] of near)
        for (const next of besideOf(size, tile))
          if (inside.has(next) && !near.has(next)) near.set(next, steps + 1);
      const fresh = all.filter((tile) => near.get(tile)! > SALT_STEPS);
      if (stretchesAtEdge(size, fresh)) for (const tile of fresh) flows.add(tile);
      continue;
    }
    const widest = Math.max(...all.map((tile) => room[tile]));
    if (stretchesAtEdge(size, all) > 1 && all.length >= LONG * widest ** 2)
      for (const tile of all) flows.add(tile);
  }
  return flows;
}
function besideOf(size: number, tile: number): number[] {
  const [x, y] = [tile % size, Math.floor(tile / size)];
  const beside: number[] = [];
  if (x) beside.push(tile - 1);
  if (x < size - 1) beside.push(tile + 1);
  if (y) beside.push(tile - size);
  if (y < size - 1) beside.push(tile + size);
  return beside;
}
/** In how many places this water meets the edge of the map. */
function stretchesAtEdge(size: number, tiles: number[]): number {
  const last = size - 1;
  const isAtEdge = (tile: number) => {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    return !x || !y || x === last || y === last;
  };
  const left = new Set(tiles.filter(isAtEdge));
  let stretches = 0;
  for (const first of left) {
    stretches++;
    const ring = [first];
    left.delete(first);
    for (const tile of ring) for (const next of besideOf(size, tile)) if (left.delete(next)) ring.push(next);
  }
  return stretches;
}

/** A ship that needs "room 4" has it here if this is 4 or more. */
export const roomAt = (map: Ground, tile: number) => chartOf(map).room[tile];
/** Is all water so many tiles around this one too? What lies beyond the edge of the map is water, for who sails there. */
export function isClearAt(map: Ground, tile: number, around: number): boolean {
  const { size, terrain, height } = map;
  const [x, y] = [tile % size, Math.floor(tile / size)];
  for (let b = Math.max(0, y - around); b <= Math.min(size - 1, y + around); b++)
    for (let a = Math.max(0, x - around); a <= Math.min(size - 1, x + around); a++) {
      const one = b * size + a;
      if (!DEEP.includes(terrain[one]) || height[one] !== height[tile]) return false;
    }
  return true;
}
/** Undefined on land. */
export const waterAt = (map: Ground, tile: number): Water | undefined => chartOf(map).kind[tile];
/** The best of these tiles: a small bay beside a lake is no stream. */
export function bestWater(map: Ground, tiles: number[]): Water | undefined {
  const { room, kind } = chartOf(map);
  let best: number | undefined;
  for (const tile of tiles) if (kind[tile] && (best === undefined || rank(tile) > rank(best))) best = tile;
  return best === undefined ? undefined : kind[best];
  function rank(tile: number) {
    return 10 * WATERS.indexOf(kind[tile]!) + room[tile];
  }
}
/** Tiles of each kind, for the tests and for who draws a new map. */
export function countWaters(map: Ground): Record<Water, number> {
  const counts = Object.fromEntries(WATERS.map((water) => [water, 0])) as Record<Water, number>;
  for (const water of chartOf(map).kind) if (water) counts[water]++;
  return counts;
}

const has = new WeakMap<Uint8Array, ReadonlySet<Water>>();
/** All kinds of water on this map. */
export function watersOn(map: Ground): ReadonlySet<Water> {
  let known = has.get(map.terrain);
  if (!known) {
    known = new Set(chartOf(map).kind.filter((one) => one !== undefined));
    has.set(map.terrain, known);
  }
  return known;
}
export const hasLake = (map: Ground) => watersOn(map).has('lake');
/** Without a lake, a sea or a large river the town gets a wharf at its river in place of a port. */
export const hasWideWater = (map: Ground) => WIDE_WATER.some((water) => watersOn(map).has(water));

const exits = new WeakMap<Uint8Array, Int32Array>();
/** From each tile of water the next one on its way to the edge of the map. At the edge the tile itself, and -1 where no way goes. */
function exitOf(map: Ground): Int32Array {
  let next = exits.get(map.terrain);
  if (!next) {
    const { size, terrain, height } = map;
    next = new Int32Array(terrain.length).fill(-1);
    const ring: number[] = [];
    for (let tile = 0; tile < terrain.length; tile++) {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      if ((x && y && x < size - 1 && y < size - 1) || !DEEP.includes(terrain[tile])) continue;
      next[tile] = tile;
      ring.push(tile);
    }
    // The list grows while we walk.
    for (const tile of ring)
      for (const one of besideOf(size, tile))
        if (next[one] < 0 && DEEP.includes(terrain[one]) && height[one] === height[tile]) {
          next[one] = tile;
          ring.push(one);
        }
    exits.set(map.terrain, next);
  }
  return next;
}
/** Does some water way lead from here to the edge of the map, round these tiles? */
export function canLeave(map: Ground, start: number, closed: ReadonlySet<number>): boolean {
  const next = exitOf(map);
  const { size, terrain, height } = map;
  const isFree = (from: number) => {
    for (let tile = from; ; tile = next[tile]) {
      if (closed.has(tile)) return false;
      if (next[tile] === tile) return true;
    }
  };
  if (next[start] < 0) return false;
  const seen = new Set([start]);
  // The known way is free from nearly every tile, so this ends at once. The set grows while we look.
  for (const tile of seen) {
    if (isFree(tile)) return true;
    for (const one of besideOf(size, tile))
      if (!closed.has(one) && DEEP.includes(terrain[one]) && height[one] === height[tile]) seen.add(one);
  }
  return false;
}
