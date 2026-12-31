import { expect, test } from 'bun:test';
import { MOST_FAMILIES } from '../src/data/families';
import { VALLEY } from '../src/data/maps';
import { RANKS, RESTORE_MONTHS } from '../src/data/rank';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

test('old towns open, and the optional family, rank and trade records are checked', () => {
  const town = new Town(VALLEY, 'freePlay');
  const read = (changes: object) => {
    const saved = JSON.parse(saveTown(town));
    Object.assign(saved.state.freePlay, changes);
    return loadTown(JSON.stringify(saved)).town?.state.freePlay;
  };
  expect(read({})).toBeTruthy();
  const order = {
    partner: 'pisae',
    good: 'cloth',
    due: 21,
    units: 40,
    sent: 0,
    state: 'taken',
    smaller: true,
  };
  const pin = { family: 0, q: 4 };
  const year = { year: -28, coins: 5, people: 10, sold: 0, line: 'first' };
  const valid = {
    rank: RANKS.length,
    restore: { asked: true, months: 2 },
    pin,
    order,
    annals: [{ ...year, household: { family: 0, from: 4, to: 'tents' } }],
  };
  expect(read(valid)).toMatchObject(valid);
  for (const change of [
    { pin: { ...pin, family: MOST_FAMILIES } },
    { pin: { ...pin, q: -1 } },
    { homeless: [{ id: 1, floors: 1, month: 0, family: MOST_FAMILIES }] },
    { annals: [{ ...year, household: { family: 0, from: 4, to: 'unknown' } }] },
    { rank: 2 },
    { restore: { asked: false, months: RESTORE_MONTHS } },
    { order: { ...order, smaller: 1 } },
    { order: { ...order, state: 'asked' } },
  ])
    expect(read({ ...valid, ...change }), JSON.stringify(change)).toBeUndefined();
});
