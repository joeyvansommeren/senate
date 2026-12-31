import { expect, test } from 'bun:test';
import { beautyOf, beautyWord } from '../src/sim/beauty';
import { buildDesign, pieceAt, placePiece } from '../src/sim/beautyBuildings';
import { hasGate, piecesOf } from '../src/sim/beautyLayout';
import { proposeAvenue, proposeGarden, proposeLine, proposeSquare } from '../src/sim/beautyPlans';
import { doorsOf } from '../src/sim/ground';
import { saveTown } from '../src/sim/save';
import { potter } from './beauty-town';
import { put } from './small-valley';

test('a square names the homes it helps and the whole price, without spending or making an undo', () => {
  const { t, at, store } = potter();
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, { live: true, floors: 1 });
  const text = saveTown(t);
  const old = t.revision;
  const proposal = proposeSquare(t, at(9, 14), at(13, 17));
  expect(proposal.problem).toBe('');
  expect(proposal.pleasant).toBe(1);
  expect(proposal.changes).toContainEqual({ id: home.id, from: 'Plain', to: 'Pleasant' });
  expect(proposal.cost.wood).toBeGreaterThan(0);
  expect(proposal.cost.pottery).toBeGreaterThan(0);
  expect(saveTown(t)).toBe(text);
  expect(t.revision).toBe(old);
  const before = t.state.money;
  expect(buildDesign(t, proposal)).toHaveLength(20);
  expect(beautyWord(beautyOf(t, home))).toBe('Pleasant');
  expect(store.stock.wood).toBe(120 - proposal.cost.wood);
  expect(t.state.money).toBe(before - proposal.cost.coins);
  t.undo();
  expect(piecesOf(t)).toHaveLength(0);
  expect(t.state.money).toBe(before);
  expect(store.stock).toEqual({ wood: 120, pottery: 160 });
  t.undo();
  expect(t.bld(home.id)).toBeUndefined();
});

test('all three square layouts keep a street and its doors open', () => {
  const { t, at } = potter();
  const well = put(t, 'well', 10, 19);
  const old = doorsOf(t, well);
  for (const style of ['open', 'shaded', 'sacred'] as const) {
    const plan = proposeSquare(t, at(13, 22), at(9, 18), style);
    expect(plan.problem).toBe('');
    expect(buildDesign(t, plan)).toBeTruthy();
    expect(pieceAt(t, at(10, 20))?.kind).toBe('paving');
    expect(pieceAt(t, at(10, 19))).toBeUndefined();
    expect(doorsOf(t, well)).toEqual(old);
    expect(t.state.roads[at(10, 20)]).toBe(1);
    t.undo();
  }
});

test('a garden opens onto the street, puts water in the middle and prices care as well as goods', () => {
  const { t, at, conduit } = potter();
  for (const style of ['formal', 'orchard', 'water'] as const) {
    const plan = proposeGarden(t, at(10, 15), at(14, 19), style);
    expect(plan.problem).toBe('');
    expect(plan.cost.water).toBeGreaterThan(0);
    expect(plan.cost.gardenTiles).toBeGreaterThan(0);
    expect(plan.hands).toBe(3);
    expect(plan.pieces.find((p) => p.tile === at(12, 17))?.kind).toBe('pool');
    expect(plan.pieces.find((p) => p.tile === at(12, 19))?.kind).toBe('paving');
    expect(plan.pieces.find((p) => p.tile === at(10, 19))?.kind).toBe('hedge');
    expect(plan.pieces.filter((p) => p.kind === 'pool').length).toBe(style === 'water' ? 5 : 1);
  }
  conduit.work!.done = 0;
  t.rebuild();
  const plan = proposeGarden(t, at(10, 17), at(12, 19));
  // No water: a clipped bush stands in the middle, and nothing is dry.
  expect([plan.dry, plan.cost.water]).toEqual([0, 0]);
  expect(plan.pieces.find((p) => p.tile === at(11, 18))?.kind).toBe('clippedBird');
  expect(buildDesign(t, plan)).toHaveLength(9);
  expect(t.remove(at(10, 17))).toBe(true);
  expect(placePiece(t, 'plane', at(10, 17))).toBeTruthy();
  t.undo();
  t.undo();
  t.undo();
  expect(piecesOf(t)).toHaveLength(0);
});

test('a formal garden has four parts round its basin, and no bed is larger than two by two', () => {
  const { t, at } = potter();
  const plants = ['herbs', 'roses'];
  for (const [width, height] of [
    [5, 5],
    [7, 6],
    [7, 7],
    [9, 9],
    [11, 9],
  ]) {
    const [left, top] = [8, 20 - height];
    const plan = proposeGarden(t, at(left, top), at(left + width - 1, 19));
    const kinds = new Map(plan.pieces.map((p) => [p.tile, p.kind]));
    const kindAt = (x: number, y: number) => kinds.get(at(x, y));
    const [middle, row] = [left + Math.floor((width - 1) / 2), top + Math.floor((height - 1) / 2)];
    expect(kindAt(middle, row)).toBe('pool');
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      expect(['paving', 'fruitPot']).toContain(kindAt(middle + dx, row + dy)!);
    for (let y = top; y < top + height; y++)
      for (let x = left; x < left + width; x++) {
        const kind = kindAt(x, y)!;
        if (!plants.includes(kind)) continue;
        expect(kindAt(x + 1, y) === kind && kindAt(x + 2, y) === kind).toBe(false);
        expect(kindAt(x, y + 1) === kind && kindAt(x, y + 2) === kind).toBe(false);
      }
    // As before it had paths: a field of herbs inside the same hedge.
    const field = 6 * (width - 2) * (height - 2) + 4 * (2 * (width + height) - 5) + 20;
    expect(plan.cost.coins).toBeLessThan(field * 1.2);
    expect(plan.cost.coins).toBeGreaterThan(field * 0.8);
  }
});

