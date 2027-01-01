// What a giant asks of its ground. It is a new building there, so it hears each reason that any other building hears.
import { expect, test } from 'bun:test';
import { sizeOf, spanOf } from '../src/data/footprint';
import { GIANTS } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { GIANT_WORDS } from '../src/data/text/giants';
import { GREAT_WORDS } from '../src/data/text/greatWorks';
import { springsOf } from '../src/sim/aqueduct';
import { placePiece } from '../src/sim/beautyBuildings';
import { giantProblem, giantSpot, whyNotGrow } from '../src/sim/giants';
import { whyNotGiant } from '../src/sim/greatWorks';
import { doorsOf, neighbours, placeProblem, tileAt, tilesIn, tilesOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding, type Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { giantTown } from './giant-town';
import { greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, gods: true });
const SMALL = ['amphitheatre', 'circus'] as const;

function groundOf(t: Town, b: Bld) {
  const spot = giantSpot(b);
  const all = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)));
  const own = new Set(tilesOf(t, b));
  const ring = [...all].filter((tile) => !own.has(tile));
  /** New ground without a street on it. */
  const meadow = ring.filter((tile) => !t.state.roads[tile]);
  return { spot, all, own, ring, meadow };
}
const putAt = (t: Town, b: Bld) => {
  t.state.blds.push(b);
  t.rebuild(true);
};

test('a wall through the new ground is in its way, and one along its edge is not', () => {
  for (const kind of SMALL) {
    const { t, b, store } = giantTown(kind);
    Object.assign(store, { staffed: true });
    Object.assign(store.stock, { pottery: 80, wood: 80, brick: 80 });
    const { all, meadow } = groundOf(t, b);
    expect(whyNotGrow(t, b)).toBe('');
    const isFree = (tile: number) => !t.state.roads[tile] && !t.buildingAt[tile];
    const pairs = meadow.flatMap((tile) =>
      neighbours(t, tile)
        .filter(isFree)
        .map((next) => [tile, next]),
    );
    const wall = (isInner: boolean) =>
      pairs.some(([tile, next]) => all.has(next) === isInner && !!placePiece(t, 'wall', tile, next));
    expect(wall(false)).toBe(true);
    expect(whyNotGrow(t, b)).toBe('');
    expect(wall(true)).toBe(true);
    expect(whyNotGrow(t, b)).toBe(GIANT_WORDS.ground.garden);
    expect(t.grow(b.id)).not.toBe('');
    t.undo();
    expect(t.grow(b.id)).toBe('');
    expect(loadTown(saveTown(t)).town).toBeTruthy();
  }
});

test('an aqueduct and a spring on the new ground are in its way, and a line beside it is not', () => {
  for (const kind of SMALL) {
    const { t, b } = giantTown(kind);
    const { all, meadow } = groundOf(t, b);
    const tower = newBuilding(9000, 'aqueduct', 0, 0);
    const [edge] = meadow.filter((tile) => neighbours(t, tile).some((next) => !all.has(next)));
    tower.line = [neighbours(t, edge).find((next) => !all.has(next))!];
    putAt(t, tower);
    expect(giantProblem(t, b)).toBeUndefined();
    tower.line = [edge];
    t.rebuild(true);
    expect(giantProblem(t, b)).toBe('arches');
  }
  let springs = 0;
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 8 });
    for (const { tile } of springsOf(t.map))
      for (const kind of SMALL)
        for (const [dx, dy] of [
          [1, 2],
          [-9, -3],
          [-4, 1],
        ]) {
          const at = { kind, x: (tile % map.size) + dx, y: Math.floor(tile / map.size) + dy };
          const { x, y } = giantSpot(at);
          const [wide, deep] = spanOf(sizeOf({ kind: GIANTS[kind] }));
          if (x < 0 || y < 0 || x + wide > map.size || y + deep > map.size) continue;
          if (!tilesIn(t, x, y, [wide, deep]).includes(tile) || tilesOf(t, at).includes(tile)) continue;
          springs++;
          expect(giantProblem(t, at)).toBeDefined();
        }
  }
  expect(springs).toBeGreaterThan(3);
});

