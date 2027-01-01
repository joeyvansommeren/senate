// A giant grows round a finished work: its building becomes the giant, with the same number, and the day of that work goes on. What the small
// one was stays in work.small until the first stage is done, so that Undo can bring it back as it was.
import { sidesOf, sizeOf, spanOf } from '../data/footprint';
import { GIANT, GIANTS, GREAT, type Great, isGiant, isGreat } from '../data/greatWorks';
import { GIANT_WORDS } from '../data/text/giants';
import { PLACE_PROBLEMS } from '../data/text/rules';
import { isField } from './fieldLand';
import { lowestUnder } from './greatGround';
import { isFinished } from './greatWorks';
import {
  doorsAt,
  doorsOf,
  neighbours,
  occupied,
  type PlaceProblem,
  placeProblem,
  tilesIn,
  tilesOf,
} from './ground';
import type { Town } from './town';
import type { Bld, Kind } from './types';

type Spot = { kind: Great; x: number; y: number; front: number };
/** What grows round this kind of work. */
export const giantOf = (kind: Kind): Great | undefined =>
  isGreat(kind) ? (GIANTS as Partial<Record<Great, Great>>)[kind] : undefined;
export const smallOf = (kind: Kind): Great | undefined =>
  (Object.entries(GIANTS) as [Great, Great][]).find(([, giant]) => giant === kind)?.[0];
/** Where it would stand: round the same middle. */
export function giantSpot(b: Pick<Bld, 'kind' | 'x' | 'y' | 'front'>): Spot {
  const kind = giantOf(b.kind)!;
  const front = b.front ?? 0;
  const [wide, deep] = spanOf(sizeOf({ kind, front }));
  const [w, d] = sidesOf(b);
  // The track of the circus lies a little to its left, also after a turn: so the two middle lines are as near as they can be.
  const half = front < 2 ? Math.floor : Math.ceil;
  return { kind, front, x: b.x - half((wide - w) / 2), y: b.y - half((deep - d) / 2) };
}

/** Streets on this ground go. May they? Every other piece of street that one reaches from the gate must still be reached, and no building
 * may lose its last door. */
function areNeeded(t: Town, ground: ReadonlySet<number>, gone: number[], own: number): boolean {
  if (!gone.length) return false;
  const reach = (without: boolean) => {
    const seen = new Set([t.map.gate]);
    // The set grows while we walk.
    for (const tile of seen)
      for (const next of neighbours(t, tile))
        if (t.state.roads[next] && !(without && ground.has(next))) seen.add(next);
    return seen;
  };
  const after = reach(true);
  for (const tile of reach(false)) if (!after.has(tile) && !ground.has(tile)) return true;
  return t.state.blds.some((b) => {
    if (b.id === own) return false;
    const doors = doorsOf(t, b);
    return doors.length > 0 && doors.every((door) => ground.has(door));
  });
}
const streetsOn = (t: Town, spot: Spot, b: Bld | SmallSpot) => {
  const own = new Set(tilesIn(t, b.x, b.y, sizeOf(b)));
  return tilesIn(t, spot.x, spot.y, sizeOf(spot)).filter((tile) => t.state.roads[tile] && !own.has(tile));
};
type SmallSpot = Pick<Bld, 'kind' | 'x' | 'y' | 'front'> & { id?: number };
/** Why a giant cannot stand here, or undefined. All that is asked of any new building is asked here too, by the same function, and its streets
 * besides. "b" may be a work that is still in the hand of the player. */
export function giantProblem(t: Town, b: SmallSpot): PlaceProblem | 'streets' | undefined {
  const spot = giantSpot(b);
  const problem = placeProblem(t, spot.kind, spot.x, spot.y, undefined, undefined, spot.front, b);
  if (problem) return problem;
  const ground = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)));
  return areNeeded(t, ground, streetsOn(t, spot, b), b.id ?? -1) ? 'streets' : undefined;
}
/** The tiles of the new ground on which something stands in the way: a red square each. Empty when all of it is the trouble, or nothing. */
export function inTheWayOf(t: Town, b: Bld): number[] {
  const spot = giantSpot(b);
  const own = new Set(tilesOf(t, b));
  const isNeeded = giantProblem(t, b) === 'streets';
  return tilesIn(t, spot.x, spot.y, sizeOf(spot)).filter(
    (tile) =>
      occupied(t, tile, undefined, undefined, own) || (isNeeded && !own.has(tile) && t.state.roads[tile]),
  );
}
/** Is there a street beside it, once those on its ground are gone? */
const hasDoor = (t: Town, spot: Spot) =>
  doorsAt(t, spot.x, spot.y, sizeOf(spot), undefined, lowestUnder(t.map, spot)).length > 0;

