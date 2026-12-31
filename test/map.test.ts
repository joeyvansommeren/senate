// The valley of Arretium must keep room for both episodes. These tests use the real rules of the town.
import { expect, test } from 'bun:test';
import { ARRETIUM, ARRETIUM_CHANNEL } from '../src/data/maps/arretium';
import { BUILDABLE, TERRAIN } from '../src/data/terrain';
import {
  distancesFrom,
  neighbours,
  placeProblem,
  tileAt,
  tilesIn,
  towerReaches,
  xyOf,
} from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { type Area, elbow } from './towns';

const map = ARRETIUM;
const PLACE_A: Area = [12, 20, 35, 29];
const PLACE_B: Area = [47, 47, 60, 56];
const MIDDLE_OF_RIVER = 38;

function richTown() {
  const t = new Town(map);
  t.state.money = 100000;
  return t;
}
const everyTile = map.terrain.length;
const paveAll = (t: Town, except: (tile: number) => boolean = () => false) =>
  t.pave(Array.from({ length: everyTile }, (_, tile) => tile).filter((tile) => !except(tile)));
const flatGrass = (t: Town, x: number, y: number, size: number) =>
  tilesIn(t, x, y, size).every(
    (tile) =>
      BUILDABLE.includes(map.terrain[tile]) &&
      !t.buildingAt[tile] &&
      map.height[tile] === map.height[tileAt(t, x, y)],
  );
function count(area: Area, good: (x: number, y: number) => boolean) {
  let sum = 0;
  for (let y = area[1]; y <= area[3]; y++) for (let x = area[0]; x <= area[2]; x++) if (good(x, y)) sum++;
  return sum;
}

test('streets can reach every named place from the gate', () => {
  const t = richTown();
  paveAll(t);
  const { steps } = distancesFrom(t, map.gate);
  for (const [name, place] of Object.entries(map.places)) {
    const [x, y] = xyOf(t, place);
    const near = count([x - 2, y - 2, x + 2, y + 2], (a, b) => steps[tileAt(t, a, b)] >= 0);
    expect(near, name).toBeGreaterThan(0);
  }
  for (const { x, y } of map.fixed) expect(steps[tileAt(t, x, y - 1)]).toBeGreaterThanOrEqual(0);
});

test('the only way south is the ford', () => {
  const south = map.places.fields!;
  const open = richTown();
  paveAll(open);
  expect(distancesFrom(open, map.gate).steps[south]).toBeGreaterThan(0);
  const closed = richTown();
  paveAll(closed, (tile) => map.terrain[tile] === TERRAIN.ford);
  expect(distancesFrom(closed, map.gate).steps[south]).toBe(-1);
});

test('place A and place B are flat and empty, and the conduit reaches all of place A', () => {
  const t = richTown();
  for (const [x0, y0, x1, y1] of [PLACE_A, PLACE_B]) {
    const size = (x1 - x0 + 1) * (y1 - y0 + 1);
    expect(count([x0, y0, x1, y1], (x, y) => flatGrass(t, x, y, 1) && !map.height[tileAt(t, x, y)])).toBe(
      size,
    );
  }
  expect(count(PLACE_A, (x, y) => towerReaches(t, x, y))).toBe(240);
  const [placeX, placeY] = xyOf(t, map.places.placeA!);
  expect(placeX >= PLACE_A[0] && placeX <= PLACE_A[2] && placeY >= PLACE_A[1] && placeY <= PLACE_A[3]).toBe(
    true,
  );
  expect(flatGrass(new Town({ ...map, fixed: [] }), map.tower.x, map.tower.y, 2)).toBe(true);
});

test('the first ten minutes work with the first money', () => {
  const t = new Town(map);
  const [, row] = xyOf(t, map.gate);
  expect(t.pave(elbow(t, 3, row, 17, row))).toBe(true);
  expect(t.state.roads.filter(Boolean).length).toBe(18);
  const { steps } = distancesFrom(t, map.gate);
  const family = map.fixed.find((f) => f.kind === 'family')!;
  const doors = tilesIn(t, family.x, family.y, 3).flatMap((tile) => neighbours(t, tile));
  expect(doors.some((tile) => steps[tile] >= 0)).toBe(true);
  for (const x of [9, 11, 13]) {
    expect(t.place('plot', x, row - 2)).not.toBeNull();
    expect(t.place('plot', x, row + 1)).not.toBeNull();
  }
  expect(t.place('well', 15, row - 1)).not.toBeNull();
  expect(t.place('food', 16, row + 1)).not.toBeNull();
});

