// The picture of the ditches: which way they go, how high the water stands, and what the land beside them does.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import {
  type Cut,
  cutNumber,
  cutsOf,
  cutThrough,
  DRY_STEPS,
  dryStep,
  greenBeside,
  isSameCut,
  LEVELS,
  STREAM,
  LINES as STREAM_LINES,
} from '../src/view/ditchLook';
import { isOpenLand } from '../src/view/flocks';
import { MOOD_COUNT, MOODS, moodsOf } from '../src/view/moods';
import { landTile } from '../src/view/tiles';
import type { View } from '../src/view/view';
import { yardOf } from '../src/view/yards';

const { size } = VALLEY;
const at = (x: number, y: number) => y * size + x;
const MONTH = 840;
/** From the river to the south, a bend to the east, and one branch. May is month 2 of the town. */
const LINES = [
  { source: at(17, 39), tiles: [at(17, 40), at(17, 41), at(18, 41), at(19, 41), at(20, 41)] },
  { source: at(18, 41), tiles: [at(18, 42), at(18, 43)] },
];
function town(month = 2, more = {}) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.tick = month * MONTH;
  Object.assign(t.state.freePlay!, { irrigation: { ditches: LINES, troughs: [] }, ...more });
  t.rebuild(true);
  return t;
}
const moodAt = (t: Town, x: number, y: number, mood: (typeof MOODS)[number]) =>
  moodsOf(t).grass[(y * (size + 1) + x) * MOOD_COUNT + MOODS.indexOf(mood)];

test('a ditch goes on from tile to tile, from the river to its end', () => {
  const cuts = cutsOf(town());
  const [EAST, SOUTH, WEST, NORTH] = [1, 2, 4, 8];
  expect(cuts.get(at(17, 39))!.ways).toBe(SOUTH);
  expect(cuts.get(at(17, 40))).toEqual({ ways: NORTH | SOUTH, out: 1, level: LEVELS.full });
  expect(cuts.get(at(17, 41))!.ways).toBe(NORTH | EAST);
  // A branch, and two ends.
  expect(cuts.get(at(18, 41))!.ways).toBe(WEST | EAST | SOUTH);
  expect(cuts.get(at(20, 41))).toEqual({ ways: WEST, out: -1, level: LEVELS.full });
  expect(cuts.get(at(18, 43))!.ways).toBe(NORTH);
});

test('the water is low from June to August, and nothing else makes a new list', () => {
  const levels = Array.from({ length: 12 }, (_, month) => cutsOf(town(month)).get(at(17, 40))!.level);
  // The first month of a town is March.
  expect(levels).toEqual([2, 2, 2, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
  const t = town();
  const cuts = cutsOf(t);
  t.state.tick += 5;
  expect(cutsOf(t)).toBe(cuts);
  t.state.tick = 5 * MONTH;
  const low = cutsOf(t);
  expect(low).not.toBe(cuts);
  expect(isSameCut(low.get(at(17, 40)), cuts.get(at(17, 40)))).toBe(false);
});

test('a turn of the map turns the sides of a ditch', () => {
  const cut: Cut = { ways: 0b0101, out: 0, level: LEVELS.low };
  expect(cutNumber(cut, 0)).toBe(32 + 0b0101 + 64);
  expect(cutNumber(cut, 1)).toBe(32 + 0b1010 + 64 + 256);
  expect(cutNumber({ ...cut, out: -1 }, 3)).toBe(32 + 0b1010 + 64 + 4 * 256);
});

test('the land beside a ditch is green, softly less with each tile, and not above it', () => {
  const [t, bare] = [town(), new Town(VALLEY, 'freePlay')];
  bare.state.tick = t.state.tick;
  const green = greenBeside(t);
  const row = [41, 42, 43, 44, 45, 46].map((y) => green.get(y * (size + 1) + 21) ?? 0);
  for (let i = 1; i < row.length; i++) expect(row[i]).toBeLessThanOrEqual(row[i - 1]);
  expect(row[0]).toBeGreaterThan(0.7);
  expect(row[5]).toBeLessThan(0.05);
  expect(moodAt(t, 20, 42, 'lush')).toBeGreaterThan(moodAt(bare, 20, 42, 'lush') + 0.5);
  expect(moodAt(t, 40, 50, 'lush')).toBe(moodAt(bare, 40, 50, 'lush'));
});

test('a dry ditch has no water, and each ditch has grass, earth and mud from its side to its middle', () => {
  const rows = (level: number) => {
    const number = cutNumber({ ways: 0b0101, out: 0, level }, 0);
    return new Set(
      Array.from({ length: 41 }, (_, i) => cutThrough(number, 0.5, i / 40, 0.5, 0.5, 0.3, false)?.[0]),
    );
  };
  const WATER = 15;
  expect(rows(LEVELS.dry).has(WATER)).toBe(false);
  for (const level of [LEVELS.low, LEVELS.full]) expect(rows(level).has(WATER)).toBe(true);
  for (const level of Object.values(LEVELS)) expect(rows(level).has(undefined)).toBe(true);
});

test('a marsh dries in four steps of three months', () => {
  const tile = VALLEY.terrain.indexOf(TERRAIN.marsh);
  const [x, y] = [tile % size, Math.floor(tile / size)];
  const steps = Array.from({ length: 13 }, (_, months) =>
    dryStep(town(2, { drained: { [tile]: months } }), tile),
  );
  expect(steps).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, DRY_STEPS]);
  const wet = [0, 3, 6, 9, 12].map((months) =>
    moodAt(town(2, { drained: { [tile]: months } }), x + 1, y + 1, 'marsh'),
  );
  for (let i = 1; i < wet.length; i++) expect(wet[i]).toBeLessThan(wet[i - 1]);
});

