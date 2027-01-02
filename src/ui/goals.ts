// The goals on the panel of the sign writer. They fold to one line: the goal that comes first. The whole list opens
// with a click, and for a moment by itself when an episode begins or when a goal is reached, missed or new.

import { EPISODES } from '../data/episodes';
import { GUIDE_WORDS, MONTH_NAMES, RANK_CARDS, RANK_PAGE, SHORT_GOALS, WALL } from '../data/text';
import { AIM_PAGE } from '../data/text/aims';
import { SAGA_WORDS } from '../data/text/sagas';
import { GOAL_DETAILS } from '../data/text/story';
import { BARGE_MONTHS } from '../data/trade';
import { aimGoals, aimNow, aimWords } from '../sim/aim';
import { today } from '../sim/calendar';
import { favourAsked, favourIsWaiting } from '../sim/favours';
import { foldGrowth, growthFolded } from '../sim/guideFold';
import { countPeople } from '../sim/homes';
import { nextRank } from '../sim/rank';
import { openSteps } from '../sim/rankActs';
import { beganIn, bookOf, countDay, playOf } from '../sim/scenario';
import { orderOfYear } from '../sim/townOrder';
import type { Goal } from '../sim/types';
import { ask } from './ask';
import { nearestGoal } from './conclusions';
import { $, asText, html, onAction } from './dom';
import { commands, game } from './game';
import { mark, svg } from './icons';

/** Milliseconds that the list stays open by itself: at the start of an episode, and after a change. */
const FIRST_LOOK = 25000;
const CHANGE_LOOK = 9000;

/** The player opened it. */
let isOpen = false;
let reading = '';
/** Milliseconds that it stays open by itself. */
let look = 0;
/** The goals and their states, to see a change. */
let known = '';
let lastTime = 0;
let isHeld = false;

/** Another town opens. */
export function beginGoals() {
  $('guide').classList.add('expanded');
  const { story, freePlay } = game.town.state;
  isOpen = false;
  reading = '';
  const isNew = story
    ? game.town.month() === story.began
    : !!(freePlay?.scenario ?? freePlay?.saga) && game.town.month() === beganIn(game.town);
  look = isNew ? FIRST_LOOK : 0;
  known = '';
}

/** Once in each refresh. Time stands still while a screen covers the list, or while the pointer is on it. */
export function ageGoals(time: number, isCovered: boolean) {
  const passed = Math.min(1000, time - lastTime);
  lastTime = time;
  if (look > 0 && !isCovered && !isHeld) look = Math.max(0, look - passed);
}

/** Folds the list, if nobody opened it but the list itself. True if that changed something. */
export function closeList() {
  const wasOpen = look > 0 && !isOpen;
  if (wasOpen) look = 0;
  return wasOpen;
}

/** Months until the date of a goal. Undefined if it has none. */
export function dueOf({ id, main }: Goal): number | undefined {
  const { town } = game;
  const { story } = town.state;
  const book = bookOf(town);
  if (book) return main ? book.ends - (town.month() - beganIn(town)) : undefined;
  if (!story) return undefined;
  const { goals, counts } = EPISODES[story.episode];
  const until = goals.find((goal) => goal.id === id)?.until;
  if (until) return story[until] ? story[until].due - town.month() : undefined;
  return counts && main ? (counts.month - today(town).month + 12) % 12 : undefined;
}

// ---------- the next rank ----------
/** Somebody waits for an answer. One request at a time is enough, so the rank is one line until then. */
const isAsked = () =>
  orderOfYear(game.town)?.state === 'asked' || (!!favourAsked(game.town) && !favourIsWaiting(game.town));
export const showsAct = () => !growthFolded(game.town) && !isAsked();
/** What the next rank asks, once the first steps are over. Empty at the top. */
export function rankHtml(growth: boolean): string {
  const { town } = game;
  // A story has goals of its own. The ledger still shows the rank.
  if (town.state.freePlay?.saga) return '';
  const next = town.state.freePlay?.corner && nextRank(town);
  if (!next) {
    const aim = aimHtml();
    if (aim) return aim;
    const folded = growthFolded(town);
    if (!growth && !folded) return '';
    return `<section class="goals rank"><button class="fold" data-do="fold-rank" aria-expanded="${!folded}"><span>${RANK_PAGE.growth}</span>${svg(folded ? 'down' : 'up', 16)}</button></section>`;
  }
  const { roman, plain } = RANK_CARDS[next.def.id];
  const goals = next.steps.map(
    ({ what, now, wants, isDone }): Goal => ({
      id: what,
      main: true,
      text: RANK_PAGE.steps[what],
      now: Math.min(now, wants),
      of: wants,
      state: isDone ? 'done' : 'open',
    }),
  );
  const [nearest] = openSteps(town);
  const count = nearest && GUIDE_WORDS.countOf(nearest.now, nearest.wants);
  const isFolded = !showsAct();
  return html(
    `<section class="goals rank"><button class="fold" data-do="fold-rank" aria-expanded="${!isFolded}"${isAsked() ? ' disabled' : ''}>`,
    isFolded
      ? `<span>${roman}</span><small>${nearest ? `${RANK_PAGE.steps[nearest.what]} ${count}` : ''}</small>`
      : `<h2>${RANK_PAGE.nextShort(roman)}</h2><small>${plain}</small>`,
    `${isAsked() ? '' : svg(isFolded ? 'down' : 'up', 16)}</button>`,
    !isFolded && `<ul class="marks">${goalRows(goals)}</ul>`,
    '</section>',
  );
}

