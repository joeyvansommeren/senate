import { expect, spyOn, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { compareFuture, SAVE, TownLaw } from './law';
import { LAWS } from './laws';
import { withYard } from './pit-town';
import { shortage } from './pitSupply';

test('a finished load cannot disappear even if the cut and the work log still agree', () => {
  const { t, yard } = withYard();
  yard.stock.stone = LOAD;
  const law = new TownLaw(t, LAWS);
  expect(law.check()).toEqual([]);
  delete yard.stock.stone;
  expect(law.check()).toContain('goods: 0 stone in the town, and the book says 20');
});

test('each save has to survive the loader trial, including one that passes the shape checks', () => {
  const t = new Town(VALLEY, 'freePlay');
  const law = new TownLaw(t, [SAVE]);
  expect(law.check(true)).toEqual([]);
  const trial = spyOn(Town.prototype, 'step').mockImplementation(() => {
    throw Error('trial stopped');
  });
  try {
    expect(law.check(true)).toEqual(['save: the loader reports damaged']);
    expect(trial).toHaveBeenCalled();
  } finally {
    trial.mockRestore();
  }
});

test('the comparison follows the live town into later months, even without a quarry', () => {
  const t = new Town(VALLEY, 'freePlay');
  const failure = compareFuture(t, 4 * MONTH, (elapsed) => {
    if (elapsed === 3 * MONTH) t.state.money--;
  });
  expect(failure?.wrong).toContain('state.money');
  expect(failure?.elapsed).toBe(3 * MONTH);
  expect(t.state.tick).toBe(4 * MONTH);
});

test('a distant yard cannot lend its rock to two yards sharing their last floor', () => {
  const shared = ['a', 'b'];
  const claims = [
    { yard: 1, promised: 2, loads: shared },
    { yard: 2, promised: 2, loads: shared },
    { yard: 3, promised: 1, loads: ['c', 'd', 'e'] },
  ];
  expect(shortage(claims)).toContain('promise 4 loads but can cut and carry only 2');
  // The first yard can instead cut elsewhere. Allocation must be independent of yard order.
  claims[0].loads = [...shared, 'd', 'e'];
  expect(shortage(claims)).toBeUndefined();
  expect(shortage(claims.reverse())).toBeUndefined();
});
