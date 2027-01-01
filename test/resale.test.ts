// What a partner says about his price, and what he pays for goods that this town bought and did not make.

import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { POWER } from '../src/data/gods';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { CARRIAGE } from '../src/data/hulls';
import { DUES_OF, PORT } from '../src/data/posts';
import { PRICES } from '../src/data/prices';
import { TRADE } from '../src/data/text';
import { PRICE_WORDS } from '../src/data/text/money';
import { TOWN_ORDER as ORDER_WORDS } from '../src/data/text/townOrder';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal } from '../src/sim/coins';
import { priceGift } from '../src/sim/gods';
import { onTheWay, stockOf } from '../src/sim/goods';
import { yearAhead } from '../src/sim/outlook';
import { buyFromPedlar } from '../src/sim/pedlar';
import { send } from '../src/sim/people';
import { joinPartner, postStageDone, setDues } from '../src/sim/posts';
import { moveShelf, plainPrice, priceNow, priceOfNext, priceReasons } from '../src/sim/prices';
import { nextBought, rememberBought, takeBought, unitsBought, unitsOf } from '../src/sim/resale';
import { has } from '../src/sim/stores';
import type { Town } from '../src/sim/town';
import { bonusOf, lessForOrder, paidFor } from '../src/sim/townOrder';
import { mostLoads, tradeRows } from '../src/sim/trade';
import { coinsForLoad, helpTrader, payForLoad, planSelling, trade } from '../src/sim/traders';
import type { Bld, Good, Partner, Ship, TownOrder, TradeTrip } from '../src/sim/types';
import { stormAtSea } from '../src/sim/voyages';
import { openWares } from '../src/sim/wares';
import { game } from '../src/ui/game';
import { priceStrip } from '../src/ui/priceStrip';
import { playWith } from './switches';
import { GUEST_HARBOUR, harbour, live, MAIN, ready, SEA, SHORE } from './water-town';

playWith({ gods: true });

test('who moors at the port says that it is the ship, and not Mercury, that makes him pay more', () => {
  const t = harbour(24, GUEST_HARBOUR);
  const port = ready(t, 'port', 30, SEA - 2);
  for (let i = 0; i < PORT.store; i++) {
    port.work!.done++;
    postStageDone(t, port);
  }
  // The coaster of Puteoli sails in May.
  while (today(t).month !== 5) t.state.tick += MONTH;
  t.rebuild();
  const before = game.town;
  game.town = t;
  const says = priceStrip(
    tradeRows(t).find(
      ({ partner, good, way }) => partner === 'puteoli' && good === 'pottery' && way === 'sell',
    )!,
  );
  game.town = before;
  expect(says).toContain(PRICE_WORDS.ship);
  expect(says).not.toContain(PRICE_WORDS.mercury);
});

// ---------- goods that were bought ----------
const YEAR = 12;
/** A town with Mercury and a port with heavy dues, where Pisae and Puteoli moor. */
function withDues(stock: Bld['stock'] = {}) {
  const t = harbour(24, GUEST_HARBOUR);
  const store = ready(t, 'store', 12, 23, stock);
  const port = ready(t, 'port', 30, SEA - 2);
  for (let i = 0; i < PORT.office; i++) {
    port.work!.done++;
    postStageDone(t, port);
  }
  setDues(t, 'heavy');
  t.state.freePlay!.rank = 4;
  const mercury = ready(t, 'store', 16, 23);
  Object.assign(mercury, {
    kind: 'mercury',
    stock: {},
    work: { done: 4, running: false, ticksLeft: 0, got: {} },
    god: { whole: true, opened: 0 },
  });
  t.rebuild(true);
  expect(priceGift(t, 'sell')).toBe(1 + POWER.mercury / 100);
  return { t, store, port };
}
const sell = (t: Town, good: Good, port: Bld, units: number) => {
  port.stock[good] = units;
  const trip: TradeTrip = {
    partner: 'pisae',
    year: t.state.freePlay!.trade.year,
    stops: [],
    load: {},
    pays: { [good]: priceNow(t, 'pisae', good, 'sell') },
    plain: { [good]: plainPrice(t, 'pisae', good) },
  };
  const before = t.state.money;
  trade(t, trip, { place: port.id, good, units, way: 'out' }, port);
  return { trip, coins: t.state.money - before + coinsForLoad(t, trip) };
};
const lots = (t: Town, good: Good) => t.state.freePlay!.trade.bought?.[good];

