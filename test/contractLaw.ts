import { CONTRACT } from '../src/data/contracts';
import { LOAD } from '../src/data/goods';
import { grainSellerOf } from '../src/data/trade';
import { currentDeal } from '../src/sim/contracts';
import type { Town } from '../src/sim/town';
import { type Law, Line } from './law';

function observe(t: Town) {
  const { tick } = t.state;
  const deal = t.state.freePlay!.contracts!.deal;
  return {
    first: deal?.firstDue,
    received: deal ? deal.received[0] + deal.received[1] : 0,
    bought: new Line(tick, (s) => s.coins?.bought, t.state),
    grain: new Line(tick, (s) => s.flows.grain.made, t.state),
  };
}

/** A single buyer owns the order. The receipt counts only paid grain, never a promise on a cart. */
export const WINTER_BARGAIN: Law<ReturnType<typeof observe>> = {
  name: 'winter bargain',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay?.contracts,
  begin: observe,
  *wrong(t, kept) {
    const { contracts, order } = t.state.freePlay!;
    const deal = contracts!.deal;
    if (deal?.firstDue !== kept.first) Object.assign(kept, observe(t));
    if (!deal) return;
    if (
      currentDeal(t) &&
      (order?.partner !== deal.partner ||
        order.good !== deal.good ||
        ![deal.firstDue, deal.firstDue + 12].includes(order.due) ||
        order.state === 'asked' ||
        order.state === 'refused')
    )
      yield 'another order took the promised year';
    const promised = [...deal.received];
    for (const { trip } of t.state.walkers)
      if (trip)
        for (const stop of trip.stops) {
          if (stop.winter === undefined) continue;
          if (
            trip.partner !== grainSellerOf(t.map) ||
            stop.price !== CONTRACT.price ||
            stop.way !== 'in' ||
            stop.good !== 'grain'
          )
            yield 'the cart differs from the winter bargain';
          promised[stop.winter === deal.firstDue ? 0 : 1] += stop.units;
        }
    if (promised.some((n) => n > 2 * CONTRACT.perVisit || n < 0)) yield 'the buyer promised too much grain';
    const received = deal.received[0] + deal.received[1];
    const more = received - kept.received;
    const paid = kept.bought.total - kept.bought.follow(t);
    const made = -kept.grain.total + kept.grain.follow(t);
    if (more < 0 || more > made + 1e-6 || (more * CONTRACT.price) / LOAD > paid + 1e-6)
      yield 'the winter receipt has no matching grain or payment';
    kept.received = received;
  },
};
