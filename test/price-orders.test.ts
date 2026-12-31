// At which price an order trades, the news that moves a price, and the picture of a year.
import { expect, test } from 'bun:test';
import { EVENT_IDS, EVENTS, NEWS } from '../src/data/events';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { PRICES, SEASONS } from '../src/data/prices';
import { EVENT_WORDS } from '../src/data/text/events';
import { PRICE_WORDS } from '../src/data/text/money';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { changesIn, factsOf, stepNews } from '../src/sim/events';
import { foodMonths } from '../src/sim/goods';
import { xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { moveShelf, priceNow, priceReasons, priceWanted, priceYear, waitsForPrice } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { tradeOrder, tradeRows } from '../src/sim/trade';
import type { Kind, MapDef, Stock } from '../src/sim/types';
import { varied } from './players/starts';

const NO_ORDER = { ended: () => undefined, ask: () => undefined };
const monthOf = (month: number, year = 1) => year * 12 + month - 3;
function town(stock: Stock = {}, month = monthOf(6), grain = 60 * 12, map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  const dir = map.start[1] - map.start[0];
  t.state.freePlay!.card = -1;
  t.state.money = 5000;
  t.pave(Array.from({ length: 20 }, (_, i) => map.gate + dir * i));
  const put = (kind: Kind) => {
    const b = t.place(kind, ...xyOf(t, spotFor(t, kind, map.gate)!.tile))!;
    b.site = 0;
    return b;
  };
  Object.assign(put('plot'), { live: true, floors: 60, q: 1 });
  put('store').stock = { ...stock };
  put('granary').stock = { grain };
  t.state.tick = month * MONTH + 1;
  t.state.freePlay!.trade.year = today(t).year;
  t.rebuild();
  for (const b of t.state.blds) b.staffed = true;
  return t;
}

test('an order waits for its price, says so, and the look ahead waits with it', () => {
  const t = town({ pottery: 6 * LOAD });
  expect(t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0, when: 'usual' })).toBe('');
  expect(tradeOrder(t, 'cortona', 'pottery').when).toBe('usual');
  // With none of ours on his shelf the price is right.
  expect(waitsForPrice(t, 'cortona', 'pottery', 'sell')).toBe(false);
  moveShelf(t, 'cortona', 'sell', 'pottery', 3 * LOAD);
  const row = () => tradeRows(t).find((r) => r.partner === 'cortona' && r.good === 'pottery')!;
  expect(row().waitsFor).toBe(GOOD_DEFS.pottery.sells);
  expect(row().why).toContain('Waits for 70 coins');
  const { trips } = yearAhead(t, undefined, 12);
  const first = trips.find(({ good }) => good === 'pottery')!;
  expect(first.after).toBeGreaterThan(2);
  t.state.tick = monthOf(6) * MONTH + PARTNER_DEFS.cortona.comes;
  for (let i = 0; i < 30; i++) t.step();
  expect(t.state.walkers.some(({ trip }) => trip?.stops.some(({ good }) => good === 'pottery'))).toBe(false);
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  expect(row().waitsFor).toBeUndefined();
  expect(priceWanted(t, 'cortona', 'pottery', 'sell')).toBe(70);
});

test('nobody goes hungry because an order waits', () => {
  const t = town({}, monthOf(4, 2));
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 60, when: 'best' });
  expect(waitsForPrice(t, 'pisae', 'grain', 'buy')).toBe(true);
  const granary = t.state.blds.find((b) => b.kind === 'granary')!;
  for (const b of t.state.blds) b.stock = {};
  granary.stock = { grain: 60 * 2 };
  expect(foodMonths(t)).toBeLessThan(PRICES.hungry);
  expect(waitsForPrice(t, 'pisae', 'grain', 'buy')).toBe(false);
});

test('a save keeps the words of an order, and drops what it does not know', () => {
  const t = town();
  t.setTrade('cortona', 'wood', { kind: 'buy', loads: 4, when: 'best' });
  const state = () => JSON.parse(saveTown(t));
  expect(loadTown(JSON.stringify(state())).town!.state.freePlay!.trade.orders.cortona.wood!.when).toBe(
    'best',
  );
  const strange = state();
  strange.state.freePlay.trade.orders.cortona.wood.when = 'never';
  expect(
    loadTown(JSON.stringify(strange)).town!.state.freePlay!.trade.orders.cortona.wood!.when,
  ).toBeUndefined();
  const broken = state();
  broken.state.freePlay.market.sold.pisae = { pottery: -3 };
  const opened = loadTown(JSON.stringify(broken)).town!;
  expect(opened.state.freePlay!.market).toBeUndefined();
  expect(priceNow(opened, 'pisae', 'pottery', 'sell')).toBe(70);
});

