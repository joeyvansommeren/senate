// Faults that a review found in the farms of 28 December 2026: each of them cost a player his town or gave him a harvest
// for nothing.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { RIVER_MOUTH } from '../src/data/maps';
import { FIELD_SAYS } from '../src/data/text/fieldWater';
import { MONTH } from '../src/data/year';
import { streetStep } from '../src/sim/crossingLine';
import { digDitch, previewDitch, removeDitch } from '../src/sim/ditches';
import { cutAt } from '../src/sim/ditchLine';
import { clearFields, fieldAt, layFarm, reachOf, soilOf, sowFields, yieldOfFarm } from '../src/sim/fields';
import { flow } from '../src/sim/goods';
import { distancesFrom } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { playWith } from './switches';

playWith({ water: true, fields: true });

const SIZE = RIVER_MOUTH.size;
const on = (x: number, y: number) => y * SIZE + x;
const block = (x: number, y: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => on(x + (i % w), y + Math.floor(i / w)));
function town() {
  const t = new Town(RIVER_MOUTH);
  t.state.freePlay!.card = -1;
  t.state.money = 100_000;
  return t;
}
const opens = (t: Town) => loadTown(saveTown(t)).town;

// ---------- a ditch under the first street ----------
test('a ditch may go under the first street, and the town still opens', () => {
  const t = town();
  t.pave([on(60, 33)]);
  const line = block(61, 13, 1, 22);
  expect(previewDitch(t, line).planks).toEqual([on(61, 33)]);
  expect(RIVER_MOUTH.start).toContain(on(61, 33));
  expect(digDitch(t, line)).toBe(true);
  expect(opens(t)).not.toBeNull();
  // The first street still cannot be taken away, also not on its planks.
  expect(t.remove(on(61, 33))).toBe(false);
  expect(removeDitch(t, line[5])).toBe(true);
  expect(t.state.roads[on(61, 33)]).toBeGreaterThan(0);
  expect(opens(t)).not.toBeNull();
});
test('a town that could not open any more for that ditch opens again, with the ditch', () => {
  const text = readFileSync(`${import.meta.dir}/fixtures/ditch-under-the-first-street.json`, 'utf8');
  const { town: t } = loadTown(text);
  expect(t).not.toBeNull();
  expect(cutAt(t!, on(61, 33))).toBeDefined();
  // Without a street over it, that ditch cuts the town off from the road to Rome.
  const save = JSON.parse(text);
  save.state.roads[on(61, 33)] = 0;
  expect(loadTown(JSON.stringify(save)).town).toBeNull();
});

// ---------- streets over more than one ditch ----------
/** The streets that are known in play must be those of the same town after it opens. */
function sameStreets(t: Town) {
  const other = opens(t)!;
  const doors = [...t.state.roads.keys()].filter((tile) => t.state.roads[tile]);
  for (const door of doors)
    expect([door, ...distancesFrom(t, door).steps]).toEqual([door, ...distancesFrom(other, door).steps]);
}
test('a street goes over two ditches side by side, in play and after it opens again', () => {
  const t = town();
  t.pave(block(39, 22, 1, 6));
  distancesFrom(t, on(39, 22));
  expect(digDitch(t, block(36, 24, 5, 1), true)).toBe(true);
  sameStreets(t);
  distancesFrom(t, on(39, 22));
  expect(digDitch(t, block(36, 25, 5, 1), true)).toBe(true);
  expect(streetStep(t, on(39, 24), on(39, 25))).toBe(1);
  expect(distancesFrom(t, on(39, 22)).stepsTo(on(39, 27))).toBe(5);
  sameStreets(t);
});
test('planks beside each other have no way across, in play too, and Undo gives it back', () => {
  const t = town();
  t.pave(block(38, 23, 2, 3));
  const [a, b] = [on(38, 24), on(39, 24)];
  expect(distancesFrom(t, a).stepsTo(b)).toBe(1);
  expect(digDitch(t, block(36, 24, 5, 1), true)).toBe(true);
  expect(distancesFrom(t, a).stepsTo(b)).toBe(3);
  sameStreets(t);
  t.undo();
  expect(distancesFrom(t, a).stepsTo(b)).toBe(1);
  sameStreets(t);
  expect(digDitch(t, block(36, 24, 5, 1), true)).toBe(true);
  distancesFrom(t, a);
  expect(removeDitch(t, on(37, 24))).toBe(true);
  expect(distancesFrom(t, a).stepsTo(b)).toBe(1);
  sameStreets(t);
});

// ---------- Undo does not keep a harvest ----------
function farm() {
  const t = town();
  t.pave([...block(38, 28, 14, 1), ...block(51, 29, 1, 4), ...block(38, 33, 23, 1)]);
  for (let x = 51; x < 61; x += 2)
    for (const y of [31, 34]) {
      const home = t.place('plot', x, y);
      if (home) Object.assign(home, { live: true, floors: 1, site: 0, pantry: { grain: 9999 } });
    }
  const house = layFarm(t, 40, 25)!;
  house.site = 0;
  clearFields(t, Object.keys(t.state.freePlay!.fields!).map(Number));
  t.rebuild(true);
  return t;
}
const until = (t: Town, month: number) => {
  while (t.state.tick < month * MONTH) t.step();
};
const WHEAT = block(40, 24, 4, 1);
/** Late in the first May, with ripe wheat. */
function ripe() {
  const t = farm();
  expect(sowFields(t, 'wheat', WHEAT)).toBe(true);
  // It begins on 1 March.
  while (t.state.tick < 2.9 * MONTH) t.step();
  expect(fieldAt(t, WHEAT[0])!.grown).toBeGreaterThan(900);
  return t;
}
test('Undo at once gives back the ripe field that another crop replaced', () => {
  const t = ripe();
  const before = structuredClone(fieldAt(t, WHEAT[0]));
  expect(sowFields(t, 'beans', WHEAT)).toBe(true);
  for (let i = 0; i < 100; i++) t.step();
  t.undo();
  expect(fieldAt(t, WHEAT[0])).toEqual(before!);
});
for (const [what, change] of [
  ['another crop replaced', (t: Town) => sowFields(t, 'beans', WHEAT)],
  ['the player took away', (t: Town) => clearFields(t, WHEAT)],
] as const)
  test(`a ripe field that ${what} does not wait a year for its harvest`, () => {
    const t = ripe();
    expect(change(t)).toBe(true);
    // Next June.
    until(t, 15);
    t.step();
    t.undo();
    // The same as wheat that nobody worked in that year: it stands at the beginning.
    expect(fieldAt(t, WHEAT[0])).toMatchObject({ crop: 'wheat', grown: 0, made: 0 });
    const grain = flow(t, 'grain').made;
    until(t, t.month() + 2);
    expect(flow(t, 'grain').made).toBe(grain);
    expect(opens(t)).not.toBeNull();
  });

