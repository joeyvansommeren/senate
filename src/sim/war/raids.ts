// Who is on his way, what the town knows of it, and what it answers. A raid is announced a year before it comes, and it has a cause that
// one can take away. Nobody comes to a town at peace.

import { canBurn } from '../../data/fire';
import { GOOD_DEFS, LOAD } from '../../data/goods';
import { textHash } from '../../data/hash';
import { RAID_NEWS } from '../../data/text/war';
import { BRINGS, ENEMIES, ENEMY_IDS, ENGINES, type Enemy, type Engine } from '../../data/war/enemies';
import { ANSWER, BANDS, QUARREL, RAIDS } from '../../data/war/rules';
import { BAND } from '../../data/war/units';
import { SHUT } from '../../data/war/walls';
import { MONTH, SCHEDULE } from '../../data/year';
import { today } from '../calendar';
import { coinTotal, note } from '../coins';
import { moveOld } from '../fresh';
import { countUsed } from '../goods';
import { tileAt, xyOf } from '../ground';
import { countPeople } from '../homes';
import { burnDown } from '../ruins';
import { shareWorkers } from '../staff';
import { addNotice } from '../story/wall';
import type { Town } from '../town';
import type { Band, Bld, Good, PastRaid, Raid, RaidAnswer, WarBook } from '../types';
import { beginLots } from './armoury';
import { callBands, lookAtBands, whoStands } from './bands';
import { beginFight } from './battle';
import { isArmed, isDrillWinter, isReady, seesFar, training, warOf } from './book';
import { type Field, findFields } from './field';
import { headsOf, theirBands } from './odds';
import { payPensions } from './pension';
import {
  beginQuarrel,
  canMakePeace,
  countVisit,
  keepWord,
  mayQuarrel,
  peaceNeeds,
  stepQuarrel,
} from './quarrel';
import { beginPeace, turnYear } from './setting';
import { breakWall, hasBricks, isBehindWall, isClosed, meetsWall, strengthOf, wallsOf } from './walls';

export const raidOf = (t: Town): Raid | undefined => warOf(t)?.coming;
export const monthsToRaid = (t: Town, raid: Raid) => raid.due - t.month();
/** Their day is over and they are still here: before a shut gate they wait three weeks. */
export const isAtGate = (t: Town, raid: Raid) => raid.waits !== undefined || monthsToRaid(t, raid) < 0;
/** The number is known, and the town must say something. */
export const isAsked = (t: Town, raid: Raid) => !!raid.seen || monthsToRaid(t, raid) <= RAIDS.told.number;
export const readyBands = (t: Town): Band[] => warOf(t)?.bands.filter(isReady) ?? [];

export function say(
  t: Town,
  key: string,
  text: string,
  place?: number,
  kind: 'important' | 'news' = 'important',
) {
  addNotice(t, t.state.freePlay!, kind, `raid-${key}`, text, place);
}
const placeOf = (t: Town, id: number) => {
  const b = t.bld(id);
  return b && tileAt(t, b.x, b.y);
};

// ---------- who comes ----------
const unitsIn = (b: Bld) => Object.values(b.stock).reduce((sum, n) => sum + n, 0);
/** They come for the fullest store. */
export const fullestStore = (t: Town, isMeant: (b: Bld) => boolean = () => true): Bld | undefined =>
  t
    .listOf('what they want', ['granary', 'store'])
    .filter((b) => !b.site && unitsIn(b) > 0 && isMeant(b))
    .reduce<Bld | undefined>((best, b) => (!best || unitsIn(b) > unitsIn(best) ? b : best), undefined);

/** What they want behind a closed wall: the fullest store there, else a home. */
export const heldGoal = (t: Town): Bld | undefined =>
  fullestStore(t, (b) => isBehindWall(t, b)) ??
  t.state.blds.find((b) => b.kind === 'plot' && b.live && isBehindWall(t, b));

const paceOf = (book: WarBook) => RAIDS.setting[book.setting === 'wars' ? 'wars' : 'raids'];
/** The last ones ran from our spears, and we still have some. */
export const isFeared = (book: WarBook) =>
  !!book.past.at(-1)?.spears && book.bands.some((b) => b.unit === 'spearman' && isReady(b));
