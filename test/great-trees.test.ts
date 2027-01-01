import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { TREE_WOOD } from '../src/data/greatWorks';
import { TREES } from '../src/data/land';
import { FREE_MAPS } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { flow } from '../src/sim/goods';
import { treesStay, treesUnder } from '../src/sim/greatTrees';
import { whyNotBegin } from '../src/sim/greatWorks';
import { placeProblem, tileAt, tilesOf } from '../src/sim/ground';
import { treeAge } from '../src/sim/trees';
import { isWhole } from '../src/sim/whole';
import { amongTrees, build, greatTown, live, treesAt } from './great-town';

test('stakes stand between trees, and nothing falls before the builders are there', () => {
  const { t, b, trees } = amongTrees();
  expect(treesUnder(t, b)).toHaveLength(trees);
  const { map } = t;
  expect(t.startStage(b.id, undefined, 'jupiter')).toBe('');
  live(t, 1);
  expect(treesUnder(t, b)).toHaveLength(trees);
  expect(t.map).toBe(map);
  // He may still take it back, and no tree knows of it.
  t.undo();
  expect(b.work!.running).toBe(false);
  expect(treesUnder(t, b)).toHaveLength(trees);
});

test('in the first stage they fall: the wood goes into the work, and some of the rest to the stores', () => {
  const { t, b, trees, store } = amongTrees();
  store.stock.wood = 0;
  const made = flow(t, 'wood').made;
  t.startStage(b.id, undefined, 'jupiter');
  for (let i = 0; i < 40 && !b.work!.trees; i++) live(t, 0.1);
  const cut = b.work!.trees!;
  expect(cut.tiles).toHaveLength(trees);
  expect(cut.into).toBe(3 * LOAD);
  expect(b.work!.got.wood).toBe(3 * LOAD);
  expect(cut.over).toBe(Math.min(trees * TREES.wood - 3 * LOAD, TREE_WOOD.stores * LOAD));
  expect(treesUnder(t, b)).toEqual([]);
  expect(isWhole(t.state, t.map)).toBe(true);
  live(t, 8);
  expect(b.work!.done).toBe(1);
  expect(b.work!.trees!.over).toBe(0);
  expect(flow(t, 'wood').made).toBeGreaterThanOrEqual(made + 3 * LOAD);
  expect(isWhole(t.state, t.map)).toBe(true);
}, 20000);

test('he takes back the first stage: the same trees stand, and their wood is no wood', () => {
  const { t, b, trees, store } = amongTrees();
  store.stock.wood = 0;
  t.startStage(b.id, undefined, 'jupiter');
  for (let i = 0; i < 40 && !b.work!.trees; i++) live(t, 0.1);
  t.undo();
  expect(b.work!.running).toBe(false);
  expect(b.work!.trees).toBeUndefined();
  const again = treesUnder(t, b);
  expect(again).toHaveLength(trees);
  for (const tile of again) expect(treeAge(t, tile)).toBe(TREES.growsIn);
  expect(store.stock.wood ?? 0).toBe(0);
  expect(t.state.cleared).toBeUndefined();
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('without the work trees begin to grow again, and undo brings both back', () => {
  const { t, b, trees } = amongTrees();
  t.startStage(b.id, undefined, 'jupiter');
  for (let i = 0; i < 40 && !b.work!.trees; i++) live(t, 0.1);
  const { tiles } = b.work!.trees!;
  expect(t.remove(tileAt(t, b.x, b.y))).toBe(true);
  expect(tiles.map((tile) => treeAge(t, tile))).toEqual(new Array(trees).fill(0));
  expect(isWhole(t.state, t.map)).toBe(true);
  t.undo();
  expect(t.bld(b.id)).toBeDefined();
  expect(treesUnder(t, t.bld(b.id)!)).toEqual([]);
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('oaks of pigs, the last trees of a woodman and those of Diana stay', () => {
  const { t, b } = amongTrees();
  const own = treesUnder(t, b);
  expect(treesStay(t, own)).toBeUndefined();
  const pigs = build(t, 'store', [b.x, b.y]);
  Object.assign(pigs, { kind: 'pigs', stock: {} });
  t.rebuild(true);
  pigs.land = [own[0]];
  expect(treesStay(t, own)).toBe('pigOaks');
  // They came after the stakes, and now he hears it before he presses.
  expect(whyNotBegin(t, b, 'jupiter')).toContain('pigs');
  pigs.kind = 'forester';
  delete pigs.land;
  // The hut knows only the trees of this plot.
  Object.assign(pigs, { x: b.x + 3, y: b.y + 3 });
  const all = t.map.terrain.map((land, tile) =>
    land === TERRAIN.wood && !own.includes(tile) ? TERRAIN.grass : land,
  );
  t.map = { ...t.map, terrain: all };
  t.rebuild(true);
  expect(treesStay(t, own)).toBe('lastTrees');
});

test('with trees every map has far more ground for the giants to come', () => {
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 12 });
    let [open, wooded] = [0, 0];
    for (let y = 0; y < map.size - 8; y += 2)
      for (let x = 0; x < map.size - 8; x += 2)
        if (!placeProblem(t, 'greatTemple', x, y)) treesAt(t, x, y) ? wooded++ : open++;
    expect(wooded).toBeGreaterThan(open / 4);
  }
}, 20000);

test('a save with nonsense about trees is refused', () => {
  const { t, b } = amongTrees();
  t.startStage(b.id, undefined, 'jupiter');
  for (let i = 0; i < 40 && !b.work!.trees; i++) live(t, 0.1);
  const { trees } = b.work!;
  for (const wrong of [{ tiles: [], into: 0, over: 0 }, { ...trees, into: -1 }, { tiles: tilesOf(t, b) }]) {
    b.work!.trees = wrong as never;
    expect(isWhole(t.state, t.map)).toBe(false);
  }
});
