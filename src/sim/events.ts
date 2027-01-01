// The news from outside: one scheduler for all events of data/events.ts. Once a month it ends what is over, draws what may
// come, and lets at most one thing begin. What an event changes is asked by month, so a cart, a price and the look ahead always
// agree. Nothing here uses the chance of the walkers, and Undo never touches it.

import {
  type Change,
  EVENT_IDS,
  EVENTS,
  type EventId,
  type EventKey,
  NEWS,
  type Need,
  type Outcome,
} from '../data/events';
import { favourAnswerUntil } from '../data/favours';
import { GOOD_DEFS, LOAD, SMALLEST_TRIP } from '../data/goods';
import { textHash } from '../data/hash';
import { FREE_PLAY_START } from '../data/modes';
import { NOTICE_GAP } from '../data/story';
import { EVENT_WORDS, type EventFacts } from '../data/text/events';
import { BARGE_MONTHS, NO_TRADE, PARTNER_DEFS, partnersOf } from '../data/trade';
import { WOLF } from '../data/visits';
import { MONTH } from '../data/year';
import { granaryForBrewer, hasBrewed } from './brewer';
import { shownYear, today } from './calendar';
import { isDrySpring } from './drought';
import { lastBurnt, warningOf } from './fire';
import { isRiverUp } from './flood';
import { foodMonths } from './goods';
import { tileAt } from './ground';
import { bargeSails } from './harbour';
import { isHidden, staysAway } from './hidden';
import { isWinterRoad } from './levelRules';
import { type Outlook, yearAhead } from './outlook';
import { isGuest, visitOf } from './posts';
import { marketOf, priceNow } from './prices';
import { isStormNear, windNow } from './storm';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { forgetOrders, isWorkingQuay, leftThisYear, priceOf } from './trade';
import type { Bld, Good, NewsBook, Partner, TownEvent, Trade, TradeOrder } from './types';
import { granaryForSnake } from './visits';
import { roofForWolf, wolfAt, wolfOfferOpen } from './wolf';

const YEAR = 12;
export const newsOf = (t: Town): NewsBook | undefined => t.state.freePlay?.news;
interface Known {
  id: EventId;
  key: EventKey;
  event: TownEvent;
}
const PARTNERS = Object.keys(PARTNER_DEFS) as Partner[];
/** The names under which the book can have an event, always in the same order. The rules ask this many times a tick. */
const names = new Map<EventId, EventKey[]>();
function keysOf(id: EventId): EventKey[] {
  const cached = names.get(id);
  if (cached) return cached;
  const now = [id, ...(EVENTS[id].after ? PARTNERS.map((partner) => `${id}-${partner}` as const) : [])];
  names.set(id, now);
  return now;
}
/** Everything in the book, always in the same order. */
function known(book: NewsBook | undefined): Known[] {
  const list: Known[] = [];
  if (book)
    for (const id of EVENT_IDS)
      for (const key of keysOf(id)) {
        const event = book.events[key];
        if (event) list.push({ id, key, event });
      }
  return list;
}
/** The last time that this happened, or could have happened. */
export const eventOf = (t: Town, id: EventId): TownEvent | undefined =>
  known(newsOf(t))
    .filter((one) => one.id === id)
    .sort((a, b) => b.event.at - a.event.at)[0]?.event;
/** The month of the year, from 1 to 12, of this month since the start. */
const monthOfYear = (month: number) => ((FREE_PLAY_START.month - 1 + month) % YEAR) + 1;
const yearOf = (month: number) =>
  FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + month) / YEAR);
/** The month since the start in which this year of the calendar has its December. */
const decemberOf = (year: number) =>
  (year - FREE_PLAY_START.year) * YEAR + YEAR - 1 - (FREE_PLAY_START.month - 1);

// ---------- what is different in a month ----------
/** The first month in which it changes something, and the first one in which that is over. */
export function spanOf(id: EventId, { at }: Pick<TownEvent, 'at'>): [from: number, to: number] {
  const { warns, lasts } = EVENTS[id];
  return [at + warns, at + warns + lasts];
}
/** The month in which it ends: when nothing is different any more, and nobody can take up an offer. */
export const lastMonthOf = (id: EventId, event: Pick<TownEvent, 'at'>) =>
  Math.max(spanOf(id, event)[1], event.at + (EVENTS[id].offer ?? 0));
/** All changes of this month since the start, also of one that still comes. A rule asks this, and never whether some event
 * happened. */
