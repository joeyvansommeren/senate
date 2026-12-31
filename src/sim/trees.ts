// Trees in free play: a woodman goes to the nearest one, fells it and brings the wood home. After some years it stands
// there again. The oaks of a pig hut are not for him.
import { BUILDINGS } from '../data/buildings';
import { FORESTER } from '../data/goods';
import { TREES } from '../data/land';
import { TERRAIN, TREE } from '../data/terrain';
import { MONTH, SCHEDULE } from '../data/year';
import { treeChanged } from './beauty';
import { add, countMade } from './goods';
import { xyOf } from './ground';
import { send, setOff } from './people';
import { hasPits } from './pitLand';
import { has } from './stores';
import type { Town } from './town';
import type { Bld, Walker } from './types';
import { type Place, wayAlong, waysOnFoot } from './ways';

/** Months that the tree on this tile has grown since it was cut, at most TREES.growsIn: then it is a grown tree. Null where
 * no tree can stand. */
export function treeAge(t: Town, tile: number): number | null {
  if (t.map.terrain[tile] !== TERRAIN.wood) return null;
  const felled = t.state.freePlay?.felled[tile];
  return felled === undefined ? TREES.growsIn : Math.min(TREES.growsIn, t.month() - felled);
}
export const isGrown = (t: Town, tile: number) => treeAge(t, tile) === TREES.growsIn;

/** Pigs live under these. */
export const isOak = (t: Town, tile: number) =>
  t.map.terrain[tile] === TERRAIN.wood && (t.map.trees?.[tile] ?? TREE.oak) === TREE.oak;

/** On the first day of a month some trees are grown again. True if there is one. */
export function growTrees(t: Town): boolean {
  const { felled } = t.state.freePlay!;
  const grown = Object.keys(felled).filter((tile) => isGrown(t, Number(tile)));
  for (const tile of grown) {
    delete felled[Number(tile)];
    treeChanged(t, Number(tile), 1);
  }
  return grown.length > 0;
}

/** Is this tile at most so many tiles from the building, also in a corner? */
export function isWithin(t: Town, { kind, x, y }: Place, tile: number, within: number) {
  const { size } = BUILDINGS[kind];
  const [a, b] = xyOf(t, tile);
  return a >= x - within && b >= y - within && a < x + size + within && b < y + size + within;
}
/** A way round other buildings may be longer than the reach itself, but not much. */
export const longestWay = (within: number) => 2 * within + 4;

/** Places of trees that a woodman of this hut reaches, grown or not, the nearest first. */
export function treesOf(t: Town, hut: Place, taken?: ReadonlySet<number>) {
  const ways = waysOnFoot(t, hut, longestWay(FORESTER.within), taken);
  const trees = [...ways.keys()].filter(
    (tile) => t.map.terrain[tile] === TERRAIN.wood && isWithin(t, hut, tile, FORESTER.within),
  );
  return { ways, trees };
}
/** Oaks that belong to a pig hut. */
export const oaksOfPigs = (t: Town) =>
  new Set(t.state.blds.flatMap((b) => (b.kind === 'pigs' ? (b.land ?? []) : [])));

const isGoingOut = (w: Walker) => w.job === 'woodman' && w.left !== 1;
/** Months that he goes out earlier, because he trims the tree. So the wood is home on the same day as in a town without pits. */
const trimsFor = (t: Town) => (hasPits(t) ? TREES.trimming / MONTH : 0);
/** Many small parts of a month do not add up to exactly the whole in a computer. */
const NEARLY = 1e-6;

/** Called some times a month. "part" is the part of a month that was worked since the last time. */
export function stepForester(t: Town, hut: Bld, part: number) {
  hut.season ??= { since: t.month(), worked: 0, given: 0 };
  if (!part) return;
  const { season } = hut;
  const isJustNow = season.worked < TREES.monthsForOne - trimsFor(t) - NEARLY;
  season.worked = Math.min(TREES.monthsForOne, season.worked + part);
  if (season.worked < TREES.monthsForOne - trimsFor(t) - NEARLY || has(hut, 'wood') > TREES.pile) return;
  if (t.state.walkers.some((w) => w.job === 'woodman' && w.bld === hut.id)) return;
  const { ways, trees } = treesOf(t, hut);
  const others = oaksOfPigs(t);
  for (const w of t.state.walkers) if (isGoingOut(w)) others.add(w.place!);
  const tree = trees.find((tile) => isGrown(t, tile) && !others.has(tile));
  if (tree === undefined) return;
  // Who left early to trim works that time off first. Who had to wait for a tree owes nothing.
  season.worked = isJustNow ? 0 - trimsFor(t) : Math.min(0, season.worked - TREES.monthsForOne);
  // He stops beside the tree, so that it does not fall on him.
  const way = wayAlong(ways, tree);
  send(t, 'woodman', hut.id, way.length > 1 ? way.slice(0, -1) : way, { place: tree });
}