// ---------- what comes over a field says so ----------
/** The river mouth with this row of wheat, and what its house brings in a year. */
function rowOfWheat(from: number, tiles: number) {
  const t = farm();
  expect(sowFields(t, 'wheat', block(from, 24, tiles, 1))).toBe(true);
  const [house] = t.listOf('farmhouses', ['farmhouse']);
  const year = () => Object.values(yieldOfFarm(t, house.id)).reduce((sum, units) => sum + units, 0);
  return { t, house, year };
}
test('a ditch through a field says which crops go, and promises no more than the year then gives', () => {
  const { t, house, year } = rowOfWheat(37, 7);
  const line = block(36, 24, 4, 1);
  const before = year();
  const { crops, gains, says } = previewDitch(t, line);
  expect(crops.under).toEqual([on(37, 24), on(38, 24), on(39, 24)]);
  expect(gains.get(house.id)).toBeLessThan(0);
  expect(says).toBe(FIELD_SAYS.less);
  expect(digDitch(t, line)).toBe(true);
  expect(year() - before).toBeCloseTo(gains.get(house.id)!, 0);
});
test('a ditch that takes as much as its water gives is no gain either', () => {
  const { t, house } = rowOfWheat(38, 2);
  expect(
    sowFields(t, 'wheat', [...block(38, 25, 2, 3), ...block(39, 23, 2, 1), ...block(40, 24, 3, 1)]),
  ).toBe(true);
  for (let end = 38; end < 42; end++) {
    const { gains, crops, says } = previewDitch(t, block(36, 24, end - 35, 1));
    if (crops.under.length)
      expect([end, says === FIELD_SAYS.less]).toEqual([end, gains.get(house.id)! < 0.5]);
  }
});
test('a ditch between the house and its fields says how many tiles nobody reaches then', () => {
  const t = farm();
  expect(sowFields(t, 'wheat', block(39, 22, 5, 1))).toBe(true);
  const line = block(38, 23, 12, 1);
  const { crops, why } = previewDitch(t, line);
  expect(why).toBe('');
  expect(crops.under).toEqual([]);
  expect(digDitch(t, line)).toBe(true);
  const alone = block(39, 22, 5, 1).filter((tile) => !fieldAt(t, tile)!.farm);
  expect(alone.length).toBeGreaterThan(0);
  expect([...crops.alone].sort((a, b) => a - b)).toEqual(alone);
});

// ---------- a dry marsh ----------
test('when the marsh is dry a farmhouse sows it at once, not only after the town opens again', () => {
  const t = town();
  const cut = [on(26, 39), on(27, 39), on(28, 39), on(29, 39), on(29, 38), on(28, 38)];
  expect(digDitch(t, cut, true)).toBe(true);
  t.pave([on(33, 41), on(33, 42), on(33, 43)]);
  const house = layFarm(t, 30, 41)!;
  const soil = on(28, 41);
  for (let i = 0; i < 12 * MONTH + 1; i++) t.step();
  expect(soilOf(t, soil)).toBe('good');
  expect(reachOf(t, house.id)).toEqual(reachOf(opens(t)!, house.id));
  expect(sowFields(t, 'beans', [soil])).toBe(true);
});

// ---------- vegetables on the way ----------
test('vegetables that are too old spoil on the back of a farmer too', () => {
  const t = farm();
  const [house] = t.listOf('farmhouses', ['farmhouse']);
  const store = t.place('granary', 46, 29)!;
  store.site = 0;
  t.rebuild(true);
  house.stock.vegetables = 9;
  house.oldVegetables = 6;
  t.state.flows.vegetables = { made: [...Array(11).fill(0), 9], used: Array(12).fill(0) };
  const man = () => t.state.walkers.find((w) => w.job === 'hand' && w.carry === 'vegetables');
  while (t.state.tick % MONTH < MONTH - 60 || !man()) {
    // The farmers may not leave before the end of the month.
    if (t.state.tick % MONTH < MONTH - 60) store.paused = true;
    else if (store.paused) t.pause(store.id, false);
    t.step();
    expect(t.state.tick).toBeLessThan(MONTH);
  }
  expect(man()!.oldVegetables).toBeGreaterThan(0);
  const old = (house.oldVegetables ?? 0) + (man()!.oldVegetables ?? 0) + (store.oldVegetables ?? 0);
  while (t.state.tick % MONTH) t.step();
  expect(flow(t, 'vegetables').used).toBeGreaterThanOrEqual(old);
  const left = (b: { stock: { vegetables?: number } }) => b.stock.vegetables ?? 0;
  expect(left(house) + left(store) + (man()?.units ?? 0)).toBeLessThanOrEqual(3);
});
