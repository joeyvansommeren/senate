// The news from other towns: one scheduler, always the same in the same town, quiet, and true for carts, prices and forecasts.
import { expect, test } from 'bun:test';
import { EVENT_IDS, EVENTS, type EventDef, type EventId, NEWS } from '../src/data/events';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { LEVELS } from '../src/data/levels';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { EVENT_WORDS } from '../src/data/text/events';
import { ORDERS } from '../src/data/townOrder';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import {
  changesIn,
  eventOf,
  heardThisMonth,
  isRoadShut,
  newsEntries,
  type OrderRules,
  stepNews,
} from '../src/sim/events';
import { beginFreePlay, isFreeNoticeTrue } from '../src/sim/freePlay';
import { xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { priceNow } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { answerOrder, countSent, orderOfYear, paidFor } from '../src/sim/townOrder';
import { loadsWith, openRows, tradeRows } from '../src/sim/trade';
import type { Good, Kind, MapDef, Partner, State, TownEvent, TownOrder } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { inOldMoney } from './switches';

// One reason for a price at a time. The season and the shelves are in prices.test.ts.

const COMUM = FREE_MAPS.find(({ key }) => key === 'comum')!;
const NO_ORDER = { ended: () => undefined, ask: () => undefined };
/** The month since the start, from the month of the year and the year. */
const monthOf = (month: number, year: number) => (year + 27) * 12 + month - 3;

/** A street with homes, a store and a granary, ready to trade with both partners. */
function town(map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  const dir = map.start[1] - map.start[0];
  t.pave(Array.from({ length: 20 }, (_, i) => map.gate + dir * i));
  t.state.money = 5000;
  return t;
}
/** The clock jumps, and the book of the year with it. */
function goTo(t: Town, tick: number) {
  t.state.tick = tick;
  t.state.freePlay!.trade.year = today(t).year;
}
/** A finished building beside the street. */
function put(t: Town, kind: Kind, near = t.map.gate) {
  const spot = spotFor(t, kind, near)!;
  const b = t.place(kind, ...xyOf(t, spot.tile))!;
  b.site = 0;
  open(t);
  return b;
}
/** All doors open, whoever works there. */
function open(t: Town) {
  t.rebuild();
  for (const b of t.state.blds) b.staffed = true;
}
/** Goes to the look of the scheduler in this month, without the days between. */
function look(t: Town, month: number, rules: OrderRules = NO_ORDER) {
  goTo(t, month * MONTH + NEWS.at);
  stepNews(t, rules);
}
/** Puts an event into the book as if the town heard of it in this month. */
function said(t: Town, id: EventId, at: number, more: Partial<TownEvent> = {}) {
  const { partner, good } = EVENTS[id];
  const event: TownEvent = {
    cycle: EVENTS[id].after ? at : today(t).year,
    state: 'said',
    at,
    until: at,
    ...(partner && { partner }),
    ...(good && { good }),
    ...more,
  };
  t.state.freePlay!.news!.events[id] = event;
  return event;
}
const trades = (t: Town, partner: Partner = 'cortona') => {
  t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 });
  t.setTrade('pisae', 'cloth', { kind: 'sell', loads: 0 });
};
/** Goods in a store, and enough people for a large yearly limit. */
function sellsMuch(t: Town, stock: Partial<Record<Good, number>>) {
  put(t, 'store').stock = { ...stock };
  Object.assign(put(t, 'plot'), { live: true, floors: 60 });
  open(t);
}
/** The years in which the road closes, for this name of a game. */
function roads(game: string, years = 12, steps = 1) {
  const t = town();
  beginFreePlay(t, game);
  trades(t);
  const list: string[] = [];
  for (let month = 0; month < years * 12; month += steps) {
    look(t, month);
    const road = eventOf(t, 'road');
    if (road?.state === 'said' && road.at === month) list.push(`${road.cycle}/${today(t).month}`);
  }
  return list;
}

test('the same game always has the same news, another one has other news, and about one year in four closes the road', () => {
  expect(roads('one')).toEqual(roads('one'));
  const all = Array.from({ length: 60 }, (_, i) => roads(`game ${i}`));
  expect(new Set(all.map((list) => list.join())).size).toBeGreaterThan(40);
  const perYear = all.flat().length / (60 * 11);
  expect(perYear).toBeGreaterThan(0.18);
  expect(perYear).toBeLessThan(0.32);
  for (const one of all.flat()) expect(['6', '7']).toContain(one.split('/')[1]);
});

