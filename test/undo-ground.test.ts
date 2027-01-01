// Undo never brings a thing back where another one stands now. Whoever put it there, and however he did it.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { placeProblem, tileAt, tilesIn, tilesOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import { newWarBook } from '../src/sim/war/book';
import { buildWalls, planTower, planWall, removeWall, wallAt, wallsOf } from '../src/sim/war/walls';
import { build, greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, war: true });

const KINDS: Kind[] = ['plot', 'well', 'store', 'goods', 'temple', 'baths', 'quarry', 'forum', 'colosseum'];
for (const kind of KINDS)
  test(`a ${kind} on the ground of a house and a street keeps that ground`, () => {
    const { t, near } = greatTown({ homes: 4 });
    const other = build(t, 'well', near);
    t.clearUndo();
    const { size, depth = size } = BUILDINGS[kind] as { size: number; depth?: number };
    const [wide, deep] = [Math.max(5, size), Math.max(5, depth)];
    let at: [number, number] | undefined;
    for (let y = 2; y < t.map.size - deep - 2 && !at; y++)
      for (let x = 2; x < t.map.size - wide - 2 && !at; x++) {
        const ground = tilesIn(t, x, y, [wide, deep] as never);
        if (placeProblem(t, 'plot', x, y)) continue;
        if (ground.every((tile) => !t.buildingAt[tile] && !t.state.roads[tile])) at = [x, y];
      }
    const [x, y] = at!;
    // The far one is older. Its Undo must not bring the others back either.
    const old = t.state.blds.filter((b) => b.kind === 'plot').length;
    const home = t.place('plot', x, y)!;
    expect(home).toBeTruthy();
    const street = tileAt(t, x + 3, y);
    t.pave([street]);
    const clears = () => [t.remove(street), t.remove(tileAt(t, x, y))];
    expect(clears()).toEqual([true, true]);
    const coins = t.state.money;
    // No hand of the player: it grew, as a small work that became a giant.
    Object.assign(other, newBuilding(other.id, kind, x, y));
    t.rebuild(true);
    const own = tilesIn(t, x, y, [size, depth] as never);
    while (t.canUndo) t.undo();
    expect(t.state.blds.filter((b) => b.kind === 'plot' && b !== other).length).toBeLessThanOrEqual(old);
    expect(t.bld(other.id)).toBe(other);
    for (const tile of own) expect([t.buildingAt[tile], t.state.roads[tile]]).toEqual([other.id, 0]);
    // He keeps what he got for the house, and pays nothing for a house that did not come back.
    expect(t.state.money).toBeGreaterThanOrEqual(coins);
  });

test('a wall, a gate and a tower do not come back where a giant stands now, and the rest of a line does', () => {
  const { t, near } = greatTown({ homes: 4 });
  const other = build(t, 'well', near);
  t.state.freePlay!.war = newWarBook('raids');
  t.state.money = 60000;
  t.state.cleared = [];
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  Object.assign(store.stock, { stone: 400, wood: 400 });
  t.clearUndo();
  const line = (x: number, y: number) => Array.from({ length: 16 }, (_, i) => tileAt(t, x + i, y));
  let at: [number, number] | undefined;
  for (let y = 4; y < t.map.size - 20 && !at; y++)
    for (let x = 4; x < t.map.size - 20 && !at; x++)
      if (!planWall(t, line(x, y)).why && !planTower(t, x + 3, y + 3).why) at = [x, y];
  const [x, y] = at!;
  const tower = tileAt(t, x + 3, y + 3);
  const parts = { line: line(x, y)[0], tower };
  expect(buildWalls(t, planWall(t, line(x, y)))).toBe('');
  expect(buildWalls(t, planTower(t, x + 3, y + 3))).toBe('');
  const tiles = wallsOf(t).flatMap((w) => w.tiles);
  for (const tile of [parts.line, tower]) expect(removeWall(t, wallAt(t, tile)!)).toBe(true);
  // It covers the tower, and a part of the line.
  Object.assign(other, newBuilding(other.id, 'forum', x + 1, y));
  t.rebuild(true);
  const own = new Set(tilesOf(t, other));
  const coins = t.state.money;
  // Nobody asked for this step, and its Undo knows all the walls of before.
  t.setOrder(store.id, 'wool', { kind: 'takes', loads: 1 });
  while (t.canUndo) {
    t.undo();
    for (const w of wallsOf(t)) for (const tile of w.tiles) expect(own.has(tile)).toBe(false);
    for (const tile of own) expect(t.buildingAt[tile]).toBe(other.id);
    expect(wallsOf(t).every((w) => w.tiles.every((tile) => tiles.includes(tile)))).toBe(true);
    expect(loadTown(saveTown(t)).town).toBeTruthy();
  }
  expect(t.state.money).toBeGreaterThanOrEqual(coins);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('a house does not come back where a wall stands now', () => {
  const { t } = greatTown({ homes: 4 });
  t.state.freePlay!.war = newWarBook('raids');
  t.state.money = 60000;
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  Object.assign(store.stock, { stone: 400, wood: 400 });
  const places: [number, number][] = [];
  for (let y = 4; y < t.map.size - 8; y++)
    for (let x = 4; x < t.map.size - 8; x++)
      if (!placeProblem(t, 'plot', x, y) && !planTower(t, x, y).why) places.push([x, y]);
  const [hx, hy] = places[0];
  const [x, y] = places.find(([x, y]) => Math.abs(x - hx) + Math.abs(y - hy) > 6)!;
  expect(buildWalls(t, planTower(t, x, y))).toBe('');
  const [w] = wallsOf(t);
  t.clearUndo();
  const home = t.place('plot', hx, hy);
  expect(home).toBeTruthy();
  expect(t.remove(tileAt(t, hx, hy))).toBe(true);
  // The tower moves there, as nothing in the game does yet.
  w.tiles = tilesIn(t, hx, hy, 2);
  t.state.freePlay!.war!.walls = [w];
  t.rebuild(true);
  while (t.canUndo) {
    t.undo();
    expect(t.bld(home!.id)).toBeUndefined();
    expect(wallAt(t, tileAt(t, hx, hy))).toBe(w);
  }
});
