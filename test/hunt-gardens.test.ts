import { expect, test } from 'bun:test';
import { GARDENERS } from '../src/data/beauty';
import { MONTH } from '../src/data/year';
import { conditionOf } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { isWaiting, workingGardeners } from '../src/sim/beautyCare';
import { Town } from '../src/sim/town';
import { at, coast, MAIN, ready } from './small-coast';

function garden() {
  const t = coast(1);
  const store = ready(t, 'store', 10, MAIN - 3);
  const bed = placePiece(t, 'herbs', at(6, 5))!;
  expect(conditionOf(t, bed)).toBe('untended');
  return { t, store, bed };
}

for (const undo of [false, true])
  test(`pausing a store and using ${undo ? 'Undo' : 'Resume'} without a tick gives no free gardening`, () => {
    const { t, store, bed } = garden();
    const before = t.state.freePlay!.pay.workerTicks;
    t.pause(store.id, true);
    expect(workingGardeners(t)).toBe(GARDENERS.crew);
    if (undo) t.undo();
    else t.pause(store.id, false);
    expect(t.state.freePlay!.pay.workerTicks).toBe(before);
    expect(workingGardeners(t)).toBe(0);
    expect(bed.tended).toBeUndefined();
    expect(conditionOf(t, bed)).toBe('untended');
  });

test('a paid crew earns its rest even when the order is undone and the town reopens', () => {
  const { t, store, bed } = garden();
  t.pause(store.id, true);
  t.step();
  t.undo();
  expect(bed.tended).toBe(t.month());
  expect(isWaiting(t, bed)).toBe(true);
  const copy = new Town(t.map, structuredClone(t.state));
  const reopened = copy.state.freePlay!.pieces![0];
  expect(isWaiting(copy, reopened)).toBe(true);
  expect(conditionOf(copy, reopened)).toBe('kept');
});

test('paving and Undo at the turn of a month leave the date of the last work alone', () => {
  const { t, store, bed } = garden();
  t.pause(store.id, true);
  t.state.tick = MONTH - 2;
  t.step();
  expect(bed.tended).toBe(0);
  t.state.tick = MONTH;
  expect(t.pave([at(6, MAIN - 1)])).toBe(true);
  t.undo();
  expect(bed.tended).toBe(0);
  t.step();
  expect(bed.tended).toBe(1);
});

test('a town from before the boatman still records care on assignment', () => {
  const { t, store, bed } = garden();
  delete t.state.freePlay!.visits;
  t.pause(store.id, true);
  t.undo();
  expect(isWaiting(t, bed)).toBe(true);
});
