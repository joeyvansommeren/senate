// The town council. From the rank Municipium on it asks for one work a year, on a quiet day, and the player may say no
// without harm. Three people want different things: sometimes two of them ask, and the town does one. They remember it.
import { COUNCIL, COUNCIL_MEMBERS, COUNCIL_WANTS, SAME_KIND, STAGE_WORKS } from '../data/council';
import { STORY_EVERY } from '../data/story';
import { COUNCIL_NOTICES, COUNCIL_WORDS } from '../data/text/council';
import { STREETS } from '../data/text/twoStreets';
import { MONTH } from '../data/year';
import { piecesOf } from './beautyLayout';
import { beginAltar, COUNCIL_WORKS, type CouncilOffer, prepareHall } from './councilWorks';
import { crossingsOf } from './crossingLine';
import { heardThisMonth, isNewsAsked } from './events';
import { lastBurnt } from './fire';
import { isHidden, isToolHidden, mayOthersAsk, othersAsked } from './hidden';
import { monthlyBalance } from './money';
import { rankOf } from './rank';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { askStreets, builtByHand, isStreetVote, streetsNow, visitStreet, waitingStreet } from './twoStreets';
import type { Council, CouncilAsk, CouncilMember, CouncilStone, CouncilWork } from './types';

const YEAR = 12;
export const councilOf = (t: Town): Council | undefined => t.state.freePlay?.council;
const newCouncil = (since: number): Council => ({
  since,
  met: -1,
  asks: [],
  state: 'quiet',
  chosen: 0,
  from: 0,
  made: [],
  memory: {},
  stones: [],
});

// ---------- what they ask ----------
export const offerOf = (t: Town, ask: CouncilAsk): CouncilOffer | undefined =>
  COUNCIL_WORKS[ask.work].offer(t, ask);
function askFor(
  t: Town,
  { stones }: Council,
  member: CouncilMember,
  work: CouncilWork,
): CouncilAsk | undefined {
  const [wanted] = COUNCIL_WORKS[work].find(t);
  const nth = stones.filter((stone) => stone.member === member && stone.work === work).length;
  return wanted && { member, nth, ...wanted };
}
const kindOf = (work: CouncilWork) => SAME_KIND[work] ?? work;
/** Did he ask for this kind of thing a short time ago? The next stage of a great work is not the same thing again. */
const askedLately = (t: Town, { asked = [] }: Council, member: CouncilMember, work: CouncilWork) =>
  !STAGE_WORKS.includes(work) &&
  asked.some(
    (one) =>
      one.member === member && kindOf(one.work) === kindOf(work) && t.month() - one.month < COUNCIL.again,
  );
/** The dearest wish of this member that the town lacks and can pay. Nobody asks for the same thing twice in a row, if he has
 * another wish. */
function wishOf(t: Town, council: Council, member: CouncilMember, others: CouncilAsk[]) {
  const last = council.memory[member]?.work;
  const open = COUNCIL_WANTS[member].filter(
    (work) => !askedLately(t, council, member, work) && !isToolHidden(t, work),
  );
  const wants = open.filter((work) => work !== last);
  if (last && open.includes(last)) wants.push(last);
  for (const work of wants) {
    // Two who want the same thing do not have to fight about it.
    if (others.some((other) => other.work === work)) continue;
    const ask = askFor(t, council, member, work);
    if (ask) return ask;
  }
  return undefined;
}
/** Who saw another one win goes first, and then who has waited longest. A "no" was an answer to the work, so somebody else
 * has a turn. */