test('there is clay and wood for the first workshops, close to the family house', () => {
  const t = richTown();
  paveAll(t);
  const family = map.fixed.find((f) => f.kind === 'family')!;
  const { steps } = distancesFrom(t, tileAt(t, family.x, family.y + 3));
  const has = (x: number, y: number, terrain: number) => map.terrain[tileAt(t, x, y)] === terrain;
  const around = (x: number, y: number) => tilesIn(t, x, y, 2).flatMap((tile) => neighbours(t, tile));
  const near = (x: number, y: number) =>
    flatGrass(t, x, y, 2) && around(x, y).some((tile) => steps[tile] >= 0 && steps[tile] <= 20);
  const pits = count([1, 1, 30, 30], (x, y) => {
    return near(x, y) && around(x, y).some((tile) => map.terrain[tile] === TERRAIN.clay);
  });
  expect(pits).toBeGreaterThanOrEqual(6);
  const foresters = count([8, 8, 30, 30], (x, y) => {
    const wood = count([x - 8, y - 8, x + 9, y + 9], (a, b) => has(a, b, TERRAIN.wood));
    return near(x, y) && wood >= 20;
  });
  expect(foresters).toBeGreaterThanOrEqual(6);
});

test('60 homes fit north of the river, and there is room for services', () => {
  const t = richTown();
  const [, row] = xyOf(t, map.gate);
  t.pave(elbow(t, 3, row, 46, row));
  t.pave(elbow(t, 11, 17, 11, 34));
  for (const y of [row - 5, row + 5]) t.pave(elbow(t, 11, y, 46, y));
  let homes = 0;
  for (let y = 10; y < MIDDLE_OF_RIVER; y++)
    for (let x = 0; x < 48; x++) if (homes < 60 && t.place('plot', x, y)) homes++;
  expect(homes).toBe(60);
  const more = count([0, 10, 47, MIDDLE_OF_RIVER], (x, y) => !placeProblem(t, 'food', x, y));
  expect(more).toBeGreaterThanOrEqual(12);
});

test('a temple of 4 x 4 has a good place in the village, above the ford, on the ridge and in the south', () => {
  const t = richTown();
  const spots = (area: Area) => count(area, (x, y) => flatGrass(t, x, y, 4));
  expect(spots(PLACE_A)).toBeGreaterThan(0);
  expect(spots([13, 31, 21, 34])).toBeGreaterThan(0);
  expect(spots([20, 10, 34, 16])).toBeGreaterThan(0);
  expect(spots(PLACE_B)).toBeGreaterThan(0);
});

test('four farms fit within 20 steps of a granary place at the ford', () => {
  const t = richTown();
  const [x, y] = xyOf(t, map.places.ford!);
  t.pave(elbow(t, x, y - 6, x, 58));
  t.pave(elbow(t, 15, 50, 43, 50));
  expect(t.place('granary', x + 1, y - 5)).not.toBeNull();
  const { steps } = distancesFrom(t, tileAt(t, x, y - 4));
  let farms = 0;
  for (let b = 41; b < 60; b++)
    for (let a = 12; a < 46; a++) {
      const doors = tilesIn(t, a, b, 3).flatMap((tile) => neighbours(t, tile));
      const near = doors.some((tile) => steps[tile] >= 0 && steps[tile] <= 20);
      if (near && t.place('farm', a, b)) farms++;
    }
  expect(farms).toBeGreaterThanOrEqual(4);
});

test('the land has four levels, climbs one step at a time, and has water on level ground', () => {
  const t = richTown();
  expect(new Set(map.height).size).toBe(4);
  for (let tile = 0; tile < everyTile; tile++)
    for (const next of neighbours(t, tile)) {
      expect(Math.abs(map.height[tile] - map.height[next])).toBeLessThanOrEqual(1);
      if (map.terrain[tile] === TERRAIN.water && map.terrain[next] === TERRAIN.water)
        expect(map.height[tile]).toBe(map.height[next]);
    }
});

test('the old channel runs from the spring to the tower and never climbs', () => {
  const t = richTown();
  const levels = ARRETIUM_CHANNEL.map((tile) => map.height[tile]);
  expect(levels).toEqual([...levels].sort((a, b) => b - a));
  ARRETIUM_CHANNEL.forEach((tile, i) => {
    expect(map.terrain[tile]).toBe(TERRAIN.grass);
    if (i) expect(neighbours(t, tile)).toContain(ARRETIUM_CHANNEL[i - 1]);
  });
  expect(neighbours(t, ARRETIUM_CHANNEL[0]).some((tile) => map.terrain[tile] === TERRAIN.water)).toBe(true);
  expect(neighbours(t, ARRETIUM_CHANNEL.at(-1)!).some((tile) => t.buildingAt[tile])).toBe(true);
});