export function menFor(t: Town, book: WarBook, who: Enemy = 'road') {
  const { step, most } = paceOf(book);
  const { quarrel } = book;
  const more = quarrel?.who === who ? quarrel.visits * QUARREL.grows : 0;
  const bands =
    Math.min(QUARREL.most, Math.min(most, Math.floor(countPeople(t) / step)) + more) -
    (isFeared(book) ? ANSWER.spears.fewer : 0) -
    (ENEMIES[who].fewer ?? 0);
  return BAND * Math.max(1, bands);
}
/** Who has had the road band before his gate may hear of others. */
function whoComes(t: Town, book: WarBook, seed: number): Enemy | undefined {
  const isOpen = (one: Enemy) =>
    coinTotal(t, 'sold') >= ENEMIES[one].sold &&
    (!ENEMIES[one].setting || (ENEMIES[one].setting === book.setting && book.past.length > 0)) &&
    (!ENEMIES[one].map || ENEMIES[one].map === t.map.key) &&
    (!ENEMIES[one].quarrel || mayQuarrel(t, book, one));
  const list = ENEMY_IDS.filter(isOpen);
  return list[seed % Math.max(1, list.length)];
}
/** They looked at the wall, and bring what it asks for. In the open nobody builds a ram. */
function bringsNow(t: Town, { who, men }: Raid): Engine[] {
  if (!ENEMIES[who].builds || !isClosed(t)) return [];
  const groups = Math.ceil(men / BAND);
  const has = { ladders: true, ram: hasBricks(t), onager: wallsOf(t).some(({ kind }) => kind === 'tower') };
  return ENGINES.filter((one) => has[one] && groups >= BRINGS[one]);
}
function look(t: Town, book: WarBook) {
  const now = t.month();
  const last = book.past.at(-1);
  // The day comes in this same month of another year.
  if (RAIDS.never.includes(today(t).month)) return;
  if (now - book.since < RAIDS.notBefore || countPeople(t) < RAIDS.people) return;
  if (now < (book.rests ?? 0)) return;
  const { quarrel } = book;
  // Who has a quarrel does not wait for a good day. He is only not here every month.
  if (quarrel && last && now - last.month < QUARREL.rest) return;
  const more = last ? (ANSWER.rest[last.how] ?? 0) + (last.spears ? ANSWER.spears.rest : 0) : 0;
  if (!quarrel && last !== undefined && now - last.month < paceOf(book).rest + more) return;
  const seed = textHash(t.state.freePlay!.start ?? 0, 'raid', now);
  if (!quarrel && seed / 2 ** 32 >= RAIDS.chance) return;
  const aim = fullestStore(t);
  const who = quarrel?.who ?? whoComes(t, book, seed);
  if (!aim || !who) return;
  if (ENEMIES[who].quarrel) beginQuarrel(t, book, who);
  const men = menFor(t, book, who);
  // They look at the wall from the hill. With so many men at its gates and towers it is not worth a year of hunger.
  if (isClosed(t) && men <= strengthOf(t, 0)) {
    const past: PastRaid = { who, month: now, men, how: 'passed' };
    book.past.push(past);
    countVisit(t, book, past);
    say(t, `passed-${now}`, RAID_NEWS[who].passed(men), t.map.gate, 'news');
    return;
  }
  book.coming = {
    who,
    seed: textHash(seed, 'day'),
    told: now,
    due: now + RAIDS.told.cause,
    men,
    aim: aim.id,
  };
  say(t, `cause-${now}`, quarrel ? RAID_NEWS[who].again : RAID_NEWS[who].cause, t.map.gate);
}
/** Each month one step nearer. */
function goOn(t: Town, book: WarBook, raid: Raid) {
  const left = monthsToRaid(t, raid);
  const isSeen = left === RAIDS.told.smoke && seesFar(t);
  if (left === RAIDS.told.smoke && !isSeen)
    say(t, `smoke-${raid.due}`, RAID_NEWS[raid.who].smoke, undefined, 'news');
  if (isSeen || (left === RAIDS.told.number && !raid.seen)) {
    if (isSeen) raid.seen = true;
    raid.men = menFor(t, book, raid.who);
    const brings = bringsNow(t, raid);
    if (brings.length) raid.brings = brings;
    say(
      t,
      `ask-${raid.due}`,
      RAID_NEWS[raid.who].ask(headsOf(raid), t.bld(raid.aim)!.kind, isFeared(book), left),
      placeOf(t, raid.aim),
    );
  }
  if (left === BANDS.called) {
    // Who says nothing has a captain who does.
    raid.answer ??= readyBands(t).length ? 'go' : 'give';
    if (raid.answer === 'go' || raid.answer === 'shut') callBands(t, readyBands(t), true);
    if (raid.answer === 'shut') shareWorkers(t);
  }
  // They are seen on the road. Who is outside now stays there, and so do the carts.
  if (!left && raid.answer === 'shut' && !answerProblem(t, raid, 'shut')) shutGates(t, true);
}
/** Every gate at once. The streets on both sides are apart until they open. */
function shutGates(t: Town, shut: boolean) {
  const book = warOf(t)!;
  if (!!book.shut === shut) return;
  if (shut) {
    book.shut = true;
    // The same as in a fight: see beginFight().
    t.clearUndo();
  } else delete book.shut;
  // A bar is no change of a street, so the ways must be told.
  t.distances.clear();
  t.net = null;
  t.rebuild(true);
}
export function leave(
  t: Town,
  book: WarBook,
  raid: Raid,
  how: PastRaid['how'],
  more: Partial<PastRaid> = {},
) {
  delete book.coming;
  const past: PastRaid = { who: raid.who, month: t.month(), men: raid.men, how, ...more };
  book.past.push(past);
  const called = book.bands.filter((b) => b.called);
  if (called.length) callBands(t, called, false);
  t.revision++;
  openGates(t);
  countVisit(t, book, past);
}
/** The fight is over, or they went. */
export const openGates = (t: Town) => shutGates(t, false);

