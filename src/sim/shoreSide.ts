// Buildings that stand with one side to the water and need room there: which side that is, and which tiles lie before it. The rules and
// the picture ask here, so that a pier, a hull and a wading man are where the rules think they are.

import { BUILDINGS } from '../data/buildings';
import { IN_WATER } from '../data/shore';
import { BUILDABLE, DEEP, TERRAIN } from '../data/terrain';
import { inside, tileAt, tilesIn } from './ground';
import type { Town } from './town';
import type { Kind } from './types';

type Spot = { kind: Kind; x: number; y: number };
/** Side 0 looks to +y on the map, 1 to -x, 2 to -y and 3 to +x: the same numbers as SIDES in view/camera.ts. */
const TURNS: ((x: number, y: number) => [x: number, y: number])[] = [
  (x, y) => [x, -y],
  (x, y) => [y, x],
  (x, y) => [-x, y],
  (x, y) => [-y, -x],
];
/** A point beside a building, as the models of art/ count it: tiles from the middle, with the front at -y. Where is it on the map? */
export function onMapOf({ kind, x, y }: Spot, side: number, [atX, atY]: readonly [number, number]) {
  const half = BUILDINGS[kind].size / 2;
  const [dx, dy] = TURNS[side](atX, atY);
  return [x + half + dx, y + half + dy] as const;
}
function tileOf(t: Town, b: Spot, side: number, at: readonly [number, number]): number | undefined {
  const [x, y] = onMapOf(b, side, at).map(Math.floor);
  return inside(t, x, y) ? tileAt(t, x, y) : undefined;
}

type Point = readonly [number, number];
/** All tiles of one of these lists must be deep water. The first one that fits says where the ships lie. */
const PIER: Point[] = [-2.5, -3.5, -4.5].flatMap((y): Point[] => [
  [-0.5, y],
  [0.5, y],
]);
const berth = (x: number): Point[] => [-2.5, -3.5, -4.5].map((y): Point => [x, y]);
const NEEDS: Partial<Record<Kind, Point[][]>> = {
  // Below the stocks: a hull goes down there, and floats.
  slip: [
    [
      [0.5, -2.5],
      [1.5, -2.5],
      [0.5, -3.5],
      [1.5, -3.5],
    ],
  ],
  // The pier, and beside it the water for a ship.
  port: [
    [...PIER, ...berth(1.5)],
    [...PIER, ...berth(-1.5)],
  ],
};
export const needsShore = (kind: Kind) => kind in NEEDS;
const isDeep = (t: Town, tile: number | undefined) =>
  tile !== undefined && DEEP.includes(t.map.terrain[tile]);