function inTurn({ memory }: Council): CouncilMember[] {
  const lost = (member: CouncilMember) => Number(memory[member]?.got === 'passed');
  const last = (member: CouncilMember) => memory[member]?.month ?? -1;
  return [...COUNCIL_MEMBERS].sort(
    (a, b) =>
      lost(b) - lost(a) || last(a) - last(b) || COUNCIL_MEMBERS.indexOf(a) - COUNCIL_MEMBERS.indexOf(b),
  );
}
const hungryHomes = (t: Town) => t.state.blds.filter((b) => b.live && b.hungry > 0).length;
/** With a full chest the largest wish is heard first. */
function largestWish(t: Town, council: Council): CouncilAsk[] {
  const wishes = inTurn(council).flatMap((member) => wishOf(t, council, member, []) ?? []);
  const cost = (ask: CouncilAsk) => offerOf(t, ask)?.coins ?? 0;
  return wishes.sort((a, b) => cost(b) - cost(a)).slice(0, 1);
}
function asksOf(t: Town, council: Council, isRich = false): CouncilAsk[] {
  if (hungryHomes(t) >= COUNCIL.hungry) {
    const shop = askFor(t, council, 'avillius', 'food');
    return shop ? [shop] : [];
  }
  if (isRich) return largestWish(t, council);
  const most = council.met >= 0 && meetingNow(t, council) % COUNCIL.twoEvery ? 2 : 1;
  const asks: CouncilAsk[] = [];
  for (const member of inTurn(council)) {
    const ask = wishOf(t, council, member, asks);
    if (ask) asks.push(ask);
    if (asks.length === most) break;
  }
  return asks;
}

/** What they would ask for today. To look for it takes some milliseconds. */
export function wishesOf(t: Town): CouncilAsk[] {
  const council = councilOf(t);
  return council ? asksOf(t, council) : [];
}

// ---------- the answer ----------
/** Until the next council meets. "No" can still become "yes". */
export const canAnswerCouncil = (t: Town) => ['asked', 'refused'].includes(councilOf(t)?.state ?? '');
/** The work that the player said yes to, this year. */
export function takenAsk(t: Town): CouncilAsk | undefined {
  const council = councilOf(t);
  return council?.state === 'taken' || council?.state === 'done' ? council.asks[council.chosen] : undefined;
}
/** "We do it": the town pays and builds, at the place that they showed. Gives the reason if that is not possible. */
export function doCouncilWork(t: Town, chosen: number): string {
  const council = councilOf(t);
  const ask = council?.asks[chosen];
  if (!council || !ask || !canAnswerCouncil(t)) return '';
  const offer = offerOf(t, ask);
  if (!offer) return COUNCIL_WORDS.gone;
  if (offer.why) return offer.why;
  if (offer.isByHand) return COUNCIL_WORDS.byHand;
  const paired = isStreetVote(t, council);
  const waiting = paired && waitingStreet(streetsNow(t, council)?.[1 - chosen]);
  if (paired && !waiting) return STREETS.changed;
  if (waiting) t.beginStroke();
  const ids = COUNCIL_WORKS[ask.work].build(t, ask);
  if (waiting) {
    const note = t.state.freePlay!.twoStreets!;
    if (ids.length) {
      note.waiting = waiting;
      t.remember(() => {
        // After the council gives thanks, Undo removes the square but cannot reopen that vote.
        if (council.state === 'taken' && council.made === ids) delete note.waiting;
      });
    }
    t.endStroke();
  }
  if (!ids.length) return COUNCIL_WORDS.gone;
  take(t, council, chosen, ids);
  return '';
}
function take(t: Town, council: Council, chosen: number, ids: number[]) {
  Object.assign(council, { state: 'taken', chosen, made: ids });
  t.revision++;
}
export function refuseCouncil(t: Town) {
  const council = councilOf(t);
  if (council?.state !== 'asked') return;
  council.state = 'refused';
  t.revision++;
}

