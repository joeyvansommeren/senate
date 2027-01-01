// An offering to a god whose temple is open: one payment at once, and one favour. One at a time in the whole town, and the next
// one 24 months later. Nobody asks for it, and nothing happens to a town that never gives.
import { FAVOUR_LASTS, GODS, type God, godOf, OFFERING } from '../data/gods';
import { LOAD } from '../data/goods';
import { BUILDING_NAMES } from '../data/text';
import { GOD_NEWS, OFFER_WORDS } from '../data/text/gods';
import { treeChanged } from './beauty';
import { coolByOffering, offeringCools } from './fire';
import { isOpenTemple, templeOfGod } from './gods';
import { greatsOf, peopleAt } from './greatWorks';
import { doorsOf, tileAt } from './ground';
import { pay } from './harbour';
import { openPlaces, payGoods } from './places';
import { isOffered, wantedFeast, wantsOffering } from './sagaAdvice';
import { availableAt, unitsInStores } from './stores';
import { addNotice } from './story/wall';
import { sendStranger } from './stranger';
import type { Town } from './town';
import { quayOfBarge } from './traders';
import { isWithin } from './trees';
import type { Bld, GodBook, Good } from './types';
import { hasBuilders, lackingGoods } from './works';

type Favour = NonNullable<GodBook['favour']>;

// ---------- the favour that lasts ----------
/** The favour that goes on in this month. It ends with its temple. A new one for the same god does not bring it back. */
export function favourNow(t: Town, at = t.month()): Favour | undefined {
  const favour = t.state.freePlay?.gods?.favour;
  if (!favour || at < favour.since || at >= favour.until) return undefined;
  const b = templeOfGod(t, favour.god);
  return isOpenTemple(b) && b.god!.opened! <= favour.since ? favour : undefined;
}
export const favourRuns = (t: Town, god: God, at?: number) => favourNow(t, at)?.god === god;
/** It has given something, so the offering is spent for good. */
export function markUsed(t: Town, god: God) {
  const favour = favourNow(t);
  if (favour?.god === god) favour.used = true;
}
/** The answer that the town would give without its favour. */
export function withoutFavour<T>(t: Town, ask: () => T): T {
  const { gods } = t.state.freePlay!;
  if (!gods?.favour) return ask();
  const { favour } = gods;
  gods.favour = undefined;
  try {
    return ask();
  } finally {
    gods.favour = favour;
  }
}
/** On the first of the month: it is over, and one line says so. */
export function forgetFavour(t: Town) {
  const book = t.state.freePlay?.gods;
  const favour = book?.favour;
  if (!book || !favour || t.month() < favour.until) return;
  const b = templeOfGod(t, favour.god);
  const { god, until } = favour;
  const wasThere = isOpenTemple(b) && b.god!.opened! <= favour.since;
  delete book.favour;
  t.revision++;
  if (wasThere)
    addNotice(
      t,
      t.state.freePlay!,
      'news',
      `god-favour-${god}-${until}`,
      GOD_NEWS.over[god]!,
      tileAt(t, b.x, b.y),
    );
}

// ---------- the favours that happen at once ----------
/** Tiles of the oldest stumps near this temple. */
function stumpsNear(t: Town, temple: Bld): number[] {
  const { most, within } = OFFERING.stumps;
  return Object.entries(t.state.freePlay!.felled)
    .map(([tile, month]) => ({ tile: Number(tile), month }))
    .filter(({ tile }) => isWithin(t, temple, tile, within))
    .sort((a, b) => a.month - b.month || a.tile - b.tile)
    .slice(0, most)
    .map(({ tile }) => tile);
}
/** The great work with people at it now that takes the longest. Hercules puts his shoulder under that one. */
export function workToHelp(t: Town): Bld | undefined {
  const atWork = t.state.blds.filter(
    (b) =>
      b.work?.running &&
      b.work.ticksLeft > 1 &&
      !b.paused &&
      !lackingGoods(b).length &&
      hasBuilders(b) &&
      doorsOf(t, b).length,
  );
  return atWork.sort((a, b) => b.work!.ticksLeft - a.work!.ticksLeft || a.id - b.id)[0];
}

