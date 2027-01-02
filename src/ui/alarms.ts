// One mark per cause, on the subject that can remedy it. Immediate dangers come before deadlines.
import { isFountain } from '../data/fountains';
import { stillHungry } from '../sim/doorShop';
import { hasRoof, heatStep } from '../sim/fire';
import { dryPlaces, waterUsed } from '../sim/ground';
import type { Town } from '../sim/town';
import { warOf } from '../sim/war/book';
import { waterSupply } from '../sim/works';
import { drinkingWater } from '../view/waterPlan';
import { LITTLE_FOOD } from './conclusions';
import type { GroupName } from './groups';
import { foodNow, handsShort } from './numbers';
import { promises } from './promises';
import { stalled } from './subjectCounts';

export function spring(t: Town) {
  const supply = waterSupply(t);
  const left = Math.max(0, supply - waterUsed(t));
  const short = supply > 0 && !left && t.state.blds.some((b) => isFountain(b.kind) && dryPlaces(t).has(b.id));
  return { supply, left, short };
}

export function alarms(t: Town, visible: Set<string>) {
  const marks = new Set<GroupName>();
  const add = (name: GroupName) => {
    if (marks.size < 3) marks.add(visible.has(name) ? name : 'today');
  };
  const { blds, money, freePlay } = t.state;
  const raid = warOf(t)?.coming;
  if (freePlay?.fire?.id !== undefined || raid || blds.some((b) => hasRoof(b) && heatStep(b.heat) >= 2))
    add('safety');
  // The same line as the red number in the top bar.
  const food = foodNow(t);
  if (blds.some(stillHungry) || (food !== undefined && food <= LITTLE_FOOD)) add('food');
  if (blds.some((b) => drinkingWater(t, b) === 'dry') || spring(t).short) add('water');
  if (money < 0) add('money');
  for (const p of promises(t))
    if (!p.ready && p.due !== undefined && p.due >= t.month() && p.due - t.month() <= 2)
      add(p.subject ?? 'today');
  if (marks.size < 3 && (handsShort(t) || stalled(t).length)) add('work');
  return marks;
}