/** What lies there, in a word of the panel. */
function inTheWay(t: Town, b: Bld): keyof typeof GIANT_WORDS.ground {
  const spot = giantSpot(b);
  const ring = tilesIn(t, spot.x, spot.y, sizeOf(spot)).filter((tile) => t.buildingAt[tile] !== b.id);
  if (ring.some((tile) => t.buildingAt[tile])) return 'building';
  return ring.some((tile) => isField(t, tile)) ? 'field' : 'garden';
}
/** Why this giant cannot begin now, as far as its ground and its town say it. An empty text if it can. */
export function whyNotGrow(t: Town, b: Bld): string {
  const problem = giantProblem(t, b);
  if (!problem) return hasDoor(t, giantSpot(b)) ? '' : GIANT_WORDS.noStreet;
  const word = problem === 'taken' ? inTheWay(t, b) : problem;
  if (Object.hasOwn(GIANT_WORDS.ground, word))
    return GIANT_WORDS.ground[word as keyof typeof GIANT_WORDS.ground];
  const words = (PLACE_PROBLEMS as Record<string, unknown>)[word];
  return typeof words === 'string' ? words : PLACE_PROBLEMS.taken;
}
/** The small one becomes the giant. Nobody works there yet. */
export function becomeGiant(t: Town, b: Bld) {
  const { kind, x, y } = giantSpot(b);
  const { answer, trees, ready, inUse } = b.work!;
  const roads: Record<number, number> = {};
  Object.assign(b, { kind, x, y });
  for (const tile of tilesIn(t, x, y, sizeOf(b)))
    if (t.state.roads[tile]) {
      roads[tile] = t.state.roads[tile];
      t.state.roads[tile] = 0;
    }
  b.work = {
    done: 0,
    running: false,
    ticksLeft: 0,
    got: {},
    small: {
      roads,
      ...(answer !== undefined && { answer }),
      ...(trees && { trees }),
      ...(ready !== undefined && { ready }),
      ...(inUse && { inUse }),
    },
  };
  t.rebuild(true);
}
/** Undo, before the first stage is done. */
export function becomeSmall(t: Town, b: Bld, stages: number) {
  const kind = smallOf(b.kind)!;
  const { roads, ...rest } = b.work!.small!;
  const [x, y] = [b.x, b.y];
  // The same step as giantSpot(), the other way round.
  Object.assign(b, { kind });
  const spot = giantSpot({ ...b, x: 0, y: 0 });
  Object.assign(b, { x: x - spot.x, y: y - spot.y });
  b.work = { done: stages, running: false, ticksLeft: 0, got: {}, ...rest };
  for (const [tile, level] of Object.entries(roads)) t.state.roads[Number(tile)] ||= level;
  t.rebuild(true);
}
/** The first stage is done: the trees of both are its own now, and nobody goes back. */
export function forgetSmall(b: Bld) {
  const work = b.work!;
  const { small } = work;
  if (!small) return;
  delete work.small;
  if (!small.trees) return;
  const tiles = [...small.trees.tiles, ...(work.trees?.tiles ?? [])];
  work.trees = { into: 0, over: 0, ...work.trees, tiles };
}
/** So many quarters of it, of those that stand, have this answer of the player. */
export const quartersWith = ({ kind, work }: Bld, what: string) =>
  (work!.quarters ?? [])
    .slice(0, GREAT[kind as Great].stages.slice(0, work!.done).filter(({ many }) => many).length)
    .filter((one) => one === what).length;
/** So many places of the town does it take. */
export const placesOf = (b: Pick<Bld, 'kind'>) => (isGiant(b.kind) ? GIANT.places : 1);
/** Its small one, when it is finished and has not grown. */
export const mayGrow = (t: Town, b: Bld) => !!giantOf(b.kind) && isFinished(b) && t.rules.greatWorks;
