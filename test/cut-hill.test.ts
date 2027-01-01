// A great work on a slope: its builders cut the hill away. Given up later, the ground stays level. Who takes back the beginning or the removal
// has his hill, or his work, as it was.
import { expect, test } from 'bun:test';
import { GREAT } from '../src/data/greatWorks';
import { isOnSlope } from '../src/sim/greatGround';
import { placeProblem, tileAt, tilesOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { findShape } from '../src/view/height';
import { greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const KIND = 'amphitheatre';

function onHill() {
  const { t } = greatTown({ homes: 36 });
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++) {
      if (!isOnSlope(t.map, { kind: KIND, x, y }) || placeProblem(t, KIND, x, y)) continue;
      const b = t.place(KIND, x, y);
      if (b) return { t, b };
    }
  throw new Error('no hill');
}
const levels = (t: Town, b: Bld) => tilesOf(t, b).map((tile) => t.map.height[tile]);
const seen = (t: Town, b: Bld) => {
  const { level } = findShape(t, t.state.roads);
  return tilesOf(t, b).map((tile) => level[tile]);
};
const again = (t: Town) => loadTown(saveTown(t)).town!;

test('stakes cut nothing, and a work that is given up leaves level ground that a save keeps', () => {
  const { t, b } = onHill();
  const hill = levels(t, b);
  const low = Math.min(...hill);
  expect(Math.max(...hill)).toBe(low + 1);
  t.remove(tileAt(t, b.x, b.y));
  expect([levels(t, b), t.state.levelled]).toEqual([hill, undefined]);
  t.undo();
  const one = t.bld(b.id)!;
  Object.assign(one.work!, { done: GREAT[KIND].stages.length, answer: 'children', ready: 0 });
  t.rebuild(true);
  expect(new Set(seen(t, one))).toEqual(new Set([low]));
  expect(t.remove(tileAt(t, b.x, b.y))).toBe(true);
  for (const town of [t, again(t)]) {
    expect(new Set(levels(town, b))).toEqual(new Set([low]));
    expect(seen(town, b)).toEqual(levels(town, b));
    expect(placeProblem(town, KIND, b.x, b.y) === 'slope').toBe(false);
  }
  // He did not mean it: the work stands on its hill again, which the picture cuts as before.
  t.undo();
  expect(t.bld(b.id)?.kind).toBe(KIND);
  expect(levels(t, b)).toEqual(hill);
  expect(t.state.levelled).toBeUndefined();
  expect(again(t)).toBeTruthy();
});

test('a list of cuts that cannot be does not open', () => {
  const { t, b } = onHill();
  Object.assign(b.work!, { done: 1 });
  t.rebuild(true);
  t.remove(tileAt(t, b.x, b.y));
  const [[tile, level]] = Object.entries(t.state.levelled!);
  const opens = (levelled: unknown) => {
    const save = JSON.parse(saveTown(t));
    Object.assign(save.state ?? save, { levelled });
    return !!loadTown(JSON.stringify(save)).town;
  };
  expect(opens({ [tile]: level })).toBe(true);
  for (const wrong of [
    {},
    [],
    3,
    { [tile]: level + 1 },
    { [tile]: -1 },
    { [tile]: 0.5 },
    { 999999: 0 },
    { x: 0 },
  ])
    expect(opens(wrong), JSON.stringify(wrong)).toBe(false);
});

test('who takes back that he placed it has the whole hill again, also after the first stones', () => {
  const { t, b } = onHill();
  const hill = levels(t, b);
  Object.assign(b.work!, { done: 1 });
  t.rebuild(true);
  t.undo();
  expect(t.bld(b.id)).toBeUndefined();
  expect([levels(t, b), t.state.levelled]).toEqual([hill, undefined]);
  expect(seen(t, b)).toEqual(hill);
});
