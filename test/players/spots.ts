// Where a sensible player puts things. It looks only at what the screen shows him: the blue and green marks,
// the reason why a place is not possible, and what is already there.
import { BUILDINGS } from '../../src/data/buildings';
import { PAVABLE } from '../../src/data/terrain';
import { floorsServed, loadOf } from '../../src/sim/errands';
import {
  doorsAt,
  doorsOf,
  neighbours,
  stepsAround,
  tileAt,
  tilesIn,
  whyNot,
  xyOf,
} from '../../src/sim/ground';
import { homesOn, planRounds } from '../../src/sim/rounds';
import type { Town } from '../../src/sim/town';
import type { Bld, Kind } from '../../src/sim/types';
import { type Area, elbow } from '../towns';
import type { Plan } from './plans';

export type Spot = [x: number, y: number];
const FAR = 999;

export const kinds = (t: Town, ...list: Kind[]) => t.state.blds.filter((b) => list.includes(b.kind));
export const inArea = ([x0, y0, x1, y1]: Area, x: number, y: number) =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1;
const touches = (area: Area, x: number, y: number, size: number) =>
  x + size > area[0] && x <= area[2] && y + size > area[1] && y <= area[3];

/** The tiles of a line with corners. */
export function line(t: Town, corners: Spot[]): number[] {
  return corners.slice(1).flatMap(([x, y], i) => elbow(t, corners[i][0], corners[i][1], x, y));
}

/** The shortest way from the present streets to a tile beside this place, over ground where a street can run. */
export function streetTo(t: Town, tiles: number[]): number[] {
  const goal = new Set(tiles.flatMap((tile) => neighbours(t, tile)));
  const { steps } = reachOf(t, [t.map.gate], FAR);
  const before = new Map<number, number>();
  const queue = [...steps.keys()];
  for (const tile of queue) before.set(tile, tile);
  for (let i = 0; i < queue.length; i++) {
    const tile = queue[i];
    if (goal.has(tile)) {
      const way = [tile];
      while (before.get(way[way.length - 1]) !== way[way.length - 1])
        way.push(before.get(way[way.length - 1])!);
      return way;
    }
    for (const next of neighbours(t, tile)) {
      if (before.has(next) || t.buildingAt[next] || !PAVABLE.includes(t.map.terrain[next])) continue;
      if (Math.abs(t.map.height[next] - t.map.height[tile]) > 1) continue;
      before.set(next, tile);
      queue.push(next);
    }
  }
  return [];
}
const reachOf = (t: Town, from: number[], max: number) => ({ steps: stepsAround(t, from, max) });

/** The best place for this building, or null. A higher worth is better; null = not here. */
function best(
  t: Town,
  kind: Kind,
  area: Area,
  isFree: IsFree,
  worth: (x: number, y: number) => number | null,
) {
  let spot: Spot | null = null;
  let most = Number.NEGATIVE_INFINITY;
  for (let y = area[1]; y <= area[3]; y++)
    for (let x = area[0]; x <= area[2]; x++) {
      if (!isFree(x, y) || whyNot(t, kind, x, y)) continue;
      const value = worth(x, y);
      if (value === null || value <= most) continue;
      most = value;
      spot = [x, y];
    }
  return spot;
}

const WHOLE: Area = [0, 0, 63, 63];
const nearestStep = (steps: Map<number, number>, doors: number[]) =>
  Math.min(FAR, ...doors.map((door) => steps.get(door) ?? FAR));

/** Homes that this kind of shop does not reach yet. */
export function withoutRound(t: Town, kind: Kind): Bld[] {
  const served = new Set<number>();
  for (const shop of kinds(t, kind))
    for (const beat of t.state.beats)
      if (shop.beats.includes(beat.id) && !beat.broken)
        for (const id of homesOn(t, beat.tiles)) served.add(id);
  return kinds(t, 'plot').filter((home) => !served.has(home.id));
}

/** Within walking distance of as many of these homes as possible. */
function spotAmong(t: Town, plan: Plan, kind: Kind, homes: Bld[], most: number, isFree: IsFree): Spot | null {
  const doors = homes.map((home) => doorsOf(t, home));
  for (const area of plan.homes) {
    const spot = best(t, kind, area, isFree, (x, y) => {
      const { steps } = reachOf(t, doorsAt(t, x, y, BUILDINGS[kind].size), BUILDINGS[kind].reach!);
      const near = doors.filter((list) => list.some((door) => steps.has(door))).length;
      return near ? Math.min(near, most) : null;
    });
    if (spot) return spot;
  }
  return null;
}
type IsFree = (x: number, y: number) => boolean;
/** He knows where the next streets and the temple will come. */
function freeFor(t: Town, plan: Plan, kind: Kind): IsFree {
  const { size } = BUILDINGS[kind];
  const lines = [plan.first, ...plan.more, plan.hill, plan.ford, plan.conduit];
  const streets = new Set(lines.flatMap((corners) => line(t, corners)));
  const needsTemple = kind !== 'temple' && !kinds(t, 'temple').length;
  return (x, y) =>
    !(needsTemple && touches(plan.temple, x, y, size)) &&
    !tilesIn(t, x, y, size).some((tile) => streets.has(tile));
}
/** A well for homes that cannot grow. */
export const findWell = (t: Town, plan: Plan, homes: Bld[]) =>
  spotAmong(t, plan, 'well', homes, 4, freeFor(t, plan, 'well'));

