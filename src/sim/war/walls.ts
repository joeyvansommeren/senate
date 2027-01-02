// The wall of a town: where it stands, how it is built, who is behind it, and what it costs. Its tiles are taken like those of a
// building. The street goes on through a gate, until the gates are shut.

import { LOAD } from '../../data/goods';
import { REFUND } from '../../data/rules';
import { WALL_WORDS as words } from '../../data/text/war';
import {
  AT_WORK,
  defOf,
  isLine,
  MENDS,
  NO_WAY,
  OPEN_GROUND,
  SHUT,
  STRETCH,
  WALL_GROUND,
  type WallPart,
} from '../../data/war/walls';
import { pieceAt } from '../beautyLayout';
import { crossingAt } from '../crossingLine';
import { dug } from '../ditchLine';
import { isField } from '../fieldLand';
import { isStaked } from '../greatWorks';
import { inside, isTaken, neighbours, tileAt, tilesOf, xyOf } from '../ground';
import { payGoods } from '../places';
import { shareWorkers } from '../staff';
import { availableAt, isOpenStore } from '../stores';
import type { Town } from '../town';
import { isGrown } from '../trees';
import type { Bld, Good, Wall } from '../types';
import { hasWideWater } from '../waters';
import { isArmed, newWarBook, warOf } from './book';
import { crewed, isStanding, wallAt, wallsOf } from './wallLine';

export { crewed, isShut, isStanding, wallAt, wallsOf } from './wallLine';

/** It stops who comes: it is ready, and nothing is broken out here. */
export const holdsAt = (t: Town, tile: number) => {
  const w = wallAt(t, tile);
  return !!w && isStanding(w) && !w.broken?.includes(tile);
};

