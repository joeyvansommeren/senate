// Guests in the shops pay for what the town bought as a partner does: the plain price, and nothing for the way. Else a town could live from
// buying grain and selling it again at the theatre, the games or the races.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { PRICES } from '../src/data/prices';
import { THEATRE } from '../src/data/theatre';
import { nextBought, rememberBought, unitsBought } from '../src/sim/resale';
import { shopSales, WHOLE_TOWN } from '../src/sim/shows';
import { priceOf } from '../src/sim/trade';
import type { Good } from '../src/sim/types';
import { wholeGiant } from './giant-town';
import { build } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** Forty guests, who find this on the shelves. */
function sells(ware: 'bread' | 'grain' | 'pottery', bought: number, tolls = 0) {
  const { t, b, near } = wholeGiant('circus');
  const shop = build(t, ware === 'pottery' ? 'goods' : 'food', near);
  for (const one of t.listOf('all shops', ['food', 'goods', 'marketHall'])) one.stock = {};
  Object.assign(shop, { staffed: true, stock: { [ware]: 200 } });
  const good: Good = ware === 'bread' ? 'grain' : ware;
  if (bought) rememberBought(t, good, bought, tolls);
  const before = t.state.money;
  const coins = shopSales(t, b, 2 * LOAD, WHOLE_TOWN);
  expect(t.state.money - before).toBe(coins);
  expect(shop.stock[ware]).toBe(200 - 2 * LOAD);
  return { t, coins, good, left: unitsBought(t.state.freePlay!.trade.bought, good, t.month()) };
}

test('bread, grain and pots that the town bought bring the plain price, and its own bring that of the stall', () => {
  for (const ware of ['bread', 'grain', 'pottery'] as const) {
    const stall = THEATRE.stall[ware] * 2 * LOAD;
    const own = sells(ware, 0);
    expect(own.coins, ware).toBe(stall);
    const bought = sells(ware, 2 * LOAD);
    const plain = Math.min(stall / 2, priceOf(bought.t, bought.good, 'sell'));
    expect(bought.coins, ware).toBe(2 * plain - 2 * PRICES.loadedTwice);
    expect(bought.coins).toBeLessThan(2 * priceOf(bought.t, bought.good, 'buy'));
    // Half of it is our own, and half was bought.
    expect(sells(ware, LOAD).coins, ware).toBe(stall / 2 + plain - PRICES.loadedTwice);
  }
});

test('tolls that came in with the load are kept back, and what the guests took is no import any more', () => {
  const without = sells('grain', 2 * LOAD);
  const withToll = sells('grain', 2 * LOAD, 10);
  expect(without.coins - withToll.coins).toBe(10);
  expect(withToll.left).toBe(0);
  const { t, good, left } = sells('grain', 3 * LOAD);
  expect(left).toBe(LOAD);
  // So the next export has one bought load in it, and the one after it none.
  expect(nextBought(t.state.freePlay!.trade.bought, good, 2 * LOAD, t.month())).toHaveLength(1);
});
