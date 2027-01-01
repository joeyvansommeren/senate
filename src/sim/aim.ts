// An aim of one's own, after the last rank. The town never asks twice, and nothing in it changes when the player chooses or puts an
// aim away: it only counts. What each aim asks is in data/aims.ts, and how it is counted in counts.ts.
import { AIM_IDS, AIMS, type AimGoal, type AimId, HARD_AIMS, isAim } from '../data/aims';
import type { God } from '../data/gods';
import { GREAT_WORKS } from '../data/greatWorks';
import { RANKS } from '../data/rank';
import { AIM_WORDS, GOAL_WORDS } from '../data/text/aims';
import { MONTH } from '../data/year';
import { areCountsWhole, beginCounts, countNow } from './counts';
import { offersElite } from './elite';
import { godPlaces, godTemples, templeOfGod } from './gods';
import { mayStake } from './greatWorks';
import { hasVines } from './groves';
import { rankOf } from './rank';
import { hasSea } from './slip';
import { freePlayTools } from './story/tools';
import type { Town } from './town';
import type { AimBook, AimCount, Goal, GuideStep, State } from './types';

const bookOf = (t: Town) => t.state.freePlay?.aim;
type AimNow = AimBook['now'];
export const aimNow = (t: Town) => bookOf(t)?.now as (AimNow & { id: AimId }) | undefined;
/** Those that were put away, and the one of today if he puts it away now. */
const restingAims = (t: Town) => {
  const { kept = [], now } = bookOf(t) ?? {};
  return now ? [...kept, now] : kept;
};
const keptCount = (t: Town, id: AimId) => bookOf(t)?.kept?.find((one) => one.id === id);
export const aimsPast = (t: Town) => bookOf(t)?.past ?? [];

// ---------- which ones fit ----------
/** A town whose places for gods are all taken cannot call one more. */
const mayCall = (t: Town, god: God) =>
  t.rules.gods && (!!templeOfGod(t, god) || godTemples(t).length < godPlaces(t));
/** Can this land and this town do it at all? That it takes long is no reason to hide it. */
const FITS: Record<AimId, (t: Town) => boolean> = {
  // Each map has clay and a road for an inn.
  potters: (t) => t.rules.posts && mayCall(t, 'mercury'),
  quiet: (t) => t.rules.beauty && !!t.state.freePlay?.pleasant && mayCall(t, 'venus'),
  table: (t) => t.rules.meals && hasVines(t),
  harbour: (t) => t.rules.posts && t.rules.ships && hasSea(t),
  families: (t) => offersElite(t),
  work: (t) => GREAT_WORKS.some((kind) => mayStake(t, kind)),
};
/** 0 to 1: how near the town is already. Months still have to pass, so they count for nothing. */
const nearness = (t: Town, id: AimId) =>
  AIMS[id].reduce(
    (sum, { count, of }) => sum + Math.max(0, Math.min(1, countNow(t, count, t.month()) / of)),
    0,
  ) / AIMS[id].length;
const isDoneAlready = (t: Town, id: AimId) =>
  AIMS[id].every(({ count, of, months }) => !months && countNow(t, count, t.month()) >= of);

/** Has this town climbed as high as it can? A story has goals of its own. */
const isAtTop = (t: Town) =>
  !!t.state.freePlay &&
  !t.state.freePlay.scenario &&
  !t.state.freePlay.saga &&
  !t.state.freePlay.ruined &&
  rankOf(t) === RANKS.length;
const isHard = (t: Town, id: AimId) => !!HARD_AIMS[id]?.includes(t.map.key);
/** Those that the player can choose now, the nearest first, and last what is very hard on this land. */
export function aimsToChoose(t: Town): AimId[] {
  if (!isAtTop(t)) return [];
  const had = aimsPast(t).map(({ id }) => id);
  return AIM_IDS.filter((id) => !had.includes(id) && FITS[id](t) && !isDoneAlready(t, id))
    .map((id) => ({ id, near: nearness(t, id) }))
    .sort((a, b) => Number(isHard(t, a.id)) - Number(isHard(t, b.id)) || b.near - a.near)
    .map(({ id }) => id);
}
/** The one question of the sign writer. He waits until the card of the rank was read. */
export const asksForAim = (t: Town) =>
  isAtTop(t) &&
  !bookOf(t)?.asked &&
  !bookOf(t)?.now &&
  t.state.freePlay!.rankSeen === RANKS.length &&
  aimsToChoose(t).length > 0;

// ---------- commands ----------
export function chooseAim(t: Town, id: string): boolean {
  if (!isAim(id) || !aimsToChoose(t).includes(id) || aimNow(t)?.id === id) return false;
  beginCounts(t);
  const { freePlay } = t.state;
  const now = keptCount(t, id) ?? beginning(t, id);
  const kept = restingAims(t).filter((one) => one.id !== id);
  freePlay!.aim = { past: aimsPast(t), asked: true, ...(kept.length && { kept }), now };
  look(t, false);
  return true;
}
/** Not now, or no longer. It keeps what it has counted, for the day on which he wants it again. */
export function putAimAway(t: Town) {
  const { freePlay } = t.state;
  const kept = restingAims(t);
  if (freePlay) freePlay.aim = { past: aimsPast(t), asked: true, ...(kept.length && { kept }) };
}
/** The last page of the newest one was on the screen. */
export function sawAim(t: Town) {
  const last = aimsPast(t).at(-1);
  if (last) last.seen = true;
}
export const aimOwed = (t: Town) => {
  const last = aimsPast(t).at(-1);
  return last && !last.seen ? last : undefined;
};

