// The way of a barge, from a quay to the edge of the map.

import { SAILS, type Sail } from '../data/hulls';
import { xyOf } from './ground';
import { berthOf, isFromBefore } from './shoreSide';
import type { Town } from './town';
import type { Bld } from './types';
import { isClearAt, roomAt } from './waters';
import { canSail, waterKey, watersAt, wayAlong, waysOverWater } from './ways';

/** A quay keeps its way until the set of crossings changes. */
const known = new WeakMap<ReturnType<typeof waterKey>, Map<string, number[] | null>>();

/** A quay or a port, or a place for one. */
type Site = Pick<Bld, 'id' | 'x' | 'y' | 'roomy'> & { kind?: Bld['kind'] };
/** Tiles of water from the quay to the edge, both ends included. Null if no barge can come. With a mast a ship passes under no timber
 * bridge, and the large ones need room: see SAILS. */
export function wayToEdge(t: Town, quay: Site, sail?: Sail): number[] | null {
  const ways = known.get(waterKey(t)) ?? new Map<string, number[] | null>();
  known.set(waterKey(t), ways);
  const at = quay.y * t.map.size + quay.x;
  // A ship at the pier of a port begins on another tile than a barge at a quay in the same corner.
  const key = `${at} ${sail} ${quay.kind === 'port'}`;
  let way = ways.get(key);
  if (way === undefined) {
    way = findEdge(t, quay, undefined, sail);
    ways.set(key, way);
  }
  return way;
}
/** The same with more water closed, for what is not built yet. */
export function findEdge(t: Town, { id, x, y, kind }: Site, blocked?: ReadonlySet<number>, sail?: Sail) {
  const berth = kind === 'port' ? berthOf(t, { kind, x, y })?.tile : undefined;
  const start =
    kind === 'port' ? (berth === undefined ? [] : [berth]) : watersAt(t, { id, kind: 'quay', x, y });
  return wayFrom(t, start, sail, blocked, kind === 'port' ? [] : start);
}
/** From the nearest of these tiles to the edge of the map. */
export function wayFrom(
  t: Town,
  start: number[],
  sail?: Sail,
  blocked?: ReadonlySet<number>,
  banks: number[] = [],
): number[] | null {
  const last = t.map.size - 1;
  const fits = sail && roomFor(t, banks, sail);
  const reached = waysOverWater(t, start, undefined, blocked, !!sail, fits);
  // The nearest tiles stand first.
  for (const tile of reached.keys())
    if (xyOf(t, tile).some((n) => n === 0 || n === last)) return wayAlong(reached, tile);
  return null;
}

/** She leaves a quay at a bank slowly, with ropes, and comes to it so: for these steps she may lie close to the land. At a port the water is
 * wide enough from the pier on. */
const LEAVES = 3;
/** Has this vessel room on a tile, if she comes from one of these banks? */
function roomFor(t: Town, banks: number[], sail: Sail) {
  const { room, clear } = SAILS[sail];
  if (room <= 1) return undefined;
  const from = banks.map((tile) => xyOf(t, tile));
  return (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return (
      from.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < LEAVES) ||
      (roomAt(t.map, tile) >= room && isClearAt(t.map, tile, clear))
    );
  };
}
/** All water that she reaches from here, if she may lie close to the land at these banks. */
export const reachOf = (t: Town, start: number, sail: Sail, banks: number[]) =>
  waysOverWater(t, [start], undefined, undefined, true, roomFor(t, banks, sail));
/** Can she sail this whole way, to this quay or from it? On a river where an older town has its port she cannot, and the picture shows a
 * barge. */
export function hasRoomOn(t: Town, path: number[], sail: Sail, quay: Site): boolean {
  const banks = quay.kind === 'port' ? [] : watersAt(t, { ...quay, kind: 'quay' });
  const fits = roomFor(t, banks, sail);
  return path.every((tile) => canSail(t, tile, true) && (!fits || fits(tile)));
}
/** The way of a vessel with a sail. Where she has no room it is the way that everything with a mast takes, and a quay or a port from before
 * plan 38 keeps that one: another way would take other days. */
export const wayUnderSail = (t: Town, quay: Site, sail: Sail) =>
  (t.rules.coast && !isFromBefore(t, quay) ? wayToEdge(t, quay, sail) : null) ?? wayToEdge(t, quay, 'mast');

/** Only quays and ports that lose their last way to the edge. A longer way still keeps the trade open. With a sail those that lose it for
 * ships with a sail. */
export function quaysCutOff(t: Town, water: number[], sail?: Sail) {
  const blocked = new Set(water);
  return t.listOf('quays and ports', ['port', 'quay']).filter((quay) => {
    const way = wayToEdge(t, quay, sail);
    return way?.some((tile) => blocked.has(tile)) && !findEdge(t, quay, blocked, sail);
  });
}
