// What a ditch does to what is there already: streets, homes, flocks, and carts on their way.
import { expect, test } from 'bun:test';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { WATER } from '../src/data/irrigation';
import { HERDS } from '../src/data/land';
import { TERRAIN } from '../src/data/terrain';
import { BLOCK } from '../src/data/text/blocks';
import { FIELD_NAMES, FIELD_SAYS } from '../src/data/text/fieldWater';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { fetch } from '../src/sim/carts';
import { buildTrough, digDitch, previewDitch, removeDitch } from '../src/sim/ditches';
import { add, stockOf } from '../src/sim/goods';
import { doorsOf, isJoined, tilesOf } from '../src/sim/ground';
import { yieldsNow } from '../src/sim/land';
import type { Bld } from '../src/sim/types';
import { at, COAST, coast, MAIN, put, ready } from './small-coast';
import { playWith } from './switches';

playWith({ water: true });
const row = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => at(x + i, y));
const column = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => at(x, y + i));
/** The coast, with a pond on this tile. */
function withPond(x: number, y: number) {
  const t = coast();
  t.map = { ...COAST, terrain: COAST.terrain.slice(), height: COAST.height.slice() };
  t.map.terrain[at(x, y)] = TERRAIN.water;
  t.rebuild(true);
  return t;
}

test('a ditch passes under a street, with planks in its price, and nobody behind it loses his way', () => {
  const t = withPond(20, 16);
  const home = put(t, 'plot', 24, 21);
  const isLinked = (b: Bld) => isJoined(t, [t.map.gate], doorsOf(t, b));
  const { money } = t.state;
  const cut = column(20, 17, 6);
  const quote = previewDitch(t, cut);
  expect(quote.why).toBe('');
  expect(quote.planks).toEqual([at(20, MAIN)]);
  expect(quote.cost).toBe(6 * WATER.dig + WATER.planks);
  expect(digDitch(t, cut)).toBe(true);
  expect(money - t.state.money).toBe(quote.cost);
  expect(isLinked(home)).toBe(true);
  expect(buildTrough(t, at(21, MAIN))).toBe(false);
  expect(buildTrough(t, at(21, MAIN + 1))).toBe(true);
  t.undo();
  // The ditch goes, and the street stays.
  expect(removeDitch(t, cut[0])).toBe(true);
  expect(isLinked(home)).toBe(true);
  expect(t.state.roads[at(20, MAIN)]).toBe(1);
  t.undo();
  t.undo();
  expect(isLinked(home)).toBe(true);
  expect(t.state.money).toBe(money);
  // Not to a halt under it, not under a crossing, and not under its last tile, where a door may be.
  const last = at(20, MAIN);
  expect(previewDitch(t, column(20, 17, 4)).why).not.toBe('');
  t.pave([at(20, MAIN + 1)]);
  expect(previewDitch(t, cut).why).not.toBe('');
  t.undo();
  t.state.roads[at(21, MAIN)] = 0;
  t.rebuild(true);
  expect(previewDitch(t, cut).why).not.toBe('');
  expect(t.state.roads[last]).toBe(1);
});

test('where a flock has too little meadow, a short ditch and a trough earn their price in a year', () => {
  const t = withPond(15, 14);
  const fold = ready(t, 'sheep', 18, 18);
  const wool = () => yieldsNow(t).get(fold.id)!;
  const full = wool();
  // A shepherd between a wood and a town: only part of his grass is left.
  const meadow = fold.land!.slice(Math.ceil(HERDS.sheep.tiles * 0.55));
  t.map.terrain = t.map.terrain.slice();
  for (const [tile, kind] of t.map.terrain.entries())
    if (kind === TERRAIN.meadow && !fold.land!.slice(0, -meadow.length).includes(tile))
      t.map.terrain[tile] = TERRAIN.grass;
  t.rebuild(true);
  const before = wool();
  expect(before).toBeLessThan(0.7 * full);
  const { money } = t.state;
  expect(digDitch(t, row(16, 14, 5))).toBe(true);
  expect(digDitch(t, [at(20, 14), ...column(20, 15, 3)])).toBe(true);
  const dry = wool();
  expect(dry).toBeLessThanOrEqual(before);
  expect(buildTrough(t, at(19, 17))).toBe(true);
  expect(wool()).toBeGreaterThan(before);
  const more = ((wool() - before) / LOAD) * GOOD_DEFS.wool.sells!;
  expect(more).toBeGreaterThan(money - t.state.money);
});