export function changesIn(t: Town, month: number): { change: Change; event: TownEvent }[] {
  return known(newsOf(t)).flatMap(({ id, event }) => {
    const { change } = EVENTS[id];
    if (event.state !== 'said' || !change) return [];
    const [from, to] = spanOf(id, event);
    return month >= from && month < to ? [{ change, event }] : [];
  });
}
/** No ox cart of this partner comes in this month. */
export const isRoadShut = (t: Town, partner: Partner, month = t.month()) =>
  staysAway(t, partner, month) ||
  isWinterRoad(t, monthOfYear(month)) ||
  changesIn(t, month).some(
    ({ change, event }) => 'closes' in change && change.closes === 'road' && event.partner === partner,
  );
/** This partner buys none of this good in this year of the calendar: his limits begin on 1 January. */
export const buysElsewhere = (t: Town, partner: Partner, good: Good, year = today(t).year) =>
  changesIn(t, decemberOf(year)).some(
    ({ change, event }) =>
      'closes' in change && change.closes === 'good' && event.partner === partner && event.good === good,
  );
/** Coins more, or less, for a load that this partner sells. There is one price at a time: of two changes only the lower one
 * counts. */
export function priceChange(t: Town, partner: Partner, good: Good, month = t.month()): number {
  const all = changesIn(t, month).flatMap(({ change, event }) =>
    'price' in change && event.partner === partner && event.good === good ? [change.price] : [],
  );
  return all.length ? Math.min(...all) : 0;
}
/** The news that moves this price in this month. */
export const priceNewsOf = (
  t: Town,
  partner: Partner,
  good: Good,
  way: 'sell' | 'buy',
): EventId | undefined =>
  known(newsOf(t)).find(({ id, event }) => {
    const { change } = EVENTS[id];
    const [from, to] = spanOf(id, event);
    return (
      event.state === 'said' &&
      event.partner === partner &&
      t.month() >= from &&
      t.month() < to &&
      pricesOf(change, event).includes(good) &&
      (!change || !('way' in change) || !change.way || change.way === way)
    );
  })?.id;
/** The part of the usual price that news puts on top of this good, or takes off, both when we buy and when we sell. */
export function newsPart(
  t: Town,
  partner: Partner,
  good: Good,
  way: 'sell' | 'buy',
  month = t.month(),
): number {
  let sum = 0;
  for (const { change, event } of changesIn(t, month))
    if ('parts' in change && event.partner === partner && (!change.way || change.way === way))
      sum += change.parts[good] ?? 0;
  return sum;
}
/** His next visit does not come. A barge does not need the road. */
export function isNextVisitShut(t: Town, partner: Partner, hasQuay: boolean) {
  const { hasBarge } = PARTNER_DEFS[partner];
  const next = nextVisit(t, partner);
  if (isGuest(partner)) return !visitOf(t, partner, next - t.month());
  const isBarge = hasBarge && hasQuay && bargeSails(t, next - t.month());
  return !isBarge && (!!t.rules.partners[partner].onlyBoat || isRoadShut(t, partner, next));
}
const nextVisit = (t: Town, partner: Partner) =>
  t.month() + Number(t.state.tick % MONTH >= PARTNER_DEFS[partner].comes);

/** His last cart has come, or this is one of the months in which he sends none. */
export const waitsForSpring = (t: Town, partner: Partner) =>
  isWinterRoad(t, monthOfYear(t.month())) || isWinterRoad(t, monthOfYear(nextVisit(t, partner)));
/** The month of the year in which his carts come again. */
export function opensIn(t: Town, partner: Partner): number {
  let month = t.month();
  while (isRoadShut(t, partner, month) || isRoadShut(t, partner, month + 1)) month++;
  return monthOfYear(month);
}

// ---------- when something may begin ----------
/** The player changed an order. The others go by what they knew for a while, so switching something off for a day, or taking it
 * back, changes no news. */
export function rememberOrders(t: Town, before: Trade['orders'] | undefined) {
  if (!newsOf(t) || !before) return;
  const { trade } = t.state.freePlay!;
  const fresh = (trade.before ?? []).filter(({ month }) => t.month() - month < NEWS.remembers);
  for (const partner of partnersOf(t.map))
    for (const [good, old] of Object.entries(before[partner] ?? {}) as [Good, TradeOrder][]) {
      const now = trade.orders[partner]?.[good] ?? NO_TRADE;
      const isKnown = fresh.some((one) => one.partner === partner && one.good === good);
      if (old.kind === 'none' || isKnown || (old.kind === now.kind && old.loads === now.loads)) continue;
      fresh.push({ partner, good, ...old, month: t.month() });
    }
  if (fresh.length) trade.before = fresh;
  else delete trade.before;
}
/** The orders that the others know. */
function knownOrders(t: Town): Trade['orders'] {
  const { orders, before = [] } = t.state.freePlay!.trade;
  const all = structuredClone(orders);
  for (const { partner, good, kind, loads, month } of before)
    if (t.month() - month < NEWS.remembers) all[partner][good] = { kind, loads };
  return all;
}
/** In the order of the rules, and never in that of the clicks. */
const goodsWith = (t: Town, partner: Partner, kind: 'buy' | 'sell') => {
  const orders = knownOrders(t)[partner];
  return t.rules.goods.filter((good) => orders[good]?.kind === kind);
};