// ---------- the answers ----------
export const priceOfPeace = (t: Town, { men, who }: Raid) =>
  10 *
  Math.round(
    (men * (ENEMIES[who].pay ?? ANSWER.pay.coins) * ANSWER.pay.dearer ** (warOf(t)?.paid ?? 0)) / 10,
  );
/** What the talk asks for, and what the town has of it. */
export const talkNeeds = (t: Town, { men, who }: Raid) => peaceNeeds(t, who, men);
/** Why the town cannot say this now. */
export type AnswerProblem = 'early' | 'talk' | 'coins' | 'bands' | 'open' | 'noWall';
export function answerProblem(t: Town, raid: Raid, answer: RaidAnswer): AnswerProblem | undefined {
  if (answer === 'talk') {
    return canMakePeace(t, talkNeeds(t, raid));
  }
  if (!isAsked(t, raid)) return 'early';
  if (answer === 'pay') return t.state.money - priceOfPeace(t, raid) < t.creditLimit ? 'coins' : undefined;
  if (answer === 'shut') {
    if (!wallsOf(t).length) return 'noWall';
    return isClosed(t) ? undefined : 'open';
  }
  return answer === 'go' && !readyBands(t).length ? 'bands' : undefined;
}
function spend(t: Town, coins: number) {
  t.state.money -= coins;
  note(t, 'raids', -coins);
}
/** The grounds on which we may meet them. Without a signal tower nobody sees them early enough to choose. */
export function fieldsFor(t: Town, raid: Raid): Field[] {
  if (!seesFar(t)) return [];
  const ours = Math.max(1, readyBands(t).length, warOf(t)!.bands.filter((b) => b.called).length);
  const fields = findFields(t, t.bld(raid.aim), Math.max(ours, theirBands(raid).length));
  return fields.length > 1 ? fields : [];
}
export function chooseField(t: Town, middle: number): boolean {
  const raid = raidOf(t);
  if (
    !raid ||
    !isAsked(t, raid) ||
    warOf(t)!.fight ||
    !fieldsFor(t, raid).some((one) => one.middle === middle)
  )
    return false;
  raid.field = middle;
  t.revision++;
  return true;
}
export function answerRaid(t: Town, answer: RaidAnswer): boolean {
  const book = warOf(t);
  const raid = book?.coming;
  if (!book || !raid || book.fight || answerProblem(t, raid, answer)) return false;
  if (answer === 'talk') {
    const needs = talkNeeds(t, raid);
    // First the gates, for the families come through them.
    openGates(t);
    const door = keepWord(t, needs);
    // With a quarrel the peace itself has the word.
    if (!book.quarrel) say(t, `talk-${t.month()}`, RAID_NEWS[raid.who].talk, door);
    leave(t, book, raid, 'talk', { coins: needs.coins });
    return true;
  }
  if (answer === 'pay') {
    const coins = priceOfPeace(t, raid);
    spend(t, coins);
    book.paid++;
    leave(t, book, raid, 'pay', { coins });
    say(t, `pay-${t.month()}`, RAID_NEWS[raid.who].pay(coins));
    return true;
  }
  if (raid.waits !== undefined) {
    if (answer === 'shut') return false;
    // They sit before the gate already, so it happens today.
    raid.answer = answer;
    delete raid.waits;
    const goes = answer === 'go' ? whoStands(t, readyBands(t)) : [];
    if (goes.length) {
      callBands(t, goes, true);
      openGates(t);
      beginFight(t, book, raid, goes);
    } else takeTheirs(t, book, raid);
    return true;
  }
  raid.answer = answer;
  // The month of the call has come already.
  const isCall = monthsToRaid(t, raid) <= BANDS.called;
  const isOut = answer === 'go' || answer === 'shut';
  if (isCall) callBands(t, isOut ? readyBands(t) : book.bands.filter((b) => b.called), isOut);
  if (isCall && !monthsToRaid(t, raid)) shutGates(t, answer === 'shut');
  if (isCall) shareWorkers(t);
  t.revision++;
  return true;
}

