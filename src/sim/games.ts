// The day of two towns in the amphitheatre: on the first of May one partner's town is the guest. Its people buy in our shops, and then it
// pays more for our goods for a year. The player says whom he invites, or nobody.

import { GAMES } from '../data/greatWorks';
import { GAMES_NEWS } from '../data/text/greatWorks';
import { PARTNER_NAMES } from '../data/text/rules';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { homesWithin } from './errands';
import { doorsOf, tileAt } from './ground';
import { payDay, paymentsAhead } from './payments';
import { sendGuests } from './people';
import { shopSales } from './shows';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, Partner } from './types';

const bowlOf = (t: Town): Bld | undefined => t.listOf('amphitheatre', ['amphitheatre'])[0];
/** Who comes next. If the player said nothing, they take turns. Undefined: nobody. */
export function guestOf(t: Town, b: Bld): Partner | undefined {
  const { next, last } = b.games ?? {};
  if (next) return next === 'nobody' ? undefined : next;
  const all = partnersOf(t.map);
  return all[last ? (all.indexOf(last.partner) + 1) % all.length : 0];
}
export const dayOf = (b: Bld) => ({
  coins: GAMES.price[b.work!.done],
  strangers: GAMES.strangers[b.work!.done],
});
export function inviteGuests(t: Town, b: Bld, next: Partner | 'nobody' | undefined) {
  if (next) b.games = { ...b.games, next };
  else {
    const { next: _, ...rest } = b.games ?? {};
    if (rest.last) b.games = rest;
    else delete b.games;
  }
  t.revision++;
}
/** Does this partner thank us so many months from now? For who looks ahead the next guests have come by then. */
export function thanksFor(t: Town, partner: Partner, after = 0): boolean {
  const b = bowlOf(t);
  const last = b?.games?.last;
  const isPast = t.state.tick % MONTH >= GAMES.start;
  const months = (GAMES.month - today(t).month + 12) % 12 || (isPast ? 12 : 0);
  // The day is on the first of the month, so who comes in that month comes after it.
  if (b && after && after >= months && after < months + GAMES.thanks.months)
    return paymentsAhead(t, after + 1).some(({ kind }) => kind === b.kind)
      ? b.work!.done >= GAMES.thanks.from && guestOf(t, b) === partner
      : false;
  return (
    last?.partner === partner &&
    !!last.thanks &&
    t.month() + after < Math.floor(last.tick / MONTH) + GAMES.thanks.months
  );
}
export function stepGames(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== GAMES.start || today(t).month !== GAMES.month) return;
  const b = bowlOf(t);
  if (!b?.work?.done) return;
  const partner = guestOf(t, b);
  const coins = partner && doorsOf(t, b).length ? payDay(t, b) : 0;
  // He chose for one year.
  if (b.games?.next) inviteGuests(t, b, undefined);
  if (!partner || coins === 0) return;
  const say = (text: string) =>
    addNotice(t, t.state.freePlay!, 'news', `games-${today(t).year}`, text, tileAt(t, b.x + 3, b.y + 3));
  if (coins === undefined) return say(GAMES_NEWS.poor);
  const { strangers } = dayOf(b);
  const sales = shopSales(t, b, strangers);
  const thanks = b.work.done >= GAMES.thanks.from;
  b.games = {
    ...b.games,
    last: { tick: t.state.tick, partner, strangers, sales, ...(thanks && { thanks }) },
  };
  t.revision++;
  const name = PARTNER_NAMES[partner];
  const { days, empty } = GAMES_NEWS;
  say(sales ? days[(((t.month() / 12) | 0) + b.id) % days.length](name, sales) : empty(name));
  sendGuests(
    t,
    b,
    [...homesWithin(t, b, GAMES.walk).keys()].filter(({ live }) => live),
  );
}