// ---------- counting ----------
const beginning = (t: Town, id: AimId): NonNullable<AimNow> => ({ id, since: t.month(), done: [], held: {} });
const isReached = (now: NonNullable<AimNow>, { count, months }: AimGoal) =>
  months ? (now.held[count] ?? 0) >= months : now.done.includes(count);

function look(t: Town, isFirstOfMonth: boolean) {
  const now = aimNow(t);
  if (!now) return;
  const goals = AIMS[now.id];
  for (const goal of goals) {
    if (isReached(now, goal)) continue;
    if (goal.months && !isFirstOfMonth) continue;
    if (countNow(t, goal.count, now.since) < goal.of) continue;
    if (goal.months) now.held[goal.count] = (now.held[goal.count] ?? 0) + 1;
    else now.done.push(goal.count);
    if (isReached(now, goal)) t.news.push({ what: 'goal', id: 0, key: goal.count });
  }
  if (!goals.every((goal) => isReached(now, goal))) return;
  const book = bookOf(t)!;
  book.past.push({ id: now.id, month: t.month() });
  delete book.now;
}
/** As often as the sign writer looks. Months are counted at his first look in each. */
export const stepAim = (t: Town) => look(t, t.state.tick % MONTH === 1);

/** For the panels. */
export function aimGoals(t: Town): Goal[] {
  const now = aimNow(t);
  return now ? goalsOfAim(t, now.id, now) : [];
}
/** Those of any aim, as they would begin today. */
export function goalsOfAim(t: Town, id: AimId, now = keptCount(t, id) ?? beginning(t, id)): Goal[] {
  return AIMS[id].map((goal) => {
    const { count, of, months } = goal;
    const isDone = isReached(now, goal);
    const today = Math.max(0, countNow(t, count, now.since));
    return {
      id: count,
      main: true,
      text: GOAL_WORDS[count]!.text,
      now: months ? (now.held[count] ?? 0) : isDone ? of : Math.min(of, today),
      of: months ?? of,
      state: isDone ? 'done' : 'open',
      ...(months && { held: { now: today, of } }),
    };
  });
}
/** One thought and one task for the first goal at which there is something to do. A goal that only waits for its months comes last. */
export function aimGuide(t: Town): GuideStep | null {
  const now = aimNow(t);
  if (!now) return null;
  const open = AIMS[now.id].filter((one) => !isReached(now, one));
  const onlyWaits = ({ count, of, months }: AimGoal) => !!months && countNow(t, count, now.since) >= of;
  const goal = open.find((one) => !onlyWaits(one)) ?? open[0];
  if (!goal) return null;
  const { say, task, ready } = GOAL_WORDS[goal.count]!;
  const isSo = onlyWaits(goal);
  const tool = goal.tool && !isSo && freePlayTools(t).includes(goal.tool) ? goal.tool : undefined;
  return { id: `aim-${goal.count}`, say, task: isSo ? ready! : task, done: false, ...(tool && { tool }) };
}
export const aimWords = (id: string) => AIM_WORDS[id as AimId];

/** A book in a save that is broken costs itself, and never the town. */
export function settleAim(state: State) {
  const { freePlay } = state ?? {};
  if (!freePlay || typeof freePlay !== 'object') return;
  const { aim, counts } = freePlay;
  const isMonth = (n: unknown) => Number.isInteger(n) && Number(n) >= 0 && Number(n) * MONTH <= state.tick;
  const isNow = (now: AimNow) =>
    !!now &&
    isAim(now.id) &&
    isMonth(now.since) &&
    Array.isArray(now.done) &&
    now.done.every((one) => AIMS[now.id as AimId].some(({ count, months }) => count === one && !months)) &&
    !!now.held &&
    typeof now.held === 'object' &&
    Object.entries(now.held).every(
      ([one, n]) =>
        Number.isInteger(n) &&
        n >= 0 &&
        AIMS[now.id as AimId].some(({ count, months }) => count === one && n <= (months ?? 0)),
    );
  if (counts !== undefined && !areCountsWhole(counts)) freePlay.counts = { bought: {}, feasts: {} };
  if (aim === undefined) return;
  const past = Array.isArray(aim?.past) ? aim.past : [];
  const isPast = (one: AimBook['past'][number]) => isAim(one?.id) && isMonth(one.month);
  const keepsNow = !aim?.now || (isNow(aim.now) && counts !== undefined);
  const kept = Array.isArray(aim?.kept) ? aim.kept : [];
  const isKept = (one: AimCount, i: number) =>
    isNow(one) && one.id !== aim?.now?.id && kept.findIndex(({ id }) => id === one.id) === i;
  const isKeptWhole = aim?.kept === undefined || (Array.isArray(aim.kept) && kept.every(isKept));
  if (aim && Array.isArray(aim.past) && past.every(isPast) && keepsNow && isKeptWhole) return;
  const good = kept.filter((one) => isNow(one)).filter(isKept);
  freePlay.aim = {
    past: past.filter(isPast),
    asked: true,
    ...(good.length && { kept: good }),
    ...(keepsNow && aim?.now && { now: aim.now }),
  };
}