test('a loaded town goes on with the same news, and the walkers keep their own chance', () => {
  const t = town();
  beginFreePlay(t, 'saved');
  t.state.freePlay!.card = -1;
  trades(t);
  look(t, 15);
  const again = loadTown(saveTown(t)).town!;
  expect(again.state).toEqual(t.state);
  const { seed } = t.state;
  for (const one of [t, again]) for (let month = 16; month < 60; month++) look(one, month);
  expect(again.state.freePlay!.news).toEqual(t.state.freePlay!.news);
  expect(t.state.seed).toBe(seed);
});

test('the road closes two months after the word, for the carts, the look ahead, the page and the advice', () => {
  const t = town();
  trades(t);
  const store = put(t, 'store');
  store.stock.pottery = 8 * LOAD;
  open(t);
  const june = monthOf(6, -26);
  goTo(t, june * MONTH + 30);
  said(t, 'road', june);
  expect([0, 1, 2, 3, 4].map((after) => isRoadShut(t, 'cortona', june + after))).toEqual([
    false,
    false,
    true,
    true,
    false,
  ]);
  expect(isRoadShut(t, 'pisae', june + 2)).toBe(false);
  const visits = new Set(
    yearAhead(t, undefined, 6)
      .trips.filter((one) => one.partner === 'cortona')
      .map((one) => one.after),
  );
  expect(visits.has(2) || visits.has(3)).toBe(false);
  // On the day itself no cart comes through the gate.
  const comes = (month: number) => {
    goTo(t, month * MONTH + PARTNER_DEFS.cortona.comes - 1);
    t.step();
    return t.state.walkers.some((w) => w.trip?.partner === 'cortona');
  };
  expect(comes(june + 2)).toBe(false);
  const row = tradeRows(t).find(({ partner, good }) => partner === 'cortona' && good === 'pottery')!;
  expect(row.why).toContain('October');
  expect(row.isShut).toBe(true);
  expect(openRows(t).some(({ partner }) => partner === 'cortona')).toBe(false);
  expect(openRows(t).some(({ partner }) => partner === 'pisae')).toBe(true);
  expect(comes(june + 4)).toBe(true);
});

test('nobody closes the road that a town lives on, or on which a promise travels', () => {
  const needs = (change: (t: Town) => void) => {
    const t = town();
    trades(t);
    change(t);
    let heard = false;
    // Every year is a year with repairs here.
    for (let year = -26; year < -14; year++)
      for (const month of [6, 7]) {
        t.state.freePlay!.news!.events.road = {
          cycle: year,
          state: 'waits',
          at: monthOf(month, year),
          until: monthOf(7, year),
          partner: 'cortona',
        };
        look(t, monthOf(month, year));
        heard ||= eventOf(t, 'road')!.state === 'said';
        delete t.state.freePlay!.news!.events.road;
      }
    return heard;
  };
  expect(needs(() => {})).toBe(true);
  // Homes without a store of food for a year, and the beans come from there.
  const eats = (t: Town) => {
    const home = put(t, 'plot');
    Object.assign(home, { live: true, floors: 40 });
    t.rebuild();
    t.setTrade('cortona', 'beans', { kind: 'buy', loads: 4 });
  };
  expect(needs(eats)).toBe(false);
  // The only buyer of a town with few coins. With a full chest it can wait.
  const alone = (t: Town) => {
    t.setTrade('pisae', 'cloth', { kind: 'none', loads: 0 });
    delete t.state.freePlay!.trade.before;
    t.setTrade('cortona', 'cloth', { kind: 'sell', loads: 0 });
    sellsMuch(t, { pottery: 12 * LOAD, cloth: 12 * LOAD });
  };
  expect(needs(alone)).toBe(true);
  expect(
    needs((t) => {
      alone(t);
      t.state.money = NEWS.safe.coins - 1;
    }),
  ).toBe(false);
  expect(
    needs((t) => {
      t.state.freePlay!.order = {
        partner: 'cortona',
        good: 'pottery',
        units: 40,
        sent: 0,
        due: 1e4,
        state: 'taken',
      };
    }),
  ).toBe(false);
});