// ---------- the year ----------
/** The number of this year, counted from their first day. */
const meetingNow = (t: Town, council: Council) => Math.floor((t.month() - council.since) / YEAR);
/** The player may have chosen another place, or removed part of a garden. */
export function councilPlace(t: Town, ids: number[]) {
  for (const id of ids) {
    const b = t.bld(id);
    if (b) return b.y * t.map.size + b.x;
    const place = crossingsOf(t).find((c) => c.id === id)?.from ?? piecesOf(t).find((p) => p.id === id)?.tile;
    if (place !== undefined) return place;
  }
}
const exists = (t: Town, ids: number[]) => councilPlace(t, ids) !== undefined;
/** Stones of works that are still there. */
export const stonesOf = (t: Town): CouncilStone[] =>
  councilOf(t)?.stones.filter(({ ids }) => exists(t, ids)) ?? [];
export const stoneOn = (t: Town, id: number) => councilOf(t)?.stones.find(({ ids }) => ids.includes(id));

function anotherQuestion(t: Town) {
  const { order, favours } = t.state.freePlay ?? {};
  return order?.state === 'asked' || favours?.now?.state === 'asked' || (!!favours && isNewsAsked(t));
}

/** No roof burnt in the last weeks, nobody is in debt, no letter waits for an answer, and the sign writer has nothing important to say. */
export function isQuietDay(t: Town) {
  if (!mayOthersAsk(t)) return false;
  const { queue, fire, visits } = t.state.freePlay!;
  const burnt = visits ? lastBurnt(t) : fire?.burnt && fire.month;
  return (
    (burnt === undefined || t.month() - burnt >= COUNCIL.afterFire) &&
    !anotherQuestion(t) &&
    !heardThisMonth(t) &&
    t.state.money >= 0 &&
    !queue.some(({ kind }) => kind === 'important' || kind === 'deed')
  );
}

/** Called at each look of the sign writer. */
export function stepCouncil(t: Town) {
  const book = t.state.freePlay!;
  if (isHidden(t, 'council') && book.council?.state !== 'taken') return;
  if (book.twoStreets?.waiting) visitStreet(t);
  const rank = rankOf(t);
  const isDay = t.state.tick % MONTH === COUNCIL.sitsAt;
  if (rank === COUNCIL.rank - 1 && isDay && !book.seen.includes(EARLY) && isQuietDay(t)) {
    book.seen.push(EARLY);
    addNotice(t, book, 'news', EARLY, COUNCIL_NOTICES.early);
  }
  if (rank < COUNCIL.rank) return;
  book.council ??= newCouncil(t.month() + 1);
  const { council } = book;
  if (council.state === 'asked') lookAround(t, council);
  if (council.state === 'taken') watchWork(t, council);
  if (!isDay) {
    const until = COUNCIL.sitsAt - (t.state.tick % MONTH);
    if (
      until > 0 &&
      until % STORY_EVERY === 0 &&
      meetingNow(t, council) > council.met &&
      council.state !== 'taken'
    )
      prepareHall(t, until / STORY_EVERY - 1);
    return;
  }
  watchBuilding(t, council);
  const isNewYear = meetingNow(t, council) > council.met && council.state !== 'taken';
  if ((isNewYear || meetsSooner(t, council)) && isQuietDay(t)) meet(t, council, isNewYear);
}
const EARLY = 'council-early';

/** The work of this year is done, and there are coins left: the player may ask them for another wish. */
/** One question at a time: not while a partner waits for his answer. */
export const canCall = (t: Town) =>
  !anotherQuestion(t) && councilOf(t)?.state === 'done' && t.state.freePlay?.bench?.offered !== t.month();
/** Gives true if they have one. */
export function callCouncil(t: Town): boolean {
  const council = councilOf(t);
  if (!council || !canCall(t)) return false;
  const [ask] = wishesOf(t);
  if (!ask) return false;
  Object.assign(council, { asks: [ask], state: 'asked', chosen: 0, made: [], from: t.state.next });
  writeDown(t, council);
  t.revision++;
  return true;
}

/** The chest is full, and they asked the last time some months ago: why wait for the next year? Builders of a great work
 * go on while the others speak. */
