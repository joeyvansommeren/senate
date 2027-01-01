// The end of an episode: the plate, the report, and the closed kiln.
import { BUILDINGS } from '../../data/buildings';
import { EPISODES } from '../../data/episodes';
import { RUIN, STREET_COST } from '../../data/rules';
import { FREE_RUIN_WORDS } from '../../data/text/freePlay';
import { EMPTY_TOWN, END_NUMBERS, RUIN_WORDS } from '../../data/text/story';
import { missingStreet } from '../ground';
import { staysOpen } from '../levelRules';
import { scenarioReport } from '../scenario';
import type { Town } from '../town';
import type { Goal } from '../types';
import { familyImproves } from './deeds';
import { type Facts, factsOf, kindsOf, type Scene } from './facts';
import { goalsOf } from './goals';

export interface EpisodeReport {
  episode: number;
  title: string;
  say: string;
  /** What this player did. */
  you: string;
  thanks: { who: string; line: string };
  /** What comes next. */
  next: string;
  /** The first lamp on the plate is for the main goals, the others for the small ones. */
  lamps: { id: string; text: string; lit: boolean }[];
  /** Ids of the deeds, in the order in which they were done. */
  deeds: string[];
  /** To compare with the best town of this player. */
  numbers: { id: string; name: string; value: number; lessIsBetter: boolean }[];
}

export function endEpisode(f: Facts) {
  const { story, t } = f;
  story.ended = true;
  story.result = {
    months: f.monthsIn,
    people: f.people,
    coins: Math.floor(f.money),
    food: Math.floor(f.food * 10) / 10,
  };
  if (EPISODES[story.episode].improvesHouse) familyImproves(t);
  t.news.push({ what: 'end', id: 0, key: `episode-${story.episode}` });
}

/** Everything that he counts in December is there already. */
export const canCount = (f: Facts) =>
  !!EPISODES[f.story.episode].counts &&
  !f.story.ended &&
  !f.story.ruined &&
  goalsOf(f).every(({ main, now, of }) => !main || now >= of);

function deedOfPlayer(f: Facts, goals: Goal[]) {
  const isDone = (id: string) => goals.some((goal) => goal.id === id && goal.state === 'done');
  const { you } = EPISODES[f.story.episode].words.end;
  return you.find(({ done }) => done.every(isDone))?.say ?? '';
}

/** Null while the episode goes on. */
export function report(t: Town): EpisodeReport | null {
  const { story } = t.state;
  if (!story?.ended || !story.result) return null;
  const { result, episode } = story;
  const f = factsOf(t, story);
  const goals = goalsOf(f);
  const def = EPISODES[episode];
  const { title, say, thanks, next } = def.words.end;
  // The plate has room for the goals of the episode, not for a small order.
  const small = def.goals.flatMap(
    ({ id, main, asked }) => goals.find((goal) => goal.id === id && !main && !asked) ?? [],
  );
  return {
    episode,
    title,
    say,
    you: deedOfPlayer(f, goals),
    thanks,
    next,
    lamps: [
      { id: 'main', text: title, lit: true },
      ...small.map(({ id, text, state }) => ({ id, text, lit: state === 'done' })),
    ],
    deeds: [...story.deeds],
    numbers: def.numbers.map(({ id, less = false }) => ({
      id,
      name: END_NUMBERS[id],
      value: result[id],
      lessIsBetter: less,
    })),
  };
}

/** Nobody lives here, nobody can come, and there is no money for a plot or for the street to one. Waiting would change
 * nothing. */
function isAbandoned({ t, homes, money }: Scene) {
  const left = money - t.creditLimit;
  if (homes.length || left >= BUILDINGS.plot.cost) return false;
  const tiles = Math.max(0, Math.floor(left / STREET_COST));
  return kindsOf(t, 'plot').every((plot) => missingStreet(t, plot) > tiles);
}

/** Too deep in debt, or empty and without credit: true if the clock must stop now. */
export function checkRuin(f: Scene, book: { ruined: boolean }) {
  // In the winter between two episodes the player is not here, and somebody else looks after the chest.
  if (f.t.state.freePlay?.saga?.between) return false;
  const isEmpty = isAbandoned(f);
  if ((f.money >= RUIN && !isEmpty) || staysOpen(f.t, isEmpty)) return false;
  book.ruined = true;
  f.t.news.push({ what: 'end', id: 0, key: 'ruin' });
  return true;
}
/** The words when the kiln is closed, else null. The panels keep the save of 1 January. */
export function ruin(t: Town) {
  const { story, freePlay } = t.state;
  const over = scenarioReport(t);
  if (over && !over.isWon) return { ...FREE_RUIN_WORDS, title: over.title, say: over.say };
  if (!(story ?? freePlay)?.ruined) return null;
  const words = story ? RUIN_WORDS : FREE_RUIN_WORDS;
  return t.state.money < RUIN ? words : { ...words, say: EMPTY_TOWN };
}
