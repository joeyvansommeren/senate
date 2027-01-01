// What the eight gods leave in the work of the town: nothing without a roof, a half where the god does not like the ground, and
// else the whole. Goods that come on top are counted as made, and never more come than there is room for.
import { expect, test } from 'bun:test';
import { GOD_IDS, type God, HUNT, POWER, ROOF } from '../src/data/gods';
import { FIRING, GOOD_DEFS, LOAD } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { beautyAt, beautyDetails, beautyOf } from '../src/sim/beauty';
import { coinTotal } from '../src/sim/coins';
import { gift, godShare, mostGift, worthOf } from '../src/sim/gods';
import { firedUnits, flow } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { monthlyTax } from '../src/sim/money';
import { yearAhead } from '../src/sim/outlook';
import { priceNow, priceParts } from '../src/sim/prices';
import { jobsOf } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { priceOf } from '../src/sim/trade';
import { coinsForLoad } from '../src/sim/traders';
import type { Good, TradeTrip } from '../src/sim/types';
import { add, godTown, raise } from './god-town';
import { BANK, MAIN as COAST_STREET, coast, ready } from './small-coast';
import { Books, MAIN, runFed, runTo } from './small-valley';
import { during, OLD_MONEY, playWith } from './switches';

playWith({ gods: true });

/** The same question in a town without the roof, with half of the power and with all of it. */
function three<T>(god: God, ask: (t: Town) => T, prepare: (t: Town) => void = () => {}): [T, T, T] {
  return ([undefined, false, true] as const).map((whole) => {
    const { t } = godTown();
    prepare(t);
    raise(t, god, { done: whole === undefined ? ROOF - 1 : ROOF, whole });
    return ask(t);
  }) as [T, T, T];
}

test('no roof, half, whole: for all eight, and nothing when the temple goes', () => {
  for (const god of GOD_IDS) {
    expect(three(god, (t) => godShare(t, god))).toEqual([0, 0.5, 1]);
    const { t } = godTown();
    const b = raise(t, god);
    t.remove(tileAt(t, b.x, b.y));
    expect(godShare(t, god)).toBe(0);
    t.undo();
    expect(godShare(t, god)).toBe(1);
  }
});

test('Jupiter: homes pay more tax', () => {
  const taxes = three('jupiter', (t) => {
    const home = t.state.blds.find((b) => b.kind === 'plot')!;
    Object.assign(home, { q: 3, floors: 4 });
    return monthlyTax(t, home);
  });
  expect(taxes[1] / taxes[0]).toBeCloseTo(1.02, 5);
  expect(taxes[2] / taxes[0]).toBeCloseTo(1.04, 5);
});

test('Venus: every place counts more beauty, and the panel says from where', () => {
  // The walls give one point close by, so look far away.
  const far = (t: Town) => tileAt(t, 40, 40);
  const [none, half, whole] = three('venus', (t) => beautyAt(t, far(t)));
  expect([half - none, whole - none]).toEqual([1, 2]);
  expect(three('venus', (t) => beautyDetails(t, far(t))!.gods)).toEqual([undefined, 1, 2]);
  const home = (t: Town) => t.state.blds.find((b) => b.kind === 'plot')!;
  expect(three('venus', (t) => beautyOf(t, home(t)) - beautyAt(t, far(t)))[2]).toBeDefined();
});

test('Hercules: stores, granaries and quays need fewer hands, and nobody else does', () => {
  const hands = three('hercules', (t) =>
    (['store', 'granary', 'quay', 'kiln'] as const).map((kind) => jobsOf(t, add(t, kind, 26, MAIN + 1))),
  );
  expect(hands).toEqual([
    [4, 4, 6, 10],
    [3, 3, 5, 10],
    [2, 2, 3, 10],
  ]);
});

