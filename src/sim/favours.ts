// Favours: a neighbour asks for three foods at the shop, more homes, or quiet kilns in August.
// One person asks at a time. A no costs nothing. Who fails loses only the thanks.
import { COUNCIL } from '../data/council';
import {
  COLD_KILNS,
  DOORS,
  FAVOURS,
  favourAnswerUntil,
  isFavourPriorityNotice,
  OFFERED_FAVOURS,
  TABLE,
} from '../data/favours';
import { GOLD } from '../data/gold';
import { GOOD_DEFS } from '../data/goods';
import { textHash } from '../data/hash';
import { ROAD_NEWS } from '../data/levels';
import { FREE_PLAY_START } from '../data/modes';
import { STORY_EVERY } from '../data/story';
import { FAVOUR_LINES } from '../data/text/favours';
import { MOST_MONTHS_BACK } from '../data/war/rules';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { isQuietDay } from './council';
import { isNewsComing } from './events';
import { hasGold } from './gold';
import { foodMonths } from './goods';
import { tileAt } from './ground';
import { homesOf } from './hawkers';
import { isHidden, othersAsked } from './hidden';
import { countFloors, countPeople } from './homes';
import { levelRules } from './levelRules';
import { FOODS } from './meals';
import { rankOf } from './rank';
import { has } from './stores';
import { addNotice, canPaintRequest } from './story/wall';
import type { Town } from './town';
import type { Bld, Favour, FavourBook, FavourId, FavourOutcome } from './types';

const YEAR = 12;
export const favoursOf = (t: Town): FavourBook | undefined => t.state.freePlay?.favours;
export const favourNow = (t: Town): Favour | undefined => favoursOf(t)?.now;
/** Somebody waits for a yes or a no. */
export const favourAsked = (t: Town) => {
  const now = favourNow(t);
  return now?.state === 'asked' ? now : undefined;
};
export const favourTaken = (t: Town) => {
  const now = favourNow(t);
  return now?.state === 'taken' ? now : undefined;
};
/** The month of the year of a month since the start, 1 to 12. */
const monthOfYear = (month: number) => ((FREE_PLAY_START.month - 1 + month) % YEAR) + 1;
/** Months from now until this month of the year begins, at least one. */
const monthsUntil = (t: Town, month: number) => (month - today(t).month + YEAR) % YEAR || YEAR;

// ---------- the four of them ----------
interface FavourRules {
  /** What he would ask for today. Nothing if it makes no sense here, or if the town does it already. */
  find: (t: Town) => Pick<Favour, 'due' | 'wants' | 'bld'> | undefined;
  /** How far the town is, in the measure of "wants". */
  now: (t: Town, favour: Favour) => number;
  /** At each look. It gives the end, if that is known before the last day. */
  look?: (t: Town, favour: Favour) => FavourOutcome | undefined;
}
/** Kinds of food that lie on the counter of this shop. */
export const foodsOnCounter = (shop: Bld) =>
  new Set(FOODS.filter((good) => has(shop, good) >= 1).map((good) => GOOD_DEFS[good].family)).size;
const isOpenShop = (b: Bld) => b.staffed && !b.site && !b.paused;
const shopsOf = (t: Town) => t.listOf('food shops', ['food']).filter(isOpenShop);
const kilnsOf = (t: Town) => t.listOf('kilns', ['kiln']).filter((b) => !b.site);