test('one load that was bought costs the extras of one load, and the own goods behind it have all of theirs', () => {
  const { t, port } = withDues();
  const own = priceNow(t, 'pisae', 'wool', 'sell');
  const plain = priceNow(t, 'pisae', 'wool', 'sell', undefined, undefined, true);
  expect(own).toBeGreaterThan(plain);
  const dues = DUES_OF.heavy.coins;
  expect(sell(t, 'wool', port, 2 * LOAD).coins).toBeCloseTo(2 * (own + dues), 6);
  rememberBought(t, 'wool', LOAD, dues);
  expect(priceOfNext(t, 'pisae', 'wool', 'sell')).toBe(plain - dues - PRICES.loadedTwice);
  expect(sell(t, 'wool', port, 3 * LOAD).coins).toBeCloseTo(
    plain - dues - PRICES.loadedTwice + 2 * (own + dues),
    6,
  );
  expect(lots(t, 'wool')).toBeUndefined();
  expect(sell(t, 'wool', port, LOAD).coins).toBeCloseTo(own + dues, 6);
});

test('the oldest load goes first, and after twelve months nobody asks where it came from', () => {
  const { t } = withDues();
  rememberBought(t, 'wool', LOAD, 6);
  t.state.tick += 3 * MONTH;
  rememberBought(t, 'wool', LOAD, 2);
  rememberBought(t, 'wool', LOAD, 4);
  expect(lots(t, 'wool')).toHaveLength(2);
  const book = t.state.freePlay!.trade.bought!;
  const now = t.month();
  expect(nextBought(book, 'wool', LOAD, now)).toEqual([{ month: now - 3, units: LOAD, coins: 6 }]);
  expect(unitsBought(book, 'wool', now)).toBe(3 * LOAD);
  expect(unitsBought(book, 'wool', now + YEAR - 3)).toBe(2 * LOAD);
  expect(unitsBought(book, 'wool', now + YEAR)).toBe(0);
  const half = takeBought(book, 'wool', 1.5 * LOAD, now);
  expect(half).toEqual([
    { month: now - 3, units: LOAD, coins: 6 },
    { month: now, units: LOAD / 2, coins: 1.5 },
  ]);
  expect(unitsBought(book, 'wool', now)).toBe(1.5 * LOAD);
});

test('a pedlar counts too, and a town that only buys pays what it always paid', () => {
  const { t } = withDues();
  send(t, 'pedlar', 0, [t.map.gate], {});
  t.state.freePlay!.pedlar = { month: t.month(), good: 'clay', units: 10, coins: 20 };
  expect(buyFromPedlar(t)).toBe(true);
  expect(lots(t, 'clay')).toEqual([{ month: t.month(), units: 10, coins: 0 }]);
  const before = priceNow(t, 'cortona', 'wood', 'buy');
  rememberBought(t, 'wood', LOAD, 6);
  expect(priceOfNext(t, 'cortona', 'wood', 'buy')).toBe(before);
});

test('a trader who cannot leave gives the load back, and it counts as bought as before', () => {
  const { t, port } = withDues({ wool: 0 });
  rememberBought(t, 'wool', LOAD, 6);
  const { trip } = sell(t, 'wool', port, LOAD);
  expect(trip.resold!.wool).toEqual([{ month: t.month(), units: LOAD, coins: 6 }]);
  expect(lots(t, 'wool')).toBeUndefined();
  trip.from = [port.id];
  const w = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
  t.state.roads.fill(0);
  expect(helpTrader(t, w)).toBe(false);
  expect(lots(t, 'wool')).toEqual([{ month: t.month(), units: LOAD, coins: 6 }]);
});

