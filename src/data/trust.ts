import { WAGE } from './rules';

/** March through February. Even a winter without one paid hour is shorter than the first limit. */
export const WORK_YEAR = { months: 12, shortfall: 4, notice: 6, empty: 6 };
export const WINTER_SHIFT = { hands: 5, wage: 2 * WAGE, months: 3 };
