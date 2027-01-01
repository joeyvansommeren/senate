// The basilica with its square, which the art and the saves call "forum". Who builds for the town offers his price there, so a part of what the town pays comes back at the end of the year. In the
// book of coins that is one line, and no price of a building ever changes: so nothing can be undone at another price than it was built for.

import { FORUM } from '../data/greatWorks';
import { FORUM_NEWS } from '../data/text/greatWorks';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { homesWithin } from './errands';
import { tileAt } from './ground';
import { payDay } from './payments';
import { sendGuests } from './people';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

const forumOf = (t: Town): Bld | undefined => t.listOf('forum', ['forum'])[0];
export const shareOfForum = (b: Bld) => FORUM.share[b.work!.done];
type Line = 'building' | 'works';
const LINES: Line[] = ['building', 'works'];
/** What a line of the book says since the books of the last year closed, as coins that were paid. They close in January, when the taxes
 * of December are in: so whatever is bought until that moment counts once, and in one year only. */
function paidIn(t: Town, line: Line): number {
  const isLate = t.state.tick % MONTH >= SCHEDULE.taxes;
  const months = today(t).month - 1 + Number(isLate) || MONTHS;
  return -(t.state.coins?.[line] ?? []).slice(-months).reduce((sum, coins) => sum + coins, 0);
}
const MONTHS = 12;
/** Coins that would come back if the books closed now: all that was paid since they closed, less what Undo or a sale brought in again.
 * What Undo brought back from the year before has been settled already. */
export const bidsSaved = (t: Town, b: Bld) => Math.max(0, Math.round(bidsPaid(t) * shareOfForum(b)));
const bidsPaid = (t: Town) =>
  LINES.reduce((sum, line) => sum + paidIn(t, line), 0) + (t.state.freePlay?.bids?.back ?? 0);
/** The books of the year close. The town has its part of what it paid, and the book keeps how much that was, for Undo. */
export function closeBids(t: Town) {
  const free = t.state.freePlay;
  if (!free || today(t).month !== 1) return;
  const b = forumOf(t);
  const paid = b ? bidsPaid(t) : 0;
  const coins = b && payDay(t, b);
  delete free.bids;
  if (!b || !coins) return;
  free.bids = {
    tick: t.state.tick,
    paid,
    share: shareOfForum(b),
    back: 0,
  };
  const line = FORUM_NEWS[(((t.month() / 12) | 0) + b.id) % FORUM_NEWS.length](coins);
  addNotice(t, free, 'news', `forum-${today(t).year}`, line, tileAt(t, b.x + 1, b.y + 1));
}
/** Undo brings coins back, and some of them were paid before the books closed: then the town had a part of those in January, and gives it
 * back. "boughtAt" is the tick of the purchase. Where nobody knows it, what this year has paid on that line goes first. Call it before the
 * coins are noted. */
export function returnBids(t: Town, line: Line, coins: number, boughtAt?: number) {
  const bids = t.state.freePlay?.bids;
  const { part, owed } = bidsOwed(t, line, coins, boughtAt);
  if (!bids || !part) return;
  bids.paid -= part;
  bids.back += part;
  t.state.money -= owed;
  note(t, 'rewards', -owed);
}
/** What it would take: the part of these coins that the closed books know, and the coins for it. "before" is such a part that goes back
 * first. */
export function bidsOwed(t: Town, line: Line, coins: number, boughtAt?: number, before = 0) {
  const bids = t.state.freePlay?.bids;
  if (!bids || coins <= 0) return { part: 0, owed: 0 };
  const old =
    boughtAt === undefined
      ? Math.max(0, coins - Math.max(0, paidIn(t, line)))
      : boughtAt < bids.tick && boughtAt >= bids.tick - MONTHS * MONTH
        ? coins
        : 0;
  const paid = bids.paid - before;
  const part = Math.min(paid, old);
  const due = (of: number) => Math.round(of * bids.share);
  return { part, owed: due(paid) - due(paid - part) };
}
export function stepForum(t: Town, tickOfMonth: number) {
  const b = forumOf(t);
  if (!b?.work?.done) return;
  if (tickOfMonth === FORUM.morning) {
    const homes = [...homesWithin(t, b, FORUM.walk).keys()].filter(
      ({ live, kind }) => live && kind === 'plot',
    );
    const each = Math.max(1, Math.ceil(homes.length / FORUM.guests));
    sendGuests(
      t,
      b,
      homes.filter((_, i) => i % each === t.month() % each),
    );
  }
}
