import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { MODES } from '../src/data/modes';
import { STREET_COST } from '../src/data/rules';
import { BLOCK } from '../src/data/text/blocks';
import { PLACE_PROBLEMS } from '../src/data/text/rules';
import { placePiece } from '../src/sim/beautyBuildings';
import { pieceAt, piecesOf } from '../src/sim/beautyLayout';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { tilesOf } from '../src/sim/ground';
import { newBuilding } from '../src/sim/town';
import { potter } from './beauty-town';
import { ready } from './crossing-town';
import { put } from './small-valley';
import { inOldTown } from './switches';

function street() {
  const { t, at, store } = potter();
  Object.defineProperty(t, 'rules', { value: { ...MODES.freePlay, blocks: true } });
  const path = Array.from({ length: 7 }, (_, i) => at(3 + i, 10));
  t.pave(path);
  const home = put(t, 'plot', 3, 8);
  Object.assign(home, { live: true, q: 2, floors: 3 });
  put(t, 'well', 5, 9);
  const shop = put(t, 'food', 6, 9);
  shop.stock.grain = 20;
  // A hand-drawn round replaces the automatic one.
  t.state.beats = [];
  t.addBeat([...path, ...path.slice(1, -1).reverse()]);
  expect(placePiece(t, 'arbour', at(7, 8))).toBeTruthy();
  expect(placePiece(t, 'paintedWall', at(7, 8), at(7, 7))).toBeTruthy();
  const block = frameBlock(t, at(9, 10), at(3, 8))!;
  return { t, at, block, store };
}

test('the switch keeps the tool closed', () => {
  const { t } = potter();
  Object.defineProperty(t, 'rules', { value: { ...MODES.freePlay, blocks: false } });
  expect(frameBlock(t, 0, 1)).toBeNull();
});

test('each turn keeps the whole footprint, garden wall and walk. One undo returns the money, land and goods', () => {
  for (let turn = 0; turn < 4; turn++) {
    const { t, at, block, store } = street();
    const before = JSON.stringify(t.state);
    const revision = t.revision;
    const plan = proposeBlock(t, block, at(14, 5), turn)!;
    expect(plan.skipped).toEqual([]);
    expect(plan.homes).toBe(1);
    expect(plan.reach).toMatchObject({ food: 1, water: 1 });
    expect(plan.waterEnough).toBe(true);
    expect(plan.problem).toBe('');
    expect(JSON.stringify(t.state)).toBe(before);
    expect(t.revision).toBe(revision);
    const { money, blds, roads, beats } = structuredClone(t.state);
    const stock = { ...store.stock };
    expect(buildBlock(t, plan)).toBe(true);
    const [plot, well, shop] = t.state.blds.slice(blds.length);
    expect([plot.x, plot.y]).toEqual(
      [
        [14, 5],
        [15, 5],
        [19, 6],
        [14, 10],
      ][turn],
    );
    expect(tilesOf(t, plot).every((i) => t.buildingAt[i] === plot.id)).toBe(true);
    expect(plot).toMatchObject({ live: false, floors: 0, q: 0, stock: {} });
    expect(well.site).toBeGreaterThan(0);
    expect(shop.stock).toEqual({});
    expect(shop.beats).toEqual([t.state.beats.at(-1)!.id]);
    expect(t.state.beats.at(-1)!.broken).toBe(false);
    const wall = plan.pieces[1];
    expect(pieceAt(t, wall.tile, wall.across)?.kind).toBe('paintedWall');
    expect(pieceAt(t, wall.tile)?.kind === 'arbour' || pieceAt(t, wall.across!)?.kind === 'arbour').toBe(
      true,
    );
    expect(t.state.money).toBe(money - plan.cost.coins);
    expect(store.stock.wood).toBe(stock.wood! - plan.cost.wood);
    t.undo();
    expect(t.state.money).toBe(money);
    expect(t.state.roads).toEqual(roads);
    expect(t.state.beats).toEqual(beats);
    expect(t.state.blds.map((b) => b.id)).toEqual(blds.map((b) => b.id));
    expect(store.stock).toEqual(stock);
    expect(piecesOf(t)).toHaveLength(2);
  }
});

