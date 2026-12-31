// Somebody goes on with a town in a version of the game that knows no news, and comes back. That version keeps the book as it
// was, asks its own order each March, and writes none of the new fields. Here the book is taken away for those months.
import { expect, test } from 'bun:test';
import { EVENTS, type EventId, NEWS } from '../src/data/events';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { ORDERS } from '../src/data/townOrder';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { eventOf, isRoadShut } from '../src/sim/events';
import { beginFreePlay } from '../src/sim/freePlay';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { orderOfYear } from '../src/sim/townOrder';
import type { NewsBook, TownEvent } from '../src/sim/types';
import { TownLaw } from './law';
import { LAWS } from './laws';
import { Steward, TRADES } from './players/steward';

const again = (t: Town) => {
  const { town } = loadTown(saveTown(t));
  if (!town) throw Error(`refused in month ${t.month()}: ${JSON.stringify(t.state.freePlay!.news)}`);
  return town;
};
/** Plays a copy for so many months without its book, and opens it here after each of them. */
function* awayFor(t: Town, months: number) {
  const other = again(t);
  const free = other.state.freePlay!;
  const { news } = free;
  delete free.news;
  for (let i = 1; i <= months * MONTH; i++) {
    other.step();
    other.news.length = 0;
    if (i % MONTH) continue;
    free.news = structuredClone(news);
    yield again(other);
    delete free.news;
  }
}

for (const map of [VALLEY, FREE_MAPS.find(({ key }) => key === 'comum')!])
  test(`${map.key}: a town with news opens after one to twelve months in an older version, and goes on`, () => {
    const player = new Steward(map, TRADES.mixed);
    const { t } = player;
    beginFreePlay(t, `away from ${map.key}`);
    t.state.freePlay!.card = -1;
    let open = 0;
    while (t.month() < 40) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      t.step();
      t.news.length = 0;
      if (t.month() < 12 || t.state.tick % (3 * MONTH) !== NEWS.at + 200) continue;
      for (const back of awayFor(t, 12)) {
        const now = back.month();
        const { events } = back.state.freePlay!.news!;
        for (const [key, { state, at }] of Object.entries(events)) {
          const { warns, lasts, offer = 0 } = EVENTS[key.split('-')[0] as EventId];
          if (state !== 'said' || key === 'order') continue;
          open++;
          expect(now, key).toBeLessThanOrEqual(at + Math.max(warns + lasts, offer));
        }
        // One order a year, and the book speaks of that one.
        const order = orderOfYear(back);
        if (order && events.order!.state === 'said')
          expect(events.order).toMatchObject({ partner: order.partner });
        if (now % 6) continue;
        const law = new TownLaw(back, LAWS);
        for (let i = 0; i < 2 * MONTH; i++) {
          back.step();
          back.news.length = 0;
          const wrong = law.check(false);
          if (wrong.length) throw Error(`${back.state.tick}: ${wrong.join('\n')}`);
        }
      }
    }
    expect(open).toBeGreaterThan(0);
  }, 120_000);

/** A town with this book, opened in this month. */
function withBook(month: number, events: NewsBook['events'], change?: (t: Town) => void) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.tick = month * MONTH + NEWS.at + 1;
  t.state.freePlay!.trade.year = today(t).year;
  t.state.freePlay!.news!.events = events;
  change?.(t);
  return again(t);
}
const event = (more: Partial<TownEvent>): TownEvent => ({
  cycle: -26,
  state: 'said',
  at: 15,
  until: 16,
  ...more,
});

test('what was said ends without a word when its months are over, and not one month earlier', () => {
  const road = event({ partner: 'cortona' });
  expect(eventOf(withBook(19, { road }), 'road')).toEqual(road);
  const late = withBook(20, { road });
  expect(eventOf(late, 'road')).toMatchObject({ state: 'over', outcome: 'passed' });
  expect(isRoadShut(late, 'cortona')).toBe(false);
  expect(JSON.stringify(late.state.freePlay)).not.toContain('news-road');
});

test('what waited for a day of that year does not come in another year', () => {
  const t = withBook(29, { road: event({ state: 'waits', partner: 'cortona' }) });
  while (t.month() < 31) t.step();
  expect(eventOf(t, 'road')).not.toMatchObject({ state: 'said' });
  expect(eventOf(t, 'road')!.at === 15 && eventOf(t, 'road')!.state === 'waits').toBe(false);
});

test('an order that the older version asked is the order of that year here too', () => {
  const march = 24;
  const asked = (state: 'asked' | 'taken' | 'refused' | 'done') =>
    withBook(march, { order: event({ at: 12, until: 14, partner: 'cortona', good: 'pottery' }) }, (t) => {
      const due = march + ORDERS.dueIn - ORDERS.asksIn;
      const units = 80;
      t.state.freePlay!.order = {
        ...{ partner: 'pisae', good: 'cloth', units, sent: state === 'done' ? units : 0, due, state },
      };
    });
  for (const state of ['asked', 'taken', 'refused'] as const)
    expect(eventOf(asked(state), 'order')).toMatchObject({
      cycle: -25,
      state: 'said',
      at: march,
      partner: 'pisae',
    });
  expect(eventOf(asked('done'), 'order')).toMatchObject({ cycle: -25, state: 'over', outcome: 'done' });
  // No second question in the same spring.
  const t = asked('asked');
  const { due } = orderOfYear(t)!;
  while (t.month() < march + 3) t.step();
  expect(orderOfYear(t)).toMatchObject({ partner: 'pisae', due });
});