test('fire goes first, two things never begin in one month, and a question leaves four months of quiet', () => {
  const t = town(COMUM);
  t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 4 });
  const july = monthOf(7, -25);
  t.state.freePlay!.fire = { month: july - 1, burnt: 1 };
  look(t, july);
  expect(eventOf(t, 'army')!.state).toBe('skipped');
  const quiet = town(COMUM);
  quiet.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 4 });
  look(quiet, july);
  expect(eventOf(quiet, 'army')!.state).toBe('said');
  expect(heardThisMonth(quiet)).toBe(true);
  // The order waits while another question from outside is not long ago, and then comes inside its window.
  const asks = town();
  const book = asks.state.freePlay!.news!;
  const ask = {
    ended: () => undefined,
    ask: () => ({ partner: 'pisae' as const, good: 'pottery' as const }),
  };
  book.asked = monthOf(12, -27);
  look(asks, monthOf(3, -26), ask);
  expect(eventOf(asks, 'order')!.state).toBe('waits');
  look(asks, monthOf(4, -26), ask);
  expect(eventOf(asks, 'order')).toMatchObject({ state: 'said', at: monthOf(4, -26) });
  // And in a year without a quiet day it does not come at all.
  const never = town();
  never.state.freePlay!.news!.asked = monthOf(2, -26);
  never.state.freePlay!.fire = { month: monthOf(3, -26), id: 1 };
  look(never, monthOf(3, -26), ask);
  for (const month of [4, 5]) look(never, monthOf(month, -26), ask);
  expect(eventOf(never, 'order')!.state).toBe('skipped');
});

test(
  'the soldiers buy grain in the autumn of 25 BCE, and a price that was named is paid',
  inOldMoney(() => {
    const t = town(COMUM);
    const usual = GOOD_DEFS.grain.costs!;
    t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 40 });
    const july = monthOf(7, -25);
    look(t, july);
    const price = (after: number) => priceNow(t, 'mediolanum', 'grain', 'buy', july + after);
    expect([0, 1, 2, 3, 4].map(price)).toEqual([usual, usual, usual + 5, usual + 5, usual]);
    expect(priceNow(t, 'mediolanum', 'pork', 'buy', july + 2)).toBe(GOOD_DEFS.pork.costs!);
    // Far from the gate, so that he is on the road for some days.
    put(t, 'granary', t.map.gate + (t.map.start[1] - t.map.start[0]) * 18);
    // His cart leaves in October and unloads there. In November it is over.
    goTo(t, (july + 3) * MONTH + PARTNER_DEFS.mediolanum.comes - 1);
    t.step();
    const cart = t.state.walkers.find((w) => w.trip?.partner === 'mediolanum')!;
    expect(cart.trip!.stops[0].price).toBe(usual + 5);
    eventOf(t, 'army')!.state = 'over';
    const before = t.state.money;
    const { units } = cart.trip!.stops[0];
    while (cart.trip!.stops.length) t.step();
    const paid = t.state.coins!.bought!.reduce((sum, coins) => sum + coins, 0);
    expect(paid).toBeCloseTo((-units * (usual + 5)) / LOAD, 6);
    expect(t.state.money).toBeLessThan(before);
    // It is true for everybody: to switch the order off for a day does not keep the soldiers away.
    const other = town(COMUM);
    look(other, july);
    expect(eventOf(other, 'army')!.state).toBe('said');
  }),
);