/** The months in which it still changes something, seen with it and without it: what the town can really sell, buy and eat
 * then. The book and the orders are as they were afterwards. */
function lookBoth(t: Town, { id, key, event }: Known): { hurt: Outlook; plain: Outlook } {
  const { news, trade } = t.state.freePlay!;
  const { events } = news!;
  const { orders } = trade;
  // Also the month after it, because a cart of the last day pays later.
  const months = Math.max(0, spanOf(id, event)[1] - t.month()) + 2;
  try {
    trade.orders = knownOrders(t);
    news!.events = { ...events, [key]: { ...event, state: 'said' } };
    const hurt = yearAhead(t, undefined, months);
    delete news!.events[key];
    return { hurt, plain: yearAhead(t, undefined, months) };
  } finally {
    news!.events = events;
    trade.orders = orders;
  }
}
const mayHurt = (id: EventId) => !!EVENTS[id].change && !EVENTS[id].helps;
/** An event may hurt, but it ruins no town: it brings none below the line of NEWS.debt, and no home goes hungry by it. */
function canBear(t: Town, one: Known): boolean {
  if (!mayHurt(one.id)) return true;
  if (t.state.money < NEWS.poor) return false;
  const { hurt, plain } = lookBoth(t, one);
  const isPoorer = hurt.purse.some((coins, i) => coins < NEWS.debt && coins < plain.purse[i] - 1);
  const isHungrier = hurt.missing.some((units, i) => units > plain.missing[i] + 0.5);
  return !isPoorer && !isHungrier;
}
/** Would it hurt this buyer's town too much if he went to somebody else for a year? Then he stays. */
export const canBearLoss = (t: Town, partner: Partner, good: Good) =>
  canBear(t, {
    id: 'elsewhere',
    key: `elsewhere-${partner}`,
    event: { cycle: t.month(), state: 'said', at: t.month(), until: t.month(), partner, good },
  });

