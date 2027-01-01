// A town with people enough for a great work, for the tests of the camp and its builders.
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { gapTo, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';

/** The nearest free place to this point, with a street to it. */
export function build(t: Town, kind: Kind, near: [number, number]): Bld {
  const { size } = t.map;
  for (let r = 0; r < size; r++)
    for (let y = Math.max(0, near[1] - r); y <= Math.min(size - 1, near[1] + r); y++)
      for (let x = Math.max(0, near[0] - r); x <= Math.min(size - 1, near[0] + r); x++) {
        if (Math.max(Math.abs(x - near[0]), Math.abs(y - near[1])) !== r) continue;
        const why = placeProblem(t, kind, x, y);
        if (why && why !== 'street') continue;
        const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
        if (!gap || (gap.length && !t.pave(gap))) continue;
        const b = t.place(kind, x, y);
        if (b) return Object.assign(b, { site: 0 });
      }
  throw new Error(`no place for ${kind}`);
}
export function greatTown({ homes = 20, map = VALLEY as MapDef, floors = 3 } = {}) {
  const t = new Town(map, 'freePlay');
  t.state.money = 20000;
  t.state.freePlay!.card = -1;
  t.pause(1, true);
  const near = xyOf(t, map.places.placeA ?? map.gate);
  for (let i = 0; i < homes; i++)
    Object.assign(build(t, 'plot', near), {
      live: true,
      q: 2,
      floors,
      got: { food: 999, bread: 999, goods: 999, yard: 999, watch: 999 },
      pantry: { bread: 9999, beans: 9999 },
    });
  const granary = build(t, 'granary', near);
  granary.stock.grain = 30 * LOAD;
  const store = build(t, 'store', near);
  t.rebuild(true);
  return { t, near, store, granary };
}
/** All that a stage can ask for lies in the store. */
export const fill = (store: Bld) =>
  Object.assign(store.stock, { stone: 80, brick: 80, wood: 80, clay: 80, bronze: 80, pottery: 40 });
export const live = (t: Town, months: number, each = () => {}) => {
  for (let i = 0; i < months * MONTH; i++) {
    t.step();
    t.news.length = 0;
    each();
  }
};

/** The old channel of the town, finished: it brings the first water. */
export function withChannel(t: Town, near: [number, number]) {
  const conduit = t.state.blds.find(({ kind }) => kind === 'conduit') ?? build(t, 'conduit', near);
  conduit.work = { done: 3, running: false, ticksLeft: 0, got: {} };
  t.rebuild(true);
}

export const treesAt = (t: Town, x: number, y: number) =>
  tilesIn(t, x, y, 8).filter((tile) => t.map.terrain[tile] === TERRAIN.wood).length;
/** A Municipium with stakes for a great temple between many trees. */
export function amongTrees() {
  const town = greatTown({ homes: 36 });
  const { t, near } = town;
  t.state.freePlay!.rank = 4;
  let best: { x: number; y: number; trees: number } | undefined;
  for (let y = 0; y < t.map.size - 8; y++)
    for (let x = 0; x < t.map.size - 8; x++) {
      const trees = treesAt(t, x, y);
      if (trees < 5 || trees <= (best?.trees ?? 0) || placeProblem(t, 'greatTemple', x, y)) continue;
      if (gapTo(t, new Set(tilesIn(t, x, y, 8)))) best = { x, y, trees };
    }
  const { x, y, trees } = best!;
  t.pave(gapTo(t, new Set(tilesIn(t, x, y, 8)))!);
  const b = t.place('greatTemple', x, y)!;
  build(t, 'camp', [x, y]);
  t.state.money = 20000;
  return { ...town, b, trees, near };
}