/** An order that was taken in March, with so many of its units sent on the first of December. */
function promised(sent: number, change: (t: Town) => void = () => {}) {
  const t = town();
  const march = monthOf(3, -26);
  goTo(t, march * MONTH + ORDERS.asksAt);
  const order: TownOrder = {
    partner: 'cortona',
    good: 'pottery',
    units: 4 * LOAD,
    sent,
    due: march + 9,
    state: 'taken',
  };
  t.state.freePlay!.order = order;
  said(t, 'order', march, { partner: 'cortona', good: 'pottery' });
  change(t);
  goTo(t, order.due * MONTH + ORDERS.asksAt - 1);
  t.step();
  return t;
}
test('who got less than half buys elsewhere for a year, and nobody blames a fire, a closed road or a calm town', () => {
  const t = promised(LOAD);
  expect(eventOf(t, 'order')!.outcome).toBe('letDown');
  expect(eventOf(t, 'elsewhere')).toMatchObject({ state: 'said', partner: 'cortona', good: 'pottery' });
  const limits = [-26, -25, -24].map((year) => loadsWith(t, 'cortona', 'pottery', 'sell', year));
  expect(limits[1]).toBe(0);
  expect(limits[0]).toBeGreaterThan(0);
  expect(limits[2]).toBe(limits[0]);
  expect(loadsWith(t, 'cortona', 'cloth', 'sell', -25)).toBeGreaterThan(0);
  expect(loadsWith(t, 'pisae', 'pottery', 'sell', -25)).toBeGreaterThan(0);
  expect(isWhole(JSON.parse(JSON.stringify(t.state)) as State, t.map)).toBe(true);
  // Three of four loads are late, and no more than that.
  expect(eventOf(promised(3 * LOAD), 'order')!.outcome).toBe('late');
  const excused: ((t: Town) => void)[] = [
    (t) => Object.assign(t.state.freePlay!, { level: 'calm' }),
    (t) => Object.assign(t.state.freePlay!, { fire: { month: t.month() + 3, burnt: 1 } }),
    (t) => said(t, 'road', t.month() + 3),
  ];
  for (const change of excused) {
    const one = promised(LOAD, change);
    expect(eventOf(one, 'order')!.outcome).toBe('late');
    expect(eventOf(one, 'elsewhere')).toBeUndefined();
  }
});

test(
  'who had his order comes back once with a lower price for what we buy, and says what became of our load',
  inOldMoney(() => {
    const t = promised(4 * LOAD);
    expect(eventOf(t, 'order')!.outcome).toBe('done');
    // It is drawn: one time in two.
    const planned = eventOf(t, 'thanks')!;
    expect(['waits', 'skipped']).toContain(planned.state);
    planned.state = 'waits';
    t.setTrade('cortona', 'beans', { kind: 'buy', loads: 4 });
    look(t, planned.at);
    const [entry] = newsEntries(t);
    expect(entry.facts).toMatchObject({ partner: 'cortona', good: 'beans', about: 'pottery' });
    expect(EVENT_WORDS.thanks.says(entry.facts)).toContain('bowl of ours');
    expect(priceNow(t, 'cortona', 'beans', 'buy', planned.at + 1)).toBe(GOOD_DEFS.beans.costs! - 6);
    for (let month = planned.at + 1; month < planned.at + 30; month++) look(t, month);
    expect(eventOf(t, 'thanks')!.state).toBe('over');
    // It helps nobody who buys nothing from him.
    const other = promised(4 * LOAD);
    const { until } = Object.assign(eventOf(other, 'thanks')!, { state: 'waits' });
    for (let month = other.month() + 1; month <= until; month++) look(other, month);
    expect(eventOf(other, 'thanks')!.state).toBe('skipped');
  }),
);

test('in a whole town the order is asked, answered and settled by the scheduler, and Undo changes nothing of it', () => {
  const t = town();
  const book = t.state.freePlay!;
  book.card = -1;
  const store = put(t, 'store');
  put(t, 'kiln');
  store.stock.pottery = 8 * LOAD;
  goTo(t, monthOf(3, -26) * MONTH + ORDERS.asksAt - 1);
  open(t);
  t.step();
  const order = orderOfYear(t)!;
  expect(order.state).toBe('asked');
  expect(eventOf(t, 'order')).toMatchObject({ state: 'said', partner: order.partner, good: order.good });
  answerOrder(t, true);
  const news = structuredClone(book.news);
  while (t.canUndo) t.undo();
  expect(book.news).toEqual(news);
  expect(order.state).toBe('taken');
});