const NEEDS: Record<Need, (t: Town, one: Known) => boolean> = {
  trades: (t, { event: { partner } }) =>
    (['buy', 'sell'] as const).some((way) => goodsWith(t, partner!, way).length > 0),
  /** An order of his that is open, or asked for, keeps his road open. */
  noPromise: (t, { event: { partner } }) => {
    const { order } = t.state.freePlay!;
    return order?.partner !== partner || (order?.state !== 'asked' && order?.state !== 'taken');
  },
  /** Nobody closes the road that a town lives on: the only one that brings its food, or that really pays for it. */
  notAlone: (t, one) => {
    const partner = one.event.partner!;
    const eats = goodsWith(t, partner, 'buy').some((good) => GOOD_DEFS[good].family);
    if (eats && foodMonths(t) < NEWS.safe.food) return false;
    if (t.state.money >= NEWS.safe.coins) return true;
    const [from, to] = spanOf(one.id, one.event).map((month) => month - t.month());
    /** Who really pays for something in these months: with an order, with goods, and inside the limits of the year. */
    const pays = ({ trips }: Outlook, isHe: boolean) =>
      trips.some(
        ({ partner: other, good, after }) =>
          (other === partner) === isHe &&
          after >= from &&
          after < to &&
          goodsWith(t, other, 'sell').includes(good),
      );
    const { hurt, plain } = lookBoth(t, one);
    return !pays(plain, true) || pays(hurt, false);
  },
  /** A lower price only for what we buy from him already, and can still buy in this year. */
  buysFromHim: (t, { id, event }) => {
    const partner = event.partner!;
    const isNextYear = spanOf(id, event)[0] > decemberOf(today(t).year);
    const good = goodsWith(t, partner, 'buy').find(
      (one) =>
        (isNextYear || leftThisYear(t, partner, 'buy', one) >= SMALLEST_TRIP) &&
        !hasPrice(t, id, { ...event, good: one }),
    );
    if (good) event.good = good;
    return !!good;
  },
  smellNearGate: (t, { event }) => {
    event.bld = roofForWolf(t)?.id;
    return event.bld !== undefined;
  },
  barleyForBrewer: (t, { event }) => {
    event.bld = granaryForBrewer(t)?.id;
    return event.bld !== undefined;
  },
  /** This year had its share of prices that moved. */
  fewPrices: (t, { event }) =>
    known(newsOf(t)).filter(
      ({ id, event: other }) =>
        other !== event && isPriceNews(id) && isKnown(other) && yearOf(other.at) === yearOf(t.month()),
    ).length < NEWS.pricesInYear,
  /** Who took most of our plates in this year, if that is much. */
  tookMuch: (t, { event }) => {
    const { done } = t.state.freePlay!.trade;
    const took = (partner: Partner) => done[partner].sold[event.good!] ?? 0;
    const [best] = [...partnersOf(t.map)].sort((a, b) => took(b) - took(a));
    if (took(best) < NEWS.tookMuch * LOAD) return false;
    event.partner = best;
    return true;
  },
  fullGranary: (t, { event }) => {
    event.bld = granaryForSnake(t)?.id;
    return event.bld !== undefined;
  },
};
const isPriceNews = (id: EventId) => {
  const { change } = EVENTS[id];
  return !!change && 'parts' in change;
};
const isKnown = ({ state }: TownEvent) => state === 'said' || state === 'over';
/** The goods whose price it moves. */
function pricesOf(change: Change | undefined, event: TownEvent): Good[] {
  if (!change) return [];
  if ('parts' in change) return Object.keys(change.parts) as Good[];
  return 'price' in change && event.good ? [event.good] : [];
}
/** Another price is named already for the same good in the same months. */
function hasPrice(t: Town, id: EventId, event: TownEvent) {
  const goods = pricesOf(EVENTS[id].change, event);
  if (!goods.length) return false;
  const [from, to] = spanOf(id, event);
  return Array.from({ length: to - from }, (_, i) => from + i).some((month) =>
    changesIn(t, month).some(
      (one) =>
        one.event !== event &&
        one.event.partner === event.partner &&
        pricesOf(one.change, one.event).some((good) => goods.includes(good)),
    ),
  );
}

/** Fire goes first: while a roof smokes, and while a town counts its ruins, nobody comes with bad news or with a visit. What
 * helps may come: the wall says it after the fire. */
function isCalm(t: Town, id: EventId) {
  // One trouble at a time.
  if ((isDrySpring(t) || isRiverUp(t) || isStormNear(t)) && !EVENTS[id].helps) return false;
  const { fire } = t.state.freePlay!;
  if (EVENTS[id].helps) return true;
  // A visit takes no coins and only keeps a cart waiting for some days, so it asks no more than a chest without debt.
  if (t.state.money < (EVENTS[id].change ? NEWS.poor : 0)) return false;
  if (!fire) return true;
  const burnt = lastBurnt(t);
  return fire.id === undefined && (burnt === undefined || t.month() - burnt >= NEWS.afterFire);
}
/** It is something new that the town must take in. There is one such thing in a month. */
const isNews = (id: EventId) => !EVENTS[id].isSilent && !EVENTS[id].isAside;
/** Something from outside began in this month, so the council and the others wait for the next one. */
export const heardThisMonth = (t: Town) =>
  known(newsOf(t)).some(({ id, event }) => isNews(id) && event.state === 'said' && event.at === t.month());
/** The town must answer it, or may take it up. */
const wantsAnswer = (id: EventId) =>
  !!EVENTS[id].asks || (EVENTS[id].offer !== undefined && !EVENTS[id].isAside);
/** Would a question of the town itself stand in the way of one from outside? One was heard a short time ago, or comes soon.
 * Who does not give up, waits. */
export function isNewsComing(t: Town): boolean {
  const book = newsOf(t);
  if (!book) return false;
  if (book.asked !== undefined && t.month() - book.asked < NEWS.apart) return true;
  const soon = (event?: TownEvent) => event?.state === 'waits' && event.at - t.month() < NEWS.apart;
  return EVENT_IDS.some((id) => {
    if (!wantsAnswer(id) || EVENTS[id].isPatient) return false;
    if (keysOf(id).some((key) => soon(book.events[key]))) return true;
    // In July the August draw is not in the book yet. Read the same draw without writing it.
    const first = EVENTS[id].window?.[0];
    if (!first) return false;
    const after = (first - today(t).month + YEAR) % YEAR;
    return after > 0 && after < NEWS.apart && soon(yearlyEvent(t, book, id, after));
  });
}
function isQuiet(t: Town, id: EventId) {
  if (EVENTS[id].isSilent) return true;
  const { council, order, favours } = t.state.freePlay!;
  if (!isCalm(t, id) || council?.asked?.at(-1)?.month === t.month()) return false;
  if (!wantsAnswer(id)) return true;
  const { asked } = newsOf(t)!;
  // One question at a time, also from the council.
  if (order?.state === 'asked' || council?.state === 'asked') return false;
  const favour = favours?.now;
  if (favour?.state === 'asked' && t.month() < favourAnswerUntil(favour)) return false;
  return asked === undefined || t.month() - asked >= NEWS.apart;
}

