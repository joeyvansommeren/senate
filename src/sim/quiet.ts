// Carts that pass the doors of homes: whose they are, and what makes the street quiet. A cart always takes the shortest
// way. So a new street that is shorter helps, or a store nearer to where the goods come from.

import { BEST_QUALITY } from '../data/homes';
import { STREET_COST } from '../data/rules';
import { PAVING } from '../data/stone';
import { streetStep } from './crossingLine';
import { hasFields, isField } from './fieldLand';
import { canPave, neighbours, stepCost, tilesOf, xyOf } from './ground';
import { missingNeeds } from './homes';
import { spotFor } from './spots';
import { Town } from './town';
import type { Bld, Kind, Need, State } from './types';

const COMFORTABLE = BEST_QUALITY;
/** The shop brings these by itself, as soon as nothing else is missing. */
const COMES_BY_ITSELF: Need[] = ['cloth'];
/** Decent homes that lack only a quiet street to become Comfortable. */
export const missOnlyQuiet = (t: Town): Bld[] =>
  t.state.blds.filter((home) => {
    if (home.kind !== 'plot' || !home.live || home.q !== COMFORTABLE - 1) return false;
    const missing = missingNeeds(t, home, COMFORTABLE).filter((need) => !COMES_BY_ITSELF.includes(need));
    return missing.length === 1 && missing[0] === 'quiet';
  });

/** The homes with people whose doors lie on this way. */
function homesPassed(t: Town, way: number[]): number[] {
  const homes = new Set(
    way.flatMap((tile) => (t.state.roads[tile] === PAVING.level ? [] : (t.homesAt.get(tile) ?? []))),
  );
  return [...homes].filter((id) => t.bld(id)!.live);
}
export interface Sender {
  id: number;
  homes: number[];
}
/** Buildings whose carts pass homes, the worst one first. */
export function sendersPast(t: Town): Sender[] {
  return [...t.carts]
    .map(([id, way]) => ({ id, homes: homesPassed(t, way) }))
    .filter(({ homes }) => homes.length > 0)
    .sort((a, b) => b.homes.length - a.homes.length || a.id - b.id);
}
/** Each home counts once for each building whose carts pass it. */
const countPassed = (t: Town) => sendersPast(t).reduce((sum, { homes }) => sum + homes.length, 0);

/** What helps, and how many homes this cart passes afterwards. */
export type Remedy =
  | { what: 'street'; tiles: number[]; coins: number; left: number }
  | { what: 'keeper'; kind: Kind; tile: number; left: number };

const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state) as State);
/** Tries it on a copy of the town. "change" gives the buildings that are new, or null if it does not work. A new store
 * sends carts to the gate itself, so they count too: else the player would pay for it and hear no difference. Undefined
 * if it does not help. */
function tryOut(t: Town, id: number, change: (copy: Town) => Bld[] | null): number | undefined {
  const copy = copyOf(t);
  copy.state.money = Math.max(copy.state.money, 10000);
  const added = change(copy);
  if (!added || countPassed(copy) >= countPassed(t)) return undefined;
  const passedBy = (town: Town, ids: number[]) =>
    new Set(ids.flatMap((one) => homesPassed(town, town.carts.get(one) ?? []))).size;
  const left = passedBy(copy, [id, ...added.map((b) => b.id)]);
  return left < passedBy(t, [id]) ? left : undefined;
}

