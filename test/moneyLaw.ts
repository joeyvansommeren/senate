// The laws of money, in the form of the laws of the town: no price outside its limits, no strain outside its own, and nobody leaves
// for a tax that is not heavy.
import { POWER } from '../src/data/gods';
import { GOOD_DEFS } from '../src/data/goods';
import { PRICES } from '../src/data/prices';
import { TAX_CLASSES, TAXES } from '../src/data/taxes';
import { MONTH, SCHEDULE } from '../src/data/year';
import { marketOf } from '../src/sim/prices';
import { ratesNow, taxesOf } from '../src/sim/taxes';
import type { Law } from './law';

export const PRICE_LIMITS: Law = {
  name: 'prices in their limits',
  when: 'tick',
  isFor: (t) => !!marketOf(t),
  *wrong(t) {
    for (const { trip } of t.state.walkers)
      for (const [good, price] of Object.entries(trip?.pays ?? {})) {
        const usual = GOOD_DEFS[good as keyof typeof GOOD_DEFS].sells!;
        // Mercury comes on top of all other reasons.
        const most = usual * (1 + PRICES.highest) * (1 + POWER.mercury / 100);
        if (price < Math.floor(usual * (1 + PRICES.lowest)) || price > Math.ceil(most))
          yield `${price} coins for a load of ${good}`;
      }
    if (t.state.tick % MONTH) return;
    for (const page of Object.values(marketOf(t)!))
      for (const stock of Object.values(page))
        for (const [good, units] of Object.entries(stock))
          if (!(units > 0) || units > 60 * 20) yield `${units} ${good} on a shelf`;
  },
};
interface Kept {
  gone: number;
  strain: string;
}
export const HEAVY_TAX: Law<Kept> = {
  name: 'heavy tax',
  when: 'tick',
  isFor: (t) => !!taxesOf(t),
  begin: (t) => ({ gone: 0, strain: JSON.stringify(taxesOf(t)!.strain) }),
  *wrong(t, kept) {
    const { strain } = taxesOf(t)!;
    for (const one of TAX_CLASSES)
      if (!(strain[one] >= TAXES.least && strain[one] <= TAXES.most)) yield `a strain of ${strain[one]}`;
    const now = JSON.stringify(strain);
    if (now !== kept.strain && t.state.tick % MONTH !== SCHEDULE.taxes)
      yield 'families remember more in the middle of a month';
    kept.strain = now;
    const gone = t.state.walkers.filter((w) => w.leaves && !w.i && !w.t).length;
    if (!gone) return;
    const rates = ratesNow(t)!;
    if (!TAX_CLASSES.some((one) => strain[one] > TAXES.leave && rates[one] === 'heavy'))
      yield `${gone} families leave, and no tax is heavy for so long`;
  },
};
