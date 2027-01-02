// Does this town live from hand to mouth? Food for three months can lie on carts, in shops and beside the pigs, while each month everything
// that comes is eaten. Then a shop is empty because there is too little, and no cart and no store can help.
import { LOAD } from '../data/goods';
import { flow, stockOf } from './goods';
import { countFloors } from './homes';
import { FOODS } from './meals';
import type { Town } from './town';
import { tradeRows } from './trade';
import type { Good } from './types';

const YEAR_MONTHS = 12;
/** So much more than it eats a town wants, because a cart or a harvest can be late. */
const MORE = 1.15;
/** And with food for so many months in the stores nobody has to hurry. */
const RESERVE = 5;
export function isTight(t: Town): boolean {
  if (t.month() < YEAR_MONTHS) return false;
  const floors = countFloors(t);
  const stock = FOODS.reduce((sum, good) => sum + stockOf(t, good), 0);
  if (stock >= floors * RESERVE) return false;
  // Bread is the grain once more.
  return (
    FOODS.reduce((sum, good) => sum + (good === 'bread' ? 0 : flow(t, good).made), 0) <
    floors * YEAR_MONTHS * MORE
  );
}
/** A food that carts take away from a town where it is short. */
export const soldAway = (t: Town): Good | undefined =>
  tradeRows(t).find(
    ({ good, way, order, done }) =>
      way === 'sell' && order.kind === 'sell' && done >= LOAD && FOODS.includes(good),
  )?.good;