test('an avenue buys only missing streets, leaves gaps at corners, and undoes in one step', () => {
  const { t, at } = potter();
  const money = t.state.money;
  put(t, 'well', 13, 19);
  t.pave([at(15, 19)]);
  const past = proposeAvenue(t, at(10, 20), at(18, 20));
  expect(past.roads).toEqual([]);
  const has = (x: number, y: number) => past.pieces.some((p) => p.tile === at(x, y));
  // The side street keeps its corner. Opposite the well and opposite the side street the row goes on.
  expect([has(13, 19), has(13, 21), has(15, 19), has(15, 21)]).toEqual([false, true, false, true]);
  const plan = proposeAvenue(t, at(7), at(18));
  expect(plan.roads).toHaveLength(12);
  expect(plan.pieces.filter((p) => p.kind === 'urn')).toHaveLength(4);
  expect(plan.pieces.filter((p) => p.kind === 'kerb')).toHaveLength(8);
  const before = t.state.money;
  expect(before).toBeLessThan(money);
  expect(buildDesign(t, plan)).toBeTruthy();
  expect(t.state.money).toBe(before - plan.cost.coins);
  expect(t.state.roads[at(11)]).toBe(1);
  t.undo();
  expect(t.state.money).toBe(before);
  expect(t.state.roads[at(11)]).toBe(0);
  expect(pieceAt(t, at(10, 9))).toBeUndefined();
});

test('a line crosses a street with a gate, or runs along either border, in both directions', () => {
  const { t, at } = potter();
  const line = proposeLine(t, at(8, 21), at(8, 18), 'pergola');
  expect(line.cost.wood).toBe(12);
  expect(buildDesign(t, line)).toHaveLength(4);
  expect(hasGate(t, pieceAt(t, at(8, 20))!)).toBe(true);
  t.undo();
  for (const kind of ['wall', 'paintedWall'] as const) {
    const wall = proposeLine(t, at(8), at(12), kind, 'north');
    expect(wall.cost.pottery).toBe(10);
    expect(buildDesign(t, wall)).toHaveLength(5);
    expect(pieceAt(t, at(8), at(8, 9))!.kind).toBe(kind);
    t.undo();
  }
  expect(proposeLine(t, at(8), at(12, 12), 'hedge').problem).not.toBe('');
  expect(proposeLine(t, at(0, 0), at(2, 0), 'wall', 'north').problem).not.toBe('');
});

test('a stale or unaffordable plan never builds half a garden', () => {
  const { t, at, store } = potter();
  const plan = proposeSquare(t, at(9), at(12, 13));
  placePiece(t, 'plane', at(10, 11));
  const before = saveTown(t);
  expect(buildDesign(t, plan)).toBeNull();
  expect(saveTown(t)).toBe(before);
  store.stock.pottery = 0;
  const short = proposeSquare(t, at(18), at(20, 12));
  expect(short.cost.pottery).toBeGreaterThan(0);
  expect(short.problem).toContain('pottery');
  expect(buildDesign(t, short)).toBeNull();
});

test('a square can be priced and its change counted while the pottery is still in the kiln', () => {
  const { t, at, store } = potter();
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, { live: true, floors: 1 });
  store.stock.pottery = 0;
  const plan = proposeSquare(t, at(9, 14), at(13, 17));
  expect(plan.problem).toContain('pottery');
  expect(plan.report).toBe('1 home becomes Pleasant.');
  expect(plan.pleasant).toBe(1);
  expect(buildDesign(t, plan)).toBeNull();
  expect(piecesOf(t)).toHaveLength(0);
});

test('paving a street through an existing hedge opens a gate until undo', () => {
  const { t, at } = potter();
  const hedge = placePiece(t, 'hedge', at(10))!;
  expect(hasGate(t, hedge)).toBe(false);
  expect(t.pave([at(10)])).toBe(true);
  expect(hasGate(t, hedge)).toBe(true);
  t.undo();
  expect(hasGate(t, hedge)).toBe(false);
  expect(pieceAt(t, at(10))).toBe(hedge);
});

test('the preview of a vertical avenue sees a new cart way before it is built', () => {
  const { t, at } = potter();
  t.remove(at(19, 20));
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, { live: true, floors: 1 });
  placePiece(t, 'herbs', at(10, 22));
  placePiece(t, 'urn', at(11, 22));
  placePiece(t, 'pool', at(12, 22));
  const plan = proposeAvenue(t, at(19, 20), at(19, 19), 'cypress');
  expect(plan.problem).toBe('');
  const word = () => beautyWord(beautyOf(t, home));
  expect(word()).toBe('Pleasant');
  expect(plan.changes).toContainEqual({ id: home.id, from: 'Pleasant', to: 'Plain' });
  buildDesign(t, plan);
  expect(word()).toBe('Plain');
  t.undo();
  expect(word()).toBe('Pleasant');
});
