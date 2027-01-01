// After a loss: is there time enough to win this episode from the month that was saved last? Only a look at the calendar: how long the
// builders need, when a feast is, and how fast a town grows. It promises no win, and the page says only how many months there are.
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { MONTH } from '../data/year';
import { nextFeast } from './sagaAdvice';
import { beganIn, bookOf, goalsToday, scenarioGoals } from './scenario';
import { newBuilding, type Town } from './town';
import type { Kind } from './types';
import { stagesOf } from './works';

/** About as fast as a town of these episodes grows. */
const PEOPLE_A_MONTH = 30;
/** Months in which good boats bring the loads of a whole year. */
const GOOD_SEASON = 6;
/** Months until this work has so many stages, for one crew, if everything that it takes lies ready. */
function monthsToBuild(t: Town, kind: Kind, of: number): number {
  const best = t.listOf(kind, [kind]).sort((a, b) => (b.work?.done ?? 0) - (a.work?.done ?? 0))[0];
  const b = best ?? newBuilding(0, kind, 0, 0);
  const { done = 0, running = false, ticksLeft = 0 } = b.work ?? {};
  const stages = stagesOf(t, b).slice(done, of);
  const site = best ? best.site : SITE_TICKS[BUILDINGS[kind].size];
  const ticks = stages.reduce(
    (sum, { months }, i) => sum + (!i && running ? ticksLeft : months * MONTH),
    site,
  );
  return ticks / MONTH;
}
/** Months before the count of this episode. */
export const monthsToCount = (t: Town) => bookOf(t)!.ends - (t.state.tick / MONTH - beganIn(t));
export function isTooLate(t: Town): boolean {
  if (bookOf(t)?.state !== 'open') return false;
  const left = monthsToCount(t);
  const states = new Map(scenarioGoals(t).map((goal) => [goal.id, goal]));
  return goalsToday(t).some(({ id, main, measure, of, chosen, atMost, before }) => {
    const now = states.get(id);
    if (!main || !now || now.state === 'done' || chosen || atMost || before !== undefined) return false;
    const [what, which] = measure.split(':') as [string, Kind];
    const missing = of - now.now;
    if (what === 'stages') return monthsToBuild(t, which, of) > left;
    if (what === 'feast') return nextFeast(t, which as never) - t.month() >= left;
    if (what === 'people' || what === 'plainPeople') return missing / PEOPLE_A_MONTH > left;
    if (what === 'made') return (missing / of) * GOOD_SEASON > left;
    return false;
  });
}