test('Mercury: partners pay more and ask less, and nothing goes in circles at a gain', () => {
  // Where prices stand still. Beside prices that move he has a test of his own below.
  const prices = during(OLD_MONEY, () =>
    three('mercury', (t) => [priceNow(t, 'pisae', 'pottery', 'sell'), priceNow(t, 'pisae', 'grain', 'buy')]),
  );
  expect(prices).toEqual([
    [70, 30],
    [Math.round(70 * 1.05), Math.round(30 * 0.95)],
    [77, 27],
  ]);
  const { t } = during(OLD_MONEY, () => godTown());
  raise(t, 'mercury');
  for (const good of Object.keys(GOOD_DEFS) as Good[]) {
    const { sells, costs } = GOOD_DEFS[good];
    if (sells && costs)
      expect(priceNow(t, 'pisae', good, 'sell')).toBeLessThan(priceNow(t, 'pisae', good, 'buy'));
  }
  expect(priceNow(t, 'pisae', 'grain', 'buy')).toBe(27);
  // The order of the year has its price in writing.
  const trip = {
    partner: 'pisae',
    load: { pottery: 40 },
    ordered: { good: 'pottery', units: 20 },
  } as TradeTrip;
  expect(coinsForLoad(t, trip)).toBe(70 + 77);
  expect(priceOf(t, 'pottery', 'sell')).toBe(70);
});

test('Mercury comes last where prices move, and never twice on a price that somebody named', () => {
  const { t } = godTown();
  const reasons = (good: Good, way: 'sell' | 'buy') =>
    1 + priceParts(t, 'pisae', good, way, t.month()).reduce((sum, { part }) => sum + part, 0);
  raise(t, 'mercury');
  expect(priceNow(t, 'pisae', 'pottery', 'sell')).toBe(Math.round(70 * reasons('pottery', 'sell') * 1.1));
  expect(priceNow(t, 'pisae', 'grain', 'buy')).toBe(Math.round(30 * reasons('grain', 'buy') * 0.9));
  // He named 80 when he came. The order of the year stays at 70, and nothing gets a tenth more on the way out.
  const trip = {
    partner: 'pisae',
    load: { pottery: 40 },
    pays: { pottery: 80 },
    ordered: { good: 'pottery', units: 20 },
  } as TradeTrip;
  expect(coinsForLoad(t, trip)).toBe(70 + 80);
});

test('more from the same: no part of a unit is lost, and none is invented', () => {
  const { t } = godTown();
  raise(t, 'minerva');
  let more = 0;
  for (let i = 0; i < 100; i++) more += gift(t, 'cloth', 1);
  expect(more).toBe(POWER.minerva);
  expect(t.state.freePlay!.gods!.rest.cloth).toBe(0);
  expect(mostGift(t, 'cloth', 1)).toBe(1);
  expect(gift(t, 'grain', 100)).toBe(0);
  // A full shelf takes no gift.
  expect(gift(t, 'cloth', 100, 3)).toBe(3);
});

/** A kiln with all that it needs, and the units that it made in this time. */
function kilnTown(whole?: boolean) {
  const { t, homes } = godTown();
  add(t, 'store', 26, MAIN + 1, { stock: { clay: 160, wood: 160 } });
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  add(t, 'kiln', 5, MAIN + 1);
  raise(t, 'vulcan', { x: 10, whole, done: whole === undefined ? 1 : ROOF });
  return { t, homes };
}
test('Vulcan: a firing gives more pots, and the books are true', () => {
  const made = ([undefined, false, true] as const).map((whole) => {
    const { t, homes } = kilnTown(whole);
    // No home may come so near that he changes his mind, or all of them do.
    if (whole === false) add(t, 'plot', 14, MAIN + 1, { live: true, floors: 1 });
    expect(firedUnits(t)).toBe(whole === undefined ? FIRING.pottery : 24);
    const books = new Books(t, ['pottery', 'clay', 'wood']);
    for (let i = 0; i < 10; i++) {
      for (const b of homes) b.got.food = 3;
      books.run(MONTH);
    }
    for (const good of ['pottery', 'clay', 'wood'] as const) {
      const { there, should } = books.check(good);
      expect(there).toBeCloseTo(should);
    }
    return flow(t, 'pottery').made;
  });
  const [none, half, whole] = made;
  expect(none % FIRING.pottery).toBe(0);
  const firings = none / FIRING.pottery;
  expect(firings).toBeGreaterThanOrEqual(3);
  expect(half).toBe(none + Math.floor(firings * 1.6));
  expect(whole).toBe(none + Math.floor(firings * 3.2));
});

