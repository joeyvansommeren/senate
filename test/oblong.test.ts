// Buildings that are longer than wide: their ground, their streets, what stands in their way, saves, Undo and the picture. The game
// has none yet, so the tests lend a depth to the great bronze.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { shareSide } from '../src/data/fire';
import { isOblong, sidesOf, sizeOf, spanOf } from '../src/data/footprint';
import { VALLEY } from '../src/data/maps';
import { doorsAt, doorsOf, placeProblem, tileAt, tilesIn, tilesOf, whyNot } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import type { Bld, Kind } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { covers, edgesAt, groundCorners, groundNow, placeOfColumn } from '../src/view/buildings';
import { greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const DEEP = 7;
beforeAll(() => {
  BUILDINGS.greatBronze.depth = DEEP;
});
afterAll(() => {
  delete BUILDINGS.greatBronze.depth;
});

/** A free place for it with this front, away from every street. */
function placeFor(front: number) {
  const all = greatTown();
  const { t } = all;
  const { size } = t.map;
  for (let tile = 0; tile < size * size; tile++) {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    if (x < 3 || y < 3) continue;
    if (!placeProblem(t, 'greatBronze', x, y, undefined, undefined, front)) return { ...all, x, y };
  }
  throw new Error('no place');
}

test('a square has one number and the same pair each time, and only an oblong building turns', () => {
  expect(sizeOf({ kind: 'store' })).toBe(3);
  expect(sidesOf({ kind: 'store', front: 1 })).toBe(sidesOf({ kind: 'store' }));
  expect(isOblong('store')).toBe(false);
  expect(isOblong('greatBronze')).toBe(true);
  expect([0, 1, 2, 3].map((front) => [...sidesOf({ kind: 'greatBronze', front })])).toEqual([
    [3, DEEP],
    [DEEP, 3],
    [3, DEEP],
    [DEEP, 3],
  ]);
  expect(spanOf(4)).toEqual([4, 4]);
});

for (const front of [0, 1, 2, 3])
  test(`front ${front}: it takes all of its ground, and nobody builds or paves there`, () => {
    const { t, x, y } = placeFor(front);
    const b = t.place('greatBronze', x, y, undefined, front)!;
    const [wide, deep] = front % 2 ? [DEEP, 3] : [3, DEEP];
    expect(b.front ?? 0).toBe(front);
    expect(tilesOf(t, b)).toHaveLength(3 * DEEP);
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < wide; i++) expect(t.buildingAt[tileAt(t, x + i, y + j)]).toBe(b.id);
    const last = tileAt(t, x + wide - 1, y + deep - 1);
    expect(placeProblem(t, 'well', x + wide - 1, y + deep - 1)).toBe('taken');
    expect(t.pave([last])).toBe(false);
    // Streets at all four sides are its doors, and those at the corners are not.
    const streets = new Set<number>();
    for (let j = -1; j <= deep; j++)
      for (let i = -1; i <= wide; i++)
        if (i < 0 || j < 0 || i === wide || j === deep) streets.add(tileAt(t, x + i, y + j));
    const flat = [...streets].filter((tile) => Math.abs(t.map.height[tile] - t.map.height[last]) <= 1);
    const corners = [
      [-1, -1],
      [wide, -1],
      [-1, deep],
      [wide, deep],
    ].map(([i, j]) => tileAt(t, x + i, y + j));
    const doors = doorsAt(t, x, y, sizeOf(b), streets);
    for (const tile of corners) expect(doors).not.toContain(tile);
    expect(new Set(doors).size).toBe(doors.length);
    if (flat.length === streets.size) expect(doors).toHaveLength(2 * (wide + deep));
    // It opens again with the same ground, and Undo gives the ground back.
    expect(isWhole(t.state, t.map)).toBe(true);
    const again = loadTown(saveTown(t)).town!;
    expect(tilesOf(again, again.bld(b.id)!)).toEqual(tilesOf(t, b));
    t.undo();
    expect(t.buildingAt[last]).toBe(0);
    expect(whyNot(t, 'greatBronze', x, y, front)).toBe('');
  });

