// What must always be true of the news from outside, in the form of the laws of the town.
import { EVENTS, NEWS } from '../src/data/events';
import { MONTH } from '../src/data/year';
import { isRoadShut, newsEntries, spanOf } from '../src/sim/events';
import { marketOf, priceNow } from '../src/sim/prices';
import type { Town } from '../src/sim/town';
import { orderOfYear, promisedForOrder } from '../src/sim/townOrder';
import type { Law } from './law';

const isFor = (t: Town) => !!t.state.freePlay?.news;

export const NEWS_BOOK: Law = {
  name: 'news',
  when: 'tick',
  isFor,
  *wrong(t) {
    if (t.state.tick % MONTH !== NEWS.at) return;
    const now = t.month();
    const { events } = t.state.freePlay!.news!;
    const all = Object.entries(events).map(([key, event]) => ({ key, event, id: key.split('-')[0] }));
    const begun = all.filter(
      ({ id, event }) =>
        event.state === 'said' &&
        event.at === now &&
        !EVENTS[id as keyof typeof EVENTS].isSilent &&
        !EVENTS[id as keyof typeof EVENTS].isAside,
    );
    if (begun.length > 1) yield `${begun.map(({ key }) => key).join(' and ')} begin in one month`;
    for (const { key, event, id } of all) {
      // These visitors can still come later in their last month.
      const { cause } = EVENTS[id as keyof typeof EVENTS];
      const last = cause ? event.until + 1 : event.until;
      if (event.state === 'waits' && last <= now) yield `${key} waits after its last month`;
    }
    // The entry, the quote and the cart say the same price, in each month that it names.
    // Where the season moves a price too, the entry names the first month: see prices.test.ts.
    for (const { id, facts, event } of marketOf(t) ? [] : newsEntries(t)) {
      const { change } = EVENTS[id];
      if (!change || !('price' in change)) continue;
      const [from, to] = spanOf(id, event);
      for (let month = from; month < to; month++) {
        const price = priceNow(t, facts.partner, facts.good, 'buy', month);
        if (price !== facts.price) yield `${id} names ${facts.price} coins, and the cart asks ${price}`;
      }
    }
  },
};
export const RECEIPT: Law = {
  name: 'receipt',
  when: 'tick',
  isFor,
  *wrong(t) {
    const order = orderOfYear(t);
    if (!order || order.state === 'asked' || order.state === 'refused') return;
    if (order.state === 'taken' && order.sent + promisedForOrder(t, order) > order.units + 1e-6)
      yield 'more is promised than he asked for';
    if (order.sent > order.units + 1e-6) yield 'more has left than he asked for';
  },
};
/** No ox cart of a partner sets out while his road is closed. */
export const CLOSED_ROAD: Law = {
  name: 'closed road',
  when: 'tick',
  // On Stern the winter closes it, also in a town that hears no news.
  isFor: (t) => isFor(t) || !!t.state.freePlay?.levelRules,
  *wrong(t) {
    for (const { job, trip, path, i, t: ticks, place } of t.state.walkers)
      if (trip && job === 'merchant' && path[i] === t.map.gate && !i && ticks <= 1 && place !== undefined)
        if (isRoadShut(t, trip.partner)) yield `a cart of ${trip.partner} comes`;
  },
};