test('an old town, a scenario and an episode know no news, and a damaged book is refused', () => {
  const t = town();
  t.state.freePlay!.card = -1;
  const read = (change: (free: Record<string, unknown>) => void) => {
    const save = JSON.parse(saveTown(t));
    change(save.state.freePlay);
    return loadTown(JSON.stringify(save)).town;
  };
  const old = read((free) => delete free.news)!;
  expect(old.state.freePlay!.news).toBeUndefined();
  expect(buildScenario(scenarioOf('creditor')).town.state.freePlay!.news).toBeUndefined();
  const event = { cycle: -26, state: 'said', at: 0, until: 0, partner: 'cortona' };
  const withEvent = (id: string, change: object) =>
    read((free) => {
      free.news = { events: { [id]: { ...event, ...change } } };
    });
  expect(withEvent('road', {})).not.toBeNull();
  for (const bad of [
    { state: 'maybe' },
    { at: 5 },
    { partner: 'mediolanum' },
    { partner: undefined },
    { outcome: 'passed' },
    { state: 'over' },
    { good: 'gold' },
    { left: true },
  ])
    expect(withEvent('road', bad), JSON.stringify(bad)).toBeNull();
  expect(withEvent('army', { partner: 'cortona', good: 'grain' })).toBeNull();
  expect(withEvent('flood', {})).toBeNull();
  for (const start of [-1, 1.5, 'one', undefined])
    expect(read((free) => Object.assign(free, { start }))).toBeNull();
});

test('every event has words that fit, and a notice is gone when it is not true any more', () => {
  const facts = { from: 9, to: 11, price: 35, usual: 30 } as const;
  const most = (text: string, words: number) =>
    expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(words);
  for (const id of EVENT_IDS) {
    if (id === 'order') continue;
    const words = EVENT_WORDS[id];
    for (const partner of ['pisae', 'cortona', 'mediolanum', 'clavenna'] as const)
      for (const good of ['pottery', 'cloth', 'wool', 'grain', 'fish', 'pork', 'beans'] as const) {
        const one = { ...facts, partner, good, about: good };
        most(words.title(one), 6);
        most(words.says(one), 16);
        most(words.so(one), 16);
        for (const line of [words.wall, words.ends, words.spared]) if (line) most(line(one), 25);
        for (const line of [words.title, words.says, words.so, words.wall, words.ends, words.spared])
          if (line) expect(line(one)).not.toMatch(/undefined|[–—!]/);
      }
  }
  const t = town();
  trades(t);
  const june = monthOf(6, -26);
  goTo(t, june * MONTH + 30);
  const road = said(t, 'road', june);
  const notice = { key: 'news-road--26', kind: 'news', text: '', tick: t.state.tick } as const;
  expect(isFreeNoticeTrue(t, notice)).toBe(true);
  road.state = 'over';
  expect(isFreeNoticeTrue(t, notice)).toBe(false);
  expect(isFreeNoticeTrue(t, { ...notice, key: 'news-road--26-ends' })).toBe(true);
});

// ---------- what Codex found ----------
/** A town that can trade: a store or a granary with these goods, and nobody in need of them. */
function trader(map: MapDef, kind: 'store' | 'granary', stock: Partial<Record<Good, number>>) {
  const t = town(map);
  if (kind === 'store') sellsMuch(t, stock);
  else put(t, kind).stock = { ...stock };
  return t;
}
const GOODS = { pottery: 12 * LOAD, cloth: 12 * LOAD, wool: 12 * LOAD };
/** Enough on order for a whole year: two goods for Cortona, and one for Pisae. */
function sellsAll(t: Town) {
  for (const good of ['pottery', 'cloth'] as const) t.setTrade('cortona', good, { kind: 'sell', loads: 0 });
  t.setTrade('pisae', 'wool', { kind: 'sell', loads: 0 });
}
/** The road is drawn for this month. */
const drawn = (t: Town, at: number) => {
  t.state.freePlay!.news!.events.road = {
    cycle: today(t).year,
    state: 'waits',
    at,
    until: at,
    partner: 'cortona',
  };
};

