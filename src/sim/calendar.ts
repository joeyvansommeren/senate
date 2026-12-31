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
  /** Negative = before our era. Test maps count from 1. */
  year: number;
  season: Season;
  /** How much of the month has passed, 0 to 1. */
  part: number;
}
export const seasonOf = (month: number): Season =>
  month < 3 || month === 12 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn';

const TEST_START = { month: 1, year: 1, dry: false };
/** How this town, or its present episode, began. */
export function startOf({ isTest, state: { story, freePlay } }: Town) {
  if (story) return EPISODES[story.episode].start;
  if (freePlay?.scenario) return scenarioOf(freePlay.scenario.id).start;
  return isTest ? TEST_START : FREE_PLAY_START;
}

export function today(t: Town): Today {
  const { story, tick } = t.state;
  const start = startOf(t);
  const months = start.month - 1 + t.month() - (story?.began ?? 0);
  const month = (months % 12) + 1;
  // There is no year 0: after 1 BCE comes 1 CE. The story ends long before that.
  return {
    month,
    year: start.year + Math.floor(months / 12),
    season: seasonOf(month),
    part: (tick % MONTH) / MONTH,
  };
}