test('missing coins or wood and a changed site never leave half a block', () => {
  for (const reason of ['coins', 'wood', 'taken']) {
    const { t, at, block, store } = street();
    const plan = proposeBlock(t, block, at(14, 5))!;
    if (reason === 'coins') t.state.money = t.creditLimit + plan.cost.coins - 1;
    if (reason === 'wood') store.stock.wood = 0;
    if (reason === 'taken') t.pave([at(14, 5)]);
    const before = JSON.stringify(t.state);
    expect(buildBlock(t, plan)).toBe(false);
    expect(JSON.stringify(t.state)).toBe(before);
    const fresh = proposeBlock(t, block, at(14, 5))!;
    if (reason === 'taken') {
      expect(fresh.skipped.some((s) => s.why === PLACE_PROBLEMS.taken)).toBe(true);
      expect(fresh.homes).toBe(0);
    } else expect(fresh.problem).toContain(reason);
  }
});

test('a broken walk stays out, old streets cost nothing and an edge cannot wrap', () => {
  const { t, at, block } = street();
  const plan = proposeBlock(t, block, at(40, 24))!;
  expect(plan.rounds).toHaveLength(0);
  expect(plan.skipped.some((s) => s.why === BLOCK.broken)).toBe(true);
  expect(plan.roads).toHaveLength(4);
  expect(plan.roads.every((i) => i % t.map.size >= 40)).toBe(true);
  const before = proposeBlock(t, block, at(14, 5))!;
  t.pave([at(14, 7)]);
  expect(proposeBlock(t, block, at(14, 5))!.cost.coins).toBe(before.cost.coins - STREET_COST);
  // Half of a home goes with the frame, and less than half stays.
  expect(frameBlock(t, at(3, 8), at(3, 10))!.buildings.map((b) => b.kind)).toEqual(['plot']);
  expect(frameBlock(t, at(3, 9), at(3, 10))!.buildings).toEqual([]);
  expect(frameBlock(t, at(3, 9), at(3, 10))!.leaves).toHaveLength(1);
});

test('a bridge, its ramps and its round do not become streets on the other side', () => {
  const { t, from, to } = ready('timberLow');
  // The rules of a town that knows salt or iron inherit from others, and a spread would lose all of those.
  Object.defineProperty(t, 'rules', { value: Object.create(t.rules, { blocks: { value: true } }) });
  const walk = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  expect(t.addBeat([...walk, ...walk.slice(1, -1).reverse()])?.broken).toBe(false);
  const block = frameBlock(t, from, to)!;
  expect(block.roads).toEqual([]);
  expect(block.rounds).toEqual([]);
  expect(block.skipped.map((s) => s.what)).toEqual([BLOCK.crossing, BLOCK.round]);
});

test(
  'great works and quays stay, a field needs farmland, a store starts empty',
  inOldTown(() => {
    const { t, at } = street();
    for (const [i, kind] of (['temple', 'quay', 'store', 'farm'] as const).entries()) {
      const b = newBuilding(t.state.next++, kind, 4 + i * 4, 33);
      if (kind === 'store') b.stock.wood = 99;
      t.state.blds.push(b);
    }
    t.rebuild();
    t.pave(Array.from({ length: 16 }, (_, i) => at(4 + i, 32)));
    const block = frameBlock(t, at(4, 32), at(19, 36))!;
    expect(block.buildings.map((b) => b.kind)).toEqual(['store', 'farm']);
    const plan = proposeBlock(t, block, at(2, 12))!;
    expect(plan.skipped.some((s) => s.why === BLOCK.field)).toBe(true);
    expect(plan.buildings.map((b) => b.kind)).toEqual(['store']);
    expect(buildBlock(t, plan)).toBe(true);
    expect(t.state.blds.at(-1)!.stock).toEqual({});
    expect(proposeBlock(t, block, at(9, 38))!.buildings.some((b) => b.kind === 'farm')).toBe(true);
  }),
);

test('each new fountain takes its share of the same supply', () => {
  const { t, at } = street();
  for (let i = 0; i < 2; i++) put(t, 'fountain', 10 + i, 19);
  const block = frameBlock(t, at(10, 19), at(11, 20))!;
  const plan = proposeBlock(t, block, at(15, 9))!;
  expect(plan.waterEnough).toBe(false);
  expect(plan.cost.water).toBe(BUILDINGS.fountain.water!);
  expect(plan.skipped).toHaveLength(1);
});
