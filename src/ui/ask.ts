// Every question that the panels ask about the story and the goods goes through here.
// A script (see tools/shot.ts) may put other answers in, to look at a panel without playing for an hour.
import { DEEDS } from '../data/deeds';
import { episodeOf } from '../data/episodes';
import { FREE_DEEDS } from '../data/freePlay';
import {
  DEED_LINES,
  DEED_NAMES,
  dateName,
  FREE_DEED_LINES,
  HOME_WAITS_FOOD,
  MONTH_NAMES,
} from '../data/text';
import { lastForecast } from '../sim/farms';
import { flow, foodMonths, stockOf, waiting } from '../sim/goods';
import { waitsForFood } from '../sim/homes';
import { isUnneeded } from '../sim/staff';
import { goals, guide, isStillTrue, noticeNow, openingCard, report, ruin, tools, wall } from '../sim/story';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

/** The name of an episode, and the month in which it begins. */
export function episodeWords(episode: number) {
  const { name, start } = episodeOf(episode);
  const { month, year } = start;
  return { name, when: dateName(MONTH_NAMES[month - 1], year) };
}

/** The deeds of this mode, and which of them are done. */
function deedsOf(t: Town): { name: string; isDone: boolean }[] {
  const { story, freePlay } = t.state;
  if (freePlay?.scenario) return [];
  const lines: Record<string, { name: string }> = story ? DEED_LINES : FREE_DEED_LINES;
  const done = (story ?? freePlay)?.deeds ?? [];
  const all = story ? DEEDS : FREE_DEEDS.filter((id) => id !== 'handsome' || t.rules.handsome);
  return all.map((id) => ({ name: lines[id].name, isDone: done.includes(id) }));
}

export const ask = {
  deedsOf,
  goals,
  guide,
  tools,
  openingCard,
  wall,
  report,
  ruin,
  deedName: (id: string) => (DEED_NAMES as Record<string, string>)[id] ?? id,
  /** The last one that ui/forecast.ts worked out. */
  forecast: lastForecast,
  flow,
  foodMonths,
  stockOf,
  /** What it waits for. What nobody needs waits for nothing: neither for hands nor for a round. */
  waiting: (t: Town, b: Bld) => (isUnneeded(t, b.kind) ? '' : waiting(t, b)),
  /** False if a line about food or money waited so long that the town has changed. */
  isStillTrue,
  /** The words of a notice, with the numbers of this moment. */
  noticeNow,
  /** In words: this home could build one more floor, but the food would not last. Empty if that is not so. */
  waitsForFood: (t: Town, home: Bld) => (waitsForFood(t, home) ? HOME_WAITS_FOOD : ''),
};
