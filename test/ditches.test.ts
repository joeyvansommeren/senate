import { expect, test } from 'bun:test';
import { WATER } from '../src/data/irrigation';
import { HERDS } from '../src/data/land';
import { RIVER_MOUTH } from '../src/data/maps';
import { PAVING } from '../src/data/stone';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { streetStep } from '../src/sim/crossingLine';
import {
  buildTrough,
  digDitch,
  ditchCrossings,
  drainage,
  layPlanks,
  previewDitch,
  removeDitch,
  soilAt,
  waterNow,
  wetTiles,
} from '../src/sim/ditches';
import { isWet, soilOf } from '../src/sim/fieldLand';
import { fieldAt, layFarm, reachOf, sowFields } from '../src/sim/fields';
import { pathBetween, tileAt, waterUsed } from '../src/sim/ground';
import { atTrough } from '../src/sim/irrigation';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding, Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { waterSupply } from '../src/sim/works';
import { at, COAST } from './small-coast';
import { during, playWith } from './switches';

playWith({ water: true });
function bank() {
  const terrain = new Uint8Array(COAST.terrain.length);
  terrain[at(0, 12)] = TERRAIN.water;
  const t = new Town({ ...COAST, terrain, height: COAST.height.slice() });
  t.state.money = 10000;
  return t;
}
const row = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => at(x + i, y));
const line = row(1, 12, 25);

test('one drag wets three tiles on either side. Its intake gives no drinking water', () => {
  const t = bank();
  const before = saveTown(t);
  const quote = previewDitch(t, line);
  expect(saveTown(t)).toBe(before);
  expect(quote.cost).toBe(100);
  expect(quote.wet).toContain(at(8, 9));
  expect(quote.wet).toContain(at(8, 15));
  expect(quote.wet).not.toContain(at(8, 16));
  expect(quote.wet).not.toContain(at(8, 12));
  expect(digDitch(t, line)).toBe(true);
  expect(t.state.money).toBe(9900);
  expect([...wetTiles(t)]).toEqual(quote.wet);
  expect(waterSupply(t)).toBe(0);
  expect(waterUsed(t)).toBe(0);
  expect(digDitch(t, [at(25, 12), at(26, 12)])).toBe(true);
  expect(waterNow(t).intakes).toHaveLength(1);
  expect(t.undo()).toBe(true);
  expect(t.undo()).toBe(true);
  expect(t.state.money).toBe(10000);
  expect(t.state.freePlay!.irrigation).toBeUndefined();
});

test('reject uphill, salt, loops, skips and occupied routes. Keep a high bank dry', () => {
  const t = bank();
  t.map.terrain[at(0, 16)] = TERRAIN.sea;
  t.map.height[at(6, 12)] = 1;
  t.map.height[at(3, 10)] = 1;
  expect(previewDitch(t, line.slice(0, 5)).wet).not.toContain(at(3, 10));
  for (const drag of [line, [at(1, 16)], [line[0], line[2]], [line[0], line[1], line[0]], [-1], [47, 48]])
    expect(digDitch(t, drag)).toBe(false);
  t.map.height[at(6, 12)] = 0;
  t.pave([line[4]]);
  expect(digDitch(t, line)).toBe(false);
  expect(t.state.money).toBeLessThan(10000);
});

test('a cart crosses only on a paid plank. It cannot turn and drive along the ditch', () => {
  const t = bank();
  digDitch(t, line);
  const road = [at(6, 11), at(6, 12), at(6, 13)];
  const way = () => pathBetween(t, [road[0]], [road[2]], true);
  t.pave(road);
  expect(way()).toBeNull();
  expect(ditchCrossings(t, road)).toEqual({ planks: [road[1]], pave: [], why: '', cost: 5 });
  expect(layPlanks(t, line)).toBe(false);
  expect(layPlanks(t, road)).toBe(true);
  expect(way()).toEqual(road);
  expect(streetStep(t, road[1], at(7, 12))).toBe(0);
  expect(t.remove(road[1])).toBe(true);
  expect(way()).toBeNull();
  t.undo();
  expect(way()).toEqual(road);
  // The ditch is filled, and the street lies on firm ground.
  expect(removeDitch(t, line[0])).toBe(true);
  expect(way()).toEqual(road);
  t.undo();
  expect(way()).toEqual(road);
});