test('Diana: her hunters bring pork from October to March, and it goes to a granary', () => {
  const { t, homes } = godTown();
  const granary = add(t, 'granary', 26, MAIN + 1);
  // Beside the wood, where she likes it.
  const diana = raise(t, 'diana', { x: 14, y: 16 });
  runTo(t, 9);
  t.state.flows.pork.made.fill(0);
  runFed(t, homes, 12);
  expect(flow(t, 'pork').made).toBe(POWER.diana * (diana.god!.whole ? 1 : 0.5) * HUNT.months.length);
  expect((granary.stock.pork ?? 0) + (diana.stock.pork ?? 0)).toBeGreaterThan(0);
  expect(diana.stock.pork ?? 0).toBeLessThanOrEqual(HUNT.room);
  // With no granary her yard fills up, and then the hunters stay at home.
  t.remove(tileAt(t, granary.x, granary.y));
  diana.stock.pork = 0;
  runTo(t, 3);
  expect(diana.stock.pork).toBe(HUNT.room);
});

/** A town with a quay from which wool goes out while grain comes in, and what its sales brought in half a year. */
function quayTown(whole?: boolean) {
  const t = coast();
  t.state.freePlay!.card = -1;
  t.state.freePlay!.rank = 4;
  ready(t, 'quay', 12, BANK);
  ready(t, 'store', 20, COAST_STREET - 3).stock = { wool: 200 };
  ready(t, 'granary', 24, COAST_STREET - 3);
  raise(t, 'portunus', { x: 16, y: COAST_STREET - 3, whole, done: whole === undefined ? 1 : ROOF });
  t.rebuild();
  t.setTrade('pisae', 'wool', { kind: 'sell', loads: 0 });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 14 });
  const ahead = yearAhead(t);
  // An ox cart may come before the quay has its people. It pays Portunus nothing.
  const byRoad = new Map<number, number>();
  for (let i = 0; i < 6 * MONTH || t.state.walkers.some(({ trip }) => trip); i++) {
    t.step();
    for (const { id, job, trip } of t.state.walkers)
      if (job === 'merchant' && trip && !byRoad.has(id))
        byRoad.set(
          id,
          trip.stops.reduce((sum, { units }) => sum + units, 0),
        );
  }
  const road = [...byRoad.values()].reduce((sum, units) => sum + units, 0);
  const { sold, bought } = t.state.freePlay!.trade.done.pisae;
  return {
    t,
    ahead,
    loads: ((sold.wool ?? 0) + (bought.grain ?? 0) - road) / LOAD,
    coins: coinTotal(t, 'sold'),
  };
}
test('Portunus: each load over the quay pays, in and out', () => {
  const [none, whole] = [quayTown(), quayTown(true)];
  expect(whole.loads).toBe(none.loads);
  expect(whole.loads).toBeGreaterThan(4);
  expect(whole.coins - none.coins).toBeCloseTo(whole.loads * POWER.portunus);
  // The look ahead knows them too.
  expect(whole.ahead.byQuay).toBeGreaterThan(4 * LOAD);
  expect(whole.ahead.coins - none.ahead.coins).toBeCloseTo((whole.ahead.byQuay / LOAD) * POWER.portunus, 0);
});

test('the forecast of a year is within one load of what comes', () => {
  const years = [undefined, true].map((whole) => {
    const { t, homes } = kilnTown(whole);
    // All that the kiln makes is for sale, so what the forecast sells is what it thinks that the kiln makes.
    for (const partner of ['pisae', 'cortona'] as const)
      t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 });
    runFed(t, homes, 1);
    expect(flow(t, 'pottery').made).toBe(0);
    const ahead = yearAhead(t)
      .trips.filter(({ good }) => good === 'pottery')
      .reduce((sum, { units }) => sum + units, 0);
    runFed(t, homes, 12);
    const { made } = flow(t, 'pottery');
    expect(Math.abs(ahead - made)).toBeLessThanOrEqual(LOAD);
    return { t, ahead, made };
  });
  const [none, whole] = years;
  // The part of Vulcan is in both, once.
  expect(whole.ahead / none.ahead).toBeCloseTo(1 + POWER.vulcan / 100);
  const worth = worthOf(whole.t, 'vulcan', 1);
  expect(worth.what).toBe('loads');
  expect(worth.amount).toBeCloseTo(((whole.made / 1.16) * 0.16) / LOAD);
});