// ---------- a wall in the hand ----------
export interface WallPlan {
  parts: Pick<Wall, 'kind' | 'tiles' | 'low'>[];
  /** Tiles on which it cannot stand, and why. */
  bad: number[];
  why: string;
  coins: number;
  goods: Partial<Record<Good, number>>;
  /** Tiles that get a street, for a gate where none is. */
  street: number[];
}
/** Tiles to the side of the map on which the road begins. */
export function fromRoadSide({ map: { size, gate } }: Pick<Town, 'map'>, tile: number): number {
  const [x, y] = [gate % size, Math.floor(gate / size)];
  const [a, b] = [tile % size, Math.floor(tile / size)];
  if (x === 0) return a;
  if (x === size - 1) return size - 1 - a;
  return y === 0 ? b : size - 1 - b;
}
/** They come from here, and need ground to stand on. */
export const nearRoadSide = (t: Pick<Town, 'map'>, tile: number) => fromRoadSide(t, tile) < OPEN_GROUND;
/** Why no wall can stand here. A street is no reason: there comes a gate. */
function tileProblem(t: Town, tile: number): string {
  if (wallAt(t, tile)) return '';
  if (nearRoadSide(t, tile)) return words.edge;
  if (t.buildingAt[tile] || pieceAt(t, tile) || dug(t, tile)) return words.taken;
  if (isField(t, tile)) return words.field;
  if (isGrown(t, tile)) return words.tree;
  return WALL_GROUND.includes(t.map.terrain[tile]) ? '' : words.ground;
}
const isFree = (t: Town, tile: number) => {
  const w = wallAt(t, tile);
  return !t.state.roads[tile] && !tileProblem(t, tile) && (!w || isLine(w.kind));
};
/** The three tiles of a gate with the street in the middle, or why there is none. */
function gateOn(t: Town, tile: number): number[] | string {
  const { size, height } = t.map;
  if (crossingAt(t, tile)) return words.bridge;
  if (nearRoadSide(t, tile)) return words.edge;
  for (const step of [1, size]) {
    const sides = [tile - step, tile + step];
    // Not over the edge of the map, and not from one row to the next.
    if (!sides.every((side) => neighbours(t, tile).includes(side))) continue;
    if (!sides.every((side) => isFree(t, side) && height[side] === height[tile])) continue;
    return [sides[0], tile, sides[1]];
  }
  return words.gate;
}
const price = ({ kind, tiles, low }: Pick<Wall, 'kind' | 'tiles' | 'low'>) => {
  const share = isLine(kind) ? tiles.length / STRETCH : 1;
  return Math.round((defOf({ kind, low }).coins * share) / 5) * 5 || 5;
};
export const goodsOf = (w: Pick<Wall, 'kind' | 'tiles' | 'broken' | 'low'>): [Good, number][] => {
  // Each hole asks for half of a whole stretch, and a new wall for its length.
  const share = w.broken ? MENDS.share * w.broken.length : isLine(w.kind) ? w.tiles.length / STRETCH : 1;
  return (Object.entries(defOf(w).goods) as [Good, number][]).map(([good, units]) => [
    good,
    Math.ceil((units * share) / QUARTER) * QUARTER,
  ]);
};
/** Units: loads are told in quarters. */
const QUARTER = LOAD / 4;
function sumOf(parts: WallPlan['parts'], bad: number[], why: string, street: number[] = []): WallPlan {
  const goods: WallPlan['goods'] = {};
  for (const part of parts)
    for (const [good, units] of goodsOf(part)) goods[good] = (goods[good] ?? 0) + units;
  const coins = parts.reduce((sum, part) => sum + price(part), 0);
  return { parts, bad, why, coins, goods, street };
}
/** A line that the player drew. Where it goes over a street, it gets a gate. What stands already stays. */
export function planWall(t: Town, line: number[], kind: 'wall' | 'fence' = 'wall'): WallPlan {
  /** A wall may come in the place of a fence and of its gate. Everything else stays. */
  const stays = (tile: number) => {
    const own = wallAt(t, tile);
    return !!own && !(kind === 'wall' && (own.kind === 'fence' || own.low));
  };
  const bad: number[] = [];
  let why = '';
  const refuse = (tile: number, reason: string) => {
    bad.push(tile);
    why ||= reason;
  };
  const gates: number[][] = [];
  /** A gate of wood goes as a whole, also if the line only comes to one side of it. */
  const old = new Set(
    line.flatMap((tile) => wallAt(t, tile) ?? []).filter((w) => w.low && !stays(w.tiles[0])),
  );
  for (const { tiles } of old) gates.push(tiles);
  for (const tile of line) {
    if (!t.state.roads[tile] || stays(tile) || wallAt(t, tile)) continue;
    const gate = gateOn(t, tile);
    if (typeof gate === 'string') refuse(tile, gate);
    else gates.push(gate);
  }
  const inGate = new Set(gates.flat());
  if (inGate.size < 3 * gates.length) refuse(gates[0][1], words.gate);
  const parts: WallPlan['parts'] = gates.map((tiles) => ({
    kind: 'gate',
    tiles,
    ...(kind === 'fence' && { low: true as const }),
  }));
  let run: number[] = [];
  const end = () => {
    for (let i = 0; i < run.length; i += STRETCH) parts.push({ kind, tiles: run.slice(i, i + STRETCH) });
    run = [];
  };
  for (const tile of new Set(line)) {
    if (inGate.has(tile) || stays(tile) || t.state.roads[tile]) {
      end();
      continue;
    }
    const problem = tileProblem(t, tile);
    if (problem) refuse(tile, problem);
    run.push(tile);
  }
  end();
  return sumOf(parts, bad, why);
}
/** It stands in a fence, or beside one. */
const isInFence = (t: Town, tiles: number[]) =>
  tiles.some((tile) => [tile, ...neighbours(t, tile)].some((one) => wallAt(t, one)?.kind === 'fence'));
/** A gate on a street, or in a wall that stands. Then the street comes with it. */
export function planGate(t: Town, tile: number): WallPlan {
  const isStreet = !!t.state.roads[tile];
  const own = wallAt(t, tile);
  const tiles =
    !isStreet && !(own && isLine(own.kind)) ? words.gate : isStreet && own ? words.taken : gateOn(t, tile);
  return typeof tiles === 'string'
    ? sumOf([], [tile], tiles)
    : sumOf(
        [{ kind: 'gate', tiles, ...(isInFence(t, tiles) && { low: true as const }) }],
        [],
        '',
        isStreet ? [] : [tile],
      );
}
export function planTower(t: Town, x: number, y: number): WallPlan {
  const tiles = [0, 1].flatMap((j) =>
    [0, 1].map((i) => (inside(t, x + i, y + j) ? tileAt(t, x + i, y + j) : -1)),
  );
  if (tiles.includes(-1)) return sumOf([], [], words.edge);
  const bad = tiles.filter((tile) => !isFree(t, tile) || t.map.height[tile] !== t.map.height[tiles[0]]);
  const why = bad
    .map((tile) => (t.state.roads[tile] ? words.street : tileProblem(t, tile)))
    .find((one) => one);
  return sumOf([{ kind: 'tower', tiles }], bad, bad.length ? why || words.level : '');
}

/** The walls of before an action, for its Undo. What stands now keeps its ground, as everywhere: a line gets a hole there, and a gate or a
 * tower does not come back. */
