// After a loss: is there time enough to win this episode from the month that was saved last? Only a look at the calendar: how long the
// builders need, when a feast is, and how fast a town grows. It promises no win, and the page says only how many months there are.
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import type { God } from '../data/gods';
import { LOAD } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { YIELDS } from '../data/land';
import { RAFT_KEEPS, RAFT_ROOM } from '../data/sagas/form';
import { MONTH } from '../data/year';
import { stockOf } from './goods';
import { partDone } from './greatWorks';
import { countPeople } from './homes';
import { yieldsNow } from './land';
import { nextFeast, wantsQuay } from './sagaAdvice';
import { beganIn, bookOf, goalsToday, scenarioGoals } from './scenario';
import { newBuilding, type Town } from './town';
import type { Good, Kind } from './types';
import { stagesOf } from './works';

/** Finished stages of a temple whose doors are open. */
const OPEN_TEMPLE = 4;
/** About as fast as a town of these episodes grows. */
const PEOPLE_A_MONTH = 30;
/** Months in which good boats bring the loads of a whole year. */
const GOOD_SEASON = 6;
/** Months until this work has so many stages, for one crew, if everything that it takes lies ready. */
export function monthsToBuild(t: Town, kind: Kind, of: number): number {
  const best = t.listOf(kind, [kind]).sort((a, b) => (b.work?.done ?? 0) - (a.work?.done ?? 0))[0];
  const b = best ?? newBuilding(0, kind, 0, 0);
  const { done = 0, running = false, ticksLeft = 0 } = b.work ?? {};
  const stages = stagesOf(t, b).slice(done, of);
  const site = best ? best.site : SITE_TICKS[BUILDINGS[kind].size];
  // The time of a great work is counted for one hand, and its stage has many.
  const left = (stage: { months: number }) =>
    isGreat(kind) ? (1 - partDone(b)) * stage.months * MONTH : ticksLeft;
  const ticks = stages.reduce(
    (sum, stage, i) => sum + (!i && running ? left(stage) : stage.months * MONTH),
    site,
  );
  return ticks / MONTH;
}
/** Months until so many more loads can have gone home: who makes them, and a quay, and a raft takes so many in one month. */
function monthsToSend(t: Town, good: Good, loads: number): number {
  const kind = good === 'stone' ? 'quarry' : good === 'wood' ? 'forester' : undefined;
  const quays = t.listOf('quay', ['quay']);
  const builds = quays.some(({ site }) => !site) ? 0 : monthsToBuild(t, 'quay', 1);
  if (!kind) return builds + loads / RAFT_ROOM;
  const makers = t.listOf(kind, [kind]);
  const yields = yieldsNow(t);
  const aYear = makers.reduce((sum, b) => sum + (yields.get(b.id) ?? 0), 0) || MADE_A_YEAR[kind];
  const waits = makers.some(({ site }) => !site) ? 0 : monthsToBuild(t, kind, 1) + handsCome(t);
  // What lies in the stores counts, but for the loads that stay here.
  const toMake = Math.max(0, loads + (RAFT_KEEPS[good] ?? 0) - stockOf(t, good) / LOAD);
  return Math.max(builds + loads / RAFT_ROOM, waits + (toMake * LOAD * 12) / aYear);
}
/** Months until a new workplace has its people, and its first cart is at the quay. A small town first has to grow. */
const handsCome = (t: Town) => (countPeople(t) < 120 ? 4 : 2);
/** One good forester, and one quarry with all its hands. */
const MADE_A_YEAR = { forester: YIELDS.forester!.units, quarry: 2 * LOAD * 12 };
/** Months before the count of this episode. */
export const monthsToCount = (t: Town) => bookOf(t)!.ends - (t.state.tick / MONTH - beganIn(t));
/** Months until an offering can be given, and until his next feast. First a quay that works, and then the temple. */
export function feastAhead(t: Town, god: God): { ready: number; feast: number } {
  const quay = wantsQuay(t) ? monthsToBuild(t, 'port', 1) : 0;
  return { ready: quay + monthsToBuild(t, god, OPEN_TEMPLE), feast: nextFeast(t, god) - t.month() };
}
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
    if (what === 'feast') {
      // Both before the day of a feast that still lies before the count.
      const { ready, feast } = feastAhead(t, which as God);
      return (ready < feast ? feast : feast + 12) >= left;
    }
    if (what === 'people' || what === 'plainPeople') return missing / PEOPLE_A_MONTH > left;
    if (what === 'home') return monthsToSend(t, which as unknown as Good, missing) > left;
    if (what === 'made') return (missing / of) * GOOD_SEASON > left;
    return false;
  });
}
