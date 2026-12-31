import { LOAD } from '../data/goods';
import { loadsOf } from '../data/text';
import { PLANTS } from '../data/vines';
import { today } from '../sim/calendar';
import type { Plant } from '../sim/types';
import { calendarHtml, type MonthLook } from './farmCalendar';
import { game } from './game';

export { type MonthLook, monthsOfCrop, monthsOfFarm } from './farmCalendar';
/** The same for a press, from the people that it wants in each month. */
export const monthsOfPress = (hands: number[], plant: Plant): MonthLook[] =>
  hands.map((n, i) => (PLANTS[plant].picks.includes(i + 1) ? (n ? 'reap' : 'later') : n ? 'work' : 'idle'));
export function yearHtml(months: MonthLook[], before?: MonthLook[], hasLetters = true) {
  return calendarHtml(months, before, hasLetters, today(game.town).month);
}

/** Half loads are exact enough, and tenths of a small amount. Never more than he gets. */
export function inHalves(units: number) {
  const loads = units / LOAD;
  if (!units) return loadsOf(0);
  return loadsOf(loads < 1 ? Math.max(0.1, Math.floor(loads * 10) / 10) : Math.floor(loads * 2) / 2);
}