test('nobody closes the last road that really pays: a buyer with a full year is no other buyer', () => {
  const june = monthOf(6, -26);
  const heard = (change: (t: Town) => void) => {
    const t = trader(VALLEY, 'store', GOODS);
    goTo(t, june * MONTH);
    sellsAll(t);
    t.state.money = NEWS.safe.coins - 100;
    drawn(t, june);
    change(t);
    look(t, june);
    return eventOf(t, 'road')!.state;
  };
  expect(heard(() => {})).toBe('said');
  const all = loadsWith(town(), 'pisae', 'wool', 'sell') * LOAD;
  expect(
    heard((t) => {
      t.state.freePlay!.trade.done.pisae.sold.wool = all;
    }),
  ).toBe('skipped');
  // Below the line nothing may make it worse, whatever else pays.
  expect(
    heard((t) => {
      t.state.money = NEWS.debt - 700;
    }),
  ).toBe('skipped');
});

test(
  'what was named ends before it can ruin the town or leave a home hungry',
  inOldMoney(() => {
    const june = monthOf(6, -26);
    const poor = trader(VALLEY, 'store', GOODS);
    goTo(poor, june * MONTH + 30);
    sellsAll(poor);
    said(poor, 'road', june);
    look(poor, june + 1);
    expect(eventOf(poor, 'road')!.state).toBe('said');
    poor.state.money = NEWS.debt - 700;
    poor.state.freePlay!.queue = [];
    look(poor, june + 1);
    expect(eventOf(poor, 'road')).toMatchObject({ state: 'over', outcome: 'passed' });
    expect(isRoadShut(poor, 'cortona', june + 2)).toBe(false);
    expect(poor.state.freePlay!.queue.at(-1)!.text).toContain('stays open');

    // A town that has become poor since the last look is spared on the very tick on which the cart comes.
    const july = monthOf(7, -25);
    const pays = (coins: number) => {
      const t = town(COMUM);
      // Far from the gate, so that he is on the road for some days.
      put(t, 'granary', t.map.gate + (t.map.start[1] - t.map.start[0]) * 18);
      goTo(t, july * MONTH);
      t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 3 });
      look(t, july);
      look(t, july + 1);
      expect(eventOf(t, 'army')!.state).toBe('said');
      goTo(t, (july + 2) * MONTH + PARTNER_DEFS.mediolanum.comes - 1);
      t.state.money = coins;
      for (const b of t.state.blds) b.stock = {};
      open(t);
      t.step();
      const [stop] = t.state.walkers.find((w) => w.trip)!.trip!.stops;
      const price = priceNow(t, 'mediolanum', 'grain', 'buy');
      expect(stop.price ?? GOOD_DEFS.grain.costs!).toBe(price);
      return price;
    };
    const usual = GOOD_DEFS.grain.costs!;
    expect([NEWS.poor + 50, NEWS.poor - 50, -470].map(pays)).toEqual([usual + 5, usual, usual]);
  }),
);

test('with an almost empty chest nothing begins that could hurt, and what helps still comes', () => {
  const june = monthOf(6, -26);
  const heard = (coins: number) => {
    const t = trader(VALLEY, 'store', GOODS);
    goTo(t, june * MONTH);
    sellsAll(t);
    t.state.money = coins;
    drawn(t, june);
    look(t, june);
    return eventOf(t, 'road')!.state;
  };
  expect([NEWS.poor + 1, NEWS.poor - 1, -980].map(heard)).toEqual(['said', 'skipped', 'skipped']);
});

test('an order whose cart loads after the last day is late, is paid in full, and its town can always be opened', () => {
  const late = new Set<string>();
  // The longer the way to the store, the later he loads: before the last day, on it, and after it.
  for (const steps of [20, 26, 28, 30, 34]) {
    const t = new Town(VALLEY, 'freePlay', 'stern');
    const dir = VALLEY.start[1] - VALLEY.start[0];
    t.state.freePlay!.card = -1;
    t.pave(Array.from({ length: 44 }, (_, i) => VALLEY.gate + dir * i));
    const store = put(t, 'store', VALLEY.gate + dir * steps);
    store.stock.pottery = 2 * LOAD;
    const march = monthOf(3, -26);
    goTo(t, march * MONTH + ORDERS.asksAt);
    t.state.freePlay!.order = {
      ...{ partner: 'cortona', good: 'pottery', units: 2 * LOAD, sent: 0, due: march + 9, state: 'taken' },
    };
    said(t, 'order', march, { partner: 'cortona', good: 'pottery' });
    goTo(t, (march + 8) * MONTH + PARTNER_DEFS.cortona.comes - 1);
    open(t);
    const order = orderOfYear(t)!;
    while (t.month() < march + 11) {
      t.step();
      if (t.state.tick % 5 === 0) expect(isWhole(structuredClone(t.state) as State, t.map)).toBe(true);
    }
    expect(loadTown(saveTown(t)).town).not.toBeNull();
    expect(order.sent).toBe(2 * LOAD);
    expect(paidFor(order)).toBeGreaterThanOrEqual(2 * GOOD_DEFS.pottery.sells!);
    // Nobody is let down by goods that his own cart was fetching on that day.
    expect(order.letDown).toBeUndefined();
    late.add(order.state);
  }
  expect(late).toEqual(new Set(['done', 'late']));
});