const PRICE_NEWS = EVENT_IDS.filter((id) => 'parts' in (EVENTS[id].change ?? {}));
test('each news that moves a price is told before, true on every map, and has its sentence', () => {
  expect(PRICE_NEWS).toHaveLength(6);
  for (const map of FREE_MAPS)
    for (const id of PRICE_NEWS) {
      const { window, good, warns, lasts, change } = EVENTS[id];
      const t = town({}, monthOf(window![0], 2), 60 * 30, map);
      const free = t.state.freePlay!;
      // One trouble at a time: a storm that is near keeps bad news away.
      delete free.storm;
      delete free.flood;
      for (const partner of map.partners ?? ['pisae', 'cortona'])
        moveShelf(t, partner, 'sell', 'pottery', 4 * LOAD);
      for (const { sold } of Object.values(free.trade.done)) sold.pottery = NEWS.tookMuch * LOAD;
      const def = EVENTS[id];
      const partner =
        def.whoSells || def.whoBuys
          ? (map.partners ?? (['pisae', 'cortona'] as const)).find((one) =>
              def.whoSells ? PARTNER_DEFS[one].sells[def.whoSells] : PARTNER_DEFS[one].buys[def.whoBuys!],
            )
          : undefined;
      const cycle = today(t).year;
      // One thing is new in a month, so all other news of this year stays away.
      const quiet = (state: 'skipped' | 'waits') => ({ cycle, state, at: t.month(), until: t.month() });
      free.news!.events = {
        ...Object.fromEntries(
          EVENT_IDS.filter(
            (other) => EVENTS[other].window && (EVENTS[other].maps ?? [map.key]).includes(map.key),
          ).map((other) => [other, quiet('skipped')]),
        ),
        [id]: { ...quiet('waits'), good, ...(partner && { partner }) },
      };
      t.state.tick = t.month() * MONTH + NEWS.at;
      stepNews(t, NO_ORDER);
      const event = free.news!.events[id]!;
      expect(event.state, `${map.key} ${id}`).toBe('said');
      const way = (change as { way?: 'buy' | 'sell' }).way ?? 'buy';
      const says = (after: number) =>
        priceReasons(t, event.partner!, good!, way, 9).some(({ why }) => why === 'news') && after >= 0;
      expect(says(0)).toBe(false);
      t.state.tick += warns * MONTH;
      expect(says(warns)).toBe(true);
      const [reason] = priceReasons(t, event.partner!, good!, way, 9).filter(({ why }) => why === 'news');
      expect(PRICE_WORDS.news(reason.event)).not.toBe('');
      const words = EVENT_WORDS[id as keyof typeof EVENT_WORDS];
      expect(words.wall!(factsOf(t, id, event))).toContain('.');
      t.state.tick += lasts * MONTH;
      expect(says(warns + lasts)).toBe(false);
      free.trade.year = today(t).year;
      expect(loadTown(saveTown(t)).town, `${map.key} ${id}`).toBeTruthy();
    }
});

test('no more than two prices move by news in a year, and never two for one good', () => {
  let told = 0;
  for (let start = 0; start < 12; start++) {
    const t = varied(new Town(VALLEY, 'freePlay'), start);
    t.state.freePlay!.card = -1;
    t.state.money = 9000;
    for (let month = 0; month < 120; month++) {
      t.state.tick = month * MONTH + NEWS.at;
      stepNews(t, NO_ORDER);
      t.state.freePlay!.queue = [];
      const now = Object.entries(t.state.freePlay!.news!.events).filter(
        ([id, event]) => PRICE_NEWS.includes(id as never) && event!.state === 'said',
      );
      told += now.filter(([, event]) => event!.at === month).length;
      expect(now.length).toBeLessThanOrEqual(3);
      for (const good of ['grain', 'pottery', 'wood'] as const) {
        const here = changesIn(t, month).filter(
          ({ change, event }) => 'parts' in change && good in change.parts && event.partner === 'pisae',
        );
        expect(here.length).toBeLessThanOrEqual(1);
      }
    }
  }
  // Between one in two years and one in each.
  expect(told / 120).toBeWithin(0.4, 1.2);
});

test('the year of prices begins today, and each season has its sentence', () => {
  const t = town();
  const year = priceYear(t, 'pisae', 'grain', 'buy');
  expect(year).toHaveLength(12);
  expect(year[0]).toEqual({ month: 6, price: priceNow(t, 'pisae', 'grain', 'buy') });
  for (const good of Object.keys(SEASONS) as (keyof typeof SEASONS)[])
    for (const isDear of [true, false]) expect(PRICE_WORDS.season(good, isDear, 5)).toContain('May');
});