test('the look ahead knows which loads were bought', () => {
  const run = (isBought: boolean) => {
    const { t } = withDues({ pottery: 6 * LOAD });
    if (isBought) rememberBought(t, 'pottery', LOAD, 12);
    expect(t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 3 })).toBe('');
    const ahead = yearAhead(t, undefined, 4).coins;
    const extras = priceNow(t, 'pisae', 'pottery', 'sell') - plainPrice(t, 'pisae', 'pottery');
    // He names his prices on the day on which he sets out. The goods may be at the port only in the next month.
    const his = () => t.state.walkers.find(({ trip }) => trip?.pays?.pottery)?.trip;
    live(t, 4, () => !!his());
    const { pays, plain } = structuredClone(his()!);
    live(t, 2, () => !his());
    return { ahead, extras, real: coinTotal(t, 'sold'), named: pays!.pottery! - plain!.pottery! };
  };
  const [own, bought] = [run(false), run(true)];
  const always = 12 + DUES_OF.heavy.coins + PRICES.loadedTwice;
  expect(own.extras).toBeGreaterThan(0);
  expect(own.ahead - bought.ahead).toBeCloseTo(always + own.extras, 6);
  expect(own.real - bought.real).toBeCloseTo(always + own.named, 6);
});

test('the panel names the price of the partner, and beside it what comes off and for how many loads', () => {
  const { t } = withDues({ wool: 3 * LOAD });
  const row = () => tradeRows(t).find((one) => one.good === 'wool' && one.way === 'sell')!;
  const own = row().price;
  expect(row().resold).toBeUndefined();
  rememberBought(t, 'wool', 1.5 * LOAD, 9);
  const { price, resold, partner } = row();
  expect(price).toBe(own);
  expect(resold).toEqual({ units: 1.5 * LOAD, less: own - priceOfNext(t, partner, 'wool', 'sell') });
  expect(resold!.less).toBeGreaterThan(6);
  expect(TRADE.less(resold!.less)).toBe(`, less ${resold!.less}: we bought it`);
  expect(priceReasons(t, partner, 'wool', 'sell').some(({ why }) => why === 'mercury')).toBe(true);
  for (const units of [5, 20, 25, 40, 150])
    expect(TRADE.resold(units).split(' ').length).toBeLessThanOrEqual(16);
});

// The scene of the review of the coast: a river, heavy dues and no god. Both partners paid six coins a load, and five were left over.
test('beans of Florentia that go on to Pisae under heavy dues cost the town coins', () => {
  const { t } = withDues();
  t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'mercury');
  ready(t, 'granary', 20, 23);
  joinPartner(t, 'florentia');
  t.rebuild(true);
  const inTown = () => stockOf(t, 'beans') + onTheWay(t, 'beans');
  const isOut = () => t.state.walkers.some(({ trip }) => trip);
  expect(t.setTrade('florentia', 'beans', { kind: 'buy', loads: 1 })).toBe('');
  live(t, 12, () => inTown() > 0 && !isOut());
  expect(inTown()).toBe(LOAD);
  expect(coinTotal(t, 'sold')).toBe(DUES_OF.heavy.coins);
  t.setTrade('florentia', 'beans', { kind: 'none', loads: 0 });
  expect(t.setTrade('pisae', 'beans', { kind: 'sell', loads: 0 })).toBe('');
  live(t, 12, () => !inTown() && !isOut());
  expect(inTown()).toBe(0);
  const coins = coinTotal(t, 'sold') + coinTotal(t, 'bought');
  expect(coins).toBeLessThan(0);
});