/** What they can carry. */
export const loadsFor = ({ men }: Raid) => Math.ceil(men / ANSWER.give.men);
/** They load what they can carry from the place that they came for, or only this good. Gives the loads, and what they would have brought at
 * the gate. */
export function takeLoads(t: Town, id: number, loads: number, only?: Good) {
  const b = t.bld(id);
  if (!b) return { loads: 0, worth: 0 };
  const goods = (Object.entries(b.stock) as [Good, number][])
    .filter(([good]) => !only || good === only)
    .sort((one, other) => other[1] - one[1]);
  let left = loads * LOAD;
  let worth = 0;
  for (const [good, there] of goods) {
    const units = Math.min(left, Math.floor(there));
    if (units <= 0) continue;
    b.stock[good] = there - units;
    if (good === 'vegetables') moveOld(b, units);
    countUsed(t, good, units);
    left -= units;
    worth += (units / LOAD) * (GOOD_DEFS[good].sells ?? GOOD_DEFS[good].costs ?? 0);
  }
  return { loads: (loads * LOAD - left) / LOAD, worth: Math.round(worth) };
}

// ---------- time ----------
/** Each tick, after the works. */
export function stepWar(t: Town, tickOfMonth: number) {
  const book = warOf(t);
  if (!book) return;
  // The fight that they waited for is over.
  if (book.next === 'peace' && !book.fight) beginPeace(t, book);
  const { coming } = book;
  if (coming && !t.bld(coming.aim)) {
    // The store is gone, so they want the next one. With nothing to fetch nobody comes.
    const aim = fullestStore(t);
    if (aim) coming.aim = aim.id;
    else if (coming.waits === undefined) leave(t, book, coming, 'left');
  }
  if (tickOfMonth === SCHEDULE.taxes) {
    if (today(t).month === 1) {
      turnYear(t, book);
      payPensions(t);
    }
    stepQuarrel(t, book, today(t).month);
    book.hurt = book.hurt.filter(({ until }) => until > t.month());
    if (!isArmed(t)) return;
    lookAtBands(t);
    const half = isDrillWinter(t) ? 2 : 1;
    for (const band of training(t)) band.drill += half;
    beginLots(t);
    // Who is healed, who learned enough and who is new: all of that changes who is at work.
    if (book.bands.length || book.stone.length) shareWorkers(t);
    return;
  }
  if (!isArmed(t)) return;
  if (tickOfMonth === RAIDS.looksAt) {
    // A shop that was built in this month, or a band that was formed, does not wait for the next one.
    beginLots(t);
    if (book.coming) goOn(t, book, book.coming);
    else look(t, book);
  }
  const raid = book.coming;
  if (raid?.waits !== undefined) {
    if (t.state.tick >= raid.waits) goHome(t, book, raid);
    return;
  }
  if (tickOfMonth !== RAIDS.day || !raid || t.month() < raid.due) return;
  const goes = whoStands(
    t,
    book.bands.filter((b) => b.called),
  );
  if (book.shut && standBefore(t, raid, goes)) return;
  if ((raid.answer === 'go' || raid.answer === 'shut') && goes.length) {
    beginFight(t, book, raid, goes);
    return;
  }
  takeTheirs(t, book, raid);
}
/** Nobody stops them. They carry off what they came for. */
function takeTheirs(t: Town, book: WarBook, raid: Raid) {
  const taken = takeLoads(t, raid.aim, loadsFor(raid));
  const { aim } = raid;
  leave(t, book, raid, 'give', taken);
  say(t, `give-${t.month()}`, RAID_NEWS[raid.who].give(taken.loads), placeOf(t, aim));
}
// ---------- before a shut gate ----------
/** They are many enough to try the wall. */
export const triesWall = (t: Town, raid: Raid, men: number) =>
  raid.men > (raid.brings?.length ? SHUT.triesWith : SHUT.tries) * strengthOf(t, men);
