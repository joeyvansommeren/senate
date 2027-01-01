// A date as a player reads it. Every one of them goes through here, because in a saga years can pass between two episodes.
import { dateName, MONTH_NAMES, yearName } from '../data/text';
import { dateAt, shownYear } from '../sim/calendar';
import type { Town } from '../sim/town';

/** "since" is the month since the start of the town. */
export function dateOfMonth(town: Town, since: number) {
  const { month, year } = dateAt(town, since);
  return dateName(MONTH_NAMES[month - 1], year);
}
/** The name of a year that the rules wrote down: one of the annals. */
export const nameOfYear = (town: Town, year: number) => yearName(shownYear(town, year));
