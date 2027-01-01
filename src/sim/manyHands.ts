// Twice the hands at a great work, and half the time. The second crew is made of people who have nothing else to do: it comes
// after everybody else in the staff plan, so a new shop, a harvest or a garden takes them back without a question.
import { MODES } from '../data/modes';
import { SHARES_WORK } from '../data/works';
import { MONTH } from '../data/year';
import { cartsOut } from './carts';
import { onTheWay, stockOf } from './goods';
import { greatHands, sendGreatHands } from './greatWorks';
import { doorsOf } from './ground';
import { countWorkers, filledJobs, paidHands } from './staff';
import type { Town } from './town';
import type { Bld, Good, Kind, State } from './types';
import { hasBuilders, lackingGoods, runningStage, stagesOf } from './works';

/** The works that take a second crew: not the old conduit, where a small town learns how a stage goes. */
/** A scenario was weighed with one crew, so it has only one. */
const mayShare = (t: Town) => t.rules.manyHands && !!t.state.freePlay && !t.state.freePlay.scenario;
const sharing = (t: Town) => (mayShare(t) ? t.listOf('works for two crews', SHARES_WORK) : []);
/** Hands of the first crew and of the second one are the same number. */
const handsOf = (b: Bld) => runningStage(b)?.hands ?? 0;
/** People of all second crews, and those who help at a great work. They are paid as everybody, and they are free for any other work. */
export const secondHands = (t: Town) =>
  sharing(t).reduce((sum, b) => sum + (b.work!.second ? handsOf(b) : 0), greatHands(t));

/** A crew is at work here, so a second one has something to do. */
const isAtWork = (t: Town, b: Bld) =>
  !!runningStage(b) && !b.paused && !lackingGoods(b).length && hasBuilders(b) && doorsOf(t, b).length > 0;
/** Sends the second crews, or calls them home. Everybody else has his people before this. */
export function sendSecondCrews(t: Town) {
  if (!mayShare(t)) return;
  let free = countWorkers(t) - filledJobs(t);
  for (const b of sharing(t)) {
    const work = b.work!;
    delete work.second;
    if (!work.double || !isAtWork(t, b) || free < handsOf(b)) continue;
    work.second = true;
    free -= handsOf(b);
  }
  sendGreatHands(t, free);
  t.state.freePlay!.pay.hands = paidHands(t) + secondHands(t);
}

/** The player asks for twice the hands here, or sends them home. It holds for all stages of this work. */
export function setDouble(t: Town, b: Bld, on: boolean) {
  const work = b.work!;
  const isOpen = mayShare(t) && SHARES_WORK.includes(b.kind) && work.done < stagesOf(t, b).length;
  if (on && isOpen) work.double = true;
  else delete work.double;
}

/** May the player ask for a second crew here now? "short" are the hands that are missing for it. */
export function secondCrewAt(t: Town, b: Bld): { hands: number; short: number } | undefined {
  const stage = runningStage(b);
  if (!mayShare(t) || !stage || !SHARES_WORK.includes(b.kind)) return undefined;
  const { second } = b.work!;
  // The first crew of a stage that still waits for goods has not come yet.
  const first = hasBuilders(b) ? 0 : stage.hands;
  const free = countWorkers(t) - filledJobs(t) - secondHands(t) + (second ? stage.hands : 0) - first;
  return { hands: stage.hands, short: Math.max(0, stage.hands - free) };
}

/** A save may come from a version that knew one crew, or from one that never cleared away what this one writes. What does not fit
 * any more is dropped, because no town may stay shut for it. */
export function dropStaleCrews(state: State): State {
  const rules = MODES[state?.mode];
  for (const b of state?.blds ?? []) {
    const { work } = b;
    if (!rules || !work || (work.double ?? work.second ?? work.came) === undefined) continue;
    const stages = stagesOf({ rules }, b);
    const goods = (work.running && stages[work.done]?.goods) || {};
    const isOpen = rules.manyHands && !!state.freePlay && !state.freePlay.scenario;
    const isAsked = work.double === true && isOpen && SHARES_WORK.includes(b.kind);
    if (!isAsked || work.done >= stages.length) delete work.double;
    const isReady =
      work.running && (Object.keys(goods) as Good[]).every((good) => work.got?.[good] === goods[good]);
    if (work.second !== true || !work.double || !isReady || b.paused) delete work.second;
    const now = Math.floor(state.tick / MONTH);
    const came = Object.entries(work.came ?? {}).filter(
      ([good, month]) => good in goods && Number.isInteger(month) && month >= 0 && month <= now,
    );
    if (came.length) work.came = Object.fromEntries(came);
    else delete work.came;
  }
  return state;
}

// ---------- the goods that are late ----------
/** Only what the rules know for sure. Whoever waits is helped by one true word, and sent the wrong way by a false one. */
export interface Late {
  good: Good;
  /** Units on its carts. */
  coming: number;
  /** An empty cart is on its way to this place. */
  goesTo?: Kind;
  /** Nothing of it lies anywhere in the town, or is on its way. */
  isNowhere?: true;
  /** The month since the start in which the last cart brought some. */
  came?: number;
}
export function lateGoods(t: Town, b: Bld): Late[] {
  if (!runningStage(b)) return [];
  return lackingGoods(b).map(([good]): Late => {
    const carts = cartsOut(t, b, good);
    const loaded = carts.filter((cart) => cart.place === undefined && cart.units);
    const empty = carts.find((cart) => cart.place !== undefined);
    const goesTo = t.bld(empty?.place)?.kind;
    const came = b.work!.came?.[good];
    return {
      good,
      coming: loaded.reduce((sum, cart) => sum + cart.units!, 0),
      ...(goesTo && { goesTo }),
      ...(!stockOf(t, good) && !onTheWay(t, good) && { isNowhere: true as const }),
      ...(came !== undefined && { came }),
    };
  });
}
