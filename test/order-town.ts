// A small harbour whose people eat all food in each month, with orders at Pisae: for the tests of turns.ts.
import { expect } from 'bun:test';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { setTrade } from '../src/sim/trade';
import type { Good, TradeTrip } from '../src/sim/types';
import { feed } from './small-coast';
import { GUEST_HARBOUR, harbour, ready, SEA } from './water-town';

/** A town that eats all its grain in each month, with these orders at Pisae. "food" lies in a granary all the time. */
export function orderTown(
  orders: [Good, number][],
  { by = 'land', food = 0, month = 9 }: { by?: 'land' | 'quay' | 'ship'; food?: number; month?: number } = {},
) {
  const t = harbour(24, GUEST_HARBOUR);
  for (const x of [12, 15]) ready(t, 'store', x, 23);
  const granary = ready(t, 'granary', 18, 23);
  ready(t, 'granary', 21, 23);
  if (by !== 'land') {
    const quay = ready(t, 'quay', 30, SEA - 2);
    if (by === 'ship')
      t.state.freePlay!.ships = [{ id: t.state.next++, kind: 'barge', since: 0, home: quay.id }];
  }
  // The first day of this month since March: 9 is December.
  t.state.tick = month * MONTH;
  t.state.freePlay!.trade.year = today(t).year;
  for (const [good, loads] of orders) expect(setTrade(t, 'pisae', good, { kind: 'buy', loads })).toBe('');
  const trips: { month: number; trip: TradeTrip }[] = [];
  const seen = new Set<TradeTrip>();
  const live = (months: number) => {
    for (let i = 0; i < months * MONTH; i++) {
      if (t.state.tick % MONTH === 0)
        for (const b of t.state.blds) {
          if (b.kind === 'plot') feed(b);
          // The old master has a heap of grain too.
          if (b.kind === 'granary' || b.kind === 'family')
            b.stock = b === granary && food ? { beans: food } : {};
        }
      t.step();
      for (const { trip } of t.state.walkers) {
        if (!trip?.stops.length || seen.has(trip)) continue;
        seen.add(trip);
        trips.push({ month: t.month() - month, trip: structuredClone(trip) });
      }
    }
  };
  /** Months until the first load of this good. */
  const first = (good: Good) =>
    trips.find(({ trip }) => trip.stops.some((stop) => stop.good === good && stop.way === 'in'))?.month;
  return { t, live, first, trips, granary };
}
