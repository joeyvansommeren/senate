// Two players of a saga. The careful one reads the guide and the letters, and fills the boat when somebody asks for goods. The idle one
// reads the letters, because the clock waits for him, and does nothing else. Both use only what a player has on the screen.

import { MONTH } from '../../src/data/year';
import { asideNow, asideRows, setAside } from '../../src/sim/aside';
import { FOODS } from '../../src/sim/meals';
import { beginSaga, goOn, nextEpisode } from '../../src/sim/saga';
import {
  bookOf,
  goalsToday,
  letterNow,
  playOf,
  scenarioGoals,
  scenarioReport,
  whyNotAnswer,
} from '../../src/sim/scenario';
import type { Town } from '../../src/sim/town';
import type { Good } from '../../src/sim/types';
import { type FreeLog, followGuide } from './free';
import { varied } from './starts';

export interface SagaPlay {
  name: string;
  isWon: boolean;
  goals: string;
  town: Town;
}
/** So many months after its date an episode is over for everybody. */
const LATEST = 14;

/** What the goal still lacks, one load of each good after the other: "2 of 3 food, 1 of 4 wood". */
export function fillBoat(t: Town) {
  const book = bookOf(t)!;
  const goal = goalsToday(t).find(({ measure }) => measure.startsWith('aside:'));
  for (const { measure, of } of goal ? (goal.parts ?? [goal]) : []) {
    const what = measure.slice('aside:'.length) as Good | 'food' | 'all';
    const fits = (good: Good) => what === good || what === 'all' || (what === 'food' && FOODS.includes(good));
    for (let lacks = of - asideNow(book, what); lacks > 0; lacks--)
      if (!asideRows(t).some(({ good, free }) => free > 0 && fits(good) && !setAside(t, good))) break;
  }
}
/** Lives until this episode is over. */
export function playEpisode(t: Town, plan: 'careful' | 'idle', answer?: string, each?: (t: Town) => void) {
  const log: FreeLog = { tasks: [], built: [] };
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const end = t.state.tick + (playOf(t)!.def.months + LATEST) * MONTH;
  while (!scenarioReport(t) && !t.state.freePlay!.ruined && t.state.tick < end) {
    const letter = letterNow(t);
    if (letter) {
      each?.(t);
      const free = letter.choices.filter((choice) => !whyNotAnswer(t, choice));
      t.answerLetter((free.find(({ id }) => `${letter.id}/${id}` === answer) ?? free[0])?.id);
      continue;
    }
    if (plan === 'careful') {
      followGuide(t, 0, log);
      if (t.state.tick % 100 === 50) fillBoat(t);
    }
    t.step();
    each?.(t);
  }
  return log;
}
export function playSaga(id: string, plan: 'careful' | 'idle', start = 0, answer?: string): SagaPlay[] {
  const plays: SagaPlay[] = [];
  let town: Town | undefined = varied(beginSaga(id), start);
  while (town) {
    playEpisode(town, plan, answer);
    const report = scenarioReport(town);
    plays.push({
      name: playOf(town)!.def.name,
      isWon: !!report?.isWon,
      goals: scenarioGoals(town)
        .map(({ text, now, of }) => `${text} ${now} of ${of}`)
        .join('. '),
      town,
    });
    if (!report?.isWon || !nextEpisode(town)) return plays;
    town = goOn(town);
  }
  return plays;
}
