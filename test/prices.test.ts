// What a load costs: the shelf of a partner, the season, the news and our own great works. One price for the cart, the page and the
// look ahead.
import { expect, test } from 'bun:test';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { PRICES, SEASONS } from '../src/data/prices';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { marketOf, moveShelf, needLoads, priceNow, priceParts, shelfIn, shelfNow } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { loadsWith, tradeRows } from '../src/sim/trade';
import type { Good, Kind, Stock } from '../src/sim/types';
import { during } from './switches';

/** Months since the start, from the month of the year in the second year. */
const monthOf = (month: number) => 12 + month - 3;
function town(stock: Stock = {}, month = monthOf(6)) {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.state.freePlay!.card = -1;
  t.state.money = 5000;
  t.pave(Array.from({ length: 20 }, (_, i) => VALLEY.gate + dir * i));
  const put = (kind: Kind) => {
    const b = t.place(kind, ...xyOf(t, spotFor(t, kind, VALLEY.gate)!.tile))!;
    b.site = 0;
    return b;
  };
  Object.assign(put('plot'), { live: true, floors: 60, q: 1 });
  put('store').stock = { ...stock };
  put('granary');
  t.state.tick = month * MONTH + 10;
  t.state.freePlay!.trade.year = today(t).year;
  t.state.freePlay!.news!.events = {};
  open(t);
  return t;
}
function open(t: Town) {
  t.rebuild();
  for (const b of t.state.blds) b.staffed = true;
}

test('the more he has of ours the less he pays, and a month later the price is higher again', () => {
  // Plates have no season in June.
  const t = town();
  const pays = () => priceNow(t, 'pisae', 'pottery', 'sell');
  const prices = [pays()];
  for (let i = 0; i < 5; i++) {
    moveShelf(t, 'pisae', 'sell', 'pottery', LOAD);
    prices.push(pays());
  }
  expect(prices).toEqual([77, 70, 63, 56, 49, 49]);
  moveShelf(t, 'pisae', 'sell', 'pottery', -2 * LOAD);
  expect(pays()).toBe(56);
  // Three quiet months use up one of four loads.
  expect(shelfIn(t, 'pisae', 'pottery', 'sell', t.month() + 3)).toBeCloseTo(2 * LOAD);
  expect(shelfIn(t, 'pisae', 'pottery', 'sell', t.month() + 9)).toBe(0);
});

test('what we take from him becomes dearer', () => {
  const t = town({}, monthOf(9));
  const asks = () => priceNow(t, 'cortona', 'wood', 'buy');
  expect(asks()).toBe(36);
  moveShelf(t, 'cortona', 'buy', 'wood', 6 * LOAD);
  expect(asks()).toBe(42);
});

test('he takes half as much again as he uses, and a town from before keeps its limits and its prices', () => {
  const t = town();
  expect(needLoads(t, 'pisae', 'pottery', 'sell')).toBe(4);
  expect(loadsWith(t, 'pisae', 'pottery', 'sell')).toBe(6);
  delete t.state.freePlay!.market;
  expect(loadsWith(t, 'pisae', 'pottery', 'sell')).toBe(4);
  moveShelf(t, 'pisae', 'sell', 'pottery', LOAD);
  for (const row of tradeRows(t)) {
    const { sells, costs } = GOOD_DEFS[row.good];
    expect(row.price).toBe((row.way === 'sell' ? sells : costs)!);
  }
  during({ prices: false }, () =>
    expect(new Town(VALLEY, 'freePlay').state.freePlay!.market).toBeUndefined(),
  );
});

test('grain is cheap after the harvest and dear before it, and no price leaves its limits', () => {
  const t = town();
  const asks = (month: number) => priceNow(t, 'pisae', 'grain', 'buy', monthOf(month));
  expect(asks(8 + 12)).toBeLessThan(GOOD_DEFS.grain.costs!);
  expect(asks(4 + 12)).toBeGreaterThan(GOOD_DEFS.grain.costs!);
  for (const list of Object.values(SEASONS)) expect(list).toHaveLength(12);
  for (const row of tradeRows(t)) {
    moveShelf(t, row.partner, row.way, row.good, 1000);
    for (let month = 0; month < 12; month++) {
      const price = priceNow(t, row.partner, row.good, row.way, t.month() + month);
      const { sells, costs } = GOOD_DEFS[row.good];
      const usual = (row.way === 'sell' ? sells : costs)!;
      expect(price).toBeWithin(
        Math.floor(usual * (1 + PRICES.lowest)),
        Math.ceil(usual * (1 + PRICES.highest)) + 1,
      );
    }
  }
});