test('a storm takes half of a bought load with the coins that stood against it', () => {
  const { t, port } = withDues();
  rememberBought(t, 'wool', LOAD, 6);
  const { trip } = sell(t, 'wool', port, LOAD);
  t.state.freePlay!.ships = [{ id: 1, kind: 'coaster', home: port.id } as Ship];
  trip.own = 1;
  const w = send(t, 'barge', port.id, [0, 1], { trip, units: LOAD });
  w.i = 1;
  stormAtSea(t);
  expect(trip.load.wool).toBe(LOAD / 2);
  expect(trip.resold!.wool).toEqual([{ month: t.month(), units: LOAD / 2, coins: 3 }]);
});

// ---------- docs/review/40-codex-resale.md ----------
test('each purchase keeps its own month through a trip that fails', () => {
  const { t, port } = withDues();
  rememberBought(t, 'wool', LOAD, 2);
  t.state.tick += 11 * MONTH;
  rememberBought(t, 'wool', LOAD, 6);
  const before = structuredClone(lots(t, 'wool'));
  const { trip } = sell(t, 'wool', port, 2 * LOAD);
  trip.from = [port.id];
  const w = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
  t.state.roads.fill(0);
  expect(helpTrader(t, w)).toBe(false);
  expect(lots(t, 'wool')).toEqual(before!);
  expect(unitsBought(t.state.freePlay!.trade.bought, 'wool', t.month() + 1)).toBe(LOAD);
});

test('the price of the next load counts each part of it: bought in two months, or half of it our own', () => {
  const { t, port } = withDues();
  const own = priceNow(t, 'pisae', 'wool', 'sell');
  const plain = plainPrice(t, 'pisae', 'wool');
  // What the trader pays, without the dues that he leaves for our own part.
  const paid = (ours: number) => sell(t, 'wool', port, LOAD).coins - (ours * DUES_OF.heavy.coins) / LOAD;
  rememberBought(t, 'wool', LOAD / 2, 3);
  const half = priceOfNext(t, 'pisae', 'wool', 'sell');
  expect(half).toBe(Math.round((own + plain - PRICES.loadedTwice) / 2 - 3));
  expect(Math.abs(paid(LOAD / 2) - half)).toBeLessThanOrEqual(0.5);
  rememberBought(t, 'wool', LOAD / 2, 1);
  t.state.tick += MONTH;
  rememberBought(t, 'wool', LOAD, 12);
  const two = priceOfNext(t, 'pisae', 'wool', 'sell');
  expect(Math.abs(paid(0) - two)).toBeLessThanOrEqual(0.5);
  expect(two).toBe(Math.round(plainPrice(t, 'pisae', 'wool') - 7 - PRICES.loadedTwice));
});

test('the panel counts parts of a load as parts', () => {
  const { t } = withDues({ wool: 3 * LOAD });
  const row = () => tradeRows(t).find((one) => one.good === 'wool' && one.way === 'sell')!;
  rememberBought(t, 'wool', LOAD / 2);
  expect(TRADE.resold(row().resold!.units)).toBe('Part of the next load was bought. That part brings less.');
  rememberBought(t, 'wool', LOAD / 2);
  expect(TRADE.resold(row().resold!.units)).toBe('The next load was bought. It brings less.');
  rememberBought(t, 'wool', LOAD / 4);
  expect(TRADE.resold(row().resold!.units)).toBe(
    'The next load and a part of one more were bought. They bring less.',
  );
  rememberBought(t, 'wool', 1.75 * LOAD);
  expect(TRADE.resold(row().resold!.units)).toBe('The next 3 loads were bought. They bring less.');
  rememberBought(t, 'wool', 0.5 * LOAD);
  expect(TRADE.resold(row().resold!.units)).toBe(
    'The next 3 loads and a part of one more were bought. They bring less.',
  );
});