interface Fit {
  side: number;
  /** Which of the lists in NEEDS. */
  way: number;
}
const known = new WeakMap<Uint8Array, Map<string, Fit | null>>();
/** A pier can close the way of the very ships that it is for. So its berth must lie on the side of the open water. */
function leadsOut(t: Town, b: Spot, side: number, way: number): boolean {
  if (b.kind !== 'port') return true;
  const { size, terrain, height } = t.map;
  const piles = new Set(PIER.map((at) => tileOf(t, b, side, at)));
  const start = tileOf(t, b, side, [way ? -1.5 : 1.5, -3.5])!;
  const seen = new Set([start]);
  // The set grows while we look.
  for (const tile of seen) {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    if (!x || !y || x === size - 1 || y === size - 1) return true;
    for (const next of [tile - 1, tile + 1, tile - size, tile + size])
      if (DEEP.includes(terrain[next]) && !piles.has(next) && height[next] === height[tile]) seen.add(next);
  }
  return false;
}
function fitOf(t: Town, b: Spot): Fit | null {
  const { terrain } = t.map;
  const fits = known.get(terrain) ?? new Map<string, Fit | null>();
  known.set(terrain, fits);
  const key = `${b.kind} ${b.x} ${b.y}`;
  let fit = fits.get(key);
  if (fit === undefined) {
    fit = null;
    for (const [way, points] of (NEEDS[b.kind] ?? []).entries())
      for (let side = 0; side < TURNS.length && !fit; side++)
        if (points.every((at) => isDeep(t, tileOf(t, b, side, at))) && leadsOut(t, b, side, way))
          fit = { side, way };
    fits.set(key, fit);
  }
  return fit;
}
/** The side with the water that this building needs. Undefined if there is none. */
export const shoreSide = (t: Town, b: Spot): number | undefined => fitOf(t, b)?.side;
/** The tile where a ship lies at the pier of a port, and which side of the pier that is in the model: 1 or -1. */
export function berthOf(t: Town, b: Spot): { tile: number; side: 1 | -1 } | undefined {
  const fit = fitOf(t, b);
  if (!fit || b.kind !== 'port') return undefined;
  const side = fit.way ? -1 : 1;
  return { tile: tileOf(t, b, fit.side, [1.5 * side, -3.5])!, side };
}
/** The tiles of water that this building closes for boats: the piles of its pier. */
export function pilesOf(t: Town, b: Spot): number[] {
  const side = shoreSide(t, b);
  if (side === undefined || b.kind !== 'port') return [];
  return PIER.map((at) => tileOf(t, b, side, at)!);
}
export interface WeirLine {
  /** All tiles of water from bank to bank, two deep. */
  tiles: number[];
  width: number;
  /** The river runs along x on the map, and not along y. */
  alongX: boolean;
  /** The first tile of the line, counted across the river. */
  from: number;
}
const lines = new WeakMap<Uint8Array, Map<number, WeirLine | null>>();
/** The stretch of river that a weir here closes: across its narrow side. Undefined on a lake, at sea, or in the open. */
export function weirLine(t: Town, x: number, y: number): WeirLine | undefined {
  const { terrain, height, size } = t.map;
  const all = lines.get(terrain) ?? new Map<number, WeirLine | null>();
  lines.set(terrain, all);
  const key = y * size + x;
  let line = all.get(key);
  if (line === undefined) {
    const found = [false, true].flatMap((alongX) => lineAt(alongX) ?? []);
    line = found.sort((a, b) => a.width - b.width)[0] ?? null;
    all.set(key, line);
  }
  return line ?? undefined;

  /** "across" counts over the river, "along" is one of its two rows. */
  function lineAt(alongX: boolean): WeirLine | undefined {
    const at = (across: number, along: number) => {
      const [tx, ty] = alongX ? [x + along, across] : [across, y + along];
      return inside(t, tx, ty) ? tileAt(t, tx, ty) : undefined;
    };
    const isRiver = (across: number) =>
      [0, 1].every((along) => {
        const tile = at(across, along);
        return tile !== undefined && terrain[tile] === TERRAIN.water && height[tile] === height[key];
      });
    let [from, to] = alongX ? [y, y + 1] : [x, x + 1];
    if (!isRiver(from) || !isRiver(to)) return undefined;
    while (isRiver(from - 1)) from--;
    while (isRiver(to + 1)) to++;
    const isOpen = [from - 1, to + 1].some((across) =>
      [0, 1].some((along) => {
        const tile = at(across, along);
        return tile === undefined || DEEP.includes(terrain[tile]);
      }),
    );
    if (isOpen) return undefined;
    const tiles: number[] = [];
    for (let across = from; across <= to; across++)
      for (const along of [0, 1]) tiles.push(at(across, along)!);
    return { tiles, width: to - from + 1, alongX, from };
  }
}
/** What a building in the water, or the pier of a port, closes for boats. */
export const closesWater = (t: Town, b: Spot): number[] =>
  b.kind === 'weir'
    ? (weirLine(t, b.x, b.y)?.tiles ?? [])
    : b.kind === 'oysterbed'
      ? tilesIn(t, b.x, b.y, BUILDINGS.oysterbed.size)
      : pilesOf(t, b);
const CLOSES: Kind[] = ['port', ...IN_WATER];
const NOTHING: ReadonlySet<number> = new Set();
const closed = new WeakMap<Town, { key: string; tiles: ReadonlySet<number> }>();
/** All tiles of deep water on which something stands. No boat goes there, and no bridge. The same set as long as nothing changes. */
export function closedWater(t: Town): ReadonlySet<number> {
  const list = t.listOf('in the water', CLOSES);
  if (!list.length) return NOTHING;
  const key = list.map(({ kind, x, y }) => `${kind} ${x} ${y}`).join();
  let known = closed.get(t);
  if (known?.key !== key) {
    known = { key, tiles: new Set(list.flatMap((b) => closesWater(t, b))) };
    closed.set(t, known);
  }
  return known.tiles;
}
/** The tile before the building where a hull floats at first. */
export function launchTile(t: Town, b: Spot): number | undefined {
  const side = shoreSide(t, b);
  return side === undefined ? undefined : tileOf(t, b, side, [0.5, -2.5]);
}

/** Every place on this map where such a building has the water that it needs. What stands there today is another question. */
export function shoreSpots(t: Town, kind: Kind): [x: number, y: number][] {
  const last = t.map.size - BUILDINGS[kind].size;
  const spots: [number, number][] = [];
  for (let y = 0; y <= last; y++)
    for (let x = 0; x <= last; x++) {
      if (!BUILDABLE.includes(t.map.terrain[tileAt(t, x, y)])) continue;
      if (shoreSide(t, { kind, x, y }) !== undefined) spots.push([x, y]);
    }
  return spots;
}
