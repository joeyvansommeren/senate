// How much barley this town can use in a year, and how much it sows. Barley is no bread: bakers take it only in need, so a
// grown town leaves most of it on the shelf. Who sows it hears that before the click, and once more when it lies there.
import { BREW_YEAR } from '../data/beer';
import { LOAD } from '../data/goods';
import { yieldOfFarm } from './fieldWork';
import { stockOf } from './goods';
import { townFloors } from './hawkers';
import { appetiteOf } from './meals';
import type { Town } from './town';

/** Units a year at the most: what homes without bread cook, and what a brewhouse takes. */
export function barleyUsed(t: Town): number {
  const cooked = 12 * appetiteOf({ bread: 0, grain: townFloors(t).grain }).any;
  const brewed = t.listOf('brewhouse', ['brewhouse']).length ? BREW_YEAR.barley * LOAD : 0;
  return cooked + brewed;
}
/** Units a year from all fields that are sown now. */
const barleyGrown = (t: Town) =>
  t.listOf('farmhouses', ['farmhouse']).reduce((sum, { id }) => sum + (yieldOfFarm(t, id).barley ?? 0), 0);
/** With so many units a year more there is barley that nobody takes. */
export const isTooMuchBarley = (t: Town, more: number) => barleyGrown(t) + more > barleyUsed(t);
/** More than a year of it lies there. So many loads are only a good store. */
const GOOD_STORE = 6 * LOAD;
export const isBarleyLeft = (t: Town) => stockOf(t, 'barley') > barleyUsed(t) + GOOD_STORE;