/** Would this favour do something today? */
const HELPS: Record<God, (t: Town, temple: Bld) => boolean> = {
  jupiter: (t) => t.state.blds.some((b) => b.kind === 'plot' && b.live && b.q > 0),
  minerva: (t) => t.state.blds.some((b) => b.kind === 'bakery' && !b.site && !b.paused),
  venus: (t) => t.state.blds.some((b) => !!b.cloth),
  diana: (t, temple) => stumpsNear(t, temple).length > 0,
  vulcan: (t) => offeringCools(t, FAVOUR_LASTS.vulcan!),
  hercules: (t) => !!workToHelp(t),
  portunus: (t) => !!quayOfBarge(t),
  mercury: (t) =>
    Object.values(t.state.freePlay!.trade.orders).some((orders) =>
      Object.values(orders).some(({ kind }) => kind === 'sell'),
    ),
};
/** What these do is done, so nobody can take the offering back. */
const HAPPENS: Partial<Record<God, (t: Town, temple: Bld) => void>> = {
  diana: (t, temple) => {
    for (const tile of stumpsNear(t, temple)) {
      delete t.state.freePlay!.felled[tile];
      treeChanged(t, tile, 1);
    }
  },
  vulcan: (t) => coolByOffering(t),
  hercules: (t) => {
    const { work } = workToHelp(t)!;
    work!.ticksLeft = Math.ceil(work!.ticksLeft / 2);
  },
};

// ---------- the payment ----------
const sourcesOf = (t: Town, temple: Bld, good: Good) =>
  openPlaces(t, doorsOf(t, temple), good).map((store) => ({ store, units: availableAt(t, store, good) }));
/** What the stores can give of each good that this god takes. */
export function offeringNow(t: Town, temple: Bld) {
  return GODS[godOf(temple)!].gives.map(({ good, loads }) => ({
    good,
    loads,
    there: unitsInStores(t, openPlaces(t, doorsOf(t, temple), good), good),
  }));
}
/** The month since the start from which the town can give again. */
export const nextOffering = (t: Town) => {
  const last = t.state.freePlay?.gods?.last;
  if (!last) return 0;
  // An episode that waits for a feast never makes its own goal impossible.
  const wanted = wantedFeast(t);
  return wanted && !isOffered(t, wanted) ? 0 : last.month + OFFERING.rest;
};
/** Why his favour would do nothing. The builders of the camp can be at work where Hercules does not help yet: he needs all loads of the
 * stage, and the hands that only a work with "First" gets for itself. */
function whyNothing(t: Town, god: God): string {
  const busy = god === 'hercules' ? greatsOf(t).filter((b) => peopleAt(t, b)) : [];
  if (!busy.length) return OFFER_WORDS.nothing[god];
  return busy.some((b) => b.work!.when === 'first') ? OFFER_WORDS.heWaits : OFFER_WORDS.heFirst;
}
/** Why nothing can be given here now. Empty if it can. */
export function offeringProblem(t: Town, temple: Bld): string {
  const god = godOf(temple)!;
  if (!isOpenTemple(temple) || templeOfGod(t, god) !== temple) return OFFER_WORDS.shut;
  if (nextOffering(t) > t.month()) return OFFER_WORDS.rests;
  if (!wantsOffering(t, god) && !HELPS[god](t, temple)) return whyNothing(t, god);
  if (!offeringNow(t, temple).some(({ loads, there }) => there >= loads * LOAD)) return OFFER_WORDS.goods;
  return t.state.money < OFFERING.coins ? OFFER_WORDS.coins : '';
}

/** One payment, and the favour begins. Gives the reason if that is not possible, else an empty text. */
export function giveOffering(t: Town, id: number): string {
  const temple = t.bld(id);
  if (!temple?.god) return OFFER_WORDS.shut;
  const problem = offeringProblem(t, temple);
  if (problem) return problem;
  const god = godOf(temple)!;
  const book = t.state.freePlay!;
  book.gods ??= { rest: {} };
  const { gods } = book;
  const before = gods.last;
  const crumbs = gods.rest.bread;
  const month = t.month();
  const { good, loads } = offeringNow(t, temple).find(({ loads, there }) => there >= loads * LOAD)!;
  const giveBack = payGoods(t, good, loads * LOAD, sourcesOf(t, temple, good));
  pay(t, OFFERING.coins);
  HAPPENS[god]?.(t, temple);
  gods.last = { god, month };
  const lasts = FAVOUR_LASTS[god];
  if (lasts) gods.favour = { god, since: month, until: month + lasts };
  const { favour } = gods;
  const stranger = sendStranger(t, temple);
  t.revision++;
  t.remember(
    () => {
      delete gods.favour;
      // No whole loaf came of it, but the part of one that it gave goes back as well.
      if (crumbs === undefined) delete gods.rest.bread;
      else gods.rest.bread = crumbs;
      if (before) gods.last = before;
      else delete gods.last;
      pay(t, -OFFERING.coins);
      giveBack();
      t.state.walkers = t.state.walkers.filter((w) => w !== stranger);
      t.revision++;
      return true;
    },
    // It has given something, or it is a month old: then it is spent.
    () => HAPPENS[god] || favour!.used || gods.favour !== favour || t.month() !== month,
  );
  return '';
}
/** For the panel: the work that Hercules would help. */
export const helpedWork = (t: Town) => {
  const b = workToHelp(t);
  return b && BUILDING_NAMES[b.kind];
};
