import { expect, test } from 'bun:test';
import { LOAD, ROOM } from '../src/data/goods';
import { COMUM } from '../src/data/maps';
import { BARGE, BEER_PARTNERS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { coinTotal } from '../src/sim/coins';
import { mostKept, spaceIn } from '../src/sim/stores';
import { newTrade, priceOf } from '../src/sim/trade';
import type { Good } from '../src/sim/types';
import { BANK, coast, live, MAIN, ready } from './small-coast';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

test('each cargo a barge can trade has room on the quay', () => {
  const missing = new Set<Good>();
  for (const { hasBarge, buys, sells } of Object.values(BEER_PARTNERS)) {
    if (!hasBarge) continue;
    for (const good of Object.keys({ ...buys, ...sells }) as Good[])
      if ((ROOM.quay?.[good] ?? 0) < BARGE) missing.add(good);
  }
  expect([...missing]).toEqual([]);
});

function harbour(lake: boolean) {
  const t = coast();
  const free = t.state.freePlay!;
  if (lake) {
    t.map = { ...t.map, partners: COMUM.partners };
    free.trade = newTrade(free.trade.year, COMUM.partners!);
  }
  const store = ready(t, 'store', 17, MAIN - 3);
  const granary = ready(t, 'granary', 21, MAIN - 3);
  const quay = ready(t, 'quay', 21, BANK);
  return { t, store, granary, quay };
}

test(
  'Clavenna brings beans and wood by boat and the town pays once',
  inOldMoney(() => {
    const { t, store, granary, quay } = harbour(true);
    for (const good of ['beans', 'wood'] as const)
      expect(t.setTrade('clavenna', good, { kind: 'buy', loads: 2 })).toBe('');
    for (let i = 0; i < 2 * MONTH; i++) live(t);
    expect([granary.stock.beans, store.stock.wood]).toEqual([2 * LOAD, 2 * LOAD]);
    expect([quay.stock.beans, quay.stock.wood]).toEqual([0, 0]);
    expect(coinTotal(t, 'bought')).toBeCloseTo(-2 * (priceOf(t, 'beans', 'buy') + priceOf(t, 'wood', 'buy')));
  }),
);

for (const [partner, good] of [
  ['clavenna', 'pork'],
  ['pisae', 'beans'],
] as const)
  test(
    `${partner} collects ${good} from the quay and pays at the edge`,
    inOldMoney(() => {
      const { t, granary } = harbour(partner === 'clavenna');
      granary.stock[good] = 2 * LOAD;
      expect(t.setTrade(partner, good, { kind: 'sell', loads: 0 })).toBe('');
      for (let i = 0; i < 3 * MONTH; i++) live(t);
      expect(t.state.freePlay!.trade.done[partner].sold[good]).toBe(2 * LOAD);
      expect(coinTotal(t, 'sold')).toBeCloseTo(2 * priceOf(t, good, 'sell'));
    }),
  );

test('a quay from before the boatman keeps its old shelves', () => {
  const { t, quay } = harbour(true);
  delete t.state.freePlay!.visits;
  expect(mostKept(t, quay, 'wood')).toBe(0);
  expect(spaceIn(t, quay, 'beans')).toBe(0);
  expect(mostKept(t, quay, 'grain')).toBe(BARGE);
});