/** What the trader takes on his next visit, and what the look ahead says that he takes. */
function nextTrip(t: Town, partner: Partner, room: number, quay?: Bld) {
  const trip: TradeTrip = { partner, year: t.state.freePlay!.trade.year, stops: [], load: {} };
  const ahead = yearAhead(t, undefined, 1).trips.filter((one) => one.partner === partner);
  planSelling(t, trip, room, quay);
  return { takes: trip.stops.map(({ good }) => good), ahead: ahead.map(({ good }) => good) };
}
test('an order that waits looks at the price that he names, so our own loads do not wait behind one that we bought', () => {
  const start = (sold: number) => {
    const t = harbour(24);
    ready(t, 'store', 12, 23, { wool: 4 * LOAD });
    rememberBought(t, 'wool', LOAD, 8);
    t.setTrade('pisae', 'wool', { kind: 'sell', loads: 0, when: 'usual' });
    // What he has of ours already makes him name less.
    moveShelf(t, 'pisae', 'sell', 'wool', sold * LOAD);
    return t;
  };
  const row = (t: Town) => tradeRows(t).find((one) => one.good === 'wool' && one.partner === 'pisae')!;
  const usual = GOOD_DEFS.wool.sells!;
  const open = start(0);
  const named = priceNow(open, 'pisae', 'wool', 'sell');
  expect(named).toBeGreaterThanOrEqual(usual);
  expect(priceOfNext(open, 'pisae', 'wool', 'sell')).toBeLessThan(usual);
  expect(row(open)).toMatchObject({ price: named, resold: { units: LOAD, less: 8 + PRICES.loadedTwice } });
  expect(row(open).waitsFor).toBeUndefined();
  expect(nextTrip(open, 'pisae', 2 * LOAD)).toEqual({ takes: ['wool'], ahead: ['wool'] });
  const full = start(6);
  expect(priceNow(full, 'pisae', 'wool', 'sell')).toBeLessThan(usual);
  expect(row(full).waitsFor).toBe(usual);
  expect(nextTrip(full, 'pisae', 2 * LOAD)).toEqual({ takes: [], ahead: [] });
});

test('the cart takes first what really brings the most', () => {
  const t = harbour(24);
  openWares(t, ['iron', 'salt']);
  const store = ready(t, 'store', 12, 23);
  for (const good of ['iron', 'salt'] as const) {
    store.stock[good] = 2 * LOAD;
    t.setTrade('cortona', good, { kind: 'sell', loads: 0 });
  }
  expect(nextTrip(t, 'cortona', 2 * LOAD).takes[0]).toBe('iron');
  t.state.walkers = [];
  rememberBought(t, 'iron', 2 * LOAD, 24);
  expect(priceOfNext(t, 'cortona', 'iron', 'sell')).toBeLessThan(priceOfNext(t, 'cortona', 'salt', 'sell'));
  const { takes, ahead } = nextTrip(t, 'cortona', 2 * LOAD);
  expect([takes[0], ahead[0]]).toEqual(['salt', 'salt']);
});

test('the look ahead remembers what it will buy itself, and asks no second toll for it', () => {
  const t = harbour(24, { ...GUEST_HARBOUR, partners: ['pisae', 'perusia'] });
  ready(t, 'store', 12, 23).orders = { wool: { kind: 'takes', loads: 6 } };
  Object.assign(ready(t, 'gateInn', 4, MAIN + 1), {
    work: { done: 3, running: false, ticksLeft: 0, got: {}, answer: 'ours' },
  });
  t.rebuild(true);
  setDues(t, 'heavy');
  const coins = () => coinTotal(t, 'sold') + coinTotal(t, 'bought');
  expect(t.setTrade('perusia', 'wool', { kind: 'buy', loads: 2 })).toBe('');
  const order: TownOrder = {
    partner: 'pisae',
    good: 'wool',
    units: 2 * LOAD,
    sent: 0,
    due: t.month() + 9,
    state: 'taken',
  };
  t.state.freePlay!.order = order;
  const looks = Array.from({ length: 6 }, (_, i) => yearAhead(t, undefined, i + 1, order));
  let months = 0;
  while (order.sent < order.units && months < 6) {
    live(t, 1);
    months++;
  }
  expect(order.sent).toBe(order.units);
  const { coins: ahead, trips } = looks[months - 1];
  expect(trips.some(({ forOrder }) => forOrder)).toBe(true);
  expect(trips.some(({ forOrder }) => !forOrder)).toBe(true);
  expect(Math.abs(coins() - ahead)).toBeLessThan(3);
});

