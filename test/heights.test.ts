// The shape of the land in the picture, and the map that shows all of it.
import { expect, test } from 'bun:test';
import { HEIGHTS } from '../src/data/maps/heights';
import { TERRAIN } from '../src/data/terrain';
import { canPave, cliffsOn, neighbours, placeProblem, tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { bandsOf, deckBand, hides, hillBand, onDeck, railBand } from '../src/view/bands';
import { fromBank } from '../src/view/banks';
import { LEVEL } from '../src/view/camera';
import { fillTile, findShape, pointAt, rise, shapeOf, surfaceAt, wayUp } from '../src/view/height';
import { moodsOf } from '../src/view/moods';
import { mountainsOf } from '../src/view/mountains';

const SIZE = 32;
/** A small map of our own. */
function land(height: (x: number, y: number) => number, terrain: (x: number, y: number) => number = () => 0) {
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i) => [i % SIZE, Math.floor(i / SIZE)]);
  const map: MapDef = {
    ...HEIGHTS,
    key: `test ${Math.random()}`,
    size: SIZE,
    height: Uint8Array.from(tiles, ([x, y]) => height(x, y)),
    terrain: Uint8Array.from(tiles, ([x, y]) => terrain(x, y)),
    gate: 0,
    start: [0],
    tower: { x: 1, y: 1 },
    places: {},
  };
  const t = new Town(map, 'test');
  t.state.money = 1e6;
  return t;
}
const row = (t: Town, y: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => tileAt(t, from + i, y));

test('a cliff rises from the low to the high ground and never falls on the way', () => {
  expect(rise(0)).toBe(0);
  expect(rise(1)).toBe(1);
  for (let s = 0; s < 1; s += 0.01) expect(rise(s + 0.01)).toBeGreaterThanOrEqual(rise(s));
});

test('in the middle of each tile the ground has the height of the rules, also with six levels above each other', () => {
  const t = land((x) => (x > 15 ? 6 : x > 8 ? 1 : 0));
  for (let x = 0; x < SIZE; x++)
    expect(surfaceAt(t, x + 0.5, 12.5)).toBeCloseTo(t.map.height[tileAt(t, x, 12)] * LEVEL, 0);
});

test('a building stands on flat ground up to its sides', () => {
  const t = land((x) => (x > 15 ? 2 : 0));
  t.pave(row(t, 12, 14, 24).filter((tile) => t.map.height[tile]));
  const home = t.place('plot', 16, 10);
  expect(home).not.toBeNull();
  for (const x of [16.01, 17, 17.99])
    for (const y of [10.01, 11.99]) expect(surfaceAt(t, x, y)).toBe(2 * LEVEL);
});

test('people on a street that climbs never jump, and the street stays near its own ground', () => {
  const t = land((x) => (x > 20 ? 2 : x > 10 ? 1 : 0));
  const street = row(t, 12, 4, 28);
  t.pave(street);
  let before = wayUp(t, street[0], street[1], 0);
  for (let i = 0; i + 1 < street.length; i++)
    for (let part = 0; part <= 1; part += 0.05) {
      const now = wayUp(t, street[i], street[i + 1], part);
      expect(now).toBeGreaterThanOrEqual(before - 1e-4);
      expect(now - before).toBeLessThan(LEVEL * 0.06);
      before = now;
      const tile = part < 0.5 ? street[i] : street[i + 1];
      expect(Math.abs(now - t.map.height[tile] * LEVEL)).toBeLessThanOrEqual(LEVEL * 0.51);
    }
  expect(before).toBeCloseTo(2 * LEVEL, 0);
  // They walk on the street and not above it.
  for (let i = 3; i < 20; i++)
    expect(wayUp(t, street[i], street[i + 1], 0.25)).toBeCloseTo(surfaceAt(t, 4 + i + 0.75, 12.5), 1);
});

test('a planned street shows its climb before it is there', () => {
  const t = land((x) => (x > 10 ? 1 : 0));
  const roads = Uint8Array.from(t.state.roads);
  for (const tile of row(t, 12, 5, 16)) roads[tile] = 1;
  expect(findShape(t, roads).climbs.includes(1)).toBe(true);
  expect(shapeOf(t).climbs.includes(1)).toBe(false);
});

test('a street climbs one level at a time, and says where it cannot go on', () => {
  const t = land((x) => (x > 15 ? 3 : x > 8 ? 1 : 0));
  expect(cliffsOn(t, row(t, 12, 5, 20))).toEqual([11]);
});

test('nobody builds on a mountain or walks over it, and it stands only on its own tiles', () => {
  const isRock = (x: number, y: number) => x > 9 && x < 18 && y > 9 && y < 17;
  const t = land(
    () => 0,
    (x, y) => (isRock(x, y) ? TERRAIN.mountain : TERRAIN.grass),
  );
  expect(canPave(t, tileAt(t, 12, 12))).toBe(false);
  expect(placeProblem(t, 'plot', 12, 12)).toBe('terrain');
  const mountain = mountainsOf(t.map);
  expect(mountain.at(14, 13)).toBeGreaterThan(LEVEL * 2);
  for (let i = 0; i < SIZE; i++) for (const y of [9.9, 17.1]) expect(mountain.at(i + 0.5, y)).toBeLessThan(6);
  expect(pointAt(shapeOf(t), 5.5, 5.5)).toBe(0);
});

