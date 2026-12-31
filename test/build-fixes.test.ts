// What Codex met while it built with gardens and bridges: docs/review/16-codex-gardens-and-bridges.md. The findings about
// the mouse are in tools/check-page.ts, "build".
import { expect, test } from 'bun:test';
import { AVENUE } from '../src/data/beauty';
import { VALLEY } from '../src/data/maps';
import { exactLoads } from '../src/data/text';
import { beautyOf, conditionOf } from '../src/sim/beauty';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { pieceAt, piecesOf } from '../src/sim/beautyLayout';
import { lossByCrossing, lossByWater } from '../src/sim/beautyLosses';
import { proposeAvenue, proposeGarden, proposeLine } from '../src/sim/beautyPlans';
import { wholeBeauty } from '../src/sim/beautySites';
import { tileAt } from '../src/sim/ground';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { waterSupply } from '../src/sim/works';
import { postsOf } from '../src/view/pieces';
import { potter } from './beauty-town';
import { put } from './small-valley';

test('4: a plan for a wall is the wall that will stand, on each of the four sides', () => {
  const { t, at } = potter();
  for (const side of ['north', 'east', 'south', 'west'] as const) {
    const isAlongX = side === 'north' || side === 'south';
    const plan = proposeLine(t, at(10, 12), isAlongX ? at(12, 12) : at(10, 14), 'wall', side);
    const planned = plan.pieces.map(({ tile, across }) => [tile, across]);
    for (const [tile, across] of planned) expect(tile!).toBeLessThan(across!);
    const built = buildDesign(t, plan)!.map(({ tile, across }) => [tile, across]);
    expect(planned, side).toEqual(built);
    t.undo();
  }
});

test('7: a new fountain names the basins that it leaves dry and the homes that lose by it, and changes nothing', () => {
  const { t, at } = potter();
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, { live: true, floors: 1 });
  const supply = waterSupply(t);
  // The first basins stand far away and take almost all the water.
  for (let i = 0; i < supply - 1; i++)
    expect(placePiece(t, 'trough', at(4 + (i % 20), 3 + Math.floor(i / 20))), `${i}`).toBeTruthy();
  for (const [i, kind] of (['plane', 'urn', 'trough'] as const).entries()) placePiece(t, kind, at(9 + i, 16));
  const last = piecesOf(t).at(-1)!;
  expect([conditionOf(t, last), beautyOf(t, home) >= 3]).toEqual(['kept', true]);
  const [text, revision] = [saveTown(t), t.revision];
  const loss = lossByWater(t, 4);
  expect(loss.dry).toHaveLength(4);
  expect(loss.dry).toContain(last);
  expect(loss.homes).toEqual([home.id]);
  expect([saveTown(t), t.revision, conditionOf(t, last)]).toEqual([text, revision, 'kept']);
  expect(lossByWater(t, 0)).toEqual({ dry: [], homes: [] });
  // And that is what happens.
  put(t, 'fountain', 27, 19);
  expect(conditionOf(t, last)).toBe('dry');
});

test('9: a bridge says when it takes the gardeners', () => {
  const t = new Town(VALLEY, 'freePlay');
  const at = (x: number, y: number) => tileAt(t, x, y);
  t.pave(Array.from({ length: 24 }, (_, i) => at(3 + i, 24)));
  t.pave(Array.from({ length: 12 }, (_, i) => at(26, 25 + i)));
  const store = t.place('store', 18, 25)!;
  Object.assign(store, { site: 0, stock: { wood: 160, pottery: 160 } });
  for (const x of [20, 22]) Object.assign(t.place('plot', x, 22)!, { live: true, floors: 2, q: 2 });
  t.state.money = 5000;
  t.rebuild();
  const plan = proposeGarden(t, at(20, 18), at(24, 21));
  expect(buildDesign(t, plan)).toBeTruthy();
  t.rebuild();
  // Three hands to spare besides the gardeners, and a ferry wants four.
  t.state.blds.filter((b) => b.kind === 'plot')[1].floors = 1;
  t.rebuild();
  const { from, to } = { from: at(26, 36), to: at(26, 40) };
  const text = saveTown(t);
  expect(t.state.freePlay!.gardeners).toBe(3);
  // A timber bridge of three tiles is ready before a garden runs wild. A ferry keeps its hands.
  expect(lossByCrossing(t, from, to, 'timberLow', [])).toEqual({ gardeners: 0, homes: [] });
  const loss = lossByCrossing(t, from, to, 'ferry', []);
  expect(loss.gardeners).toBe(3);
  expect(loss.homes.length).toBeGreaterThan(0);
  expect(saveTown(t)).toBe(text);
  // With enough free hands the gardeners stay.
  for (const x of [10, 12, 14]) Object.assign(t.place('plot', x, 22)!, { live: true, floors: 3, q: 2 });
  t.rebuild();
  expect(lossByCrossing(t, from, to, 'ferry', [])).toEqual({ gardeners: 0, homes: [] });
});

