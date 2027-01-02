// The sign writer. Free play has its own file, freePlay.ts, and this file asks it when there is no story.
// The episode: cards, guide, goals, deeds, notices and the end. This file joins the parts in the folder "story".
// The words are in src/data/text/story.ts and notices.ts, the numbers and dates in src/data/episodes.
import { EPISODES } from '../data/episodes';
import { HARVEST_MONTH } from '../data/episodes/two';
import { LOAD, ROOM } from '../data/goods';
import { STORY_EVERY } from '../data/story';
import { DEBT_TAKEN, PAY_DEBT } from '../data/text/story';
import { MONTH } from '../data/year';
import { note } from './coins';
import { fireNoticeTrue, firePrices } from './fire';
import { freeCards, freeGuide, freeNoticeNow, isFreeNoticeTrue, stepFreePlay } from './freePlay';
import { onTheWay, stockOf } from './goods';
import { countScenarioNow, scenarioGoals } from './scenario';
import { foundNow, steady } from './steady';
import { giveDeed, giveDeeds } from './story/deeds';
import { canCount, checkRuin, endEpisode } from './story/end';
import { isCountDay, isStillTrue as isTrueNow, missedCount, runEvents, wordsNow } from './story/events';
import { factsOf, kindsOf } from './story/facts';
import { goalsOf, mainGoalsDone, updateGoals } from './story/goals';
import { stepHints } from './story/hints';
import { finishPaving, stepPaving } from './story/paving';
import { guideOf, markSteps, stepKey } from './story/steps';
import { freePlayTools, openAll, openTools, startTools, TEST_TOOLS, toolsOf } from './story/tools';
import { addNotice, paintNext } from './story/wall';
import type { Town } from './town';
import type { Goal, GuideStep, Notice, Story, ToolName } from './types';

export { type EpisodeReport, report, ruin } from './story/end';
export { takePaving } from './story/paving';
export { noticeText, wall } from './story/wall';

export function newStory(episode: number, began: number): Story {
  const { debt, order } = EPISODES[episode];
  return {
    episode,
    card: 0,
    step: '',
    seen: [],
    deeds: [],
    goals: {},
    delivered: 0,
    debt: debt ? { coins: debt.coins, due: began + debt.months } : null,
    order: order ? { units: order.loads * LOAD, sent: 0, due: began + order.months } : null,
    cracked: false,
    began,
    ended: false,
    ruined: false,
    result: null,
    allTools: false,
    tools: startTools(episode),
    toolTick: began * MONTH,
    queue: [],
    wall: [],
    hints: 0,
    progress: { best: 0, tick: began * MONTH },
  };
}

// ---------- what the panels ask ----------
const facts = (t: Town) => (t.state.story ? factsOf(t, t.state.story) : null);

export function goals(t: Town): Goal[] {
  const f = facts(t);
  return f ? goalsOf(f) : scenarioGoals(t);
}
/** The one thing to do now. It looks at the town itself, so it is also right while the clock stands still. */
export function guide(t: Town): GuideStep | null {
  const f = facts(t);
  return f ? guideOf(f) : steady(t, freeGuide(t));
}
/** The same for the panels, which ask several times in one tick. */
export function guideNow(t: Town): GuideStep | null {
  const f = facts(t);
  return f ? guideOf(f) : steady(t, foundNow(t, freeGuide));
}
/** The tools that the story has opened. A new one is always the last in the list. */
export function tools(t: Town): ToolName[] {
  const f = facts(t);
  return f ? toolsOf(f) : t.isTest ? TEST_TOOLS : freePlayTools(t);
}
/** False for a line about food, money or a stage that waited so long that the town has changed. */
export function isStillTrue(t: Town, notice: Notice) {
  const f = facts(t);
  return f ? isTrueNow(f, notice) : isFreeNoticeTrue(t, notice);
}
/** What a notice says at this moment: a number in it may have changed since it was painted. */
export function noticeNow(t: Town, notice: Notice): string {
  // The prices of this day: a watchman may walk here now, and the family may have grown.
  if (notice.key === 'fire-smell') {
    const roof = t.bld(t.state.freePlay?.fire?.id);
    if (roof && fireNoticeTrue(t, notice)) {
      const { watch, repair } = firePrices(t, roof);
      return [notice.text, watch, repair].filter(Boolean).join(' ');
    }
  }
  const f = facts(t);
  return f ? wordsNow(f, notice) : freeNoticeNow(t, notice);
}
/** 1 = cold kiln, 2 = working yard, 3 = tidy shop, 4 = painted house. */
export function familyStage(t: Town): 1 | 2 | 3 | 4 {
  const { story } = t.state;
  if (!story) return 1;
  if (story.deeds.includes('temple')) return 4;
  const { house } = EPISODES[story.episode];
  if (house === 3 || story.ended) return 3;
  return story.deeds.includes('sale') ? 2 : house;
}
const cardsOf = (t: Town) => (t.state.story ? EPISODES[t.state.story.episode].cards : freeCards(t));
/** The opening card that is open now. */
export function openingCard(t: Town): { text: string; number: number; of: number } | null {
  const { card } = t.state.story ?? t.state.freePlay ?? { card: -1 };
  if (card < 0) return null;
  const cards = cardsOf(t);
  return { text: cards[card], number: card + 1, of: cards.length };
}