/** The day on which they stand before the wall. True if that is all for today. */
function standBefore(t: Town, raid: Raid, goes: Band[]): boolean {
  const goal = heldGoal(t);
  // Something of the ring went away since they were seen.
  if (!goal || !isClosed(t)) return false;
  const men = goes.reduce((sum, { men }) => sum + men.length, 0);
  if (!triesWall(t, raid, men)) {
    raid.waits = t.state.tick + SHUT.waits;
    say(t, `sit-${raid.due}`, RAID_NEWS[raid.who].sit(headsOf(raid)), meetsWall(t, goal)?.before);
    return true;
  }
  if (goes.length) return false;
  // Four men at a gate do not hold them. They break a piece out, take their loads and go.
  const hit = meetsWall(t, goal);
  if (hit) breakWall(t, hit.wall);
  raid.aim = goal.id;
  return false;
}
/** Not a house where somebody sleeps, and nothing that belongs to a god. */
const isLonely = (t: Town, b: Bld) => b.kind !== 'plot' && !b.site && canBurn(b.kind) && !isBehindWall(t, b);
/** Three weeks are over. They go with what a store outside holds. If there is none they burn a workshop outside, if one stands there. */
function goHome(t: Town, book: WarBook, raid: Raid) {
  const store = fullestStore(t, (b) => !isBehindWall(t, b));
  if (store) {
    const taken = takeLoads(t, store.id, loadsFor(raid));
    leave(t, book, raid, 'shut', taken);
    say(t, `shut-${t.state.tick}`, RAID_NEWS[raid.who].shutLoads(taken.loads), tileAt(t, store.x, store.y));
    return;
  }
  const [gateX, gateY] = xyOf(t, t.map.gate);
  const far = (b: Bld) => Math.abs(b.x - gateX) + Math.abs(b.y - gateY);
  const burnt = t.rules.fire
    ? t.state.blds.filter((b) => isLonely(t, b)).sort((a, b) => far(a) - far(b) || a.id - b.id)[0]
    : undefined;
  const place = burnt && tileAt(t, burnt.x, burnt.y);
  const kind = burnt?.kind;
  leave(t, book, raid, 'shut');
  if (burnt) burnDown(t, burnt);
  say(t, `shut-${t.state.tick}`, RAID_NEWS[raid.who].shut(kind), place);
}

/** For a tool or a test: they come in so many months. */
export function sendRaid(
  t: Town,
  months = RAIDS.told.cause,
  men?: number,
  who: Enemy = 'road',
): Raid | undefined {
  const book = warOf(t);
  const aim = fullestStore(t);
  if (!book || !aim) return undefined;
  const now = t.month();
  book.coming = {
    who,
    seed: textHash(t.state.freePlay!.start ?? 0, now),
    told: now,
    due: now + months,
    men: men ?? menFor(t, book, who),
    aim: aim.id,
  };
  if (ENEMIES[who].quarrel && book.setting === 'wars') beginQuarrel(t, book, who);
  t.revision++;
  return book.coming;
}
export const ticksToRaid = (t: Town, raid: Raid) => raid.due * MONTH + RAIDS.day - t.state.tick;
