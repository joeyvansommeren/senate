// Where the guide points: a place where this building can really stand and does its work, near something that the player
// knows. "Show me" never leads into the trees or the water.

import { BUILDINGS } from '../data/buildings';
import { FORESTER } from '../data/goods';
import { YIELDS } from '../data/land';
import { TERRAIN } from '../data/terrain';
import { ALTAR } from '../data/works';
import { isAlongArches } from './aqueduct';
import { cartReaches } from './cartReach';
import { streetStep } from './crossingLine';
import { coversPit } from './faesulae';
import { isField } from './fieldLand';
import {
  canPave,
  doorsAt,
  doorsOf,
  isBesideDoor,
  neighbours,
  placeProblem,
  stepsAround,
  tilesIn,
  treesNear,
  xyOf,
} from './ground';
import { landProblem, takesMeadow, yieldAt } from './land';
import { homesOn, planRounds } from './rounds';
import type { Town } from './town';
import type { Bld, Kind } from './types';

export interface Spot {
  /** The first tile of the building. */
  tile: number;
  /** New street tiles that must come first. */
  street: number;
  /** On that way they go through the ford. */
  overRiver?: boolean;
}

/** So many tiles from the place that he names, and so many places to compare. */
const FAR = 30;
const COUNT = 8;
/** Places so near to each other are the same. */
const APART = 3;
/** A new street tile and a tile of distance count as so large a part of a full harvest. */
const WORTH = { street: 0.01, far: 0.004 };

/** A new street may go from this tile to the next one. A player may draw it over a field, but nobody advises that. */
export const streetMayGo = (t: Town, tile: number, next: number) =>
  canPave(t, next) && !isField(t, next) && !isAlongArches(t, tile, next);
interface Paths {
  tiles: Map<number, number>;
  before: Map<number, number>;
}

/** Walk one ring of new paving at a time. Follow existing roads in the same ring. The guide usually needs
 * only the costs, so write the paths only for callers that ask for them. */
function survey(t: Town, paths?: Paths, stopAt = Infinity) {
  const { size, gate, terrain } = t.map;
  const costs = new Int32Array(size * size).fill(-1);
  const behind = new Set<number>();
  let now = new Int32Array(costs.length);
  let later = new Int32Array(costs.length);
  let length = 1;
  let beyond = 0;
  costs[gate] = 0;
  now[0] = gate;
  for (let count = 0; length; count++) {
    let waiting = 0;
    for (let i = 0; i < length; i++) {
      const tile = now[i];
      paths?.tiles.set(tile, count);
      if (count && ++beyond >= stopAt) return { costs, behind, beyond };
      const over = behind.has(tile);
      const x = tile % size;
      // North, east, south, west, exactly as in neighbours(). This order breaks ties.
      for (let side = 0; side < 4; side++) {
        if ((side === 1 && x === size - 1) || (side === 3 && !x)) continue;
        const next = side === 0 ? tile - size : side === 1 ? tile + 1 : side === 2 ? tile + size : tile - 1;
        if (next < 0 || next >= costs.length) continue;
        const cost = costs[next];
        if (cost >= 0 && (cost <= count || !over || behind.has(next))) continue;
        if (!streetStep(t, tile, next)) continue;
        // A second approach to a waiting tile may put it behind the ford. Its first way still wins.
        if (over || terrain[next] === TERRAIN.ford) behind.add(next);
        if (cost >= 0) continue;
        if (t.state.roads[next]) {
          costs[next] = count;
          now[length++] = next;
        } else if (streetMayGo(t, tile, next)) {
          costs[next] = count + 1;
          later[waiting++] = next;
        } else continue;
        paths?.before.set(next, tile);
      }
    }
    const empty = now;
    now = later;
    later = empty;
    length = waiting;
  }
  return { costs, behind, beyond };
}

/** New street tiles from the gate, the tile before each on that way and the tiles behind the ford. */
export function streetWays(t: Town) {
  const paths: Paths = { tiles: new Map(), before: new Map() };
  const { behind } = survey(t, paths);
  return { ...paths, behind };
}

