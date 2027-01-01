// What an episode of a saga keeps out of sight. The town has all its rules, and a building that stands goes on as it is: only its
// tool is not in the list, its page not in the ledger, and its voice not on the wall. Each of them asks here. A free town and a
// story hide nothing.
import { PART_TOOLS, type Part } from '../data/sagas/form';
import { scenarioOf } from '../data/scenarios';
import type { Town } from './town';

const sagaIn = (t: Town) => t.state.freePlay?.saga;
/** They wait for the player, who is not here in the winter between two episodes. */
const DANGERS: Part[] = ['flood', 'storm', 'visits', 'news', 'orders', 'council', 'favours'];
export const isHidden = (t: Town, part: Part) => {
  const saga = sagaIn(t);
  return !!saga && (saga.hidden.includes(part) || (!!saga.between && DANGERS.includes(part)));
};
/** A tool that waits for its episode, or that this episode does not have. */
export function isToolHidden(t: Town, tool: string): boolean {
  const saga = sagaIn(t);
  if (!saga) return false;
  return (
    saga.hidden.some((part) => (PART_TOOLS[part] as readonly string[]).includes(tool)) ||
    (scenarioOf(saga.book.id).episode?.closed as readonly string[] | undefined)?.includes(tool) === true
  );
}
/** Nobody else speaks in the month before and after the turn, nor beside a letter, and of all others one in six months. */
const REST = 6;
export function mayOthersAsk(t: Town): boolean {
  const saga = sagaIn(t);
  if (!saga) return true;
  const { book, began, asked } = saga;
  if (saga.between || book.letter) return false;
  if (asked !== undefined && t.month() - asked < REST) return false;
  if (book.state !== 'open') return true;
  const now = t.month() - began;
  const { moments, episode } = scenarioOf(book.id);
  const { turned } = book;
  if (turned && now - turned.month <= 1) return false;
  const turn = episode?.turn?.when;
  const isNear = (month: number | undefined) => month !== undefined && month - now >= 0 && month - now <= 1;
  if (!turned && isNear(turn?.from)) return false;
  // This month or the next one brings a letter of the story.
  return !moments.some(({ id, from, when }) => from && !(id in book.told) && isNear(when.from));
}
export function othersAsked(t: Town) {
  const saga = sagaIn(t);
  if (saga) saga.asked = t.month();
}
/** Does this partner stay at home in that month since the start of the town? */
export function staysAway(t: Town, partner: string, month = t.month()): boolean {
  const saga = sagaIn(t);
  if (saga?.book.state !== 'open') return false;
  const at = month - saga.began;
  return !!scenarioOf(saga.book.id).episode?.away.some(
    (one) => one.partner === partner && at >= one.from && at <= one.until,
  );
}
