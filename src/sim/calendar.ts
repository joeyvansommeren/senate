// Ticks to dates.

import { EPISODES } from '../data/episodes';
import { FREE_PLAY_START } from '../data/modes';
import { scenarioOf } from '../data/scenarios';
import { MONTH } from '../data/year';
import type { Town } from './town';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export interface Today {
  /** 1 to 12. */
  month: number;
  /** The year that a player reads. In a saga years can pass between two episodes, and the rules know nothing of that. */
  shown: number;
  /** Negative = before our era. 1 BCE is -1 and 1 CE is 0, so that the rules can count on. yearName() says it in words. */
  year: number;
  season: Season;
  /** How much of the month has passed, 0 to 1. */
  part: number;
}
export const seasonOf = (month: number): Season =>
  month < 3 || month === 12 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn';

const TEST_START = { month: 1, year: 0, dry: false };
/** How this town, or its present episode, began. */
export function startOf({ isTest, state: { story, freePlay } }: Town) {
  if (story) return EPISODES[story.episode].start;
  if (freePlay?.scenario) return scenarioOf(freePlay.scenario.id).start;
  return isTest ? TEST_START : FREE_PLAY_START;
}

/** The month and the year of a month since the start of this town: an order, a promise, a feast of long ago. */
export function dateAt(t: Town, since: number): { month: number; year: number } {
  const start = startOf(t);
  const months = start.month - 1 + since - (t.state.story?.began ?? 0);
  return {
    month: (((months % 12) + 12) % 12) + 1,
    year: start.year + Math.floor(months / 12) + yearsAdded(t, since),
  };
}
/** The list is as short as the saga, and most towns have none. */
function yearsAdded(t: Town, since: number): number {
  let add = 0;
  for (const one of t.state.freePlay?.years ?? []) if (one.from <= since) add = one.add;
  return add;
}
/** The same for a year that the rules wrote down, such as one of the annals. Its December gives it the name. */
export const shownYear = (t: Town, year: number) => {
  const { month, year: first } = startOf(t);
  return year + yearsAdded(t, (year - first) * 12 + 12 - month);
};

export function today(t: Town): Today {
  const { story, tick } = t.state;
  const start = startOf(t);
  const months = start.month - 1 + t.month() - (story?.began ?? 0);
  const month = (months % 12) + 1;
  return {
    month,
    year: start.year + Math.floor(months / 12),
    shown: start.year + Math.floor(months / 12) + yearsAdded(t, t.month()),
    season: seasonOf(month),
    part: (tick % MONTH) / MONTH,
  };
}