function wallsBack(t: Town, before: Wall[] = []): Wall[] {
  const now = new Set(wallsOf(t).map(({ id }) => id));
  const isHeld = (tile: number) => t.buildingAt[tile] > 0;
  return before.flatMap((w) => {
    if (now.has(w.id) || !w.tiles.some(isHeld)) return [w];
    const tiles = w.tiles.filter((tile) => !isHeld(tile));
    return isLine(w.kind) && tiles.length ? [{ ...w, tiles }] : [];
  });
}
/** Why this cannot be built now, else an empty text. The note and the colour in the hand ask the same. */
export function wallProblem(t: Town, plan: WallPlan): string {
  if (!isArmed(t)) return words.peace;
  if (isBesieged(t)) return words.besieged;
  if (plan.bad.length || plan.why) return plan.why;
  if (!plan.parts.length) return words.stands;
  return t.state.money - plan.coins < t.creditLimit ? words.money : '';
}
/** Gives the reason if it cannot be built, else an empty text. */
export function buildWalls(t: Town, plan: WallPlan): string {
  const book = warOf(t);
  const why = wallProblem(t, plan);
  if (!book || why) return why;
  const before = book.walls;
  const taken = new Set(plan.parts.flatMap(({ tiles }) => tiles));
  t.act(
    () => {
      const fresh = plan.parts.map(
        ({ kind, tiles, low }): Wall => ({
          id: t.state.next++,
          kind,
          tiles,
          ...(low && { low }),
          ticksLeft: Math.round(defOf({ kind, low }).ticks * (isLine(kind) ? tiles.length / STRETCH : 1)),
          staffed: false,
        }),
      );
      // A gate or a tower takes tiles out of a stretch.
      const rest = (before ?? []).flatMap((w): Wall[] => {
        if (!w.tiles.some((tile) => taken.has(tile))) return [w];
        const tiles = w.tiles.filter((tile) => !taken.has(tile));
        const broken = w.broken?.filter((tile) => !taken.has(tile));
        const { broken: _, ...whole } = w;
        if (!tiles.length) return [];
        if (broken?.length) return [{ ...whole, tiles, broken }];
        // Its last hole is gone, so nobody mends it any more.
        const { got: __, ...sound } = whole;
        return [w.broken ? { ...sound, tiles, ticksLeft: 0, staffed: false } : { ...whole, tiles }];
      });
      book.walls = [...rest, ...fresh];
      for (const tile of plan.street) t.state.roads[tile] = 1;
      t.state.money -= plan.coins;
    },
    () => {
      const back = wallsBack(t, before);
      if (back.length) book.walls = back;
      else delete book.walls;
    },
  );
  t.rebuild(true);
  return '';
}
/** What the town gets back for a part that it takes down. */
export const refundOfWall = (w: Wall) => Math.floor(price(w) * REFUND);
/** One part, with everything in it. The street under a gate stays. */
export function removeWall(t: Town, w: Wall): boolean {
  const book = warOf(t);
  const before = book?.walls;
  // Nobody pulls it down while they stand before it.
  if (!before?.includes(w) || book!.shut || book!.fight) return false;
  t.act(
    () => {
      const rest = before.filter((one) => one !== w);
      // Without a wall the town is the town that it was before the first one.
      if (rest.length) book!.walls = rest;
      else delete book!.walls;
      t.state.money += refundOfWall(w);
    },
    () => {
      // With peace chosen in between the town may have forgotten its book.
      const free = t.state.freePlay!;
      free.war ??= newWarBook('peace', t.month(), hasWideWater(t.map));
      free.war.walls = wallsBack(t, before);
    },
    undefined,
    () => isTaken(t, w.tiles),
  );
  t.rebuild(true);
  return true;
}

// ---------- the work ----------
/** All ticks of the work that goes on at this part. */
export const workOf = (w: Wall) =>
  w.broken ? MENDS.ticks : Math.round(defOf(w).ticks * (isLine(w.kind) ? w.tiles.length / STRETCH : 1));
/** The parts that somebody builds or mends now: the oldest first. Those whose loads have come go before those that still wait. */
export const sitesNow = (t: Town) => {
  const sites = wallsOf(t).filter((w) => w.ticksLeft > 0);
  return [...sites.filter(({ got }) => got), ...sites.filter(({ got }) => !got)].slice(0, AT_WORK);
};
const isBesieged = (t: Town) => !!warOf(t)?.shut || !!warOf(t)?.fight;
export const wallJobs = (t: Town, w: Wall) =>
  isArmed(t) && w.ticksLeft > 0 && w.got && !isBesieged(t) && sitesNow(t).includes(w) ? defOf(w).hands : 0;