test('a ditch at a river fills its troughs, and they are dry when it goes', () => {
  const t = bank();
  digDitch(t, line);
  const trough = at(24, 13);
  expect(buildTrough(t, trough)).toBe(true);
  expect(waterNow(t).troughs).toEqual(new Set([trough]));
  removeDitch(t, line[0]);
  expect(waterNow(t).troughs.size).toBe(0);
});

test('vegetables from beds beside a ditch, and planks over it, are in the save. Forged decks and ages are not', () => {
  const t = new Town(RIVER_MOUTH);
  const here = (x: number, y: number) => tileAt(t, x, y);
  const cut = [31, 32, 33, 34].map((x) => here(x, 36));
  t.state.money = 5000;
  expect(digDitch(t, cut)).toBe(true);
  expect(layPlanks(t, [here(33, 35), here(33, 36), here(33, 37)])).toBe(true);
  t.pave([here(39, 34)]);
  const house = layFarm(t, 36, 33)!;
  expect(
    sowFields(
      t,
      'vegetables',
      reachOf(t, house.id).filter((tile) => isWet(t, tile)),
    ),
  ).toBe(true);
  house.site = 0;
  house.stock.vegetables = 8;
  house.oldVegetables = 3;
  const text = saveTown(t);
  expect(loadTown(text).town?.state).toEqual(t.state);
  const old = JSON.parse(text);
  old.state.blds.at(-1).oldVegetables = 9;
  expect(loadTown(JSON.stringify(old)).town).toBeNull();
  const deck = JSON.parse(text);
  deck.state.roads[cut[0]] = 1;
  expect(loadTown(JSON.stringify(deck)).town).toBeNull();
});

test('a ditch goes under a street of stone, and land that was a marsh can be paved: both saves open again', () => {
  during({ water: true, stone: true }, () => {
    const t = new Town(RIVER_MOUTH);
    t.state.money = 5000;
    const here = (x: number, y: number) => tileAt(t, x, y);
    const street = [35, 36, 37].map((y) => here(33, y));
    t.pave(street);
    for (const tile of street) t.state.roads[tile] = PAVING.level;
    t.rebuild(true);
    const cut = [31, 32, 33, 34].map((x) => here(x, 36));
    expect(previewDitch(t, cut).planks).toEqual([here(33, 36)]);
    expect(digDitch(t, cut)).toBe(true);
    expect(t.state.roads[here(33, 36)]).toBe(PAVING.level);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
    const soil = here(28, 41);
    expect(t.map.terrain[soil]).toBe(TERRAIN.marsh);
    // A jump in time would leave the books of the year open, so the town lives these months.
    while (t.month() < WATER.drain) t.step();
    t.state.freePlay!.drained = { [soil]: WATER.drain };
    t.rebuild(true);
    t.pave([soil]);
    expect(t.state.roads[soil]).toBe(1);
    t.state.roads[soil] = PAVING.level;
    expect(isWhole(t.state, t.map)).toBe(true);
  });
});

test('a fold beside a full trough needs half the meadow and leaves the rest to other flocks', () => {
  const t = bank();
  t.map.terrain.fill(TERRAIN.meadow, at(1, 14), at(26, 18));
  const fold = newBuilding(2, 'sheep', 5, 14);
  t.state.blds.push(fold);
  t.rebuild();
  expect(fold.land).toHaveLength(16);
  digDitch(t, line);
  expect(buildTrough(t, at(5, 13))).toBe(true);
  expect(atTrough(t, fold)).toBe(true);
  expect(fold.land).toHaveLength(WATER.meadow);
  expect(WATER.meadow).toBe(HERDS.sheep.tiles / 2);
  t.remove(at(5, 13));
  expect(fold.land).toHaveLength(16);
});

