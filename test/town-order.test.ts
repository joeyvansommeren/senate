// The one order a year in free play: who asks for what, and that nobody loses anything by it.
import { expect, test } from 'bun:test';
import { OFFERS } from '../src/data/freePlay';
import { GOODS, LOAD } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { DONE_LINES, ORDER_LINES } from '../src/data/text';
import { ORDERS, OWN_REASONS, REASONS } from '../src/data/townOrder';
import { FIELD_PARTNERS, JARS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinsOf } from '../src/sim/coins';
import { isFreeNoticeTrue } from '../src/sim/freePlay';
import { tileAt } from '../src/sim/ground';
import { wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import {
  answerOrder,
  bonusOf,
  canAnswer,
  countSent,
  nextOrder,
  onCarts,
  orderOfYear,
  sentInTime,
  smallerPledge,
} from '../src/sim/townOrder';
import { exportsLeft, keptFromOrder, loadsWith, mostLoads } from '../src/sim/trade';
import type { Good, Partner, State, TownOrder } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { firstFourYears } from './players/guideReadings';
import { BANK, coast, feed, ready, MAIN as SHORE } from './small-coast';
import { Books, run, runTo, SMALL, village } from './small-valley';
import { during, inOldMoney, OLD_MONEY } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

const copyOf = (t: Town) => new Town(t.map, JSON.parse(JSON.stringify(t.state)) as State);
const order = (t: Town) => orderOfYear(t)!;
/** A village with kilns, on the first of March of its second year, with the question on the table. It is built by hand and has
 * an old farm, so it is from before the farmhouses. */
function asked() {
  const t = during({ fields: false }, () => village('freePlay'));
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
  runTo(t, 3);
  run(t, ORDERS.asksAt);
  return t;
}
// This town is there before the first test begins.
const ASKED = during(OLD_MONEY, asked);
/** The same with this order, taken. */
function taken(change: Partial<TownOrder> = {}) {
  const t = copyOf(ASKED);
  Object.assign(order(t), change);
  answerOrder(t, true);
  return t;
}

test('in the first March nobody asks, and in the second one the order fits the town', () => {
  const young = during({ fields: false }, () => village('freePlay'));
  run(young, ORDERS.asksAt);
  expect(orderOfYear(young)).toBeUndefined();
  const t = copyOf(ASKED);
  const { partner, good, units, due, state } = order(t);
  expect(state).toBe('asked');
  expect(mostLoads(t, partner, good, 'sell')).toBeGreaterThan(0);
  expect(units / LOAD).toBeGreaterThanOrEqual(ORDERS.least);
  expect(units / LOAD).toBeLessThanOrEqual(ORDERS.most);
  expect((due - t.month()) % 12).toBe(9);
  // He says who asks, and for how much.
  run(t, (20 * MONTH) / 10);
  expect(wall(t).filter(({ key }) => key.startsWith('order-asked')).length).toBe(1);
});

test('every good that a partner buys has a reason, and every line fits the wall', () => {
  // Who comes to an inn or a port writes no such letter.
  const writers = (Object.keys(FIELD_PARTNERS) as Partner[]).filter((one) => !FIELD_PARTNERS[one].guest);
  for (const partner of writers)
    for (const good of Object.keys(FIELD_PARTNERS[partner].buys)) {
      // A press gives too little for an order of a whole year.
      if (JARS.includes(good as Good)) continue;
      const reasons = REASONS[good as keyof typeof REASONS];
      expect(reasons?.length, good).toBeGreaterThan(0);
      for (const need of [...(OWN_REASONS[partner] ?? []), ...reasons!])
        for (const line of Object.values(ORDER_LINES)) {
          const text = line({
            partner,
            good: good as TownOrder['good'],
            units: 160,
            sent: 60,
            due: 21,
            state: 'late',
            need,
          });
          expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(28);
        }
    }
});

test(
  'a taken order goes first and outside the limits, and is worth a tenth more and more room',
  inOldMoney(() => {
    const t = taken();
    const { partner, good, units } = order(t);
    const books = new Books(t);
    const [money, free] = [t.state.money, exportsLeft(t)];
    while (order(t).state === 'taken') books.run(20);
    expect(order(t)).toMatchObject({ state: 'done', sent: units });
    // Nothing else is for sale here, so no limit was touched.
    expect(exportsLeft(t)).toBe(free);
    expect(t.state.money).not.toBe(money);
    const bonus = coinsOf(t).find(([kind]) => kind === 'rewards')?.[1];
    expect(bonus).toBe(bonusOf(order(t)));
    for (const one of GOODS) {
      const { there, should } = books.check(one);
      expect(there, one).toBeCloseTo(should);
    }
    const usual = mostLoads(t, partner, good, 'sell');
    expect(loadsWith(t, partner, good, 'sell')).toBe(usual);
    runTo(t, 1);
    run(t, ORDERS.asksAt);
    expect(loadsWith(t, partner, good, 'sell')).toBe(usual + ORDERS.thanks);
    // The next order does not forget it, and the year after that it is over.
    runTo(t, 4);
    answerOrder(t, false);
    expect(loadsWith(t, partner, good, 'sell')).toBe(usual + ORDERS.thanks);
    runTo(t, 1);
    run(t, ORDERS.asksAt);
    expect(loadsWith(t, partner, good, 'sell')).toBe(usual);
  }),
);

test(
  'only a risky order offers a smaller promise, paid at the ordinary price',
  inOldMoney(() => {
    const t = copyOf(ASKED);
    const request = order(t);
    expect(smallerPledge(t, request)).toBeUndefined();
    answerOrder(t, true, true);
    expect(request.state).toBe('asked');
    Object.assign(request, { partner: 'pisae', good: 'cloth', units: 60 });
    expect(smallerPledge(t, request)?.pledge.units).toBe(40);
    answerOrder(t, false);
    answerOrder(t, true, true);
    expect(request).toMatchObject({ units: 40, state: 'taken', smaller: true });
    expect(isWhole(copyOf(t).state, SMALL)).toBe(true);
    expect(bonusOf(request)).toBe(0);
    const money = t.state.money;
    countSent(t, { partner: request.partner, year: today(t).year }, { good: request.good, units: 40 });
    expect(t.state.money).toBe(money);
    expect(request.state).toBe('done');
    // A kept promise is a kept promise: next year he buys a little more, as after a full order.
    const { partner, good } = request;
    expect(loadsWith(t, partner, good, 'sell', today(t).year + 1)).toBe(
      mostLoads(t, partner, good, 'sell') + ORDERS.thanks,
    );
  }),
);

test('"not this year" changes nothing in the town, and can be taken back until June', () => {
  const [refused, silent] = [copyOf(ASKED), copyOf(ASKED)];
  answerOrder(refused, false);
  // As if nobody had asked.
  delete silent.state.freePlay!.order;
  for (let month = 0; month < 11; month++) {
    run(refused, MONTH);
    run(silent, MONTH);
    expect(refused.state.money).toBeCloseTo(silent.state.money, 6);
  }
  expect(order(refused).state).toBe('refused');
  expect(JSON.stringify(refused.state.blds) === JSON.stringify(silent.state.blds)).toBe(true);

  const t = copyOf(ASKED);
  answerOrder(t, false);
  expect(canAnswer(t)).toBe(true);
  answerOrder(t, true);
  expect(order(t).state).toBe('taken');
  // Who says nothing says no.
  const quiet = copyOf(ASKED);
  runTo(quiet, 6);
  run(quiet, ORDERS.asksAt);
  expect([order(quiet).state, canAnswer(quiet)]).toEqual(['refused', false]);
});

test(
  'a late order costs nothing: each load is paid, and he asks for less',
  inOldMoney(() => {
    const t = taken({ units: ORDERS.most * LOAD });
    for (const b of t.state.blds) if (b.kind === 'kiln' || b.kind === 'family') t.pause(b.id, true);
    expect(sentInTime(t, order(t))).toBeLessThan(order(t).units);
    runTo(t, 12);
    const before = coinsOf(t).find(([kind]) => kind === 'rewards')?.[1] ?? 0;
    run(t, ORDERS.asksAt);
    expect(order(t).state).toBe('late');
    expect(coinsOf(t).find(([kind]) => kind === 'rewards')?.[1] ?? 0).toBe(before);
    expect(
      wall(t)
        .concat(t.state.freePlay!.queue)
        .some(({ key }) => key.startsWith('order-late')),
    ).toBe(true);
    const { partner, good } = order(t);
    expect(loadsWith(t, partner, good, 'sell')).toBe(mostLoads(t, partner, good, 'sell'));
    // In the same town the next one is smaller than after a good year.
    const [late, good2] = [copyOf(ASKED), copyOf(ASKED)];
    order(late).state = 'late';
    Object.assign(order(good2), { state: 'done' });
    expect(nextOrder(late)!.units).toBeLessThanOrEqual(nextOrder(good2)!.units);
  }),
);

test('a street that is cut gives the goods back, and the order waits for the next cart', () => {
  const t = taken();
  while (!t.state.walkers.some(({ trip }) => trip?.ordered)) t.step();
  const books = new Books(t);
  const trader = t.state.walkers.find(({ trip }) => trip?.ordered)!;
  expect(onCarts(t, order(t))).toBeGreaterThan(0);
  const sent = order(t).sent;
  // The street beside the gate, and the one under his feet.
  for (const tile of [trader.path[trader.i], tileAt(t, 3, 20), tileAt(t, 4, 20)]) t.remove(tile!);
  expect(onCarts(t, order(t))).toBe(0);
  expect(order(t).sent).toBe(sent);
  const { good } = order(t);
  expect(books.check(good).there).toBeCloseTo(books.check(good).should);
});

test('a town that is saved with an order on the road goes on in the same way, and a false order is not let in', () => {
  const t = taken();
  while (!onCarts(t, order(t))) t.step();
  expect(isWhole(copyOf(t).state, SMALL)).toBe(true);
  const loaded = copyOf(t);
  run(t, 3 * MONTH);
  run(loaded, 3 * MONTH);
  expect(JSON.stringify(loaded.state) === JSON.stringify(t.state)).toBe(true);

  const wrong: Partial<Record<keyof TownOrder, unknown>>[] = [
    { good: 'gold' },
    { good: 'beans' },
    { partner: 'roma' },
    { state: 'lost' },
    { units: 5000 },
    { sent: -1 },
    { state: 'done', sent: 0 },
    { thanks: { partner: 'pisae', good: 'beans' } },
  ];
  for (const change of wrong) {
    const { state } = copyOf(ASKED);
    Object.assign(state.freePlay!.order!, change);
    expect(isWhole(state, SMALL), JSON.stringify(change)).toBe(false);
  }
  // A town from before the orders has none.
  const { state } = copyOf(ASKED);
  delete state.freePlay!.order;
  expect(isWhole(state, SMALL)).toBe(true);
});

test('an order that left in time stands in the annals, also when the last cart is still on the road in January', () => {
  const t = taken();
  while (order(t).state === 'taken') run(t, 20);
  runTo(t, 1);
  run(t, ORDERS.asksAt);
  expect(t.state.freePlay!.annals!.at(-1)!.line).toBe('order');

  const late = taken();
  runTo(late, 12);
  order(late).state = 'refused';
  runTo(late, 1);
  run(late, ORDERS.asksAt);
  expect(late.state.freePlay!.annals!.at(-1)!.line).not.toBe('order');
});

test('no rank asks for the order of the year', () => {
  expect(RANKS.map(({ deed }) => deed as string)).not.toContain('order');
});

for (const map of FREE_MAPS)
  test(`${map.key}: who only follows the guide hears a question within four years`, () => {
    const never: string[] = [];
    OFFERS[map.key].forEach(({ tool }, offer) => {
      if (!firstFourYears(map, offer).asked) never.push(tool);
    });
    // One of the three towns of Arretium may keep all that it makes. So may the potter of Faesulae: he waits for the wages of a year before
    // he builds a second kiln, and his first question comes in the fifth year.
    const mayBeSilent = [FREE_MAPS[0].key, 'faesulae'].includes(map.key);
    expect(never.length, never.join(', ')).toBeLessThanOrEqual(mayBeSilent ? 1 : 0);
  }, 30000);

test('a barge that is still on a long lake in March does not cost the next question', () => {
  const t = taken();
  const old = order(t);
  while (!t.state.walkers.some(({ trip }) => trip?.ordered)) run(t, 20);
  const cart = t.state.walkers.find(({ trip }) => trip?.ordered)!;
  old.units = old.sent + cart.trip!.ordered!.units;
  // All of it is on board on the first of December, and he is not through yet.
  while (t.month() <= old.due) {
    cart.wait = 2;
    t.step();
  }
  expect(old.state).toBe('taken');
  while (orderOfYear(t) === old && t.month() < old.due + 6) {
    cart.wait = 2;
    t.step();
  }
  expect(old).toMatchObject({ state: 'done', sent: old.units });
  expect(order(t)).toMatchObject({ state: 'asked', due: old.due + 12 });
});

function cartInNovember(column: number) {
  const t = new Town(VALLEY, 'freePlay');
  t.pave(Array.from({ length: 29 }, (_, i) => 24 * VALLEY.size + i + 3));
  const store = t.place('store', column, 25)!;
  store.site = 0;
  for (const x of [15, 17, 19, 21, 23, 26])
    Object.assign(t.place('plot', x, 22)!, { site: 0, live: true, q: 2, floors: 3 });
  store.stock.pottery = 20;
  t.state.tick = 20 * MONTH;
  const free = t.state.freePlay!;
  free.trade.year = -26;
  t.rebuild();
  free.order = { partner: 'cortona', good: 'pottery', due: 21, units: 20, sent: 0, state: 'taken' };
  run(t, MONTH + ORDERS.asksAt);
  const bonus = () => coinsOf(t).find(([kind]) => kind === 'rewards')?.[1] ?? 0;
  return { t, store, delivery: free.order, bonus };
}

test('a cart on its way to a distant store on 1 December is too late for the bonus', () => {
  const { t, store, delivery, bonus } = cartInNovember(29);
  expect(t.state.walkers.some((w) => w.trip?.stops.some((stop) => stop.forOrder))).toBe(true);
  expect(store.stock.pottery).toBe(20);
  expect(onCarts(t, delivery)).toBe(0);
  expect(delivery.state).toBe('late');
  run(t, MONTH);
  expect(delivery.state).toBe('late');
  expect(bonus()).toBe(0);
});

test('a loaded cart may still be on its way back on 1 December', () => {
  const { t, store, delivery, bonus } = cartInNovember(26);
  expect(store.stock.pottery).toBe(0);
  expect(onCarts(t, delivery)).toBe(20);
  expect(delivery.state).toBe('taken');
  run(t, MONTH);
  expect(delivery.state).toBe('done');
  expect(bonus()).toBe(bonusOf(delivery));
});

test('a town saves and opens while a part of a cloth order is on its way', () => {
  const t = taken({ good: 'cloth', units: LOAD, sent: 13.5 });
  expect(isWhole(t.state, t.map)).toBe(true);
  for (const sent of [-1, LOAD + 1, Number.NaN]) {
    order(t).sent = sent;
    expect(isWhole(t.state, t.map), String(sent)).toBe(false);
  }
});

test('what lies on the quay for the order stays there for the barge, also when shops could use it just then', () => {
  const t = coast();
  const quay = Object.assign(ready(t, 'quay', 25, BANK), { staffed: true });
  ready(t, 'store', 20, SHORE - 3);
  // An empty shop wants plates for the homes on its round.
  for (const x of [12, 14, 16, 18]) ready(t, 'plot', x, SHORE - 2);
  const shop = ready(t, 'goods', 11, SHORE - 1);
  t.state.tick = 13 * MONTH + 10;
  t.state.freePlay!.order = {
    ...{ partner: 'pisae', good: 'pottery', units: 40, sent: 0, due: 21, state: 'taken' },
  } as TownOrder;
  quay.stock.pottery = 30;
  // Decent homes buy plates, and their shop has none.
  for (const home of t.state.blds.filter((b) => b.kind === 'plot')) {
    feed(home);
    home.q = 2;
  }
  t.rebuild();
  shop.stock = {};
  expect(keptFromOrder(t, 'pottery')).toBeGreaterThan(0);
  while (order(t).sent === 0 && t.month() < 16) {
    expect(t.state.walkers.some((w) => w.job === 'cart' && w.bld === quay.id && w.carry === 'pottery')).toBe(
      false,
    );
    t.step();
  }
  expect(order(t).sent).toBeGreaterThanOrEqual(30);
});

test('a delayed request expires when answered, replaced or past its date', () => {
  const t = copyOf(ASKED);
  const notice = [...wall(t), ...t.state.freePlay!.queue].find((n) => n.key.startsWith('order-asked-'))!;
  expect(isFreeNoticeTrue(t, notice)).toBe(true);
  for (const yes of [true, false]) {
    const next = copyOf(t);
    answerOrder(next, yes);
    expect(isFreeNoticeTrue(next, notice)).toBe(false);
  }
  expect(isFreeNoticeTrue(t, { ...notice, key: `${notice.key}0` })).toBe(false);
  t.state.tick += MONTH * ORDERS.answerUntil;
  expect(isFreeNoticeTrue(t, notice)).toBe(false);
});

test('each order that arrives has its own thanks, and the same reason is not painted twice', () => {
  const buyer = 'Larthia';
  expect(new Set(DONE_LINES.map((line) => line(buyer))).size).toBe(DONE_LINES.length);
  const texts: string[] = [];
  const t = taken();
  for (let year = 0; year < 4; year++) {
    const now = order(t);
    if (now.state === 'asked') answerOrder(t, true);
    const painted = [...t.state.freePlay!.queue, ...t.state.freePlay!.wall];
    texts.push(...painted.filter(({ key }) => /^order-(asked|done)-/.test(key)).map(({ text }) => text));
    runTo(t, 1);
    run(t, ORDERS.asksAt + 20);
  }
  const reasons = [...new Set(texts)].map((text) => text.slice(text.indexOf('. ') + 2));
  const full = reasons.filter((text) => text.includes('.'));
  expect(new Set(full).size).toBe(full.length);
});