/** After the last rank: the aim that the player chose. It folds like the rank. */
function aimHtml(): string {
  const { town } = game;
  const aim = aimNow(town);
  if (!aim) return '';
  const { name } = aimWords(aim.id);
  const goals = aimGoals(town);
  const isFolded = !showsAct();
  const open = goals.filter(({ state }) => state === 'open');
  const [first] = open;
  return html(
    `<section class="goals rank" data-key="aim"><button class="fold" data-do="fold-rank" aria-expanded="${!isFolded}"${isAsked() ? ' disabled' : ''}>`,
    isFolded
      ? `<span>${name}</span><small>${first ? GUIDE_WORDS.countOf(goals.length - open.length, goals.length) : ''}</small>`
      : `<h2>${name}</h2><small>${AIM_PAGE.now}</small>`,
    `${isAsked() ? '' : svg(isFolded ? 'down' : 'up', 16)}</button>`,
    !isFolded && `<ul class="marks">${goalRows(goals)}</ul>`,
    '</section>',
  );
}

export function goalsHtml(goals: Goal[]) {
  const states = goals.map(({ id, state }) => `${id}-${state}`).join();
  if (known && known !== states) look = CHANGE_LOOK;
  known = states;
  const isWide = isOpen || look > 0;
  // A ceiling is nothing to work for, so it never stands in the folded line.
  const nearest = nearestGoal(
    goals.filter((g) => !g.atMost && !g.gone).map((goal) => ({ ...goal, due: dueOf(goal) })),
  );
  const done = goals.filter(({ state }) => state === 'done').length;
  const line = isWide
    ? `<h2>${GUIDE_WORDS.goals}</h2>`
    : nearest
      ? shortLine(nearest)
      : `<h2>${GUIDE_WORDS.goals}</h2><small>${GUIDE_WORDS.countOf(done, goals.length)}</small>`;
  return html(
    `<section class="goals"><button class="fold" data-do="goals" data-nearest="${!isWide && nearest ? asText(nearest.id) : ''}" aria-expanded="${isWide}">${line}${svg(isWide ? 'up' : 'down', 16)}</button>`,
    isWide && `<ul class="marks">${goalRows(goals)}</ul>`,
    isWide && untilDay() && `<small class="count">${untilDay()}</small>`,
    isWide &&
      `<button class="link" data-do="wall" aria-keyshortcuts="d" title="${WALL.title} (D)">${WALL.title} <kbd>D</kbd></button>`,
    '</section>',
  );
}

/** The sign writer counts these on 1 December. Until then there is a number and no tick, because a tick means done. */
const COUNTED: Record<string, () => number> = {
  people: () => countPeople(game.town),
  food: () => Math.floor(ask.foodMonths(game.town)),
};
/** First the goals that end the episode, then the small ones. */
export function goalRows(goals: Goal[]) {
  const main = goals.filter((goal) => goal.main);
  const small = goals.filter((goal) => !goal.main);
  return html(
    ...main.map(goalRow),
    main.length > 0 && small.length > 0 && `<li class="also" data-key="also">${GUIDE_WORDS.also}</li>`,
    ...small.map(goalRow),
  );
}
const isCounted = ({ id }: Goal) => {
  const { story } = game.town.state;
  return !!story && !story.ended && id in COUNTED;
};
const goalRow = (goal: Goal) =>
  `<li class="${isCounted(goal) ? 'open' : goal.state}${goal.main ? ' first' : ''}${goal.gone ? ' gone' : ''}" data-key="${asText(goal.id)}">${cellsOf(goal)}</li>`;

/** The folded list. */
/** "Until 1 March 8 CE", in the episode of a saga. */
export const untilDay = () =>
  game.town.state.freePlay?.saga && bookOf(game.town)?.state === 'open'
    ? SAGA_WORDS.counted(countDay(game.town))
    : '';
