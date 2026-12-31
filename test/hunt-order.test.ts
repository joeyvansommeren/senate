import { expect, test } from 'bun:test';
import { CONTRACT } from '../src/data/contracts';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { ORDERS } from '../src/data/townOrder';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal } from '../src/sim/coins';
import { currentDeal, signContract } from '../src/sim/contracts';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { bonusOf, onCarts, promisedForOrder, sentInTime } from '../src/sim/townOrder';
import type { TownOrder } from '../src/sim/types';
import { coast, MAIN, ready } from './small-coast';
import { run } from './small-valley';

function lastCart() {
  const t = coast();
  const store = ready(t, 'store', 9, MAIN - 3);
  store.stock.pottery = LOAD;
  const book = t.state.freePlay!;
  const order: TownOrder = {
    partner: 'pisae',
    good: 'pottery',
    due: 21,
    units: LOAD,
    sent: 0,
    state: 'taken',
  };
  book.order = order;
  t.state.tick = (order.due - 1) * MONTH;
  book.trade.year = today(t).year;
  return { t, store, order };
}

test('the first cart in December cannot pick up a missed annual order', () => {
  const { t, store, order } = lastCart();
  t.state.tick = order.due * MONTH - 1;
  run(t, 1 + PARTNER_DEFS.pisae.comes);
  expect(promisedForOrder(t, order)).toBe(0);
  run(t, MONTH);
  expect(order.state).toBe('late');
  expect(order.sent).toBe(0);
  expect(store.stock.pottery).toBe(LOAD);
  expect(coinTotal(t, 'sold')).toBe(0);
});

test('the November cart that loads just after the deadline still pays, without a bonus', () => {
  const { t, order } = lastCart();
  run(t, PARTNER_DEFS.pisae.comes);
  const cart = t.state.walkers.find((w) => w.trip?.partner === order.partner)!;
  // Same street, but he reaches the store a few ticks into December.
  cart.i = cart.path.length - 1;
  cart.wait = MONTH - PARTNER_DEFS.pisae.comes + 5;
  run(t, MONTH + ORDERS.asksAt);
  expect(onCarts(t, order)).toBe(LOAD);
  expect(order.state).toBe('late');
  run(t, MONTH);
  expect(order.sent).toBe(LOAD);
  expect(coinTotal(t, 'sold')).toBeGreaterThan(0);
  expect(coinTotal(t, 'rewards')).toBe(0);
});

test('an earlier order cannot fill a new order for the same buyer and goods', () => {
  const { t, order } = lastCart();
  run(t, PARTNER_DEFS.pisae.comes);
  const next = { ...order, due: order.due + 12 };
  expect(promisedForOrder(t, order)).toBe(LOAD);
  expect(promisedForOrder(t, next)).toBe(0);
  run(t, 200);
  expect(onCarts(t, order)).toBe(LOAD);
  expect(onCarts(t, next)).toBe(0);
});

test('the same cart loaded before December earns the bonus once at the gate', () => {
  const { t, order } = lastCart();
  run(t, 200);
  expect(onCarts(t, order)).toBe(LOAD);
  t.state.tick = order.due * MONTH - 1;
  run(t, 1);
  expect(order.state).toBe('taken');
  expect(coinTotal(t, 'rewards')).toBe(0);
  run(t, MONTH);
  expect(order.state).toBe('done');
  expect(coinTotal(t, 'rewards')).toBe(bonusOf(order));
});

test('the last five units already promised to a November cart stay on the receipt', () => {
  const { t, order, store } = lastCart();
  order.sent = LOAD - ORDERS.forgives;
  store.stock.pottery = ORDERS.forgives;
  run(t, PARTNER_DEFS.pisae.comes);
  expect(promisedForOrder(t, order)).toBe(ORDERS.forgives);
  expect(onCarts(t, order)).toBe(0);
  t.state.tick = order.due * MONTH - 1;
  run(t, 1);
  expect(order.sent + promisedForOrder(t, order)).toBeLessThanOrEqual(order.units);
  run(t, MONTH);
  expect(store.stock.pottery).toBe(0);
  expect(order.state).toBe('done');
  expect(order.sent).toBe(LOAD);
  expect(coinTotal(t, 'rewards')).toBe(bonusOf(order));
});

test('the five missing units are still forgiven when no cart has claimed them', () => {
  const { t, order, store } = lastCart();
  order.sent = LOAD - ORDERS.forgives;
  store.stock.pottery = 0;
  t.state.tick = order.due * MONTH - 1;
  run(t, MONTH);
  expect(order.state).toBe('done');
  expect(order.units).toBe(order.sent);
  expect(coinTotal(t, 'rewards')).toBe(bonusOf(order));
});

test('one annual load split across three stores still goes on one cart', () => {
  const { t, store, order } = lastCart();
  store.stock.pottery = 7;
  ready(t, 'store', 13, MAIN - 3).stock.pottery = 7;
  ready(t, 'store', 17, MAIN - 3).stock.pottery = 6;
  expect(sentInTime(t, order)).toBe(LOAD);
  run(t, PARTNER_DEFS.pisae.comes);
  expect(promisedForOrder(t, order)).toBe(LOAD);
  run(t, MONTH);
  expect(order.sent).toBe(LOAD);
  expect(order.state).toBe('done');
  expect(coinTotal(t, 'rewards')).toBe(bonusOf(order));
});

test('a scattered annual delivery still needs half a load to start a trip', () => {
  const { t, store, order } = lastCart();
  store.stock.pottery = 4;
  ready(t, 'store', 13, MAIN - 3).stock.pottery = 5;
  run(t, PARTNER_DEFS.pisae.comes);
  expect(promisedForOrder(t, order)).toBe(0);
});

test('older towns with news still count the order when the sign writer comes', () => {
  const { t, order } = lastCart();
  delete t.state.freePlay!.visits;
  t.state.tick = order.due * MONTH - 1;
  run(t, 1 + PARTNER_DEFS.pisae.comes);
  expect(order.state).toBe('taken');
  expect(promisedForOrder(t, order)).toBe(LOAD);
});

test('the first tick of December closes a missed winter bargain with its annual order', () => {
  const t = new Town(VALLEY, 'freePlay', 'stern');
  const free = t.state.freePlay!;
  const due = CONTRACT.firstDue;
  const spring = due - (ORDERS.dueIn - ORDERS.asksIn);
  t.state.tick = spring * MONTH + ORDERS.asksAt;
  free.trade.year = today(t).year;
  free.order = { partner: 'pisae', good: 'pottery', state: 'asked', due, units: 2 * LOAD, sent: 0 };
  free.news!.events.order = {
    partner: 'pisae',
    good: 'pottery',
    state: 'said',
    cycle: free.trade.year,
    at: spring,
    until: spring + 2,
  };
  signContract(t);
  expect(currentDeal(t)?.firstDue).toBe(due);
  t.state.tick = due * MONTH - 1;
  for (let tick = 0; tick <= ORDERS.asksAt; tick++) {
    t.step();
    expect(free.order.state).toBe('late');
    const opened = loadTown(saveTown(t)).town!;
    expect(opened.state.freePlay!.contracts?.broken).toBe(due);
    expect(opened.state.freePlay!.contracts).toEqual(free.contracts);
    expect(currentDeal(t)).toBeUndefined();
  }
});
