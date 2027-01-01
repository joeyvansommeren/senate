// Trees on the ground of a great work. Stakes and a cord may stand between them. When the first stage begins its builders fell them,
// and that wood goes into the work before any cart brings some. If the work is ever taken away, trees grow there again.

import { LIKES } from '../data/gods';
import { FORESTER, LOAD } from '../data/goods';
import { TREE_WOOD } from '../data/greatWorks';
import { TREES } from '../data/land';
import { TERRAIN } from '../data/terrain';
import { treeChanged } from './beauty';
import { groundOf } from './clearing';
import { templeOfGod } from './gods';
import { countMade } from './goods';
import { tilesIn, tilesOf } from './ground';
import { giveBack } from './places';
import type { Town } from './town';
import { isGrown, isWithin, oaksOfPigs } from './trees';
import type { Bld } from './types';

const isWood = (t: Town, tile: number) => t.map.terrain[tile] === TERRAIN.wood;
/** The trees that the builders would fell for this work: none any more when they did. */
export const treesUnder = (t: Town, b: Pick<Bld, 'kind' | 'x' | 'y' | 'front'>) =>
  tilesOf(t, b).filter((tile) => isWood(t, tile));

/** Why the trees on these tiles must stay: pigs live below them, a woodman lives from them, or Diana looks at them. */
export function treesStay(t: Town, tiles: number[]): 'pigOaks' | 'lastTrees' | 'dianaTrees' | undefined {
  const trees = tiles.filter((tile) => isWood(t, tile));
  if (!trees.length) return undefined;
  const oaks = oaksOfPigs(t);
  if (trees.some((tile) => oaks.has(tile))) return 'pigOaks';
  const under = new Set(trees);
  /** So many trees are within reach of this place now, and then. */
  const count = (place: Bld, within: number, counts: (tile: number) => boolean) => {
    const { size } = t.map;
    let [now, then] = [0, 0];
    for (let y = Math.max(0, place.y - within - 1); y < Math.min(size, place.y + within + 6); y++)
      for (let x = Math.max(0, place.x - within - 1); x < Math.min(size, place.x + within + 6); x++) {
        const tile = y * size + x;
        if (!isWithin(t, place, tile, within) || !counts(tile)) continue;
        now++;
        if (!under.has(tile)) then++;
      }
    return { now, then };
  };
  for (const hut of t.listOf('forester', ['forester'])) {
    const { now, then } = count(hut, FORESTER.within, (tile) => isWood(t, tile));
    if (then < FORESTER.trees && then < now) return 'lastTrees';
  }
  const diana = templeOfGod(t, 'diana');
  if (diana) {
    const { trees: likes } = LIKES;
    const { now, then } = count(diana, likes.within, (tile) => isWood(t, tile) && isGrown(t, tile));
    if (then < likes.count && then < now) return 'dianaTrees';
  }
  return undefined;
}
export const treesStayAt = (t: Town, x: number, y: number, size: Parameters<typeof tilesIn>[3]) =>
  treesStay(t, tilesIn(t, x, y, size));

/** Units of wood in these trees. A young one gives none. */
const woodIn = (t: Town, tiles: number[]) => tiles.filter((tile) => isGrown(t, tile)).length * TREES.wood;
/** The builders are there and begin with the trees. */
export function fellTrees(t: Town, b: Bld, wanted: number) {
  const tiles = treesUnder(t, b);
  if (!tiles.length) return;
  const work = b.work!;
  const wood = woodIn(t, tiles);
  const into = Math.min(wood, Math.max(0, wanted - (work.got.wood ?? 0)));
  const over = Math.min(wood - into, TREE_WOOD.stores * LOAD);
  const { felled } = t.state.freePlay!;
  const young: Record<number, number> = {};
  for (const tile of tiles) {
    if (felled[tile] === undefined) treeChanged(t, tile, -1);
    else young[tile] = felled[tile];
    delete felled[tile];
  }
  t.state.cleared = [...(t.state.cleared ?? []), ...tiles];
  t.map = groundOf(t.map, t.state);
  work.trees = { tiles, into, over, ...(Object.keys(young).length && { young }) };
  if (into) work.got.wood = (work.got.wood ?? 0) + into;
  countMade(t, 'wood', into);
  t.rebuild();
}
/** The first stage is done. What the work did not need goes to the stores, as far as they have room. */
export function storeLogs(t: Town, b: Bld) {
  const trees = b.work!.trees;
  delete trees?.young;
  if (!trees?.over) return;
  countMade(t, 'wood', trees.over - giveBack(t, 'wood', trees.over));
  trees.over = 0;
}
/** Those of a giant in its first stage are its own and those of the small one. */
function allTrees({ work }: Bld): NonNullable<Bld['work']>['trees'] {
  const old = work?.small?.trees;
  if (!old) return work?.trees;
  return { into: 0, over: 0, ...work!.trees, tiles: [...old.tiles, ...(work!.trees?.tiles ?? [])] };
}
/** The work is gone. "asBefore": the player takes back that he began, so the same trees stand there, each as old as it is. Else all of
 * them begin to grow. */
export function treesReturn(t: Town, b: Bld, asBefore: boolean) {
  const trees = asBefore ? b.work?.trees : allTrees(b);
  if (!trees) return;
  const gone = new Set(trees.tiles);
  const cleared = (t.state.cleared ?? []).filter((tile) => !gone.has(tile));
  if (cleared.length) t.state.cleared = cleared;
  else delete t.state.cleared;
  t.map = groundOf(t.map, t.state);
  const { felled } = t.state.freePlay!;
  for (const tile of trees.tiles) {
    const cutAt = asBefore ? trees.young?.[tile] : t.month();
    if (cutAt === undefined) treeChanged(t, tile, 1);
    else felled[tile] = cutAt;
  }
  if (asBefore) countMade(t, 'wood', -trees.into);
}
/** He takes the removal back: the work stands again, and no tree does. */
export function clearAgain(t: Town, b: Bld) {
  const trees = allTrees(b);
  if (!trees) return;
  const { felled } = t.state.freePlay!;
  for (const tile of trees.tiles) {
    // It may have grown up in the meantime.
    if (felled[tile] === undefined) treeChanged(t, tile, -1);
    delete felled[tile];
  }
  t.state.cleared = [...(t.state.cleared ?? []), ...trees.tiles];
  t.map = groundOf(t.map, t.state);
}