test('the tidal marsh needs an outlet and consent, and dries only while its ditch is there', () => {
  const t = new Town(RIVER_MOUTH);
  const i = (x: number, y: number) => x + y * t.map.size;
  const drain = [i(26, 39), i(27, 39), i(28, 39), i(29, 39), i(29, 38), i(28, 38)];
  const soil = i(28, 41);
  expect(previewDitch(t, drain.slice(0, 3)).marsh).toEqual([]);
  const p = previewDitch(t, drain);
  expect(p.marsh).toContain(soil);
  expect(p.warning).toMatch(/reeds.*ducks.*salt/);
  expect(digDitch(t, drain)).toBe(false);
  expect(digDitch(t, drain, true)).toBe(true);
  for (let n = 0; n < 6 * MONTH; n++) t.step();
  expect(drainage(t, soil)).toBe(6);
  expect(soilAt(t, soil)).toBe(TERRAIN.marsh);
  const other = loadTown(saveTown(t)).town!;
  expect(drainage(other, soil)).toBe(6);
  removeDitch(t, drain[1]);
  for (let n = 0; n < 6 * MONTH; n++) {
    t.step();
    other.step();
  }
  expect(drainage(t, soil)).toBe(6);
  expect(soilAt(other, soil)).toBe(TERRAIN.farmland);
  expect(RIVER_MOUTH.terrain[soil]).toBe(TERRAIN.marsh);
});

test('in a new town the save keeps each month of drying too, and then a farmhouse sows the old marsh', () => {
  let t = new Town(RIVER_MOUTH);
  const i = (x: number, y: number) => x + y * t.map.size;
  const soil = i(28, 41);
  expect(soilOf(t, soil)).toBeUndefined();
  expect(digDitch(t, [i(26, 39), i(27, 39), i(28, 39), i(29, 39), i(29, 38), i(28, 38)], true)).toBe(true);
  for (let month = 1; month <= WATER.drain; month++) {
    for (let n = 0; n < MONTH; n++) t.step();
    expect(drainage(t, soil)).toBe(month);
    t = loadTown(saveTown(t)).town!;
    expect(drainage(t, soil)).toBe(month);
  }
  expect(soilOf(t, soil)).toBe('good');
  t.state.money = 1000;
  t.pave([i(33, 41), i(33, 42), i(33, 43)]);
  const house = layFarm(t, 30, 41);
  expect(house).not.toBeNull();
  expect(sowFields(t, 'beans', [soil]) || fieldAt(t, soil)).toBeTruthy();
  expect(fieldAt(t, soil)?.farm).toBe(house!.id);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('a ditch from a tower has water while the town leaves some over', () => {
  const t = bank();
  const spring = at(10, 4);
  t.map.springs = [{ tile: spring, water: 4 }];
  const tower = newBuilding(t.state.next++, 'aqueduct', 10, 7);
  tower.line = [spring, at(10, 5), at(10, 6)];
  tower.work!.done = 5;
  t.state.blds.push(tower);
  t.rebuild();
  expect(waterSupply(t)).toBe(4);
  expect(digDitch(t, [at(10, 7), at(9, 7), at(8, 7)])).toBe(true);
  const bed = at(6, 7);
  expect(wetTiles(t).has(bed)).toBe(true);
  // A fountain takes the last units, and the beds are dry. When it goes, they drink again.
  t.state.blds.push(newBuilding(t.state.next++, 'fountain', 10, 10));
  t.rebuild();
  expect(waterUsed(t)).toBe(4);
  expect(wetTiles(t).size).toBe(0);
  expect(previewDitch(t, [at(10, 7), at(11, 7)]).why).not.toBe('');
  t.remove(at(10, 10));
  expect(wetTiles(t).has(bed)).toBe(true);
  expect(t.remove(at(10, 7))).toBe(true);
  expect(wetTiles(t).size).toBe(0);
});

test('Undo of a ditch gives the reeds back while the marsh is not dry yet, and a field stays a field', () => {
  const t = new Town(RIVER_MOUTH);
  const i = (x: number, y: number) => x + y * t.map.size;
  const drain = [i(26, 39), i(27, 39), i(28, 39), i(29, 39), i(29, 38), i(28, 38)];
  const soil = i(28, 41);
  const live = (months: number) => {
    for (let n = 0; n < months * MONTH; n++) t.step();
  };
  digDitch(t, drain, true);
  live(6);
  expect(drainage(t, soil)).toBe(6);
  t.undo();
  expect(drainage(t, soil)).toBe(0);
  expect(t.state.freePlay!.drained).toBeUndefined();
  digDitch(t, drain, true);
  live(12);
  expect(soilAt(t, soil)).toBe(TERRAIN.farmland);
  t.undo();
  expect(t.state.freePlay!.irrigation).toBeUndefined();
  expect(soilAt(t, soil)).toBe(TERRAIN.farmland);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});