test('the goods of a great work cost more while it runs', () => {
  const t = town({}, monthOf(9));
  const before = priceNow(t, 'cortona', 'wood', 'buy');
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  Object.assign(conduit.work!, { done: 1, running: true, ticksLeft: 2 * MONTH, got: {} });
  const goods = priceParts(t, 'cortona', 'wood', 'buy').filter(({ why }) => why === 'building');
  expect(goods).toHaveLength(1);
  expect(priceNow(t, 'cortona', 'wood', 'buy')).toBeGreaterThan(before);
  expect(priceParts(t, 'cortona', 'wood', 'buy', t.month() + 5).some(({ why }) => why === 'building')).toBe(
    false,
  );
});

test('a cart pays the price of the day on which it came, whatever happens on the way', () => {
  const t = town({ pottery: 6 * LOAD });
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  t.state.tick = monthOf(6) * MONTH + PARTNER_DEFS.cortona.comes - 1;
  const named = priceNow(t, 'cortona', 'pottery', 'sell');
  t.step();
  const cart = t.state.walkers.find((w) => w.trip)!;
  expect(cart.trip!.pays).toEqual({ pottery: named });
  expect(shelfNow(t, 'cortona', 'pottery', 'sell')).toBe(2 * LOAD);
  expect(tradeRows(t).find((row) => row.partner === 'cortona' && row.good === 'pottery')!.price).toBeLessThan(
    named,
  );
  moveShelf(t, 'cortona', 'sell', 'pottery', 2 * LOAD);
  while (t.state.walkers.includes(cart)) t.step();
  expect(t.state.coins!.sold!.reduce((a, b) => a + b, 0)).toBeCloseTo(2 * named, 6);
  const copy = loadTown(saveTown(t));
  expect(copy.town!.state.freePlay!.market).toEqual(marketOf(t)!);
});

test('the order of the year pays the usual price and fills no shelf', () => {
  const t = town({ pottery: 4 * LOAD });
  const due = t.month() + 6;
  t.state.freePlay!.order = {
    partner: 'cortona',
    good: 'pottery',
    units: 2 * LOAD,
    sent: 0,
    due,
    state: 'taken',
  };
  moveShelf(t, 'cortona', 'sell', 'pottery', 4 * LOAD);
  t.state.tick = monthOf(6) * MONTH + PARTNER_DEFS.cortona.comes - 1;
  const full = shelfNow(t, 'cortona', 'pottery', 'sell');
  t.step();
  const cart = t.state.walkers.find((w) => w.trip)!;
  while (t.state.walkers.includes(cart)) t.step();
  expect(shelfNow(t, 'cortona', 'pottery', 'sell')).toBeLessThanOrEqual(full);
  expect(t.state.coins!.sold!.reduce((a, b) => a + b, 0)).toBeCloseTo(2 * GOOD_DEFS.pottery.sells!, 6);
});

test('the look ahead names the price that the cart pays', () => {
  const t = town({ pottery: 8 * LOAD });
  for (const partner of ['pisae', 'cortona'] as const)
    t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 });
  t.state.tick = monthOf(6) * MONTH + 1;
  const { coins, trips } = yearAhead(t, undefined, 3);
  const sold: Partial<Record<Good, number>> = {};
  const paid = () => t.state.coins?.sold?.reduce((a, b) => a + b, 0) ?? 0;
  for (let i = 0; i < 3 * MONTH; i++) {
    // Nobody eats, moves or takes plates in this town.
    for (const b of t.state.blds) if (b.kind === 'plot') b.hungry = 0;
    t.step();
  }
  for (const { good, units } of trips) sold[good] = (sold[good] ?? 0) + units;
  expect(sold.pottery).toBeGreaterThan(3 * LOAD);
  expect(paid()).toBeCloseTo(coins, 0);
});
