// How an animal spends its day: it stands, takes a few steps, stands again, and now and then goes on to the next tile.
// The place at any moment follows from the clock alone. All steps go along the sides of the tiles, because the pictures
// know four directions: so no foot slides.
import { neighbours, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { surfaceAt } from './height';
import { chance } from './life';

/** A round way over some tiles. Each tile lies near the next one, and the last one near the first. */
export interface Tour {
  tiles: number[];
  /** From each tile to the next one, both included. */
  ways: number[][];
}

/** All tiles within so many steps over open land, each with the tile before it. */
function around(t: Town, from: number | number[], most: number, isOpen: (tile: number) => boolean) {
  const { height } = t.map;
  let edge = typeof from === 'number' ? [from] : from;
  const before = new Map(edge.map((tile) => [tile, tile]));
  for (let step = 0; step < most && edge.length; step++) {
    const next: number[] = [];
    for (const tile of edge)
      for (const other of neighbours(t, tile)) {
        if (before.has(other) || !isOpen(other) || Math.abs(height[other] - height[tile]) > 1) continue;
        before.set(other, tile);
        next.push(other);
      }
    edge = next;
  }
  return before;
}
/** The open tiles near this one, or near one of these, the nearest first. */
export const openAround = (
  t: Town,
  from: number | number[],
  most: number,
  isOpen: (tile: number) => boolean,
) => [...around(t, from, most, isOpen).keys()];
function wayFrom(before: Map<number, number>, to: number) {
  const way = [to];
  for (let at = before.get(to)!; at !== way[way.length - 1]; at = before.get(at)!) way.push(at);
  return way.reverse();
}

/** A tour from the first of these tiles over all that can be reached. It goes out along the branches of a tree and comes
 * back, and each step ends before the next one begins. Land that lies too far for that stays empty. */
export function tourOver(t: Town, tiles: number[], isOpen: (tile: number) => boolean, gait: Gait): Tour {
  const hop = Math.max(1, Math.floor((SHORTEST * gait.rest) / gait.tile - 0.9));
  const [first] = tiles;
  const left = new Set(tiles.slice(1));
  const branches = new Map<number, { to: number; way: number[] }[]>([[first, []]]);
  const reach = new Map<number, Map<number, number>>();
  const join = (from: number) => reach.set(from, around(t, from, hop, isOpen));
  join(first);
  while (left.size) {
    let best: { from: number; to: number; way: number[] } | undefined;
    for (const [from, before] of reach)
      for (const to of left) {
        if (!before.has(to)) continue;
        const way = wayFrom(before, to);
        if (!best || way.length < best.way.length) best = { from, to, way };
        if (way.length === 2) break;
      }
    if (!best) break;
    left.delete(best.to);
    branches.get(best.from)!.push(best);
    branches.set(best.to, []);
    join(best.to);
  }
  const tour: Tour = { tiles: [], ways: [] };
  const visit = (tile: number) => {
    for (const { to, way } of branches.get(tile)!) {
      tour.tiles.push(tile);
      tour.ways.push(way);
      visit(to);
      tour.tiles.push(to);
      tour.ways.push([...way].reverse());
    }
  };
  visit(first);
  return tour.tiles.length ? tour : { tiles: [first], ways: [[first]] };
}

/** Each animal has its own time between two moves: from this part of the usual one up to so much over it. */
const SHORTEST = 0.75;
export interface Gait {
  /** Milliseconds for one tile. */
  tile: number;
  /** Milliseconds from one small move to the next one, more or less. */
  rest: number;
  /** After so many small moves it goes on to the next tile. */
  stays: number;
  /** Where on the tile it stands, from the middle, along x (0) and y (1). "n" counts its places. */
  lane: (seed: number, axis: 0 | 1, n: number) => number;
}
export interface Place {
  x: number;
  y: number;
  up: number;
  /** The direction in which it looks. */
  dx: number;
  dy: number;
  /** Tiles walked in this move. 0 = it stands. */
  way: number;
  /** It stands, and in a moment it goes that way: it already looks there. */
  next?: { dx: number; dy: number };
}
/** So many milliseconds before it goes, an animal turns its head. */
const LOOKS_FIRST = 160;

/** It stands beside the middle of its tile, and there the ground may already fall. */
export const onGround = (t: Town, x: number, y: number) => ({ x, y, up: surfaceAt(t, x, y) });
const wrap = (n: number, size: number) => ((n % size) + size) % size;

/** Where an animal is now. "first" is its place on the tour at the start. */
export function roam(t: Town, tour: Tour, gait: Gait, seed: number, first: number, clock: number): Place {
  const time = gait.rest * (SHORTEST + 0.5 * chance(seed, 1));
  const now = clock / time + chance(seed, 2) * gait.stays;
  const turn = Math.floor(now);
  const walked = ((now - turn) * time) / gait.tile;

  const placeOnTour = (n: number) => wrap(first + Math.floor(n / gait.stays), tour.tiles.length);
  // In each move only one of the two changes.
  const laneX = (n: number) => gait.lane(seed, 0, n >> 1);
  const laneY = (n: number) => gait.lane(seed, 1, (n + 1) >> 1);

  /** The corners of the way in this move, the way along tiles first. */
  const moveOf = (n: number) => {
    const from = placeOnTour(n - 1);
    const tiles = from === placeOnTour(n) ? [tour.tiles[from]] : tour.ways[from];
    const [x0, y0, x1, y1] = [laneX(n - 1), laneY(n - 1), laneX(n), laneY(n)];
    return { tiles, x0, y0, dx: x1 - x0, dy: y1 - y0 };
  };
  /** Where the next move begins to go, if that is soon. */
  const nextWay = () => {
    if ((turn + 1 - now) * time > LOOKS_FIRST) return undefined;
    const move = moveOf(turn + 1);
    if (move.tiles.length < 2) return move.dx || move.dy ? { dx: move.dx, dy: move.dy } : undefined;
    const [[ax, ay], [bx, by]] = [xyOf(t, move.tiles[0]), xyOf(t, move.tiles[1])];
    return { dx: bx - ax, dy: by - ay };
  };
  const { tiles, x0, y0, dx, dy } = moveOf(turn);
  const steps = tiles.length - 1;
  const aside = Math.abs(dx) + Math.abs(dy);

  if (walked < steps) {
    const at = Math.floor(walked);
    const part = walked - at;
    const [ax, ay] = xyOf(t, tiles[at]);
    const [bx, by] = xyOf(t, tiles[at + 1]);
    return {
      ...onGround(t, ax + 0.5 + x0 + (bx - ax) * part, ay + 0.5 + y0 + (by - ay) * part),
      dx: bx - ax,
      dy: by - ay,
      way: Math.max(0.001, walked),
    };
  }
  const last = tiles[steps];
  const [x, y] = xyOf(t, last);
  const part = aside ? Math.min(1, (walked - steps) / aside) : 1;
  const place = onGround(t, x + 0.5 + x0 + dx * part, y + 0.5 + y0 + dy * part);
  if (aside)
    return part < 1 ? { ...place, dx, dy, way: walked } : { ...place, dx, dy, way: 0, next: nextWay() };
  // It did not move at all, so it still looks where its last move went.
  for (let n = turn; n > turn - 6; n--) {
    const old = moveOf(n);
    if (old.dx || old.dy) return { ...place, dx: old.dx, dy: old.dy, way: 0, next: nextWay() };
    const [a, b] = old.tiles.slice(-2);
    if (b !== undefined) {
      const [ax, ay] = xyOf(t, a);
      const [bx, by] = xyOf(t, b);
      return { ...place, dx: bx - ax, dy: by - ay, way: 0, next: nextWay() };
    }
  }
  return { ...place, dx: 1, dy: 0, way: 0 };
}

/** The way to the place furthest from people, for an animal that leaves. */
export function wayOut(
  t: Town,
  from: number,
  most: number,
  isOpen: (tile: number) => boolean,
  far: ArrayLike<number>,
) {
  const before = around(t, from, most, isOpen);
  let best = from;
  for (const tile of before.keys()) if (far[tile] > far[best]) best = tile;
  return wayFrom(before, best);
}
/** So many tiles along a way. It keeps its own side of the tiles. */
export function along(t: Town, way: number[], walked: number, laneX: number, laneY: number): Place {
  const steps = way.length - 1;
  const at = Math.min(Math.floor(walked), Math.max(0, steps - 1));
  const part = steps ? Math.min(1, walked - at) : 0;
  const [ax, ay] = xyOf(t, way[at]);
  const [bx, by] = xyOf(t, way[Math.min(steps, at + 1)]);
  return {
    ...onGround(t, ax + 0.5 + laneX + (bx - ax) * part, ay + 0.5 + laneY + (by - ay) * part),
    dx: bx - ax,
    dy: by - ay,
    way: walked < steps ? Math.max(0.001, walked) : 0,
  };
}
