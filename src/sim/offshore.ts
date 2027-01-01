// What lies out in the water before a port: the breakwater, and the place where a ship that is too deep for the pier drops her anchor.

import { SHIP_WATER } from '../data/shore';
import { inside, neighbours, tileAt, xyOf } from './ground';
import { hasWaves, onMapOf, pilesOf, shoreSide } from './shoreSide';
import type { Town } from './town';
import type { Bld } from './types';
import { wayFrom, wayToEdge } from './water';
import { isClearAt, roomAt, waterAt } from './waters';
import { waysOverWater } from './ways';

type Point = [x: number, y: number];
/** One that stands there, or a place for one. */
type Port = Pick<Bld, 'kind' | 'x' | 'y'> & { id?: number; roomy?: true };

// ---------- the breakwater ----------
/** One piece is two tiles by two. They lie in a row from the land outwards, so many at the most. */
const MOST_PIECES = 5;
/** Where the last piece lies, counted from the middle of the port with the sea at -y, and how far the row is to the side of the pier. */
const HEADS = [-6, -7, -5];
const BESIDE = [4, 5, 6, 7];
/** In less water than this there are no waves to break, and a wall would fill it. */
const WALL_ROOM = 6;
/** So far to each side he looks for the open water. */
const LOOKS = 12;

/** The pieces of the breakwater in the order from the head to the land, as points beside the port. Empty if no row reaches the land. */
export function breakwaterOf(t: Town, b: Port): Point[] {
  const side = shoreSide(t, b);
  if (side === undefined || !hasWaves(t, b)) return [];
  // A hull is wider than the line on which she sails.
  const sailed = new Set(
    [...(wayToEdge(t, { id: 0, ...b }) ?? []), ...(wayToEdge(t, { id: 0, ...b }, 'coaster') ?? [])].flatMap(
      (tile) => [tile, ...neighbours(t, tile)],
    ),
  );
  const at = (x: number, y: number) => {
    const [a, c] = onMapOf(b, side, [x, y]).map(Math.floor);
    return inside(t, a, c) ? tileAt(t, a, c) : undefined;
  };
  /** The four tiles below a piece. */
  const below = ([x, y]: Point) => [-0.5, 0.5].flatMap((dy) => [-0.5, 0.5].map((dx) => at(x + dx, y + dy)));
  const isWet = (tile: number | undefined) => tile !== undefined && !!waterAt(t.map, tile);
  const isOpen = (tile: number | undefined) =>
    tile !== undefined && isWet(tile) && roomAt(t.map, tile) >= WALL_ROOM && !sailed.has(tile);
  const openTo = (sign: number) => {
    let sum = 0;
    for (let y = -LOOKS; y < 0; y++)
      for (let x = 3; x < LOOKS; x++) {
        const tile = at(sign * (x + 0.5), y + 0.5);
        if (tile !== undefined && isWet(tile)) sum += roomAt(t.map, tile);
      }
    return sum;
  };
  // The waves come from where most of the water is.
  const sides = openTo(1) >= openTo(-1) ? [1, -1] : [-1, 1];
  for (const sign of sides)
    for (const far of BESIDE)
      for (const head of HEADS) {
        const pieces: Point[] = [];
        for (let y = head; pieces.length < MOST_PIECES; y += 2) {
          const piece: Point = [sign * far, y];
          const tiles = below(piece);
          const joins = !tiles.every(isWet);
          // The one that lies against the land may cover some of the beach.
          if (joins ? tiles.some((tile) => tile === undefined || sailed.has(tile)) : !tiles.every(isOpen))
            break;
          pieces.push(piece);
          if (joins || below([piece[0], y + 1]).some((tile) => !isWet(tile))) {
            if (pieces.length > 1) return pieces;
            break;
          }
        }
      }
  return [];
}

// ---------- the anchor ----------
/** So much room she wants around her, and so many tiles between her and everything that is built. */
const ANCHOR = { room: 6, clear: 2, off: 3 };
/** The way of a ship that lies at anchor before this port, from there to the edge of the map. Undefined if there is no such water, or if the
 * port stands at a river. */
export function wayFromAnchor(t: Town, port: Port): number[] | undefined {
  const berth = wayToEdge(t, { id: 0, ...port })?.[0];
  const side = shoreSide(t, port);
  if (berth === undefined || side === undefined || !SHIP_WATER.includes(waterAt(t.map, berth)!))
    return undefined;
  const wall = breakwaterOf(t, port).flatMap(([x, y]) =>
    [-0.5, 0.5].flatMap((dy) =>
      [-0.5, 0.5].map((dx): Point => {
        const [a, c] = onMapOf(port, side, [x + dx, y + dy]);
        return [Math.floor(a), Math.floor(c)];
      }),
    ),
  );
  const built = [...pilesOf(t, port).map((tile) => xyOf(t, tile)), ...wall];
  // The nearest tiles stand first.
  for (const tile of waysOverWater(t, [berth], undefined, undefined, true).keys()) {
    if (roomAt(t.map, tile) < ANCHOR.room || !isClearAt(t.map, tile, ANCHOR.clear)) continue;
    const [x, y] = xyOf(t, tile);
    if (built.some(([a, c]) => Math.max(Math.abs(a - x), Math.abs(c - y)) < ANCHOR.off)) continue;
    const way = wayFrom(t, [tile], 'grainship');
    if (way) return way;
  }
  return undefined;
}
