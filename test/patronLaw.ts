import { LOAD } from '../src/data/goods';
import { PATRON, TOWN_SHARE } from '../src/data/patron';
import { monthlyTax } from '../src/sim/money';
import type { Town } from '../src/sim/town';
import type { Law } from './law';

function record(t: Town) {
  const p = t.state.freePlay?.patron;
  const house = p && 'house' in p ? p : undefined;
  return {
    tick: t.state.tick,
    coins: t.state.money,
    house: house?.house,
    until: house?.suppliedUntil,
    again: house?.again,
    walk: house?.walk,
  };
}

export const PATRON_BOOK: Law<ReturnType<typeof record>> = {
  name: 'patron',
  when: 'step',
  isFor: (t) => !!t.state.freePlay?.patron,
  begin: record,
  *wrong(t, before) {
    const p = t.state.freePlay?.patron;
    const active = p && 'house' in p ? p : undefined;
    const now = record(t);
    const houses = t.state.blds.filter((b) => b.kind === 'patron');
    if (houses.length > 1) yield 'two town houses';
    for (const b of houses) {
      if (b.id !== active?.house) yield 'land given without a request';
      if (b.floors || monthlyTax(t, b)) yield 'the town house added people or tax';
      for (const [good, n] of Object.entries(b.stock))
        if (!['wine', 'oil'].includes(good) || n < 0 || n > LOAD) yield `house holds ${n} of ${good}`;
    }
    for (const b of t.state.blds)
      if (
        b.portico !== undefined &&
        !t.state.freePlay!.elite?.walks.includes(b.id) &&
        (b.portico !== active?.family || !['fountain', 'shrine', 'baths'].includes(b.kind))
      )
        yield `wrong name or place for walk at ${b.id}`;
    if (active && before.house === active.house) {
      if (active.suppliedUntil !== before.until && active.suppliedUntil < before.until! + PATRON.supply)
        yield 'two tables in a year';
      if (active.again !== before.again) {
        if (active.again < before.again! + PATRON.between) yield 'two answers within three years';
        if (now.tick === before.tick && before.walk) {
          const paid = t.bld(before.walk)?.portico !== undefined;
          if (Math.abs(before.coins - now.coins - (paid ? TOWN_SHARE : 0)) > 1e-6)
            yield 'wrong payment for walk';
        }
      }
    }
    Object.assign(before, now);
  },
};
