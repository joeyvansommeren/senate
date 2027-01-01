// A story wants so many loads before its last day. How many leave in time, if the trade goes on as it does now?
import { LOAD } from '../data/goods';
import type { ScenarioMeasure } from '../data/scenarios/form';
import { MONTH } from '../data/year';
import { unitsToGo } from './arrivals';
import { dateAt } from './calendar';
import { FOODS } from './meals';
import { beganIn, goalsToday, playOf, scenarioGoals } from './scenario';
import type { Town } from './town';
import type { Good } from './types';

const isFood = (good: Good) => FOODS.includes(good);
const isOther = (good: Good) => isFood(good) && good !== 'grain' && good !== 'bread';
/** Which goods count for these goals. */
const COUNTS: Partial<Record<ScenarioMeasure, (good: Good) => boolean>> = {
  sent: isFood,
  sentOther: isOther,
  fishSent: (good) => good === 'fish',
};
export interface Delivery {
  text: string;
  of: number;
  inTime: number;
  late: number;
  /** 1 to 12: the story ends on the first day of it. */
  month: number;
}
/** The open goals of the story for which this food counts. Empty as long as the last day is more than a year away: nobody sees so far. */
export function deliveriesOf(t: Town, good: Good): Delivery[] {
  const play = playOf(t);
  if (!play || !t.rules.goods.includes(good)) return [];
  const end = beganIn(t) + play.book.ends;
  const time = end * MONTH - t.state.tick;
  if (time <= 0 || time > 12 * MONTH) return [];
  const rows = scenarioGoals(t);
  return goalsToday(t).flatMap(({ id, measure, of, text, atMost }) => {
    const counts = COUNTS[measure];
    const row = rows.find((one) => one.id === id);
    if (!counts?.(good) || atMost || row?.state !== 'open') return [];
    const goes = t.rules.goods
      .filter(counts)
      .reduce((sum, one) => sum + (play.book.sent[one] ?? 0) + unitsToGo(t, one, time), 0);
    const inTime = Math.min(of, Math.floor(goes / LOAD));
    return [{ text, of, inTime, late: of - inTime, month: dateAt(t, end).month }];
  });
}