// ---------- the draw ----------
/** From 0 up to 1: always the same for this town, this event and this cycle. */
const draw = (t: Town, id: EventId, cycle: number, what: 'chance' | 'month') =>
  textHash(t.state.freePlay!.start!, id, cycle, what) / 2 ** 32;

/** The one with whom it happens, if that is known before it begins. */
function partnerOf(t: Town, id: EventId): Partner | undefined {
  const { partner, whoSells, whoBuys } = EVENTS[id];
  if (whoSells) return partnersOf(t.map).find((one) => PARTNER_DEFS[one].sells[whoSells]);
  if (whoBuys) return partnersOf(t.map).find((one) => PARTNER_DEFS[one].buys[whoBuys]);
  return partner;
}
function plan(t: Town, id: EventId, cycle: number, from: number, to: number): TownEvent {
  const { chance, good } = EVENTS[id];
  const partner = partnerOf(t, id);
  return {
    cycle,
    state: draw(t, id, cycle, 'chance') < chance ? 'waits' : 'skipped',
    at: from + Math.floor(draw(t, id, cycle, 'month') * (to - from + 1)),
    until: to,
    ...(partner && { partner }),
    ...(good && { good }),
  };
}
/** What has a window of its own is drawn once a year, when that window opens. */
function yearlyEvent(t: Town, book: NewsBook, id: EventId, after: number): TownEvent | undefined {
  const { window, year, notBefore = 0, maps, partner, whoSells, whoBuys, once, rule, cause } = EVENTS[id];
  const at = t.month() + after;
  if (!window || at < notBefore) return;
  if (rule && !t.state.freePlay![rule]) return;
  if (maps && !maps.includes(t.map.key)) return;
  if (partner && !partnersOf(t.map).includes(partner)) return;
  if ((whoSells || whoBuys) && !partnerOf(t, id)) return;
  const month = monthOfYear(at);
  const cycle = FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + at) / YEAR);
  if (month < window[0] || month > window[1] || (year !== undefined && year !== shownYear(t, cycle))) return;
  const last = book.events[id];
  // That of the year before may still last.
  if (last && (last.cycle === cycle || last.state === 'said' || (once && last.state === 'over'))) return;
  const planned = plan(t, id, cycle, at, at + window[1] - month);
  // The order of the year comes on the first day that it can, as it always did.
  // The boatman waits for the first real barge of the draw, even if it comes at the start of the season.
  return id === 'order' || cause === 'barge' ? { ...planned, at } : planned;
}
/** The first roof that ever smells of smoke. It is drawn at that one time, and never again. */
function drawSmell(t: Town, book: NewsBook, id: EventId) {
  const { cause, rule } = EVENTS[id];
  const { fire } = t.state.freePlay!;
  if (cause !== 'smell' || book.events[id] || (rule && !t.state.freePlay![rule])) return;
  if (fire?.month !== t.month()) return;
  const until = Math.floor((wolfDeadline(t, fire.month) - 1) / MONTH);
  const event = plan(t, id, today(t).year, fire.month, until);
  event.at = fire.month;
  if (fire.id === undefined || fire.burnt) event.state = 'skipped';
  book.events[id] = event;
}

/** Leave the last third of the warning for the people of the street. */
const wolfDeadline = (t: Town, month: number) =>
  month * MONTH + Math.floor((warningOf(t.state.freePlay!) * MONTH * 2) / 3);