/** When enough land is open there is no need to look beyond it. Otherwise return the streets of the gate in walk order. */
export function enclosedStreets(t: Town, limit: number) {
  const paths: Paths = { tiles: new Map(), before: new Map() };
  if (survey(t, paths, limit).beyond >= limit) return;
  const seen = new Set<number>();
  for (const [tile, count] of paths.tiles) if (!count) seen.add(tile);
  return seen;
}
/** The new tiles on the way from the streets of the gate to this one, the first one first. Of all shortest ways it is one
 * with few corners: nobody lays a street in stairs. */
export function newStreetTo(t: Town, ways: Paths, end: number): number[] {
  const tiles: number[] = [];
  let step = 0;
  for (let tile: number | undefined = end; tile !== undefined; ) {
    if (t.state.roads[tile] || tile === t.map.gate) {
      tile = ways.before.get(tile);
      continue;
    }
    tiles.push(tile);
    const count = ways.tiles.get(tile)!;
    const straight: number = tile + step;
    const goesOn =
      step &&
      neighbours(t, tile).includes(straight) &&
      ways.tiles.get(straight) === count - 1 &&
      streetStep(t, straight, tile) &&
      !isAlongArches(t, straight, tile);
    const next: number | undefined = goesOn ? straight : ways.before.get(tile);
    if (next !== undefined) step = next - tile;
    tile = next;
  }
  return tiles.reverse();
}

/** Would it be of use to the home that asks for it? */
function servesHome(t: Town, kind: Kind, home: Bld | undefined): (x: number, y: number) => boolean {
  const { rounds, size } = BUILDINGS[kind];
  // The altar of Ceres is a shrine, for homes that can walk there.
  const reach = kind === 'temple' ? ALTAR.reach : BUILDINGS[kind].reach;
  // A watch must actually pass a door of the threatened roof, including a shop or store.
  if (kind === 'watch' && home) {
    const doors = doorsOf(t, home);
    return (x, y) => {
      const { fresh, beats } = planRounds(t, kind, x, y);
      const walk = fresh ?? beats.flatMap((beat) => beat.tiles);
      return walk.length > 1 && doors.some((door) => walk.includes(door));
    };
  }
  if (home?.kind !== 'plot' || !(reach || rounds)) return () => true;
  if (rounds)
    return (x, y) => {
      const { beats, fresh } = planRounds(t, kind, x, y);
      return homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles)).has(home.id);
    };
  const ways = stepsAround(t, doorsOf(t, home), reach!);
  return (x, y) => doorsAt(t, x, y, size).some((door) => ways.has(door));
}

/** Nothing but a street is missing here. */
function lacksOnlyStreet(t: Town, kind: Kind, x: number, y: number) {
  if (kind === 'forester' && treesNear(t, x, y, BUILDINGS[kind].size) < FORESTER.trees) return false;
  return !landProblem(t, kind, x, y);
}

// Every marker uses the same offsets. Equal distances keep row order, then column order, just like tile numbers.
function offsets() {
  const places: { dx: number; dy: number; far: number }[] = [];
  for (let dy = -FAR; dy <= FAR; dy++)
    for (let dx = -FAR; dx <= FAR; dx++) {
      const far = Math.hypot(dx, dy);
      if (far <= FAR) places.push({ dx, dy, far });
    }
  return places.sort((a, b) => a.far - b.far);
}
const NEARBY = offsets();

