import { CLEAR_COST } from '../data/rules';
import { DEEP, TERRAIN, TREE } from '../data/terrain';
import { partnersOf } from '../data/trade';
import { treeChanged } from './beauty';
import { note } from './coins';
import { returnBids } from './forum';
import { isTaken } from './ground';
import { rockAt } from './stoneLand';
import type { Town } from './town';
import type { MapDef, State } from './types';

// A preview can start with another town's map. Always apply the list to the original ground.
const original = new WeakMap<MapDef, MapDef>();
/** The map itself, for one with more partners. */
const home = new WeakMap<MapDef, MapDef>();
export function groundOf(
  map: MapDef,
  { cleared = [], levelled }: Pick<State, 'cleared' | 'levelled'>,
): MapDef {
  const base = original.get(map) ?? map;
  if (!cleared.length && !levelled) return base;
  const terrain = base.terrain.slice();
  const trees = base.trees?.slice();
  for (const tile of cleared) {
    terrain[tile] = TERRAIN.grass;
    if (trees) trees[tile] = TREE.none;
  }
  const height = levelled ? base.height.slice() : base.height;
  for (const [tile, level] of Object.entries(levelled ?? {})) height[Number(tile)] = level;
  const own = { ...base, terrain, trees, height };
  original.set(own, base);
  return own;
}

const joined = new WeakMap<MapDef, Map<string, MapDef>>();
/** The land of a saved town: what was cleared there, and who came to its inn and its port. The same object each time. */
export function mapOfTown(map: MapDef, state: State): MapDef {
  const base = home.get(original.get(map) ?? map) ?? original.get(map) ?? map;
  const guests = state.freePlay?.posts?.partners;
  if (!Array.isArray(guests) || !guests.length) return groundOf(base, state);
  const key = guests.join();
  const all = joined.get(base) ?? new Map<string, MapDef>();
  joined.set(base, all);
  let own = all.get(key);
  if (!own) {
    own = { ...base, partners: [...partnersOf(base), ...guests] };
    home.set(own, base);
    all.set(key, own);
  }
  return groundOf(own, state);
}

export function canClear(map: MapDef, tile: number) {
  const land = map.terrain[tile];
  return land === TERRAIN.wood || (land === TERRAIN.rock && !rockAt(map, tile));
}

/** A hill that was cut for a great work is lower than on the map, and nowhere else. */
export function validCuts({ levelled, freePlay }: State, map: MapDef) {
  if (levelled === undefined) return true;
  const { height, terrain } = original.get(map) ?? map;
  if (!freePlay || !levelled || typeof levelled !== 'object' || Array.isArray(levelled)) return false;
  const all = Object.entries(levelled);
  return (
    all.length > 0 &&
    all.every(
      ([tile, level]) =>
        String(Number(tile)) === tile &&
        height[Number(tile)] !== undefined &&
        !DEEP.includes(terrain[Number(tile)]) &&
        Number.isInteger(level) &&
        level >= 0 &&
        level < height[Number(tile)],
    )
  );
}
export function validClearings({ cleared, freePlay }: State, map: MapDef) {
  if (cleared === undefined) return true;
  map = original.get(map) ?? map;
  return (
    Array.isArray(cleared) &&
    cleared.length <= map.terrain.length &&
    new Set(cleared).size === cleared.length &&
    cleared.every(
      (tile) => Number.isInteger(tile) && canClear(map, tile) && freePlay?.felled?.[tile] === undefined,
    )
  );
}

export function clearGround(t: Town, tile: number) {
  if (!canClear(t.map, tile) || t.state.money - CLEAR_COST < t.creditLimit) return false;
  const tree = t.map.terrain[tile] === TERRAIN.wood;
  const felled = t.state.freePlay?.felled;
  const cut = felled?.[tile];
  if (felled) delete felled[tile];
  if (tree && cut === undefined) treeChanged(t, tile, -1);
  t.state.cleared ??= [];
  t.state.cleared.push(tile);
  t.map = groundOf(t.map, t.state);
  t.state.money -= CLEAR_COST;
  note(t, 'building', -CLEAR_COST);
  const since = t.state.tick;
  // Nobody gets coins for a tree that he puts back.
  const gives = () => t.backFor(since, CLEAR_COST, () => 0);
  const undo = () => {
    const { coins } = gives();
    const list = t.state.cleared!;
    list.splice(list.indexOf(tile), 1);
    if (!list.length) delete t.state.cleared;
    t.map = groundOf(t.map, t.state);
    if (felled && cut !== undefined) felled[tile] = cut;
    if (tree && cut === undefined) treeChanged(t, tile, 1);
    returnBids(t, 'building', coins, since);
    t.state.money += coins;
    note(t, 'building', coins);
    t.rebuild();
  };
  t.remember(Object.assign(undo, { gives }), () => isTaken(t, [tile]));
  t.rebuild();
  return true;
}