// ---------- time ----------
/** One look at the town. Everything that happened is in "seen", so the speed and a save make no difference. */
export function stepStory(t: Town, tickOfMonth: number) {
  const { story } = t.state;
  if (!story) stepFreePlay(t, tickOfMonth);
  else stepPaving(t, story, tickOfMonth);
  if (!story || (tickOfMonth !== 1 && tickOfMonth % STORY_EVERY)) return;
  if (story.ruined) return;
  const f = factsOf(t, story);
  if (checkRuin(f, story)) return;
  markSteps(f);
  openTools(f);
  updateGoals(f);
  giveDeeds(f);
  runEvents(f);
  // Most end as soon as the goals are met, and some only on the day of the count.
  const { counts } = EPISODES[story.episode];
  const isOver = counts ? isCountDay(f) : !story.ended;
  if (isOver && mainGoalsDone(f)) endEpisode(f);
  else if (isOver && counts) missedCount(f);
  stepHints(f);
  paintNext(t, story);
}

// ---------- commands ----------
/** The merchant left through the gate with this much pottery. */
export function onSale(t: Town, units: number) {
  const { story } = t.state;
  if (!story) return;
  story.delivered += units;
  if (story.order && t.month() < story.order.due) story.order.sent += units;
}
export function nextCard(t: Town) {
  const book = t.state.story ?? t.state.freePlay;
  if (!book || book.card < 0) return;
  book.card = book.card + 1 < cardsOf(t).length ? book.card + 1 : -1;
}
/** Pays the old master. Gives the reason if that is not possible. */
export function payDebt(t: Town): string {
  const { story } = t.state;
  if (!story?.debt) return PAY_DEBT.none;
  if (t.state.money < story.debt.coins) return PAY_DEBT.short(Math.max(0, t.state.money));
  t.state.money -= story.debt.coins;
  note(t, 'debt', -story.debt.coins);
  story.debt = null;
  giveDeed(t, story, 'debt');
  updateGoals(factsOf(t, story));
  // At once, also while the clock stands still.
  paintNext(t, story);
  return '';
}
/** The sign writer counts before December, because everything is there. False if it is not. */
export function countNow(t: Town): boolean {
  const f = facts(t);
  if (!f) return countScenarioNow(t);
  if (!canCount(f)) return false;
  updateGoals(f);
  endEpisode(f);
  return true;
}
/** The ledger shows the forecast. The guide waits for this in June. */
export function sawForecast(t: Town) {
  const f = facts(t);
  if (f?.month === HARVEST_MONTH && !f.story.seen.includes('forecast')) f.story.seen.push('forecast');
}
/** For players who know the game: every tool of the episode, now. */
export function openAllTools(t: Town, on = true) {
  if (t.state.story) openAll(t.state.story, on);
}

/** Goes on to the next episode in the same town. */
export function startEpisode(t: Town, episode: number) {
  const { state } = t;
  const before = state.story;
  // An episode begins on the first day of a month.
  state.tick = Math.ceil(state.tick / MONTH) * MONTH;
  const story = newStory(episode, t.month());
  state.story = story;
  const { start, after, done } = EPISODES[episode];
  state.policy = { ...start.policy };
  // The merchant takes his old offer back: prices and needs are new.
  for (const w of state.walkers)
    if (w.job === 'merchant' && w.carry === 'grain') Object.assign(w, { carry: 'pottery', units: 0 });
  if (!after || !before) return;

  finishPaving(t, before);
  story.deeds = before.deeds;
  story.cracked = before.cracked;
  story.wall = before.wall;
  story.allTools = before.allTools;
  story.seen = done.map(stepKey);
  // Three years passed: the town is never too poor to go on, but an open debt is taken from the coins.
  const { coins, grainLoads } = start;
  state.money = Math.max(coins, state.money);
  // What happened to the money before that is no news any more.
  delete state.coins;
  if (before.debt) {
    state.money -= before.debt.coins;
    addNotice(t, story, 'important', 'debtTaken', DEBT_TAKEN);
  }
  const house = kindsOf(t, 'family')[0];
  const ours = (['grain', 'bread'] as const).reduce(
    (sum, good) => sum + stockOf(t, good) + onTheWay(t, good),
    0,
  );
  const short = grainLoads * LOAD - ours;
  if (house && short > 0)
    house.stock.grain = Math.min(ROOM.family?.grain ?? 0, (house.stock.grain ?? 0) + short);
}