test('the look ahead counts what our own ship saves, before and after she is home', () => {
  const t = harbour(24, GUEST_HARBOUR);
  ready(t, 'granary', 20, 23);
  const quay = ready(t, 'quay', 30, SEA - 2);
  t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'barge', since: 0, home: quay.id }];
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 14 })).toBe('');
  const ship = () => t.state.walkers.find(({ trip }) => trip?.own !== undefined);
  live(t, 6, () => ship()?.left === 1);
  // Nobody fetches more: what comes is what she has on board.
  const { units, price } = ship()!.trip!.stops[0];
  t.setTrade('pisae', 'grain', { kind: 'none', loads: 0 });
  const coins = () => coinTotal(t, 'sold') + coinTotal(t, 'bought');
  const before = coins();
  const ahead = yearAhead(t, undefined, 1).coins;
  live(t, 3, () => !ship());
  expect(coins() - before).toBeCloseTo((-units * (price! - CARRIAGE)) / LOAD, 6);
  expect(ahead).toBeCloseTo((-units * (price! - CARRIAGE)) / LOAD, 6);
  expect(yearAhead(t, undefined, 1).coins).toBeCloseTo(0, 6);
});

test('the look ahead also counts what she saves on the way out, but not for what was bought', () => {
  const t = harbour(24, GUEST_HARBOUR);
  ready(t, 'store', 12, 23, { pottery: 4 * LOAD });
  const quay = ready(t, 'quay', 30, SEA - 2);
  t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'barge', since: 0, home: quay.id }];
  rememberBought(t, 'pottery', LOAD);
  expect(t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
  const ship = () => t.state.walkers.find(({ trip }) => trip?.own !== undefined);
  live(t, 6, () => !!ship());
  const { trip } = ship()!;
  const units = trip!.load.pottery!;
  expect(units).toBeGreaterThan(LOAD);
  t.setTrade('pisae', 'pottery', { kind: 'none', loads: 0 });
  const whole = coinsForLoad(t, trip!) + ((units - LOAD) * CARRIAGE) / LOAD;
  expect(yearAhead(t, undefined, 1).coins).toBeCloseTo(whole, 6);
  const before = coinTotal(t, 'sold');
  live(t, 3, () => ship()?.left === 1);
  expect(coinTotal(t, 'sold') - before).toBeCloseTo(whole, 6);
});

test('grain that farmers sell at the market hall counts as bought when it leaves the town again', () => {
  const { t } = withDues();
  const granary = ready(t, 'granary', 20, 23, { beans: 15 * LOAD });
  granary.orders = { grain: { kind: 'takes', loads: 12 } };
  const hall = ready(t, 'marketHall', 36, SHORE - BUILDINGS.marketHall.size);
  Object.assign(hall.work!, { done: 2, running: false, ticksLeft: 0, got: {} });
  t.bld(1)!.stock = {};
  t.rebuild(true);
  while (today(t).month !== 7) live(t, 1);
  // Only the farmers sell: the partner has nothing left for this year.
  const { done } = t.state.freePlay!.trade;
  done.pisae.bought.grain = mostLoads(t, 'pisae', 'grain', 'buy') * LOAD;
  expect(t.setTrade('pisae', 'grain', { kind: 'buy', loads: 1 })).toBe('');
  live(t, 3, () => has(granary, 'grain') >= LOAD);
  expect(unitsBought(t.state.freePlay!.trade.bought, 'grain', t.month())).toBe(LOAD);
  const paid = -coinTotal(t, 'bought');
  expect(paid).toBeGreaterThan(0);
  t.setTrade('pisae', 'grain', { kind: 'none', loads: 0 });
  expect(t.setTrade('cortona', 'grain', { kind: 'sell', loads: 0 })).toBe('');
  const cart = () => t.state.walkers.find(({ trip }) => trip?.load.grain)?.trip;
  live(t, 3, () => !!cart());
  const trip = structuredClone(cart()!);
  // Homes ate some of it first.
  const units = trip.load.grain!;
  expect(units).toBeGreaterThanOrEqual(LOAD / 2);
  expect(unitsOf(trip.resold!.grain!)).toBe(units);
  const before = coinTotal(t, 'sold');
  live(t, 1, () => !cart());
  const got = coinTotal(t, 'sold') - before;
  expect(trip.plain!.grain!).toBeLessThan(trip.pays!.grain!);
  expect(got).toBeCloseTo((units * (trip.plain!.grain! - PRICES.loadedTwice)) / LOAD, 6);
  expect(got).toBeLessThan((units * paid) / LOAD);
});