function meetsSooner(t: Town, { state, asked = [], asks, chosen }: Council) {
  // The quick square must not bring a second request forward. The annual sitting and a call
  // from the mayor still stand. A street short of food never has to wait for the letter.
  if (t.state.freePlay?.twoStreets?.waiting && hungryHomes(t) < COUNCIL.hungry) return false;
  const { coins, income, after } = COUNCIL.rich;
  return (
    (state === 'done' || (state === 'taken' && STAGE_WORKS.includes(asks[chosen].work))) &&
    t.month() - (asked.at(-1)?.month ?? 0) >= after &&
    t.state.money >= Math.max(coins, income * monthlyBalance(t))
  );
}
/** What they asked for now, for the next three years. */
function writeDown(t: Town, council: Council) {
  const { visits, news } = t.state.freePlay!;
  if (visits && news) news.councilAskedAt = t.state.tick;
  const lately = (council.asked ?? []).filter(({ month }) => t.month() - month < COUNCIL.again);
  council.asked = [
    ...lately,
    ...council.asks.map(({ member, work }) => ({ member, work, month: t.month() })),
  ];
}

function meet(t: Town, council: Council, isNewYear: boolean) {
  if (council.state === 'asked' || council.state === 'refused') remember(t, council, undefined);
  const ordinary = asksOf(t, council, !isNewYear);
  const pair =
    !isNewYear &&
    t.state.freePlay?.twoStreets &&
    ordinary.length &&
    hungryHomes(t) < COUNCIL.hungry &&
    !askedLately(t, council, 'herennia', 'square') &&
    !askedLately(t, council, 'avillius', 'square')
      ? askStreets(t, council)
      : undefined;
  const asks = pair ?? ordinary;
  if (!asks.length && council.state === 'taken') return;
  if (council.state === 'taken') {
    const { asks: now, chosen, made } = council;
    council.building = [...(council.building ?? []), { ask: now[chosen], made }];
  }
  // Who got a "no" has it in his memory now, and does not get it twice.
  if (council.state !== 'quiet') Object.assign(council, { state: 'quiet', asks: [], made: [] });
  if (!asks.length) return;
  othersAsked(t);
  // A first wish that went away gives its year back, and still they have met.
  const isFirst = council.met < 0 && !council.asked?.length;
  Object.assign(council, {
    met: meetingNow(t, council),
    asks,
    state: 'asked',
    chosen: 0,
    from: t.state.next,
  });
  writeDown(t, council);
  t.revision++;
  const [one, other] = asks;
  const text = pair
    ? STREETS.notice
    : other
      ? COUNCIL_NOTICES.two(one, other)
      : !isNewYear
        ? COUNCIL_NOTICES.sooner(one)
        : isFirst
          ? COUNCIL_NOTICES.first(one)
          : COUNCIL_NOTICES.one(one);
  addNotice(t, t.state.freePlay!, 'important', `${ASKED}${t.month()}`, text);
}
const ASKED = 'council-asked-';
/** Does this notice lead to the card of the council? */
export const isCouncilNotice = (key: string) => key.startsWith(ASKED);
/** The question of the last meeting is open, or a part of it. A save from before they wrote down what they asked says no
 * month. */
export function stillAsking(t: Town, key: string) {
  const council = councilOf(t);
  if (council?.state !== 'asked' || !council.asks.length) return false;
  const last = council.asked?.at(-1);
  return !last || key === ASKED + last.month;
}

/** While the question is open: perhaps the player builds the thing himself, in a place that he likes more. And what is of no
 * use any more, nobody asks for. */
