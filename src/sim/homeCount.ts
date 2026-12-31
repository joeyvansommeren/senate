// A journey to a different map carries the count, never a second copy of the old town.
import { GOALS_TWO } from '../data/episodes/two';
import type { MomentDef } from '../data/scenarios/form';
import { areNames, FAMILY } from './names';
import { kindsOf } from './story/facts';
import type { Town } from './town';
import type { HomeCount } from './types';

/** Only the saved end of the preceding episode may supply these facts. */
export function homeCount(t: Town, after: number): HomeCount | undefined {
  const story = t.state.story;
  if (!story?.ended || !story.result || story.episode !== after) return;
  return {
    family: FAMILY,
    town: t.map.name,
    kilns: kindsOf(t, 'kiln').filter((b) => !b.site).length + kindsOf(t, 'family').length,
    people: story.result.people,
    foodMonths: story.result.food,
    orderMet: story.goals.order === 'done',
    templeOpen: story.goals.opening === 'done',
    // If the master took the debt himself, the new episode has no debt either. Only payment earned the deed.
    paidDebt: story.deeds.includes('debt'),
  };
}

export function isHomeCount(home: HomeCount) {
  return (
    !!home &&
    typeof home.family === 'string' &&
    typeof home.town === 'string' &&
    areNames({ family: home.family, town: home.town }) &&
    [home.kilns, home.people].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    Number.isFinite(home.foodMonths) &&
    home.foodMonths >= 0 &&
    [home.orderMet, home.templeOpen, home.paidDebt].every((value) => typeof value === 'boolean')
  );
}

/** The same decision supplies the words on the page and the grain when it is read. */
export function letterFromHome(moment: MomentDef, home?: HomeCount) {
  const { carried, says, does } = moment;
  if (!carried || !home) return { says, does };
  const counted = home.foodMonths >= GOALS_TWO.foodMonths;
  // A final count is a greeting from home. Missing counts use the ordinary letter above.
  const food = carried.food;
  const lines = [home.templeOpen && carried.temple, counted && carried.counted, carried.says];
  return { says: lines.filter(Boolean).join(' '), does: { ...does, food } };
}
