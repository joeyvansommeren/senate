// The day of two towns in the amphitheatre: on the first of May one partner's town is the guest. Its people buy in our shops, and then it
// pays more for our goods for a year. The player says whom he invites, or nobody.

import { GAMES, GIANT_GAMES } from '../data/greatWorks';
import { GAMES_NEWS } from '../data/text/greatWorks';
import { PARTNER_NAMES } from '../data/text/rules';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { homesWithin } from './errands';
import { quartersWith } from './giants';
import { worksLike } from './greatGround';
import { isFinished } from './greatWorks';
import { doorsOf, tileAt } from './ground';
import { isAffordable, payDay, paymentsAhead } from './payments';
import { sendGuests } from './people';
import { shopSales, WHOLE_TOWN } from './shows';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, Partner } from './types';

export const bowlOf = (t: Town): Bld | undefined => worksLike(t, 'amphitheatre')[0];
const isRing = (b: Bld) => b.kind === 'colosseum';
/** Months that people without a home stay longer, because somebody sleeps below the arches. */
export function bedMonths(t: Town): number {
  const b = bowlOf(t);
  return b && isRing(b) ? quartersWith(b, 'beds') * GIANT_GAMES.beds : 0;
}
/** From its opening day on everybody comes. */
export const allCome = (b: Bld) => isRing(b) && isFinished(b);
const givesThanks = (b: Bld) => isRing(b) || b.work!.done >= GAMES.thanks.from;
/** Has it a day at all? The ring of the small one is still there while the giant begins. */
export const hasDay = (b: Bld) => isRing(b) || b.work!.done > 0;
/** Who comes next. If the player said nothing, they take turns. Undefined: nobody. */
export function guestOf(t: Town, b: Bld): Partner | undefined {
  const { next, last } = b.games ?? {};
  if (next) return next === 'nobody' ? undefined : next;
  const all = partnersOf(t.map);
  return all[last ? (all.indexOf(last.partner) + 1) % all.length : 0];
}
export function dayOf(b: Bld): { coins: number; strangers: number; stalls: number } {
  const { done } = b.work!;
  if (!isRing(b)) return { coins: GAMES.price[done], strangers: GAMES.strangers[done], stalls: 0 };
  const own = isFinished(b) ? GIANT_GAMES.all : GAMES.strangers.at(-1)! + done * GIANT_GAMES.each;
  return {
    coins: GIANT_GAMES.price,
    strangers: own + quartersWith(b, 'stairs') * GIANT_GAMES.stairs,
    stalls: quartersWith(b, 'stalls') * GIANT_GAMES.stalls + quartersWith(b, 'stairs') * GIANT_GAMES.seats,
  };
}
export function inviteGuests(t: Town, b: Bld, next: Partner | 'nobody' | undefined) {
  if (next) b.games = { ...b.games, next };
  else {
    const { next: _, ...rest } = b.games ?? {};
    if (rest.last) b.games = rest;
    else delete b.games;
  }
  t.revision++;
}
/** Does this partner thank us when he comes so many months from now? For who looks ahead the next guests have been here by then, if he
 * comes after their day and the town can pay for it. */
export function thanksFor(t: Town, partner: Partner, after = 0): boolean {
  const b = bowlOf(t);
  if (!b) return false;
  const month = t.month() + after;
  const comes = Math.max(t.state.tick, month * MONTH + PARTNER_DEFS[partner].comes);
  const next = paymentsAhead(t, after + 1).find(({ kind }) => kind === b.kind);
  if (next && next.at < comes && isAffordable(t, next.coins))
    return givesThanks(b) && (allCome(b) || guestOf(t, b) === partner);
  const { last } = b.games ?? {};
  return (
    (last?.partner === partner || !!last?.all) &&
    !!last.thanks &&
    month < Math.floor(last.tick / MONTH) + GAMES.thanks.months
  );
}
export function stepGames(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== GAMES.start || today(t).month !== GAMES.month) return;
  const b = bowlOf(t);
  if (!b || !hasDay(b)) return;
  const partner = guestOf(t, b);
  const coins = partner && doorsOf(t, b).length ? payDay(t, b) : 0;
  // He chose for one year.
  if (b.games?.next) inviteGuests(t, b, undefined);
  if (!partner || coins === 0) return;
  const say = (text: string) =>
    addNotice(t, t.state.freePlay!, 'news', `games-${today(t).year}`, text, tileAt(t, b.x + 3, b.y + 3));
  if (coins === undefined) return say(GAMES_NEWS.poor);
  const { strangers } = dayOf(b);
  const all = allCome(b);
  const sales = shopSales(t, b, strangers, isRing(b) ? WHOLE_TOWN : undefined);
  const thanks = givesThanks(b);
  b.games = {
    ...b.games,
    last: { tick: t.state.tick, partner, strangers, sales, ...(thanks && { thanks }), ...(all && { all }) },
  };
  t.revision++;
  const name = PARTNER_NAMES[partner];
  const { days, empty, everybody } = GAMES_NEWS;
  if (all && sales) say(everybody[(((t.month() / 12) | 0) + b.id) % everybody.length](sales));
  else say(sales ? days[(((t.month() / 12) | 0) + b.id) % days.length](name, sales) : empty(name));
  sendGuests(
    t,
    b,
    [...homesWithin(t, b, GAMES.walk).keys()].filter(({ live }) => live),
  );
}
/** For so long the picture shows the day. */
export const gamesNow = (t: Town, b: Pick<Bld, 'games'>) =>
  !!b.games?.last && t.state.tick - b.games.last.tick < GAMES.lasts;
