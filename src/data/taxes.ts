// Four tax rates for three kinds of homes, and what families keep in mind of them. A heavy year is a loan from your own people: the
// rules are in sim/taxes.ts, and the tax of each floor at the usual rate is in homes.ts.
import type { Rate, TaxClass } from '../sim/types';

export const RATES: Rate[] = ['none', 'light', 'usual', 'heavy'];
export const TAX_CLASSES: TaxClass[] = ['small', 'good', 'great'];

export const TAXES = {
  /** The part of the usual tax that comes in. */
  part: { none: 0, light: 0.75, usual: 1, heavy: 1.25 } satisfies Record<Rate, number>,
  /** What one month does to the strain of a kind of home. A usual month only lets them forget. */
  month: { none: -2, light: -1, usual: 0, heavy: 1 } satisfies Record<Rate, number>,
  /** So many usual months take one heavy month away. On Stern they remember longer. */
  forgets: { usual: 3, stern: 4 },
  least: -12,
  most: 24,
  /** From so much strain on no home adds a floor, and from so much on none becomes better. */
  noRooms: 6,
  noBetter: 9,
  /** Over this families leave, while the tax is heavy. */
  leave: 12,
  /** Each month one floor of so many. */
  oneOf: 50,
};
/** One house keeps the books of so many floors. Without the books nobody pays more than the usual tax. */
export const CLERKS = { people: 300, floors: 120 };
