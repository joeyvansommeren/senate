// Numbers about the whole town that both the top bar and the ledger show. They must never differ.

import { storedMonths } from '../data/text/format';
import { WINTER_SHIFT } from '../data/trust';
import { countPeople } from '../sim/homes';
import { secondHands } from '../sim/manyHands';
import { countWorkers, filledJobs, jobsOf } from '../sim/staff';
import type { Town } from '../sim/town';
import { winterKiln } from '../sim/trust';
import { ask } from './ask';

/** An empty town has no hands, and nobody is surprised. */
export const handsShort = (t: Town) =>
  countPeople(t) ? t.state.blds.reduce((sum, b) => sum + (b.staffed ? 0 : jobsOf(t, b)), 0) : 0;
export const handsFree = (t: Town) =>
  Math.max(0, countWorkers(t) - filledJobs(t) - secondHands(t) - (winterKiln(t) ? WINTER_SHIFT.hands : 0));

export function foodNow(t: Town): number | undefined {
  return countPeople(t) && !t.isTest ? storedMonths(ask.foodMonths(t)) : undefined;
}