/** The sign writer has finished his other lines and can speak as the wolf comes in. */
export function stepWolfVisit(t: Town) {
  const free = t.state.freePlay;
  const book = free?.news;
  const event = book?.events.wolf;
  if (!free?.visits || !book || event?.state !== 'waits') return;
  const { tick } = t.state;
  const { fire, queue, wall } = free;
  if (fire?.id === undefined || fire.month !== event.at || tick >= wolfDeadline(t, event.at)) {
    event.state = 'skipped';
    return;
  }
  if (tick < event.at * MONTH + WOLF.delay || queue.length) return;
  // The yearly order also records its question in the news book.
  const outside = book.asked === undefined ? -Infinity : book.asked * MONTH + NEWS.at;
  const last = Math.max(outside, book.councilAskedAt ?? -Infinity, wall.at(-1)?.tick ?? -Infinity);
  if (tick - last < NOTICE_GAP) return;
  const guest = { ...event, arrivalTick: tick };
  if (begin(t, book, { id: 'wolf', key: 'wolf', event: guest })) book.events.wolf = guest;
}
/** No month of a town is so late. */
const FOR_EVER = 1e9;
/** What follows from the end of something else. */
function drawAfter(t: Town, book: NewsBook, parent: EventId, { outcome, partner, good }: TownEvent) {
  for (const id of EVENT_IDS) {
    const { after } = EVENTS[id];
    const key: EventKey = partner ? `${id}-${partner}` : id;
    if (after?.event !== parent || !outcome || ![after.outcome].flat().includes(outcome)) continue;
    if (book.events[key]?.state === 'said') continue;
    const [from, to] = after.months.map((months) => t.month() + months);
    book.events[key] = {
      ...plan(t, id, t.month(), from, to),
      ...(EVENTS[id].isPatient && { until: FOR_EVER }),
      ...(partner && { partner }),
      ...(good && { good, about: good }),
    };
  }
}

// ---------- the month ----------
/** What the order of the year does itself: see townOrder.ts. */
export interface OrderRules {
  /** A promise already made takes the spring slot without a new question. */
  renew?: (t: Town) => boolean;
  /** How it ended. Nothing while it goes on. */
  ended: (t: Town, event: TownEvent) => Outcome | undefined;
  /** Asks, if this town can send something. */
  ask: (t: Town) => { partner: Partner; good: Good } | undefined;
}
export function stepNews(t: Town, order: OrderRules) {
  const book = newsOf(t);
  if (!book || t.state.tick % MONTH !== NEWS.at) return;
  for (const one of known(book)) finish(t, book, one, order);
  let hasNews = order.renew?.(t) ?? false;
  for (const id of EVENT_IDS) {
    if (isHidden(t, partOf(id))) continue;
    const planned = yearlyEvent(t, book, id, 0);
    if (planned) book.events[id] = planned;
    drawSmell(t, book, id);
  }
  for (const one of known(book)) {
    const { id, event } = one;
    if (event.state !== 'waits' || event.at > t.month()) continue;
    const { cause } = EVENTS[id];
    if (cause === 'smell') continue;
    if (cause === 'barge') {
      // It comes on the day of a barge, see bargeDocks().
      if (t.month() > event.until) event.state = 'skipped';
      continue;
    }
    if (id === 'thanks' && event.until >= t.month() && waitForThaw(t, event)) continue;
    // Its last month can be long ago if somebody played this town in a version that knows no news.
    const mayCome = event.until >= t.month() && (!isNews(id) || !hasNews) && isQuiet(t, id);
    if (mayCome && begin(t, book, one, order)) hasNews ||= isNews(id);
    // No quiet day came, or the town was not ready for it. It is not drawn again. A partner who finds nothing to order in
    // March does not come back in April: he waits only for a quiet day.
    else if (t.month() >= event.until || (mayCome && id === 'order')) event.state = 'skipped';
  }
}
/** A barge has just touched the quay. */
export function bargeDocks(t: Town, quay: Bld) {
  if (!t.state.freePlay?.visits || !isWorkingQuay(quay)) return;
  const book = newsOf(t);
  const event = book?.events.boatman;
  if (!book || event?.state !== 'waits' || t.month() < event.at || t.month() > event.until) return;
  const { month } = today(t);
  if (month < BARGE_MONTHS[0] || month > BARGE_MONTHS[1]) return;
  const docked = { ...event, bld: quay.id, tick: t.state.tick };
  if (begin(t, book, { id: 'boatman', key: 'boatman', event: docked })) book.events.boatman = docked;
}

/** A price of thanks is good for two months in which the carts can come. */
function waitForThaw(t: Town, event: TownEvent) {
  let at = t.month();
  const { warns, lasts } = EVENTS.thanks;
  const months = Array.from({ length: lasts }, (_, i) => warns + i);
  while (months.some((after) => isWinterRoad(t, monthOfYear(at + after)))) at++;
  if (at === t.month()) return false;
  event.until += at - t.month();
  event.at = at;
  return true;
}
const say = (t: Town, key: string, text: string, place?: number) =>
  addNotice(t, t.state.freePlay!, 'news', `${NEWS_KEY}${key}`, text, place);