export function shortLine(goal: Goal) {
  const { id, text, of } = goal;
  const now = isCounted(goal) ? COUNTED[id]() : goal.now;
  // "2 of 5" stays on one line, and so does the day behind it.
  const count = of > 1 && GUIDE_WORDS.countOf(now, of).replaceAll(' ', '\u00a0');
  const label = game.town.state.story ? (SHORT_GOALS[id] ?? text) : text;
  // A goal with a day of its own says that one, and not the day of the count.
  const last = goal.day ? SAGA_WORDS.before(goal.day) : untilDay();
  const day = count ? last.replace(/^./, (first) => first.toLowerCase()) : last;
  return `<span>${asText(label)}</span><small>${count ? (now >= of ? `<b>${count}</b>` : count) : ''}${day && `${count ? '<i>,</i> ' : ''}<i>${day}</i>`}</small>`;
}
/** One notch for each month of sailing. In winter the river is empty. */
function sailingMonths(goal: Goal) {
  if (!goal.main || goal.state !== 'open') return '';
  const { town } = game;
  const rule = playOf(town)?.def.goals.find(({ id }) => id === goal.id);
  if (rule?.measure !== 'byBoat') return '';
  const [first, last] = BARGE_MONTHS;
  const { month } = today(town);
  const x = (n: number) => 7 + (n - first) * 10;
  const notches = MONTH_NAMES.slice(first - 1, last).map((_, i) => `M${x(first + i)} 13v2`);
  const boat = month >= first && month <= last ? `M${x(month) - 6} 8h12l-3 3h-7z m5-1v-6l5 6z` : '';
  return `<small>${MONTH_NAMES[first - 1]} to ${MONTH_NAMES[last - 1]}<br><svg width="${x(last) + 7}" height="16" aria-hidden="true"><path stroke="currentColor" d="${notches.join('')}"/><path fill="currentColor" d="${boat}"/></svg></small>`;
}

/** A goal that has to last: how it stands today, and one lamp for each good month. */
function heldCells({ text, now, of, state }: Goal, today: NonNullable<Goal['held']>) {
  const lamps = Array.from({ length: of }, (_, i) => `<i${i < now ? ' class="lit"' : ''}></i>`).join('');
  return html(
    `${mark(state)}<span>${asText(text)}`,
    state === 'open' && `<small>${AIM_PAGE.today(today.now, today.of)}</small>`,
    `<span class="months" role="img" aria-label="${AIM_PAGE.goodMonths(now, of)}">${lamps}</span></span>`,
    `<small>${state === 'open' ? AIM_PAGE.goodMonths(now, of) : ''}</small>`,
  );
}

/** The mark, the words and the number. */
function cellsOf(goal: Goal) {
  const { text, now, of, state, expected, held } = goal;
  if (held) return heldCells(goal, held);
  if (isCounted(goal)) {
    const counted = COUNTED[goal.id]();
    const count = GUIDE_WORDS.countOf(counted, of);
    const later = typeof expected === 'number' ? Math.floor(expected) : undefined;
    // Bold means that it is enough, so far as anybody knows now.
    const isEnough = Math.min(counted, later ?? counted) >= of;
    return html(
      `${mark('open')}<span>${asText(text)}`,
      later !== undefined && `<small>${GUIDE_WORDS.expected(later)}</small>`,
      `</span><small>${isEnough ? `<b>${count}</b>` : count}</small>`,
    );
  }
  // A goal that is only done or not done needs no numbers.
  const count =
    goal.atMost && state === 'open'
      ? of > 0
        ? GUIDE_WORDS.most(now, of)
        : ''
      : state === 'lost'
        ? GUIDE_WORDS.lost
        : state === 'done' || of <= 1
          ? ''
          : GUIDE_WORDS.countOf(now, of);
  const { id } = goal;
  if (game.town.state.story && (id === 'wedding' || id === 'order')) {
    const open = reading === id;
    const message = ask
      .wall(game.town)
      .filter((n) => n.key.startsWith(id) && n.key !== id)
      .at(-1);
    const detail = open ? `<p>${GOAL_DETAILS[id]}${message ? ` ${asText(message.text)}` : ''}</p>` : '';
    return `${mark(state)}<div><button class="read-goal" data-do="read-goal" data-goal="${id}" aria-expanded="${open}">${asText(text)}</button>${detail}</div><small>${count}</small>`;
  }
  const notes = state === 'open' ? [goal.day && SAGA_WORDS.before(goal.day), goal.note].filter(Boolean) : [];
  const note = notes.length ? `<small class="whole">${asText(notes.join('. '))}</small>` : '';
  return `${mark(state)}<span>${asText(text)}${note}${sailingMonths(goal)}</span><small>${count}</small>`;
}

export function wireGoals() {
  const guide = $('guide');
  const isOnGoals = (e: Event) => !!(e.target as Element).closest('.goals');
  guide.addEventListener('pointerover', (e) => {
    isHeld = isOnGoals(e);
  });
  guide.addEventListener('pointerleave', () => {
    isHeld = false;
  });
}

onAction({
  'fold-rank': () => {
    foldGrowth(game.town, !growthFolded(game.town));
    commands.refresh();
  },
  'read-goal': ({ dataset }) => {
    reading = reading === dataset.goal ? '' : dataset.goal!;
    isOpen = true;
    commands.refresh();
  },
  goals: ({ dataset }) => {
    reading = dataset.nearest ?? '';
    isOpen = !(isOpen || look > 0);
    look = 0;
    commands.refresh();
  },
});