test('an order that is off for a day, or taken back, changes no news', () => {
  const june = monthOf(6, -26);
  const states = [false, true].map((isOff) => {
    const t = trader(VALLEY, 'store', { pottery: 12 * LOAD, cloth: 12 * LOAD });
    goTo(t, june * MONTH);
    trades(t);
    drawn(t, june);
    if (isOff) {
      t.setTrade('cortona', 'pottery', { kind: 'none', loads: 0 });
      expect(isWhole(JSON.parse(JSON.stringify(t.state)) as State, t.map)).toBe(true);
    }
    look(t, june);
    if (isOff) t.undo();
    return { news: t.state.freePlay!.news, orders: t.state.freePlay!.trade.orders };
  });
  expect(states[1]).toEqual(states[0]);
  expect(states[0].news!.events.road!.state).toBe('said');
  // Whoever really stops selling is no trader any more after two months.
  const t = trader(VALLEY, 'store', { pottery: 12 * LOAD });
  goTo(t, june * MONTH);
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  t.setTrade('cortona', 'pottery', { kind: 'none', loads: 0 });
  goTo(t, (june + NEWS.remembers) * MONTH);
  drawn(t, june + NEWS.remembers);
  look(t, june + NEWS.remembers);
  expect(eventOf(t, 'road')!.state).toBe('skipped');
});

test(
  'there is one price at a time, and the order of the clicks does not matter',
  inOldMoney(() => {
    const july = monthOf(7, -25);
    const heard = (goods: Good[]) => {
      const t = town(COMUM);
      goTo(t, july * MONTH);
      for (const good of goods) t.setTrade('mediolanum', good, { kind: 'buy', loads: 4 });
      look(t, july);
      t.state.freePlay!.news!.events['thanks-mediolanum'] = {
        cycle: july - 6,
        state: 'waits',
        at: july + 1,
        until: july + 1,
        partner: 'mediolanum',
        about: 'pottery',
        good: 'pottery',
      };
      look(t, july + 1);
      return t;
    };
    const only = heard(['grain']);
    // The soldiers have named a price for grain, so nobody names another one.
    expect(eventOf(only, 'thanks')!.state).toBe('skipped');
    const [one, other] = [heard(['grain', 'pork']), heard(['pork', 'grain'])];
    expect(eventOf(one, 'thanks')).toMatchObject({ state: 'said', good: 'pork' });
    expect(eventOf(other, 'thanks')).toEqual(eventOf(one, 'thanks')!);
    for (const { facts } of newsEntries(one))
      expect(facts.price).toBe(priceNow(one, facts.partner, facts.good, 'buy', july + 2));
    // And if a save has both, the lower one counts alone.
    eventOf(one, 'thanks')!.good = 'grain';
    expect(priceNow(one, 'mediolanum', 'grain', 'buy', july + 2)).toBe(GOOD_DEFS.grain.costs! - 6);
  }),
);

test('every buyer who was let down remembers it, also two of them one after the other', () => {
  const t = promised(0);
  const first = orderOfYear(t)!;
  expect(first.letDown).toBe(true);
  const march = t.month() + 3;
  goTo(t, march * MONTH);
  t.state.freePlay!.order = { ...first, partner: 'pisae', due: march + 9, state: 'taken' };
  delete t.state.freePlay!.order.letDown;
  said(t, 'order', march, { partner: 'pisae', good: 'pottery' });
  goTo(t, (march + 9) * MONTH + ORDERS.asksAt - 1);
  t.step();
  const year = today(t).year;
  expect(loadsWith(t, 'cortona', 'pottery', 'sell', year)).toBe(0);
  expect(loadsWith(t, 'pisae', 'pottery', 'sell', year + 1)).toBe(0);
  expect(isWhole(JSON.parse(JSON.stringify(t.state)) as State, t.map)).toBe(true);
  look(t, t.month() + 1);
  expect(loadsWith(t, 'cortona', 'pottery', 'sell')).toBeGreaterThan(0);
  expect(loadsWith(t, 'pisae', 'pottery', 'sell')).toBe(0);
});