const NEWS_KEY = 'news-';
/** Does this notice lead to the page "Goods and trade"? */
export const isNewsNotice = (key: string) => key.startsWith(NEWS_KEY);
/** Nobody hears that a road will close when it is open again, or the other way round. */
export const isNewsTrue = (t: Town, key: string) =>
  known(newsOf(t)).some((one) => {
    const now = `${NEWS_KEY}${one.key}-${one.event.cycle}`;
    if (one.id === 'boatman' && !t.bld(one.event.bld)) return false;
    if (one.id === 'wolf' && key === now && !wolfAt(t)) return false;
    return key === (one.event.state === 'said' ? now : `${now}-ends`);
  });

/** An episode of a saga may hide it: see hidden.ts. */
const partOf = (id: EventId) => (id === 'order' ? 'orders' : EVENTS[id].isVisit ? 'visits' : 'news');
function begin(t: Town, book: NewsBook, one: Known, order?: OrderRules): boolean {
  const { id, key, event } = one;
  // It may have been drawn before this episode began.
  if (isHidden(t, partOf(id))) return false;
  // A barge or a smoking roof can bring a visitor between the monthly draws.
  if (EVENTS[id].isVisit && (isRiverUp(t) || isStormNear(t) || windNow(t))) return false;
  // From here on its months are those of today.
  const today = { ...one, event: { ...event, at: t.month() } };
  if (!EVENTS[id].needs.every((need) => NEEDS[need](t, today))) return false;
  if (hasPrice(t, id, today.event) || !canBear(t, today)) return false;
  const terms = id === 'order' ? order?.ask(t) : undefined;
  if (id === 'order' && !terms) return false;
  // The rest of an order stands in the order itself.
  Object.assign(event, today.event, terms && { partner: terms.partner, good: terms.good }, { state: 'said' });
  if (id !== 'order') {
    const line = EVENT_WORDS[id].wall?.(factsOf(t, id, event));
    const b = t.bld(event.bld);
    if (line) say(t, `${key}-${event.cycle}`, line, b && tileAt(t, b.x, b.y));
  }
  if (wantsAnswer(id)) book.asked = t.month();
  t.revision++;
  return true;
}
function finish(t: Town, book: NewsBook, one: Known, order: OrderRules) {
  const { id, event } = one;
  if (event.state !== 'said') return;
  // A visit ends when its building is gone.
  const isGone = event.bld !== undefined && !t.bld(event.bld);
  const isOver = isGone || (id === 'wolf' ? !wolfOfferOpen(t, event) : t.month() >= lastMonthOf(id, event));
  // The town was well when it heard of it, and is not any more. Then it is over before it can ruin anybody.
  const isSpared = !isOver && !canBear(t, one);
  const passed = event.taken !== undefined ? 'taken' : 'passed';
  const outcome = id === 'order' ? order.ended(t, event) : isOver || isSpared ? passed : undefined;
  if (outcome) end(t, book, one, outcome, isSpared);
}
/** Called just before a partner comes, so that the price and the road are right on that very tick: a town that has become poor
 * since the last look is spared now. */
export function spareTown(t: Town) {
  const book = newsOf(t);
  if (!book || t.state.money >= NEWS.poor) return;
  for (const one of known(book))
    if (one.event.state === 'said' && mayHurt(one.id)) end(t, book, one, 'passed', true);
}
function end(t: Town, book: NewsBook, { id, key, event }: Known, outcome: Outcome, isSpared: boolean) {
  Object.assign(event, { state: 'over', outcome });
  t.revision++;
  if (id !== 'order') {
    const { ends, spared } = EVENT_WORDS[id];
    const line = (isSpared ? spared : ends)?.(factsOf(t, id, event));
    if (line) say(t, `${key}-${event.cycle}-ends`, line);
  }
  drawAfter(t, book, id, event);
}

// ---------- the answer ----------
const isSame = (a?: TownEvent, b?: TownEvent) => JSON.stringify(a) === JSON.stringify(b);
function isOpenOffer(month: number, { id, event: { state, at, taken } }: Known) {
  const months = EVENTS[id].offer;
  return months !== undefined && state === 'said' && taken === undefined && month < at + months;
}
/** The lamp and buckets stay on their buildings. Neither is a letter waiting for an answer. */
export const hasOpenLetter = (book: NewsBook | undefined, month: number) =>
  known(book).some((one) => wantsAnswer(one.id) && isOpenOffer(month, one));