const RULES: Record<FavourId, FavourRules> = {
  // The months need not come in a row: a street that had fish in summer may miss it in winter, and go on in spring.
  table: {
    find: (t) => {
      const shops = shopsOf(t)
        .filter((shop) => foodsOnCounter(shop) === TABLE.before)
        .map((shop) => ({ shop, homes: homesOf(t, shop).length }))
        .filter(({ homes }) => homes >= TABLE.homes)
        .sort((a, b) => b.homes - a.homes || a.shop.id - b.shop.id);
      if (!shops.length) return undefined;
      return { due: t.month() + TABLE.within, wants: TABLE.months, bld: shops[0].shop.id };
    },
    now: (_t, favour) => favour.got ?? 0,
    look: (t, favour) => {
      const shop = t.bld(favour.bld);
      if (!shop) return 'gone';
      if (t.state.tick % MONTH !== FAVOURS.asksAt) return undefined;
      if (isOpenShop(shop) && foodsOnCounter(shop) >= TABLE.foods) {
        favour.got = (favour.got ?? 0) + 1;
        // The table was full without that fish.
        delete favour.lost;
        t.revision++;
      } else giveCatchBack(t, favour);
      return (favour.got ?? 0) >= favour.wants ? 'done' : undefined;
    },
  },
  winter: {
    find: () => undefined,
    // The top bar uses 99 when nobody eats. That is not a winter reserve.
    now: (t) => (countFloors(t) ? foodMonths(t) : 0),
  },
  doors: {
    find: (t) => {
      const people = countPeople(t);
      const before = t.state.freePlay!.annals?.at(-1)?.people;
      const isStill = before !== undefined && people - before < DOORS.grew;
      if (people < DOORS.least || !isStill || foodMonths(t) < DOORS.food) return undefined;
      // A harvest that is nearly there leaves no time to build.
      const months = monthsUntil(t, DOORS.month);
      const due = t.month() + (months < YEAR / 2 ? months + YEAR : months);
      return { due, wants: people + DOORS.people };
    },
    now: (t) => countPeople(t),
    look: (t, favour) => (countPeople(t) >= favour.wants ? 'done' : undefined),
  },
  // What he asks for is that nobody works.
  kilns: {
    find: (t) => {
      const { month } = today(t);
      if (month < COLD_KILNS.asks[0] || month > COLD_KILNS.asks[1]) return undefined;
      if (month === COLD_KILNS.month - 1 && !canPaintRequest(t, t.state.freePlay!)) return undefined;
      const works = kilnsOf(t).filter((b) => !b.paused).length;
      const { order } = t.state.freePlay!;
      // Another town waits for bowls: he sees that himself.
      if (!works || (order?.state === 'taken' && order.good === 'pottery')) return undefined;
      return { due: t.month() + monthsUntil(t, COLD_KILNS.ends), wants: 0 };
    },
    now: (t) => kilnsOf(t).filter((b) => !b.paused).length,
    look: (t, favour) => {
      const kilns = kilnsOf(t);
      if (!kilns.length) return 'gone';
      const since = t.state.tick - (favour.due - 1) * MONTH;
      return since >= COLD_KILNS.grace && kilns.some((b) => !b.paused) ? 'missed' : undefined;
    },
  },
};

/** Our fishers were ready, and boats before the coast kept them on the bank. Fish is a food of its own on the table. */
export function noteLostCatch(t: Town) {
  const now = favourTaken(t);
  if (now?.id === 'table') now.lost = t.state.tick;
}
/** A month that did not count because of them comes again at the end. True if there is one. */
function giveCatchBack(t: Town, favour: Favour): boolean {
  const isLost = favour.lost !== undefined && t.state.tick - favour.lost <= MONTH;
  delete favour.lost;
  if (!isLost || (favour.more ?? 0) >= MOST_MONTHS_BACK) return false;
  favour.due++;
  favour.more = (favour.more ?? 0) + 1;
  t.revision++;
  return true;
}
/** How far the town is with what it promised, in the measure of "wants". */
export const favourProgress = (t: Town, favour: Favour) => RULES[favour.id].now(t, favour);
/** Is it true on this day? */
const isKept = (t: Town, favour: Favour) => {
  const now = favourProgress(t, favour);
  return favour.id === 'kilns' ? now <= favour.wants : now >= favour.wants;
};

// ---------- the answer ----------
function stillAsking(t: Town, favour: Favour) {
  if (t.month() >= favourAnswerUntil(favour)) return false;
  if (favour.id === 'doors') return countPeople(t) < favour.wants;
  if (favour.id === 'kilns') return kilnsOf(t).length > 0;
  return favour.id !== 'table' || t.bld(favour.bld)?.kind === 'food';
}

export function answerFavour(t: Town, yes: boolean) {
  const book = favoursOf(t);
  const now = favourAsked(t);
  if (!book || !now) return;
  if (yes && stillAsking(t, now)) now.state = 'taken';
  else finish(t, book, now, 'refused');
  t.revision++;
}
/** The names of what earned a stone in the town: see honours() in beautySites.ts. */
export const favoursDone = (t: Town): FavourId[] => [
  ...new Set((favoursOf(t)?.past ?? []).filter(({ outcome }) => outcome === 'done').map(({ id }) => id)),
];

// ---------- the month ----------
const NOTICE = 'favour-';

function anotherNoticeGoesFirst(t: Town) {
  const { queue, wall, seen } = t.state.freePlay!;
  const { month } = today(t);
  return (
    (month === ROAD_NEWS && levelRules(t).roadShut.length > 0) ||
    // The gold hint can become due at any point in November, as hands become free.
    (month === GOLD.months[0] && hasGold(t) && !seen.includes('goldSand')) ||
    queue.some(({ key }) => isFavourPriorityNotice(key)) ||
    wall.some(({ key, tick }) => Math.floor(tick / MONTH) === t.month() && isFavourPriorityNotice(key))
  );
}

export const favourIsWaiting = (t: Town) =>
  t.state.freePlay?.queue.some(({ key }) => isFavourNotice(key) && isFavourOpen(t, key)) ?? false;