function search(t: Town, kind: Kind, near: number, streets: ReturnType<typeof survey>): Spot | undefined {
  const { size } = BUILDINGS[kind];
  const [nearX, nearY] = xyOf(t, near);
  const { costs, behind } = streets;
  const serves = servesHome(t, kind, t.bld(t.buildingAt[near]));
  const isFilled = cartReaches(t, kind);
  const keepPit = t.map.key === 'faesulae' && !t.state.freePlay?.scenario && kind !== 'claypit';
  const width = t.map.size;
  // Once there are enough places for a later street, only a door on a street of the gate can win.
  const besideStreet = (tile: number) => {
    for (let i = 0; i < size; i++) {
      if (costs[tile - width + i] === 0 || costs[tile + size * width + i] === 0) return true;
      if (costs[tile + i * width - 1] === 0 || costs[tile + i * width + size] === 0) return true;
    }
    return false;
  };
  /** New street tiles until the building has a door, undefined if no street comes there. */
  const streetTo = (x: number, y: number) => {
    const level = t.map.height[y * width + x];
    let best = Infinity;
    const check = (tile: number) => {
      const cost = costs[tile];
      if (cost >= 0 && cost < best && isBesideDoor(t, tile, level)) best = cost;
    };
    for (let i = 0; i < size; i++) {
      if (y) check((y - 1) * width + x + i);
      if (x + size < width) check((y + i) * width + x + size);
      if (y + size < width) check((y + size) * width + x + i);
      if (x) check((y + i) * width + x - 1);
    }
    return best === Infinity ? undefined : best;
  };
  const found = { now: [] as typeof NEARBY, later: [] as typeof NEARBY };
  let best: (Spot & { value: number }) | undefined;
  /** The nearest place that would cost a herd its meadow: only if there is no other one. */
  let costly: Spot | undefined;
  for (const place of NEARBY) {
    const { dx, dy, far } = place;
    const x = nearX + dx;
    const y = nearY + dy;
    if (x < 0 || y < 0 || x + size > width || y + size > width) continue;
    const tile = y * width + x;
    if (t.buildingAt[tile] || t.state.roads[tile]) continue;
    if (found.later.length >= COUNT && !besideStreet(tile)) continue;
    const problem = placeProblem(t, kind, x, y);
    const isLater = problem === 'street';
    // That it costs too much now is another question.
    if (problem && !isLater && problem !== 'money') continue;
    const list = isLater ? found.later : found.now;
    if (list.length >= COUNT) {
      if (found.now.length >= COUNT) break;
      continue;
    }
    if (list.some((o) => Math.hypot(o.dx - dx, o.dy - dy) < APART)) continue;
    const street = streetTo(x, y);
    if (street === undefined || (isLater ? !lacksOnlyStreet(t, kind, x, y) : street > 0)) continue;
    if (!serves(x, y)) continue;
    // A place without a street has no cart yet: then the street decides.
    if (!isLater && !isFilled(doorsAt(t, x, y, size))) continue;
    if (keepPit && coversPit(t, x, y, size)) continue;
    if (!YIELDS[kind] && takesMeadow(t, tilesIn(t, x, y, size))) {
      costly ??= { tile, street };
      continue;
    }
    list.push(place);
    const full = YIELDS[kind]?.units;
    const gives = full ? yieldAt(t, kind, x, y)!.units / full : 1;
    const value = gives - street * WORTH.street - far * WORTH.far;
    // Without a harvest every place does the same work, and the nearest free one beside a street costs no street.
    if (!full && !isLater) {
      best = { tile, street, value };
      break;
    }
    if (!best || value > best.value) best = { tile, street, value };
  }
  if (!best) return costly;
  const { tile, street } = best;
  const isBehind = tilesIn(t, ...xyOf(t, tile), size)
    .flatMap((own) => neighbours(t, own))
    .some((next) => costs[next] === street && behind.has(next));
  return { tile, street, ...(isBehind && { overRiver: true }) };
}

/** The search takes a moment, so an answer stays until the layout changes or a month ends. */
const known = new WeakMap<
  Town,
  { key: string; streets: ReturnType<typeof survey>; spots: Map<string, Spot | undefined> }
>();
export function spotFor(t: Town, kind: Kind, near: number): Spot | undefined {
  const key = [t.revision, t.month()].join();
  let now = known.get(t);
  if (now?.key !== key) {
    // All the doors that ask in this layout share the same search from the gate.
    now = { key, streets: survey(t), spots: new Map() };
    known.set(t, now);
  }
  const name = `${kind} ${near}`;
  if (!now.spots.has(name)) now.spots.set(name, search(t, kind, near, now.streets));
  return now.spots.get(name);
}