test('the bank runs in a soft line: the middle of water is wet, the middle of land is dry, also for a brook', () => {
  for (const wide of [1, 2, 5, 10]) {
    const t = land(
      () => 0,
      (x) => (x >= 12 && x < 12 + wide ? TERRAIN.water : TERRAIN.grass),
    );
    const moods = moodsOf(t);
    const at = (x: number) => fromBank(t.map, moods, x, 12.5, Math.floor(x), 12);
    expect(at(12 + wide / 2 + (wide % 2 ? 0 : 0.01))).toBeGreaterThan(0.4);
    expect(at(11.2)).toBeLessThan(0);
    // Two tiles that meet agree about the line between them.
    expect(fromBank(t.map, moods, 12, 12.5, 11, 12)).toBeCloseTo(fromBank(t.map, moods, 12, 12.5, 12, 12), 5);
  }
});

test('depth bands: a hill hides who stands behind it, and a deck lies between a boat and the people on it', () => {
  // A hill of three levels, and somebody one, five and seven rows behind it.
  expect(hides(3 * LEVEL, 0, 1)).toBe(true);
  expect(hides(3 * LEVEL, 0, 5)).toBe(true);
  expect(hides(3 * LEVEL, 0, 8)).toBe(false);
  expect(hides(LEVEL, LEVEL, 1)).toBe(false);
  // Rows of a hill go together until somebody can stand between them.
  const rows = [10, 11, 12, 13].map((depth) => ({ depth }));
  expect(bandsOf(rows, ({ depth }) => (depth < 13 ? 8 : 12)).map(({ depth }) => depth)).toEqual([9.5, 12.5]);
  expect(bandsOf(rows, () => -1)).toEqual([]);
  // One row of a bridge: the hill side, a boat below, the deck, two people, the rail, and the next row.
  const order = [hillBand(20), 20.2, deckBand(20), onDeck(20, 19.8), onDeck(20, 20.4), railBand(20), 21];
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(new Set(order).size).toBe(order.length);
});

test('the map of heights has everything in it, and a street can reach the top of the town', () => {
  const t = new Town(HEIGHTS, 'test');
  const { height, terrain, size } = HEIGHTS;
  for (const kind of [TERRAIN.mountain, TERRAIN.water, TERRAIN.sea, TERRAIN.sand, TERRAIN.marsh])
    expect(terrain.includes(kind)).toBe(true);
  expect(Math.max(...height)).toBe(6);
  const isDrop = (levels: number) =>
    height.some((level, tile) => neighbours(t, tile).some((next) => level - height[next] === levels));
  for (const levels of [1, 3, 6]) expect(isDrop(levels)).toBe(true);
  const top = tileAt(t, 28, 49);
  expect(height[top]).toBe(3);
  const seen = new Set([HEIGHTS.gate]);
  for (const tile of seen)
    for (const next of neighbours(t, tile))
      if ((canPave(t, next) || t.state.roads[next]) && Math.abs(height[next] - height[tile]) <= 1)
        seen.add(next);
  expect(seen.has(top)).toBe(true);
  // The pass between the mountains is open from north to south.
  expect(Array.from({ length: 24 }, (_, y) => terrain[y * size + 37]).includes(TERRAIN.mountain)).toBe(false);
});

test('a whole tile at once has the same heights as its points one by one', () => {
  const t = new Town(HEIGHTS, 'test');
  t.state.money = 1e6;
  t.pave(row(t, 58, 3, 20));
  const shape = shapeOf(t);
  const width = 80;
  const lists = {
    up: new Float32Array(width * 40),
    rock: new Float32Array(width * 40),
    kind: new Uint8Array(width * 40),
    base: new Uint8Array(width * 40),
  };
  let worst = 0;
  for (let tile = 0; tile < shape.level.length; tile += 5) {
    if (!shape.isUneven[tile]) continue;
    const [x, y] = [tile % HEIGHTS.size, Math.floor(tile / HEIGHTS.size)];
    fillTile(shape, tile, x, y, 40, width, [1, 0, 0, 0, 1, 0], lists);
    for (let j = 0; j < 40; j += 3)
      for (let i = -Math.min(j, 39 - j) * 2 - 1; i < Math.min(j, 39 - j) * 2; i += 4) {
        const [across, down] = [(i + 0.5) / 80, (j + 0.5) / 40];
        const up = pointAt(shape, x + down + across, y + down - across);
        worst = Math.max(worst, Math.abs(up - lists.up[j * width + 40 + i]!));
      }
  }
  expect(worst).toBeLessThan(0.02);
});