export const wallHands = (t: Town, filled = false) =>
  wallsOf(t).reduce((sum, w) => sum + (!filled || w.staffed ? wallJobs(t, w) : 0), 0);
/** What a part still waits for, in units. Empty when its loads have come. */
export function lacksFor(t: Town, w: Wall): [Good, number][] {
  if (w.got || !w.ticksLeft) return [];
  const stores = t.listOf('store', ['store']).filter(isOpenStore);
  return goodsOf(w)
    .map(([good, units]): [Good, number] => [
      good,
      units - stores.reduce((sum, store) => sum + availableAt(t, store, good), 0),
    ])
    .filter(([, units]) => units > 0);
}
/** All loads at once or none of them, as for a bridge. */
function fetchLoads(t: Town, w: Wall): boolean {
  if (lacksFor(t, w).length) return false;
  const stores = t.listOf('store', ['store']).filter(isOpenStore);
  for (const [good, units] of goodsOf(w))
    payGoods(
      t,
      good,
      units,
      stores.map((store) => ({ store, units: availableAt(t, store, good) })),
    );
  w.got = true;
  return true;
}
/** Ticks between two looks into the stores. */
const LOOKS = 42;
/** Each tick. */
export function stepWalls(t: Town) {
  const book = warOf(t);
  if (!isArmed(t) || !book?.walls?.some(({ ticksLeft }) => ticksLeft) || isBesieged(t)) return;
  let isNew = false;
  if (t.state.tick % LOOKS === 0) for (const w of sitesNow(t)) if (!w.got) isNew = fetchLoads(t, w) || isNew;
  let isReady = false;
  for (const w of sitesNow(t)) {
    if (!w.got || !w.staffed || --w.ticksLeft) continue;
    delete w.got;
    delete w.broken;
    w.staffed = false;
    isReady = true;
  }
  if (isReady) {
    // A new list, so that nobody goes by what stood before.
    book.walls = [...book.walls];
    t.revision++;
  }
  if (isNew || isReady) shareWorkers(t);
}

/** What a broken piece costs. */
export const mendPrice = (w: Wall) => ({
  coins: Math.round(defOf(w).coins * MENDS.share * (w.broken?.length ?? 0)),
  goods: goodsOf(w),
});
export function mendWall(t: Town, w: Wall): string {
  const book = warOf(t);
  if (!book?.walls?.includes(w) || !w.broken || w.ticksLeft) return words.sound;
  if (!isArmed(t)) return words.peace;
  if (isBesieged(t)) return words.besieged;
  const { coins } = mendPrice(w);
  if (t.state.money - coins < t.creditLimit) return words.money;
  const before = book.walls;
  t.act(
    () => {
      book.walls = before.map((one) => (one === w ? { ...w, ticksLeft: MENDS.ticks } : one));
      t.state.money -= coins;
    },
    () => {
      book.walls = before;
    },
  );
  t.rebuild();
  return '';
}
/** They broke this piece out of it. */
export function breakWall(t: Town, tile: number) {
  const book = warOf(t);
  const w = wallAt(t, tile);
  if (!book?.walls || !w || !isStanding(w) || w.broken?.includes(tile)) return;
  const { ticksLeft: _, got: __, ...rest } = w;
  const hurt: Wall = {
    ...rest,
    ticksLeft: 0,
    staffed: false,
    broken: [...(w.broken ?? []), tile].sort((a, b) => a - b),
  };
  book.walls = book.walls.map((one) => (one === w ? hurt : one));
  t.revision++;
}

