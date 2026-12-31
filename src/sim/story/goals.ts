// The goals of an episode, and when they are done or lost.
import { EPISODES } from '../../data/episodes';
import type { GoalDef } from '../../data/episodes/script';
import { FARM } from '../../data/goods';
import { GOAL_WORDS, type GoalId } from '../../data/text/story';
import { note } from '../coins';
import { lastForecast } from '../farms';
import { decimal, MEASURES } from '../measures';
import type { Goal, Story } from '../types';
import type { Facts } from './facts';

/** The goals of the episode, and the wedding once it was ordered. */
const openGoals = ({ episode, order }: Story): GoalDef<GoalId>[] =>
  EPISODES[episode].goals.filter(({ asked }) => !asked || order);

/** The date has passed. */
const isLate = ({ story, t }: Facts, until: GoalDef['until']) => {
  const what = until && story[until];
  return !!what && t.month() >= what.due;
};

/** From August on the harvest is in, and the food of December can be known. */
const isExpected = ({ story, month }: Facts) => {
  const { counts } = EPISODES[story.episode];
  return !!counts && !story.ended && month > FARM.cutIn[1] && month < counts.month;
};

const foodExpected = ({ t }: Facts) => {
  const cast = lastForecast(t)?.[t.state.policy.harvest];
  return cast ? decimal(cast.months) : null;
};

export function goalsOf(f: Facts): Goal[] {
  const { goals } = f.story;
  return openGoals(f.story).map(({ id, main, measure, of }) => ({
    id,
    main,
    text: GOAL_WORDS[id],
    now: goals[id] === 'done' && !main ? of : Math.min(of, MEASURES[measure](f)),
    of,
    ...(measure === 'foodMonths' && isExpected(f) && { expected: foodExpected(f) }),
    state: goals[id] ?? 'open',
  }));
}

/** Small goals stay done. A main goal follows the town until the episode ends. */
export function updateGoals(f: Facts) {
  const { story, t } = f;
  for (const { id, main, measure, of, reward = 0, until } of openGoals(story)) {
    const before = story.goals[id] ?? 'open';
    if (main ? story.ended : before !== 'open') continue;
    if (MEASURES[measure](f) >= of) story.goals[id] = 'done';
    else story.goals[id] = isLate(f, until) ? 'lost' : 'open';
    if (story.goals[id] !== 'done' || before === 'done') continue;
    t.state.money += reward;
    note(t, 'rewards', reward);
    // The number of people may go down and up again. That is not news twice.
    if (story.seen.includes(`goal-${id}`)) continue;
    story.seen.push(`goal-${id}`);
    t.news.push({ what: 'goal', id: 0, key: id });
  }
}
export const mainGoalsDone = ({ story }: Facts) =>
  EPISODES[story.episode].goals.every(({ id, main }) => !main || story.goals[id] === 'done');