test('the receipt of the yearly order says what really came in, whole, in part or too late', () => {
  for (const [state, loads] of [
    ['taken', 2],
    ['taken', 3],
    ['late', 3],
  ] as const) {
    const { t, port } = withDues();
    const order: TownOrder = {
      partner: 'pisae',
      good: 'wool',
      units: loads * LOAD,
      sent: 0,
      due: t.month() + 9,
      state,
    };
    Object.assign(t.state.freePlay!, { order });
    // One load and a half of the two that leave now were bought.
    rememberBought(t, 'wool', 1.5 * LOAD, 9);
    port.stock.wool = 2 * LOAD;
    const trip: TradeTrip = {
      partner: 'pisae',
      year: today(t).year,
      stops: [],
      load: {},
      pays: { wool: priceNow(t, 'pisae', 'wool', 'sell') },
      plain: { wool: plainPrice(t, 'pisae', 'wool') },
    };
    trade(t, trip, { place: port.id, good: 'wool', units: 2 * LOAD, way: 'out', forOrder: true }, port);
    const before = t.state.money;
    payForLoad(t, send(t, 'barge', port.id, [0, 1], { trip, units: 0 }));
    expect(order.sent).toBe(2 * LOAD);
    expect(order.state).toBe(loads === 2 ? 'done' : state);
    expect(paidFor(order), state).toBeCloseTo(t.state.money - before, 6);
    const usual = 2 * GOOD_DEFS.wool.sells! + (loads === 2 ? bonusOf(order) : 0);
    expect(paidFor(order)).toBeCloseTo(usual - 9 - 1.5 * PRICES.loadedTwice, 6);
  }
});

test('the offer of the year says what comes off for loads that were bought', () => {
  const { t } = withDues();
  const order = { partner: 'pisae', good: 'wool', units: 2 * LOAD } as TownOrder;
  expect(lessForOrder(t, order)).toBe(0);
  rememberBought(t, 'wool', LOAD, 6);
  expect(lessForOrder(t, order)).toBe(7);
  for (const coins of [1, 7]) expect(ORDER_WORDS.bought(coins).split(' ').length).toBeLessThanOrEqual(16);
});

test('a sale that fails gives its dues back, and what was bought counts as bought again', () => {
  const { t, port } = withDues();
  rememberBought(t, 'wool', LOAD, 6);
  const before = { coins: t.state.money, lots: structuredClone(lots(t, 'wool')), sold: coinTotal(t, 'sold') };
  const { trip } = sell(t, 'wool', port, 2 * LOAD);
  // Only the load of our own left dues at the port.
  expect(t.state.money - before.coins).toBeCloseTo(DUES_OF.heavy.coins, 6);
  trip.from = [port.id];
  const w = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
  t.state.roads.fill(0);
  expect(helpTrader(t, w)).toBe(false);
  expect(t.state.money).toBeCloseTo(before.coins, 6);
  expect(coinTotal(t, 'sold')).toBeCloseTo(before.sold, 6);
  expect(lots(t, 'wool')).toEqual(before.lots!);
});