export function findSpot(t: Town, plan: Plan, kind: Kind): Spot | null {
  const { size } = BUILDINGS[kind];
  const isFree = freeFor(t, plan, kind);
  const doorsHere = (x: number, y: number) => doorsAt(t, x, y, size);
  /** As near as possible to these buildings. */
  const nearTo = (targets: Bld[], area = WHOLE, max = FAR) => {
    const { steps } = reachOf(
      t,
      targets.flatMap((b) => doorsOf(t, b)),
      max,
    );
    return best(t, kind, area, isFree, (x, y) => {
      const far = nearestStep(steps, doorsHere(x, y));
      return far > max || far === FAR ? null : -far;
    });
  };
  const amongHomes = (homes: Bld[], most: number) => spotAmong(t, plan, kind, homes, most, isFree);

  switch (kind) {
    case 'plot': {
      const wet = new Set<number>();
      for (const b of kinds(t, 'well', 'fountain'))
        if (loadOf(t, b.id) < floorsServed(t, b) - 1)
          for (const tile of reachOf(t, doorsOf(t, b), BUILDINGS[b.kind].reach!).steps.keys()) wet.add(tile);
      const { steps } = reachOf(t, [t.map.gate], FAR);
      for (const area of plan.homes) {
        const spot = best(t, kind, area, isFree, (x, y) => {
          const doors = doorsHere(x, y);
          const far = nearestStep(steps, doors);
          return far === FAR ? null : (doors.some((door) => wet.has(door)) ? 100 : 0) - far;
        });
        if (spot) return spot;
      }
      return null;
    }
    case 'well':
      return amongHomes(
        kinds(t, 'plot').filter((home) => home.at.water === undefined),
        4,
      );
    case 'fountain':
      return amongHomes(
        kinds(t, 'plot').filter((home) => t.bld(home.at.water)?.kind !== 'fountain'),
        FAR,
      );
    case 'shrine':
      return amongHomes(
        kinds(t, 'plot').filter((home) => home.at.shrine === undefined),
        FAR,
      );
    case 'food':
    case 'goods': {
      const sources = kind === 'food' ? kinds(t, 'granary', 'family') : kinds(t, 'store');
      const { steps } = reachOf(
        t,
        sources.flatMap((b) => doorsOf(t, b)),
        BUILDINGS[kind].fetch!,
      );
      const lacking = new Set(withoutRound(t, kind).map((home) => home.id));
      // The green line shows the round before the click. One look at each door is enough.
      const seen = new Map<string, number>();
      return best(t, kind, WHOLE, isFree, (x, y) => {
        const doors = doorsHere(x, y);
        if (nearestStep(steps, doors) === FAR) return null;
        const key = doors.join();
        if (!seen.has(key)) seen.set(key, homesWon(t, kind, x, y, lacking));
        const gain = seen.get(key);
        // Of two good places he takes the one nearer to the grain.
        return gain ? gain - nearestStep(steps, doors) / FAR : null;
      });
    }
    case 'claypit':
      return nearTo(kinds(t, 'family'));
    case 'forester':
      return nearTo(kinds(t, 'family'), [0, 0, 63, 19]) ?? nearTo(kinds(t, 'family'));
    case 'store':
      return nearTo(kinds(t, 'family'), plan.work) ?? nearTo(kinds(t, 'family'));
    case 'kiln':
      return nearTo(kinds(t, 'store', 'family'), plan.work) ?? nearTo(kinds(t, 'store', 'family'));
    case 'bakery':
      return nearTo(kinds(t, 'granary'));
    case 'granary':
      return nearTo(kinds(t, 'farm'), [22, 28, 34, 34]) ?? nearTo(kinds(t, 'farm'));
    case 'farm': {
      const targets = kinds(t, 'granary');
      return nearTo(targets.length ? targets : kinds(t, 'family'));
    }
    case 'temple':
      return nearTo(kinds(t, 'plot'));
    default:
      return null;
  }
}

/** So many of the homes without this service get it from a shop here. */
function homesWon(t: Town, kind: Kind, x: number, y: number, lacking: Set<number>) {
  const { beats, fresh } = planRounds(t, kind, x, y);
  const walks = [...beats.map((beat) => beat.tiles), ...(fresh ? [fresh] : [])];
  const homes = new Set(walks.flatMap((walk) => [...homesOn(t, walk)]));
  return [...homes].filter((id) => lacking.has(id)).length;
}

export const placeTiles = (t: Town, b: Bld) => tilesIn(t, b.x, b.y, BUILDINGS[b.kind].size);
export { tileAt, xyOf };