test('the last door of another great work keeps its street', () => {
  for (const kind of SMALL) {
    const { t, b } = giantTown(kind);
    const { all, spot, meadow } = groundOf(t, b);
    const [wide] = spanOf(sizeOf(spot));
    // A street on the right edge of the ground, and a library that has only this door.
    const door = meadow.find(
      (tile) =>
        tile % t.map.size === spot.x + wide - 1 &&
        t.map.height[tile] === t.map.height[tile + 1] &&
        !t.buildingAt[tile + 1] &&
        neighbours(t, tile).every((next) => !t.state.roads[next]),
    )!;
    const other = newBuilding(9000, 'library', (door % t.map.size) + 1, Math.floor(door / t.map.size));
    t.state.roads[door] = 1;
    putAt(t, other);
    expect(doorsOf(t, other).filter((tile) => all.has(tile))).toEqual([door]);
    const more = doorsOf(t, other).filter((tile) => !all.has(tile));
    for (const tile of more) t.state.roads[tile] = 0;
    t.rebuild(true);
    expect(giantProblem(t, b)).toBe('streets');
    const second = tileAt(t, other.x, other.y - 1);
    t.state.roads[second] = 1;
    t.rebuild(true);
    if (doorsOf(t, other).includes(second)) expect(giantProblem(t, b)).toBeUndefined();
  }
});

test('the camp is as near as it is to the new ground', () => {
  for (const kind of SMALL) {
    const { t, b } = giantTown(kind);
    const [camp] = t.listOf('camp', ['camp']);
    const { spot } = groundOf(t, b);
    const [wide, deep] = spanOf(sizeOf(spot));
    const near = (steps: number): [number, number][] => [
      [spot.x - 3 - steps + 1, spot.y],
      [spot.x + wide + steps - 1, spot.y],
      [spot.x, spot.y - 3 - steps + 1],
      [spot.x, spot.y + deep + steps - 1],
    ];
    const asks = (steps: number) =>
      near(steps)
        .filter((at) => at.every((n) => n >= 0 && n <= t.map.size - 3))
        .map(([x, y]) => {
          Object.assign(camp, { x, y });
          t.revision++;
          return whyNotGiant(t, b) === GREAT_WORDS.rest.noCamp;
        });
    const [reached, missed] = [asks(24), asks(25)];
    expect(reached.length).toBeGreaterThan(0);
    expect(new Set(reached)).toEqual(new Set([false]));
    expect(new Set(missed)).toEqual(new Set([true]));
  }
});

test('its doors are measured from the floor that the builders leave, whatever its corner was before', () => {
  for (const kind of SMALL)
    for (const corner of [0, 1])
      for (const street of [1, 2]) {
        const { t, b } = giantTown(kind);
        const { spot, all } = groundOf(t, b);
        const first = tileAt(t, spot.x, spot.y);
        const level = Math.min(...[...all].map((tile) => t.map.height[tile]));
        const height = t.map.height.slice();
        for (const tile of all) height[tile] = level;
        height[first] = level + corner;
        t.map = { ...t.map, height };
        t.state.roads.fill(0);
        const beside = neighbours(t, first).find((tile) => !all.has(tile) && !t.buildingAt[tile])!;
        t.state.roads[beside] = 1;
        height[beside] = level + street;
        t.rebuild(true);
        expect(whyNotGrow(t, b), `${kind} ${corner} ${street}`).toBe(
          street === 1 ? '' : GIANT_WORDS.noStreet,
        );
      }
});

test('nobody puts a giant on a meadow, also where a giant could stand', () => {
  const { t, b } = giantTown();
  const spot = giantSpot(b);
  expect(placeProblem(t, spot.kind, spot.x, spot.y)).toBe('closed');
});