test('10: what one drag did goes back with one Undo, and the drag before it stays', () => {
  const { t, at } = potter();
  placePiece(t, 'urn', at(5));
  const stroke = (from: number) => {
    t.beginStroke();
    for (let i = 0; i < 6; i++) placePiece(t, 'herbs', at(from + i));
    t.endStroke();
  };
  stroke(8);
  stroke(15);
  expect(piecesOf(t)).toHaveLength(13);
  t.undo();
  expect(piecesOf(t)).toHaveLength(7);
  t.undo();
  expect(piecesOf(t).map(({ kind }) => kind)).toEqual(['urn']);
  // A drag that did nothing is nothing to take back.
  t.beginStroke();
  t.endStroke();
  t.undo();
  expect(piecesOf(t)).toHaveLength(0);
});

test('17: a price shows the last unit', () => {
  expect([1, 3, 7, 20, 47].map(exactLoads)).toEqual([
    '0.05 loads',
    '0.15 loads',
    '0.35 loads',
    '1 load',
    '2.35 loads',
  ]);
});

test('18: the post at the end of a terrace wall stands as high as the wall', () => {
  const t = new Town(VALLEY, 'freePlay');
  const { size, height } = t.map;
  t.state.freePlay!.pieces = [{ id: 900, kind: 'wall', tile: 31 * size + 23, across: 32 * size + 23 }];
  const level = Math.max(height[31 * size + 23], height[32 * size + 23]);
  const posts = [...postsOf(t, piecesOf(t)).values()].flat();
  expect(posts).toHaveLength(2);
  for (const post of posts) expect(post.level).toBe(level);
  // The ground below one of them is lower: else this place would prove nothing.
  const around = [22, 23, 24].flatMap((x) => [height[31 * size + x], height[32 * size + x]]);
  expect(Math.min(...around)).toBeLessThan(level);
});

test('a courtyard has walls on all sides and one opening, towards the street', () => {
  const { t, at } = potter();
  // The main street runs below it.
  const plan = proposeGarden(t, at(10, 15), at(14, 19), 'courtyard');
  expect(plan.problem).toBe('');
  const walls = plan.pieces.filter(({ kind }) => kind === 'paintedWall');
  expect(walls).toHaveLength(19);
  const has = (a: number, b: number) => walls.some(({ tile, across }) => tile === a && across === b);
  const south = [10, 11, 12, 13, 14].filter((x) => !has(at(x, 19), at(x, 20)));
  expect(south).toEqual([12]);
  expect(plan.pieces.find(({ tile, across }) => tile === at(12, 19) && across === undefined)?.kind).toBe(
    'paving',
  );
  expect(buildDesign(t, plan)).toBeTruthy();
  expect(wholeBeauty(t.state, t.map)).toBe(true);
  t.undo();
  // Against a wall that stands already it closes the other sides only.
  buildDesign(t, proposeLine(t, at(10, 15), at(10, 19), 'wall', 'west'));
  const beside = proposeGarden(t, at(10, 15), at(14, 19), 'courtyard');
  expect(beside.problem).toBe('');
  expect(beside.pieces.filter(({ kind }) => kind === 'paintedWall')).toHaveLength(14);
});

test('the trees of an avenue keep their distance around a corner and where two avenues meet', () => {
  for (const end of [14, 15]) {
    const { t, at } = potter();
    buildDesign(t, proposeAvenue(t, at(6, 8), at(end, 8), 'cypress'));
    buildDesign(t, proposeAvenue(t, at(end, 8), at(end, 16), 'cypress'));
    const trees = piecesOf(t).filter(({ kind }) => kind === 'cypress' || kind === 'urn');
    expect(trees.length).toBeGreaterThan(8);
    const { size } = t.map;
    // Never two of them side by side.
    for (const { tile } of trees)
      for (const next of [1, size, size + 1, size - 1])
        expect(pieceAt(t, tile + next), `${end}`).toBeUndefined();
  }
  // One street, drawn in two parts.
  const { t, at } = potter();
  buildDesign(t, proposeAvenue(t, at(6, 8), at(10, 8), 'cypress'));
  buildDesign(t, proposeAvenue(t, at(11, 8), at(20, 8), 'cypress'));
  const row = piecesOf(t)
    .filter(({ tile }) => Math.floor(tile / t.map.size) === 7)
    .map(({ tile }) => tile % t.map.size)
    .sort((a, b) => a - b);
  for (let i = 1; i < row.length; i++) expect(row[i] - row[i - 1]).toBe(AVENUE.tree);
});