/** Looks for the best answer. It takes some milliseconds, so ask for one building at a time. */
export function remedyFor(t: Town, id: number): Remedy | undefined {
  const b = t.bld(id);
  const way = t.carts.get(id);
  if (!b || !way || !homesPassed(t, way).length) return undefined;
  const tiles = shorterWay(t, b, way)?.filter((tile) => !t.state.roads[tile]);
  if (tiles?.length) {
    const left = tryOut(t, id, (copy) => (copy.pave(tiles) ? [] : null));
    if (left !== undefined) return { what: 'street', tiles, coins: tiles.length * STREET_COST, left };
  }
  // The other end of the way is a granary or a store. Another one nearer to this building shortens it.
  const kind = keeperAt(t, way, b)?.kind;
  const spot = kind && spotFor(t, kind, way[0]);
  if (!kind || !spot || spot.street) return undefined;
  const [x, y] = xyOf(t, spot.tile);
  const left = tryOut(t, id, (copy) => {
    const keeper = copy.place(kind, x, y);
    if (!keeper) return null;
    keeper.site = 0;
    copy.rebuild();
    return [keeper];
  });
  return left === undefined ? undefined : { what: 'keeper', kind, tile: spot.tile, left };
}
/** Never charge for a different street from the one the player saw, or for half a street. */
export function buildQuietStreet(t: Town, id: number, shown: number[]) {
  const now = remedyFor(t, id);
  if (
    now?.what !== 'street' ||
    now.tiles.join() !== shown.join() ||
    t.state.money - now.coins < t.creditLimit
  )
    return false;
  return t.pave(now.tiles);
}
const KEEPERS: Kind[] = ['granary', 'store'];
function keeperAt(t: Town, way: number[], from: Bld): Bld | undefined {
  const beside = neighbours(t, way[way.length - 1]).map((tile) => t.bld(t.buildingAt[tile]));
  return beside.find((b) => b && b.id !== from.id && KEEPERS.includes(b.kind));
}

/** A way for the carts of this building that passes no home and costs fewer steps than now. New streets may be a part of
 * it. Null if there is none. It crosses a field only if there is no other: the player sees which crops give way. */
const shorterWay = (t: Town, b: Bld, now: number[]) =>
  wayPast(t, b, now, (tile) => isField(t, tile)) ?? (hasFields(t) ? wayPast(t, b, now, () => false) : null);
function wayPast(t: Town, b: Bld, now: number[], isClosed: (tile: number) => boolean): number[] | null {
  const { height } = t.map;
  /** A new street tile beside a home would only be another door with carts. */
  const isBesideHome = (tile: number) =>
    neighbours(t, tile).some((next) => t.bld(t.buildingAt[next])?.kind === 'plot');
  const isOpen = (tile: number) =>
    t.state.roads[tile] ? !t.homesAt.has(tile) : canPave(t, tile) && !isClosed(tile) && !isBesideHome(tile);
  /** Tiles beside a building where it could have a door. */
  const sidesOf = (one: Bld) => {
    const own = tilesOf(t, one);
    return own
      .flatMap((tile) => neighbours(t, tile))
      .filter((tile) => !own.includes(tile) && isOpen(tile) && Math.abs(height[tile] - height[own[0]]) <= 1);
  };
  const last = now[now.length - 1];
  const keeper = keeperAt(t, now, b);
  const ends = new Set([...(keeper ? sidesOf(keeper) : []), ...(isOpen(last) ? [last] : [])]);
  const most = now.slice(1).reduce((sum, tile, i) => sum + stepCost(t, now[i], tile), 0);
  const steps = new Map<number, number>();
  const before = new Map<number, number>();
  /** Tiles by the steps to them. */
  const rounds: number[][] = [[]];
  for (const tile of sidesOf(b)) {
    if (steps.has(tile)) continue;
    steps.set(tile, 0);
    rounds[0].push(tile);
  }
  for (let here = 0; here < most; here++)
    for (const tile of rounds[here] ?? []) {
      if (steps.get(tile) !== here) continue;
      if (ends.has(tile)) return wayBack(before, tile);
      for (const next of neighbours(t, tile)) {
        if (!isOpen(next) || !streetStep(t, tile, next)) continue;
        const there = here + stepCost(t, tile, next);
        if (there >= (steps.get(next) ?? most)) continue;
        steps.set(next, there);
        before.set(next, tile);
        rounds[there] ??= [];
        rounds[there].push(next);
      }
    }
  return null;
}
function wayBack(before: Map<number, number>, end: number) {
  const way = [end];
  while (before.has(way[0])) way.unshift(before.get(way[0])!);
  return way;
}
