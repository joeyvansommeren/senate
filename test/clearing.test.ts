import { expect, test } from 'bun:test';
import { ARRETIUM, COMUM } from '../src/data/maps';
import { CLEAR_COST } from '../src/data/rules';
import { TERRAIN } from '../src/data/terrain';
import { canClear } from '../src/sim/clearing';
import { canPave } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { rockAt } from '../src/sim/stoneLand';
import { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';

for (const map of [ARRETIUM, COMUM])
  test(`clearing is local, paid, saved and reversible on ${map.key}`, () => {
    const t = new Town(map);
    const before = t.state.money;
    const tree = map.terrain.indexOf(TERRAIN.wood);
    const rock = map.terrain.findIndex((kind, i) => kind === TERRAIN.rock && canClear(map, i));
    const tiles = rock < 0 ? [tree] : [tree, rock];
    expect(saveTown(t)).not.toContain('"cleared"');
    t.beginStroke();
    for (const tile of tiles) {
      expect(t.remove(tile)).toBe(true);
      expect(canPave(t, tile)).toBe(true);
      expect(canPave(new Town(map), tile)).toBe(false);
    }
    t.endStroke();
    expect(t.state.money).toBe(before - tiles.length * CLEAR_COST);
    expect(isWhole(JSON.parse(saveTown(t)).state, t.map)).toBe(true);
    const restored = loadTown(saveTown(t)).town!;
    expect(restored.state.cleared).toEqual(tiles);
    expect(restored.pave(tiles)).toBe(true);
    expect(loadTown(saveTown(restored)).town?.state.roads[tree]).toBe(1);
    expect(t.undo()).toBe(true);
    expect(t.map).toBe(map);
    expect(t.state.money).toBe(before);
    expect(t.state.cleared).toBeUndefined();
    expect(canPave(restored, tree)).toBe(false);
    expect(restored.map.terrain[tree]).toBe(TERRAIN.grass);
    const bad = JSON.parse(saveTown(t));
    for (const cleared of [
      null,
      7,
      [tree, tree],
      [tree + 0.5],
      [-1],
      [map.gate],
      [map.terrain.length],
      [map.terrain.indexOf(TERRAIN.water)],
    ]) {
      bad.state.cleared = cleared;
      expect(loadTown(JSON.stringify(bad)).town).toBeNull();
    }
    t.state.money = t.creditLimit;
    expect(t.remove(tree)).toBe(false);
    expect(t.map).toBe(map);
  });

test('Remove and saves leave a quarry face intact', () => {
  const town = new Town(COMUM);
  const tile = COMUM.terrain.findIndex((_, at) => rockAt(COMUM, at) !== undefined);
  expect(tile).toBeGreaterThanOrEqual(0);
  expect(town.remove(tile)).toBe(false);
  const bad = JSON.parse(saveTown(town));
  bad.state.cleared = [tile];
  expect(loadTown(JSON.stringify(bad)).town).toBeNull();
});