export const isNewsAsked = (t: Town) => hasOpenLetter(newsOf(t), t.month());
/** Undo must wait its turn too. */
export function canRestoreNewsAnswer(t: Town): boolean {
  const free = t.state.freePlay;
  return (
    !free?.favours ||
    (free.council?.state !== 'asked' &&
      free.order?.state !== 'asked' &&
      free.favours.now?.state !== 'asked' &&
      !isNewsAsked(t))
  );
}
/** The offer that waits for a yes or a no now. */
const openOffer = (t: Town, id: EventId): Known | undefined =>
  known(newsOf(t)).find((one) => one.id === id && isOpenOffer(t.month(), one));
export const mayAnswer = (t: Town, id: EventId) => !!openOffer(t, id);
/** Yes or no to an offer. A yes stays open until its months are over, and then it ends as "taken". A no ends it now. Undo takes
 * either back in the same month. */
export function answerNews(t: Town, id: EventId, yes: boolean): boolean {
  const offer = openOffer(t, id);
  if (!offer) return false;
  const book = newsOf(t)!;
  const { key } = offer;
  const before = structuredClone(book.events);
  const month = t.month();
  if (yes) offer.event.taken = month;
  else {
    Object.assign(offer.event, { state: 'over', outcome: 'refused' });
    drawAfter(t, book, id, offer.event);
  }
  t.revision++;
  const after = structuredClone(book.events);
  t.remember(
    () => {
      if (!canRestoreNewsAnswer(t)) return false;
      // Beer that is there does not go back into the kettle.
      if (yes && EVENTS[id].brings === 'beer' && hasBrewed(t)) return false;
      // What was drawn from the answer goes too. All other news stays as it is.
      for (const one of Object.keys(after) as EventKey[]) {
        if (isSame(before[one], after[one])) continue;
        if (before[one]) book.events[one] = before[one];
        else delete book.events[one];
      }
      // With his yes the town knew a good, and now it does not any more.
      forgetOrders(t.state, t.rules.goods);
      t.revision++;
      return true;
    },
    // Later he has gone home, or he has begun.
    () => t.month() !== month || !isSame(book.events[key], after[key]),
  );
  return true;
}
/** The offer that a notice is about, as long as it is open. */
export const offerOf = (t: Town, key: string): EventId | undefined =>
  known(newsOf(t)).find(
    ({ id, key: name, event }) => key === `${NEWS_KEY}${name}-${event.cycle}` && mayAnswer(t, id),
  )?.id;

// ---------- the page ----------
export function factsOf(t: Town, id: EventId, event: TownEvent): EventFacts {
  const [from, to] = spanOf(id, event);
  const { partner = partnersOf(t.map)[0], good = 'grain', about = good } = event;
  const { change } = EVENTS[id];
  const way = change && 'parts' in change ? (change.way ?? 'buy') : 'buy';
  const usual = priceOf(t, good, way);
  // The panel, the quote and the driver ask the same.
  const price = priceNow(t, partner, good, way, Math.max(from, t.month()));
  // An older Stern town may already have heard of an offer that includes a month without carts.
  const openMonths =
    id === 'thanks' ? Array.from({ length: to - from }, (_, i) => monthOfYear(from + i)) : [];
  const open = openMonths.filter((month) => !isWinterRoad(t, month));
  return {
    partner,
    good,
    about,
    from: monthOfYear(from),
    to: monthOfYear(to),
    price,
    usual,
    ...(marketOf(t) && { isAbout: true as const }),
    ...(open.length !== openMonths.length && { openMonths: open }),
  };
}

/** The words about a price promised before Stern stopped making offers for the winter months. */
export function winterPriceNotice(t: Town, key: string): string | undefined {
  if (!key.startsWith(`${NEWS_KEY}thanks-`)) return;
  const entry = newsEntries(t).find(({ key: name, event }) => key === `${NEWS_KEY}${name}-${event.cycle}`);
  if (entry?.facts.openMonths) return EVENT_WORDS.thanks.wall?.(entry.facts);
}
/** What the page "Goods and trade" shows beside the order of the year, the newest one first: only what has to do with a
 * partner. */
export const newsEntries = (t: Town) =>
  known(newsOf(t))
    .flatMap(({ id, key, event }) =>
      // A question goes with its answer.
      id !== 'order' && event.partner && event.state === 'said' && event.taken === undefined
        ? [{ id, key, facts: factsOf(t, id, event), event }]
        : [],
    )
    .sort((a, b) => b.event.at - a.event.at);