test('the preview says what a flock loses, and what the ditch is for', () => {
  const t = withPond(15, 14);
  const folds = [ready(t, 'sheep', 18, 18), ready(t, 'sheep', 22, 18)];
  const wool = () => folds.map(({ id }) => yieldsNow(t).get(id)!);
  const cut = [...row(16, 14, 8), at(23, 13), at(23, 12), at(23, 11)];
  const before = wool();
  const { loses, says } = previewDitch(t, cut);
  digDitch(t, cut);
  const lost = before.map((units, i) => units - wool()[i]);
  expect(Math.max(...lost)).toBeGreaterThan(0);
  expect(loses.map(({ id, loses: units }) => [id, units])).toEqual(
    folds.flatMap(({ id }, i) => (lost[i] ? [[id, lost[i]]] : [])),
  );
  expect(says).toBe(FIELD_SAYS.noCrop);
});

test('planks, ditch or Undo go away under a loaded cart, and no unit is lost', () => {
  for (const how of ['planks', 'ditch', 'undo']) {
    const t = withPond(20, 16);
    const store = ready(t, 'granary', 24, 17);
    const shop = ready(t, 'food', 13, 21);
    expect(digDitch(t, column(20, 17, 6))).toBe(true);
    add(store, 'beans', 40);
    add(store, 'vegetables', 20);
    fetch(t, shop, 'beans', 40);
    fetch(t, shop, 'vegetables', 20);
    const bridge = at(20, MAIN);
    const isThere = () => t.state.walkers.some((w) => w.units && w.path[w.i] === bridge);
    for (let i = 0; i < 700 && !isThere(); i++) t.step();
    expect(isThere()).toBe(true);
    if (how === 'planks') t.remove(bridge);
    else if (how === 'ditch') removeDitch(t, at(20, 17));
    else expect(t.undo()).toBe(true);
    const onCarts = (good: 'beans' | 'vegetables') =>
      t.state.walkers.reduce((sum, w) => sum + (w.carry === good ? (w.units ?? 0) : 0), 0);
    for (const [good, units] of [
      ['beans', 40],
      ['vegetables', 20],
    ] as const)
      expect(stockOf(t, good) + onCarts(good), `${how} ${good}`).toBe(units);
  }
});

test('a copied block names the ditch that stays behind, and a copy never fills one', () => {
  const t = withPond(20, 16);
  put(t, 'plot', 24, 21);
  digDitch(t, column(20, 17, 6));
  const block = frameBlock(t, at(18, MAIN), at(25, MAIN + 2))!;
  expect(block.skipped).toContainEqual({ what: FIELD_NAMES.ditch, why: BLOCK.fixed });
  expect(block.roads).toContain(at(20, MAIN));
  // The whole copy would lie over the ditch: nothing of it comes on a dug tile.
  t.pave(row(14, 18, 5));
  const plan = proposeBlock(t, block, at(14, 18))!;
  const cuts = new Set(column(20, 17, 6));
  expect(plan.roads.length).toBeGreaterThan(0);
  expect([...plan.roads, ...plan.buildings.flatMap((b) => tilesOf(t, b))].filter((i) => cuts.has(i))).toEqual(
    [],
  );
  expect(plan.problem).toBe('');
  const before = JSON.stringify(t.state.freePlay!.irrigation);
  expect(buildBlock(t, plan)).toBe(true);
  expect(JSON.stringify(t.state.freePlay!.irrigation)).toBe(before);
});