/** Does this notice carry the question? */
export const isFavourNotice = (key: string) => key.startsWith(`${NOTICE}asked-`);
export const isKilnReminder = (key: string) => key.startsWith(`${NOTICE}now-kilns-`);
export const isFavourOpen = (t: Town, key: string) => {
  if (isKilnReminder(key)) {
    const taken = favourTaken(t);
    return (
      taken?.id === 'kilns' &&
      key === `${NOTICE}now-kilns-${taken.asked}` &&
      t.month() === taken.due - 1 &&
      favourProgress(t, taken) > 0
    );
  }
  const now = favourAsked(t);
  return !!now && key === `${NOTICE}asked-${now.id}-${now.asked}`;
};
function say(t: Town, key: string, text: string, favour: Favour) {
  const b = t.bld(favour.bld);
  addNotice(
    t,
    t.state.freePlay!,
    'news',
    `${NOTICE}${key}-${favour.id}-${favour.asked}`,
    text,
    b && tileAt(t, b.x, b.y),
  );
}
function finish(t: Town, book: FavourBook, favour: Favour, outcome: FavourOutcome) {
  delete book.now;
  book.past.push({ id: favour.id, month: t.month(), outcome });
  const line = FAVOUR_LINES[favour.id][outcome === 'done' ? 'done' : 'missed'];
  if (outcome === 'done' || outcome === 'missed') say(t, outcome, line, favour);
  t.revision++;
}

/** Called at each look of the sign writer, and every tick of a promised quiet August. */
export function stepFavours(t: Town) {
  const book = favoursOf(t);
  if (!book) return;
  const { now } = book;
  if (now?.state === 'asked') {
    if (!stillAsking(t, now)) finish(t, book, now, 'refused');
  } else if (now) {
    const isLast = t.month() >= now.due;
    const outcome = !isLast || now.id === 'kilns' ? RULES[now.id].look?.(t, now) : undefined;
    if (outcome) finish(t, book, now, outcome);
    // The last weeks count too.
    else if (isLast && !isKept(t, now) && giveCatchBack(t, now)) return;
    else if (isLast) finish(t, book, now, isKept(t, now) ? 'done' : 'missed');
    else if (now.id === 'kilns' && t.state.tick === (now.due - 1) * MONTH + STORY_EVERY)
      say(t, 'now', FAVOUR_LINES.kilns.begins!, now);
  } else if (t.state.tick % MONTH === FAVOURS.asksAt) ask(t, book);
}

function mayAsk(t: Town, { past }: FavourBook) {
  const month = t.month();
  const { month: now } = today(t);
  const { fire, council, bench } = t.state.freePlay!;
  const rest = rankOf(t) >= COUNCIL.rank ? FAVOURS.restWithCouncil : FAVOURS.rest;
  return (
    !isHidden(t, 'favours') &&
    month >= FAVOURS.notBefore &&
    now >= FAVOURS.window[0] &&
    now <= FAVOURS.window[1] &&
    !(past.length && month - past.at(-1)!.month < rest) &&
    // One voice at a time: a fire, a partner, the council, the family with its bench.
    fire?.id === undefined &&
    council?.state !== 'asked' &&
    council?.asked?.at(-1)?.month !== month &&
    bench?.offered !== month &&
    isQuietDay(t) &&
    !isNewsComing(t) &&
    !t.state.blds.some((b) => b.live && b.hungry > 0)
  );
}
/** From 0 up to 1, always the same for this town and this month. */
const draw = (t: Town, what: string) =>
  textHash(t.state.freePlay!.start!, 'favour', t.month(), what) / 2 ** 32;
function ask(t: Town, book: FavourBook) {
  if (mayAsk(t, book) && draw(t, 'chance') < FAVOURS.chance) askNow(t, book);
}
/** Whoever has a reason to ask today asks. */
export function askNow(t: Town, book: FavourBook) {
  if (book.now || anotherNoticeGoesFirst(t)) return;
  const isNew = (id: FavourId) =>
    !book.past.some((one) => one.id === id && t.month() - one.month < FAVOURS.again);
  // Who asked last comes last, and the draw says who is first of the others.
  const last = (id: FavourId) =>
    Math.max(-1, ...book.past.filter((one) => one.id === id).map(({ month }) => month));
  const ids = OFFERED_FAVOURS.filter(isNew).sort((a, b) => last(a) - last(b) || draw(t, a) - draw(t, b));
  for (const id of ids) {
    const terms = RULES[id].find(t);
    if (!terms) continue;
    book.now = { id, state: 'asked', asked: t.month(), ...terms };
    othersAsked(t);
    say(t, 'asked', FAVOUR_LINES[id].asked(book.now, monthOfYear(terms.due)), book.now);
    t.revision++;
    return;
  }
}
