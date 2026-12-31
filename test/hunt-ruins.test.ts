import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { stockOf } from '../src/sim/goods';
import { buildAgain, burnDown, clearRuin, ruinsOf } from '../src/sim/ruins';
import { at, coast, MAIN, put, ready } from './small-coast';
import { run } from './small-valley';

test('a second Undo cannot put stone both in a new store and in the old ruin', () => {
  const t = coast();
  const first = ready(t, 'store', 9, MAIN - 3);
  first.stock.stone = LOAD;
  burnDown(t, first);
  const other = put(t, 'store', 15, MAIN - 3);
  const rebuilt = buildAgain(t, first.id)!;
  // There is no room for the blocks until the other store opens.
  expect(t.remove(at(rebuilt.x, rebuilt.y))).toBe(true);
  expect(t.undo()).toBe(true);
  expect(t.bld(rebuilt.id)!.stock.stone).toBe(LOAD);
  run(t, other.site);
  expect(t.undo()).toBe(true);
  expect(other.stock.stone).toBe(LOAD);
  const [ruin] = ruinsOf(t);
  expect(stockOf(t, 'stone') + (ruin.lost.stone ?? 0)).toBe(LOAD);
  expect(clearRuin(t, ruin.id)).toBe(true);
  expect(stockOf(t, 'stone')).toBe(LOAD);
});

test('undoing a rebuild after another fire cannot reclaim stone already salvaged', () => {
  const t = coast();
  const first = ready(t, 'store', 9, MAIN - 3);
  first.stock.stone = LOAD;
  const other = ready(t, 'store', 15, MAIN - 3);
  burnDown(t, first);
  const rebuilt = buildAgain(t, first.id)!;
  run(t, rebuilt.site);
  burnDown(t, rebuilt);
  expect(clearRuin(t, rebuilt.id)).toBe(true);
  expect(t.undo()).toBe(true);
  expect(other.stock.stone).toBe(LOAD);
  expect(t.undo()).toBe(true);
  const [ruin] = ruinsOf(t);
  expect(ruin.id).toBe(first.id);
  expect(stockOf(t, 'stone') + (ruin.lost.stone ?? 0)).toBe(LOAD);
});

test('if nobody salvaged the stone after a second fire it stays in the first ruin', () => {
  const t = coast();
  const first = ready(t, 'store', 9, MAIN - 3);
  first.stock.stone = LOAD;
  burnDown(t, first);
  const rebuilt = buildAgain(t, first.id)!;
  run(t, rebuilt.site);
  burnDown(t, rebuilt);
  expect(t.undo()).toBe(true);
  expect(ruinsOf(t)).toHaveLength(1);
  expect(ruinsOf(t)[0]).toMatchObject({ id: first.id, lost: { stone: LOAD } });
});