test('the first square building in its way, the edge of the map and a wrong save are refused', () => {
  const { t, x, y } = placeFor(0);
  expect(placeProblem(t, 'greatBronze', t.map.size - 3, t.map.size - 3)).toBe('outside');
  expect(placeProblem(t, 'greatBronze', t.map.size - 4, 10, undefined, undefined, 1)).toBe('outside');
  const b = t.place('greatBronze', x, y)!;
  const lie = (what: Partial<Bld>, kind: Kind = 'greatBronze') => {
    const state = structuredClone(t.state);
    Object.assign(state.blds.find((one) => one.kind === kind)!, what);
    return isWhole(state, VALLEY);
  };
  expect(lie({})).toBe(true);
  expect(lie({ front: 4 })).toBe(false);
  expect(lie({ front: 0 })).toBe(false);
  expect(lie({ x: t.map.size - 2 })).toBe(false);
  expect(lie({ y: t.map.size - 4 })).toBe(false);
  // Only an oblong building may say to which side it looks.
  expect(lie({ front: 1 }, 'store')).toBe(false);
  expect(doorsOf(t, b)).toEqual(doorsAt(t, x, y, [3, DEEP]));
  expect(tilesIn(t, x, y, [3, DEEP])).toHaveLength(21);
  const beside = { kind: 'well' as const, x: x + 3, y: y + 6 };
  expect(shareSide(b, beside)).toBe(true);
  expect(shareSide(b, { ...beside, y: y + 7 })).toBe(false);
});

test('in the picture it covers its own ground, whichever way the map is turned', () => {
  const b = { kind: 'greatBronze' as const, front: 0 };
  expect(groundNow({ turn: 0 }, b)).toEqual([3, DEEP]);
  expect(groundNow({ turn: 1 }, b)).toEqual([DEEP, 3]);
  expect(groundNow({ turn: 1 }, { kind: 'store' })).toBe(3);
  const ground = [3, DEEP] as const;
  // Every point of the ground, from the middle, is covered. One outside is not.
  for (let a = -1.4; a <= 1.4; a += 0.4)
    for (let c = -3.4; c <= 3.4; c += 0.4)
      expect(covers([0, 0], ground, 0, (a - c) * 40, (a + c) * 20)).toBe(true);
  for (const [a, c] of [
    [1.6, 0],
    [0, 3.6],
    [-1.6, 3],
    [1, -3.6],
  ])
    expect(covers([0, 0], ground, 0, (a - c) * 40, (a + c) * 20)).toBe(false);
  // The square rule and the oblong rule agree on a square.
  for (let x = -130; x <= 130; x += 13)
    for (let y = -90; y <= 90; y += 9)
      expect(covers([0, 0], [3, 3], 24, x + 0.5, y + 0.5)).toBe(covers([0, 0], 3, 24, x + 0.5, y + 0.5));
  expect(groundCorners([3, 3])).toEqual([
    [0, -60],
    [120, 0],
    [0, 60],
    [-120, 0],
  ]);
});

test('whoever stands before a wall is drawn after it, and whoever stands behind it before it', () => {
  // All columns of a square have the same place, so nothing changes for it.
  for (let across = -2.9; across < 3; across += 0.1) expect(placeOfColumn(3, across)).toBeCloseTo(0, 9);
  for (const ground of [
    [6, 12],
    [12, 6],
    [9, 24],
  ] as const) {
    const [wide, deep] = ground;
    for (let a = -wide / 2 - 0.5; a <= wide / 2 + 0.5; a += 0.25)
      for (let b = -deep / 2 - 0.5; b <= deep / 2 + 0.5; b += 0.25) {
        const isRight = a > wide / 2;
        const isFront = b > deep / 2;
        const isBehind = a < -wide / 2 || b < -deep / 2;
        if (isBehind === (isRight || isFront)) continue;
        const across = a - b;
        const [front, back] = edgesAt(ground, across);
        // Beside its two ends nothing is hidden.
        if (front <= back) continue;
        const place = placeOfColumn(ground, across);
        if (isBehind) expect(a + b).toBeLessThan(place);
        else expect(a + b).toBeGreaterThan(place);
      }
  }
});
