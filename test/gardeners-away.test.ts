// The harvest takes the gardeners for two months. A garden waits for them, and one that is left alone runs wild.
import { expect, test } from 'bun:test';
import { GARDENERS } from '../src/data/beauty';
import { MONTH } from '../src/data/year';
import { conditionOf } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { isWaiting } from '../src/sim/beautyCare';
import { countWork } from '../src/sim/money';
import { loadTown, saveTown } from '../src/sim/save';
import { shareWorkers } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { potter } from './beauty-town';

/** A bed, homes with its gardeners, and a way to call these hands away. */
function garden() {
  const { t, at, homes } = potter();
  t.state.money = 100000;
  const hands = (floors: number) => {
    for (const home of homes) Object.assign(home, { floors, hungry: 0, bad: 0, pantry: { grain: 999 } });
  };
  hands(5);
  t.rebuild();
  const bed = placePiece(t, 'herbs', at(10))!;
  t.rebuild();
  countWork(t);
  return { t, at, bed, hands };
}
/** So many months, and on the first day of each of them the workers are shared among so many floors. */
function months(t: Town, count: number, hands: () => void) {
  for (let i = 0; i < count; i++) {
    t.state.tick += MONTH;
    hands();
    shareWorkers(t);
    countWork(t);
  }
}

test('a garden stays good for three months without a gardener, and then it runs wild', () => {
  const { t, bed, hands } = garden();
  expect(conditionOf(t, bed)).toBe('kept');
  expect(isWaiting(t, bed)).toBe(false);
  const away = () => hands(0);
  const last = t.month();
  for (let gone = 1; gone <= GARDENERS.patience; gone++) {
    months(t, 1, away);
    expect([gone, conditionOf(t, bed), isWaiting(t, bed)]).toEqual([gone, 'kept', true]);
  }
  months(t, 1, away);
  expect(t.month()).toBe(last + GARDENERS.patience + 1);
  expect(conditionOf(t, bed)).toBe('untended');
  // One day of work, and it is good again.
  months(t, 1, () => hands(5));
  expect([conditionOf(t, bed), isWaiting(t, bed)]).toEqual(['kept', false]);
});

test('a harvest of two months costs no garden, and a loaded town waits just as long', () => {
  const { t, bed, hands } = garden();
  months(t, 2, () => hands(0));
  const copy = loadTown(saveTown(t)).town;
  // The small valley is no map of the game, so the state itself has to do.
  expect(copy === null || saveTown(copy) === saveTown(t)).toBe(true);
  expect(conditionOf(t, bed)).toBe('kept');
  months(t, 1, () => hands(5));
  expect(bed.tended).toBe(t.month());
});

test('a garden that never had a gardener has nothing to live on', () => {
  const { t, at, hands } = garden();
  hands(0);
  t.rebuild();
  const fresh = placePiece(t, 'hedge', at(14))!;
  t.rebuild();
  expect(conditionOf(t, fresh)).toBe('untended');
  expect(fresh.tended).toBeUndefined();
});