// ---------- who is behind it ----------
interface Reach {
  /** For each tile the one before it on the way from the gate of the map. -1: nobody comes there. */
  from: Int32Array;
}
const known = new WeakMap<Town, { revision: number; reach: Reach }>();
/** The eight tiles beside this one. */
function around(t: Town, tile: number): number[] {
  const [x, y] = xyOf(t, tile);
  const tiles: number[] = [];
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ])
    if (inside(t, x + dx, y + dy)) tiles.push(tileAt(t, x + dx, y + dy));
  return tiles;
}
/** They do not keep to the road: they come from the whole side of the map on which it begins. */
export function sideOfRoad({ map: { size, gate, terrain } }: Pick<Town, 'map'>): number[] {
  const [x, y] = [gate % size, Math.floor(gate / size)];
  const along = Array.from({ length: size }, (_, i) =>
    x === 0 ? i * size : x === size - 1 ? i * size + x : y === 0 ? i : (size - 1) * size + i,
  );
  return [gate, ...along.filter((tile) => tile !== gate && !NO_WAY.includes(terrain[tile]))];
}
/** A house with its doors shut is a wall too, as in a fight. Between the stakes of a great work that nobody has begun everybody walks. */
const isHouse = (t: Town, tile: number) => {
  const b = t.bld(t.buildingAt[tile]);
  return !!b && !isStaked(b);
};
/** Where somebody comes who walks over the land. */
function reachOf(t: Town): Reach {
  const old = known.get(t);
  if (old?.revision === t.revision) return old.reach;
  const { size, terrain, height } = t.map;
  const from = new Int32Array(size * size).fill(-1);
  const list = sideOfRoad(t).filter((tile) => !holdsAt(t, tile));
  for (const tile of list) from[tile] = tile;
  // Also on the slant: two pieces that touch only with a corner leave a gap.
  for (const tile of list)
    for (const next of around(t, tile)) {
      if (from[next] >= 0 || holdsAt(t, next) || isHouse(t, next)) continue;
      if (NO_WAY.includes(terrain[next]) && !t.state.roads[next]) continue;
      if (Math.abs(height[next] - height[tile]) > 1) continue;
      from[next] = tile;
      list.push(next);
    }
  const reach = { from };
  known.set(t, { revision: t.revision, reach });
  return reach;
}
/** The tile is closed off by wall, water and hills. */
export const isInside = (t: Town, tile: number) => reachOf(t).from[tile] < 0;
/** Nobody comes to any side of it. A house that stands in the line itself has one side outside. */
export const isBehindWall = (t: Town, b: Bld) =>
  tilesOf(t, b).every((tile) => neighbours(t, tile).every((side) => isInside(t, side)));
/** How they still come to this building, from the road on. Undefined when the ring is closed. */
export function wayIn(t: Town, b: Bld): number[] | undefined {
  const { from } = reachOf(t);
  let at = tilesOf(t, b)
    .flatMap((tile) => neighbours(t, tile))
    .find((tile) => from[tile] >= 0);
  if (at === undefined) return undefined;
  const way = [at];
  while (from[at] !== at) {
    at = from[at];
    way.push(at);
  }
  return way.reverse();
}
const homesOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
export const homesOutside = (t: Town) => homesOf(t).filter((b) => !isBehindWall(t, b));
/** Most of the homes are behind the wall. What stands outside of it, a store too, is outside. */
export function isClosed(t: Town): boolean {
  if (!wallsOf(t).length) return false;
  return 2 * homesOutside(t).length < homesOf(t).length;
}
/** Where they would come to the wall on the shortest way to this building, and the tile before it. */
export function meetsWall(t: Town, b: Bld): { wall: number; before: number } | undefined {
  const { size, terrain, height, gate } = t.map;
  const from = new Int32Array(size * size).fill(-1);
  from[gate] = gate;
  const goal = new Set(tilesOf(t, b));
  const list = [gate];
  let end = -1;
  // First along the streets, because there is the gate. Only then over the land.
  for (const isStreet of [true, false]) {
    if (end >= 0) break;
    from.fill(-1);
    from[gate] = gate;
    list.splice(0, list.length, gate);
    for (const tile of list) {
      if (goal.has(tile) || (isStreet && neighbours(t, tile).some((one) => goal.has(one)))) {
        end = tile;
        break;
      }
      for (const next of neighbours(t, tile)) {
        if (from[next] >= 0 || Math.abs(height[next] - height[tile]) > 1) continue;
        if (isHouse(t, next) && !goal.has(next)) continue;
        if (isStreet ? !t.state.roads[next] : NO_WAY.includes(terrain[next]) && !t.state.roads[next])
          continue;
        from[next] = tile;
        list.push(next);
      }
    }
  }
  if (end < 0) return undefined;
  let hit: { wall: number; before: number } | undefined;
  for (let at = end; from[at] !== at; at = from[at]) if (holdsAt(t, at)) hit = { wall: at, before: from[at] };
  return hit;
}

// ---------- on the wall ----------
/** At least half of the line is a wall, and not a fence. */
export function hasBricks(t: Town): boolean {
  const tiles = (part: WallPart) =>
    wallsOf(t).reduce((sum, w) => sum + (w.kind === part ? w.tiles.length : 0), 0);
  return tiles('wall') >= tiles('fence');
}
/** Men behind the wall, as they count for those outside. */
export const strengthOf = (t: Town, men: number) =>
  men + (hasBricks(t) ? SHUT.worth : SHUT.worthLow) * crewed(t);