test('a cart that is late still stands on the receipt of its year, with the coins that it paid', () => {
  const t = promised(0);
  const order = orderOfYear(t)!;
  const trip = { partner: order.partner, year: -26 };
  expect(order.state).toBe('late');
  countSent(t, trip, { good: order.good, units: 2 * LOAD });
  expect(order).toMatchObject({ state: 'late', sent: 2 * LOAD });
  expect(paidFor(order)).toBe(2 * GOOD_DEFS.pottery.sells!);
  expect(isWhole(JSON.parse(JSON.stringify(t.state)) as State, t.map)).toBe(true);
  // What leaves in the next year belongs to another order.
  countSent(t, { ...trip, year: -25 }, { good: order.good, units: LOAD });
  expect(order.sent).toBe(2 * LOAD);
  // A year without a question leaves the receipt as it was.
  const receipt = structuredClone(order);
  const now = t.month();
  for (let after = 1; after < 5; after++) look(t, now + after);
  expect(orderOfYear(t)).toEqual(receipt);
});

test('bad news waits three months after a roof came down, and no order comes beside an open question of the council', () => {
  const july = monthOf(7, -25);
  const burnt = (months: number) => {
    const t = town(COMUM);
    // The warning is older than the ruin.
    const warning = LEVELS[t.state.freePlay!.level ?? 'roman'].fireWarning;
    t.state.freePlay!.fire = { month: july - months - warning - 1, burnt: 1 };
    look(t, july);
    return eventOf(t, 'army')!.state;
  };
  expect([0, NEWS.afterFire - 1, NEWS.afterFire].map(burnt)).toEqual(['skipped', 'skipped', 'said']);
  const t = town();
  const ask = {
    ended: () => undefined,
    ask: () => ({ partner: 'pisae' as const, good: 'pottery' as const }),
  };
  const council = { state: 'asked', asks: [], stones: [], met: 0, chosen: 0, made: [], from: 0 };
  Object.assign(t.state.freePlay!, { council });
  look(t, monthOf(3, -26), ask);
  expect(eventOf(t, 'order')!.state).toBe('waits');
  council.state = 'refused';
  look(t, monthOf(4, -26), ask);
  expect(eventOf(t, 'order')!.state).toBe('said');
});

test('an event of another kind needs only its line: a dry spring has no partner, and is saved and ended like the others', () => {
  const list = EVENTS as unknown as Record<string, EventDef>;
  const words = EVENT_WORDS as unknown as Record<string, object>;
  const ids = EVENT_IDS as string[];
  const change = { dries: 1 / 3 } as unknown as EventDef['change'];
  list.drySpring = { window: [4, 4], chance: 1, needs: [], warns: 0, lasts: 2, change };
  words.drySpring = { title: () => '', says: () => '', so: () => '', wall: () => 'The wheat needs water.' };
  ids.push('drySpring');
  try {
    const t = town();
    t.state.freePlay!.card = -1;
    const april = monthOf(4, -26);
    look(t, april);
    const event = () => eventOf(t, 'drySpring' as EventId)!;
    expect(event().state).toBe('said');
    const dries = (month: number) => changesIn(t, month).some((one) => 'dries' in one.change);
    expect([0, 1, 2].map((after) => dries(april + after))).toEqual([true, true, false]);
    // The page of the partners says nothing of the weather.
    expect(newsEntries(t)).toEqual([]);
    expect(loadTown(saveTown(t)).town!.state.freePlay!.news).toEqual(t.state.freePlay!.news!);
    look(t, april + 2);
    expect(event().state).toBe('over');
  } finally {
    delete list.drySpring;
    delete words.drySpring;
    ids.pop();
  }
});
