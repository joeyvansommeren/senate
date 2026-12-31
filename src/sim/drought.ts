// A dry spring: the rain stays away from April to June, when the wheat is in the ground already. It takes a part of what
// grows on dry land, and nothing where a ditch or a wheel brings water. See docs/plan/19-barley.md.
import { CROPS, DROUGHT } from '../data/fields';
import { textHash } from '../data/hash';
import { today } from './calendar';
import { isWet } from './fieldLand';
import type { Town } from './town';
import type { FieldCrop } from './types';

/** Months since the last dry spring began. */
export const monthsSinceDry = (t: Town) => {
  const last = t.state.freePlay?.drought?.last;
  return last === undefined ? Number.POSITIVE_INFINITY : t.month() - last;
};
export const isDrySpring = (t: Town) => monthsSinceDry(t) < DROUGHT.months;

/** Is the spring of this year of the town dry? 0 = its first one. It was settled on the first day of the town, so nobody finds
 * better weather in a save, and all the rest of the town is the same with and without it. */
export function isDryYear(t: Town, year: number) {
  const { start } = t.state.freePlay ?? {};
  const since = year - DROUGHT.after;
  if (start === undefined || since < 0) return false;
  const every = DROUGHT.below[t.map.key] ?? DROUGHT.every;
  const place = textHash(start, 'drought', Math.floor(since / every)) / 2 ** 32;
  return since % every === Math.floor(place * (every - 1));
}
/** The mountains keep the rain too, and the town hears that once. */
export function isFirstBelowTheAlps(t: Town) {
  const { first, last } = t.state.freePlay?.drought ?? {};
  return t.map.key in DROUGHT.below && first === last;
}
/** On the first of April. */
export function stepDrought(t: Town) {
  const book = t.state.freePlay?.drought;
  if (!book || today(t).month !== DROUGHT.from || !isDryYear(t, Math.floor(t.month() / 12))) return;
  if (t.state.money < DROUGHT.coins) return;
  book.last = t.month();
  book.first ??= book.last;
}

/** The part that grows on this tile in this month of the year, against a usual year. */
export const growthIn = (t: Town, crop: FieldCrop, tile: number, month: number, wet = isWet(t, tile)) =>
  isDrySpring(t) && !wet && month >= DROUGHT.from && month < DROUGHT.from + DROUGHT.months
    ? (CROPS[crop].dry ?? 1)
    : 1;
/** The dry spring harms what grows here now. For the colour of the field, and for the town that talks about it. */
export const isThirsty = (t: Town, crop: FieldCrop, tile: number) =>
  growthIn(t, crop, tile, today(t).month) < 0.8 && CROPS[crop].grows.includes(today(t).month);