function lookAround(t: Town, council: Council) {
  // A square built on a third street is neither answer. Never silently give it to the first member.
  if (isStreetVote(t, council)) {
    const own = builtByHand(t, council);
    if (own) return take(t, council, own.chosen, own.ids);
    if (t.state.tick % MONTH === COUNCIL.sitsAt && !streetsNow(t, council)) {
      Object.assign(council, { state: 'quiet', asks: [] });
      t.revision++;
    }
    return;
  }
  for (const [i, ask] of council.asks.entries()) {
    const ids = COUNCIL_WORKS[ask.work].own(t, ask, council.from);
    if (!ids.length) continue;
    take(t, council, i, ids);
    return;
  }
  if (t.state.tick % MONTH !== COUNCIL.sitsAt) return;
  const asks = council.asks.filter((ask) => offerOf(t, ask));
  if (asks.length === council.asks.length) return;
  council.asks = asks;
  // Who has not read the notice yet must not hear of a wish that is gone.
  if (asks.length) {
    const { queue, wall } = t.state.freePlay!;
    const key = ASKED + council.asked?.at(-1)?.month;
    for (const notice of [...queue, ...wall])
      if (notice.key === key) notice.text = COUNCIL_NOTICES.one(asks[0]);
  }
  // Nothing is left, so they may think of something else in the same year.
  if (!asks.length) Object.assign(council, { state: 'quiet', met: council.met - 1 });
  t.revision++;
}

function reopenWork(t: Town, council: Council, from = council.from) {
  if (isStreetVote(t, council)) delete t.state.freePlay!.twoStreets!.waiting;
  if (t.state.freePlay?.favours && anotherQuestion(t)) return;
  Object.assign(council, { state: 'asked', chosen: 0, made: [], from });
  t.revision++;
}

function watchWork(t: Town, council: Council) {
  const ask = council.asks[council.chosen];
  // He took it back with Undo, or removed it: the question is open again.
  if (!exists(t, council.made)) {
    reopenWork(t, council, t.state.next);
    return;
  }
  beginAltar(t, ask);
  // Undo took back the stage: then the question is open again too.
  if (COUNCIL_WORKS[ask.work].isTakenBack?.(t, ask, council.made)) {
    reopenWork(t, council);
    return;
  }
  // The day after, so that a garden is not old news before its first flower.
  if (t.state.tick % MONTH !== COUNCIL.sitsAt) return;
  if (COUNCIL_WORKS[ask.work].isIdle?.(t, ask, council.made)) {
    // It serves nobody, so they ask again. Otherwise they would wait for thanks that never come.
    reopenWork(t, council);
    return;
  }
  if (!COUNCIL_WORKS[ask.work].isDone(t, ask, council.made)) return;
  council.state = 'done';
  remember(t, council, ask.member);
  thank(t, council, ask, council.made);
}
/** It stands: a stone, and a word from who asked for it. */
function thank(t: Town, council: Council, ask: CouncilAsk, made: number[]) {
  t.revision++;
  const { member, work } = ask;
  // A great work has one stone for each member, and it gets the date of the last stage.
  const others = council.stones.filter(
    (one) => one.member !== member || !one.ids.some((id) => made.includes(id)),
  );
  council.stones = [...others, { member, work, ids: made, month: t.month() }];
  const place = councilPlace(t, made);
  const key = `council-done-${t.month()}-${work}`;
  addNotice(t, t.state.freePlay!, 'important', key, COUNCIL_NOTICES.done(ask), place);
}
/** The great works that go on while the council speaks about something else. */
function watchBuilding(t: Town, council: Council) {
  const { building } = council;
  if (!building) return;
  const left = building.filter(({ ask, made }) => {
    const def = COUNCIL_WORKS[ask.work];
    // It is gone, it serves nobody, or Undo took the stage back.
    if (!exists(t, made) || def.isTakenBack?.(t, ask, made) || def.isIdle?.(t, ask, made)) return false;
    if (!def.isDone(t, ask, made)) return true;
    council.memory[ask.member] = { month: t.month(), work: ask.work, got: 'done' };
    thank(t, council, ask, made);
    return false;
  });
  if (left.length) council.building = left;
  else delete council.building;
}

function remember(t: Town, council: Council, winner: CouncilMember | undefined) {
  for (const { member, work } of council.asks) {
    const got = member === winner ? 'done' : winner ? 'passed' : 'refused';
    council.memory[member] = { month: t.month(), work, got, ...(got === 'passed' && { other: winner }) };
  }
}