test('no field soil lies over a ditch or a trough, and it comes back when they are gone', () => {
  // A tile of farmland with farmland on all four sides.
  const { terrain } = VALLEY;
  const isField = (tile: number) => terrain[tile] === TERRAIN.farmland;
  const field = terrain.findIndex(
    (_, tile) => isField(tile) && [1, -1, size, -size].every((step) => isField(tile + step)),
  );
  const [x, y] = [field % size, Math.floor(field / size)];
  const view = { turn: 0 } as View;
  const soil = (irrigation: object) => {
    const t = town(2, { irrigation });
    return [landTile(view, t, x, y).surface, landTile(view, t, x + 1, y).closed];
  };
  const nothing = { ditches: [], troughs: [] };
  const [surface, closed] = soil(nothing);
  expect(surface).toBe('farmland');
  const ditch = soil({ ditches: [{ source: field - size, tiles: [field] }], troughs: [] });
  const trough = soil({ ditches: [], troughs: [field] });
  for (const [now, sides] of [ditch, trough]) {
    expect(now).toBe('grass');
    // The soil beside it ends there with an edge of its own.
    expect(sides).not.toBe(closed);
  }
  expect(soil(nothing)).toEqual([surface, closed]);
});

test('animals stay out of a ditch, and cross it only over planks', () => {
  const t = town();
  const ditch = at(20, 41);
  expect(isOpenLand(t)(ditch)).toBe(false);
  t.state.roads[ditch] = 1;
  expect(isOpenLand(t)(ditch)).toBe(true);
  const hens = { id: 901, kind: 'farm', x: 19, y: 42, stock: {} } as unknown as Bld;
  t.state.roads[ditch] = 0;
  const yard = yardOf(t, hens, 'hen');
  expect(yard).toBeDefined();
  expect(yard!.tour.tiles.some((tile) => cutsOf(t).has(tile))).toBe(false);
});

test('water on a slope knows its way: along the ditch, to the side where it goes', () => {
  /** Where a pixel in the middle of the ditch lies in the stream, from one side of the tile to the other. */
  const stream = (out: number, isFalling: boolean) =>
    [0.3, 0.4, 0.5, 0.6, 0.7].map(
      (u) =>
        cutThrough(
          cutNumber({ ways: 0b0101, out, level: LEVELS.full }, 0),
          u,
          0.55,
          0.5,
          0.5,
          0.3,
          isFalling,
        )!,
    );
  /** From one to the next in the stream, over the end of the lines too. */
  const steps = (all: [number, number][]) =>
    all
      .slice(1)
      .map(([, now], i) => (((now - all[i][1]) % STREAM_LINES.long) + STREAM_LINES.long) % STREAM_LINES.long);
  const [EAST, WEST] = [0, 2];
  for (const step of steps(stream(EAST, true))) expect(step).toBeLessThan(STREAM_LINES.long / 2);
  for (const step of steps(stream(WEST, true))) expect(step).toBeGreaterThan(STREAM_LINES.long / 2);
  expect(stream(EAST, true).every(([mark]) => mark === STREAM.quick)).toBe(true);
  expect(stream(EAST, false).every(([mark]) => mark === STREAM.calm)).toBe(true);
});