/** He is at the tree, has felled it, or is home. True if he is home. */
export function woodmanArrives(t: Town, w: Walker): boolean {
  if (w.left === 1) {
    if (w.units) add(t.bld(w.bld)!, 'wood', w.units);
    w.units = 0;
    return true;
  }
  const tree = w.place!;
  if (w.left === TRIMS) {
    takeWood(t, w);
  } else if (!isGrown(t, tree) || oaksOfPigs(t).has(tree)) giveTimeBack(t, w);
  else if (w.left === undefined) {
    w.left = FELLS;
    w.wait = TREES.chopping;
    return false;
  } else {
    // It lies there now, whatever becomes of him.
    t.state.freePlay!.felled[tree] = t.month();
    treeChanged(t, tree, -1);
    if (hasPits(t)) {
      w.left = TRIMS;
      // The stop itself takes a tick, and the wood comes home on the very tick on which it always did.
      w.wait = TREES.trimming - 1;
      return false;
    }
    takeWood(t, w);
  }
  w.left = 1;
  setOff(w, [...w.path].reverse(), SCHEDULE.loading);
  return false;
}
/** What "left" says while he stands at his tree. */
const FELLS = 2;
const TRIMS = 3;
function takeWood(t: Town, w: Walker) {
  countMade(t, 'wood', TREES.wood);
  Object.assign(w, { carry: 'wood', units: TREES.wood });
}

/** Of the ticks that he fells, so many are the fall itself. */
const FALLS = 20;
/** For the picture: a tree that somebody fells or trims now. After that the trunk goes home behind his ox, and the tile has a
 * stump. */
export function treeAtWork(w: Walker) {
  if (w.job !== 'woodman' || w.wait <= 0 || w.place === undefined) return;
  const at = { tree: w.place, woodman: w.id };
  if (w.left === TRIMS) return { ...at, does: 'trims' as const, part: 1 - w.wait / TREES.trimming };
  if (w.left !== FELLS) return;
  return w.wait > FALLS
    ? { ...at, does: 'fells' as const, part: 1 - (w.wait - FALLS) / (TREES.chopping - FALLS) }
    : { ...at, does: 'falls' as const, part: 1 - w.wait / FALLS };
}
/** An ox drags the trunk home behind him. */
export const hasTrunk = (t: Town, w: Walker) =>
  hasPits(t) && w.job === 'woodman' && w.left === 1 && !!w.units;

/** His tree went to the pigs, or his way is gone: he may leave again at once. */
export function giveTimeBack(t: Town, w: Walker) {
  const season = t.bld(w.bld)?.season;
  if (season && w.left !== 1) season.worked = TREES.monthsForOne;
}

/** Why no tree falls here: no way leads to one, all belong to the pigs, or the months until the next one is grown. Null
 * if there is one. */
type Treeless = 'none' | 'pigs' | number | null;
/** The picture asks this all the time, so the answers stay until a tree falls, a month ends or the layout changes. */
const known = new WeakMap<Town, { key: string; answers: Map<number, Treeless> }>();
export function treelessFor(t: Town, hut: Bld): Treeless {
  const key = [t.revision, t.month(), Object.keys(t.state.freePlay!.felled).length].join();
  let now = known.get(t);
  if (now?.key !== key) {
    now = { key, answers: new Map() };
    known.set(t, now);
  }
  if (!now.answers.has(hut.id)) now.answers.set(hut.id, lookForTrees(t, hut));
  return now.answers.get(hut.id)!;
}
function lookForTrees(t: Town, hut: Bld): Treeless {
  const { trees } = treesOf(t, hut);
  if (!trees.length) return 'none';
  const pigs = oaksOfPigs(t);
  const free = trees.filter((tile) => !pigs.has(tile));
  if (!free.length) return 'pigs';
  const months = Math.min(...free.map((tile) => TREES.growsIn - treeAge(t, tile)!));
  return months || null;
}

/** Units of wood a year, for ever: so many trees are grown again in one year, but his crew fells no more than six. */
export function woodAYear(trees: number, most: number) {
  return Math.min(most, Math.floor((trees * TREES.wood * 12) / TREES.growsIn + NEARLY));
}
