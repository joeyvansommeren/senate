// A quarrel: a people that wants something from this town and comes back for it. It has a cause that one can take away on any day, and it
// always ends: with a peace, after two fields that we held, after two that we lost, or because nobody has the heart to go on.
import { LOAD } from '../../data/goods';
import { QUARREL_NEWS } from '../../data/text/quarrels';
import { ENEMIES, type Enemy } from '../../data/war/enemies';
import { ANSWER, QUARREL, SEA } from '../../data/war/rules';
import { BAND } from '../../data/war/units';
import { MONTH, SCHEDULE } from '../../data/year';
import { today } from '../calendar';
import { coinTotal, note } from '../coins';
import { foodMonths } from '../goods';
import { tileAt } from '../ground';
import { payWarDay } from '../payments';
import { sendFamily } from '../people';
import { trouble } from '../staff';
import type { Town } from '../town';
import type { Bld, PastRaid, Quarrel, QuarrelEnd, WarBook } from '../types';
import { warOf } from './book';
import { menFor, say, takeLoads } from './raids';

export const quarrelOf = (t: Town): Quarrel | undefined => warOf(t)?.quarrel;
/** They want nothing any more, or they were here not long ago. */
export const mayQuarrel = (t: Town, book: WarBook, who: Enemy) =>
  !!ENEMIES[who].quarrel &&
  book.setting === 'wars' &&
  !book.settled?.some(
    (one) => one.who === who && (one.how === 'peace' || t.month() - one.month < QUARREL.again),
  );

// ---------- the price of a peace ----------
const FARMS: Bld['kind'][] = ['farm', 'farmhouse', 'beans', 'pigs', 'sheep', 'winePress', 'olivePress'];
const emptyPlots = (t: Town) =>
  t.state.blds.filter(
    (b) =>
      b.kind === 'plot' &&
      !b.live &&
      !trouble(t, b) &&
      !t.state.walkers.some((w) => w.job === 'mover' && w.bld === b.id),
  );
const grainOf = (t: Town) =>
  t.listOf('granaries', ['granary']).reduce((sum, b) => sum + (b.stock.grain ?? 0), 0);
export interface Need {
  now: number;
  wants: number;
}
export interface PeaceNeeds {
  plots?: Need;
  farms?: Need;
  /** Places at the water where they may fish. */
  landings?: Need;
  food: Need;
  /** Loads of grain that go with them. */
  grain?: Need;
  coins: number;
}
/** What a people wants for its peace, and what the town has of it. After a field that we held they ask for half, and after one that they
 * held for half as much again. */
export function peaceNeeds(t: Town, who: Enemy, men: number): PeaceNeeds {
  const quarrel = quarrelOf(t);
  const part =
    quarrel?.who !== who ? 1 : quarrel.won ? QUARREL.price.won : quarrel.lost ? QUARREL.price.lost : 1;
  const { wants = 'work' } = ENEMIES[who];
  const count = Math.max(1, Math.round(men * part));
  const plots = { now: emptyPlots(t).length, wants: Math.ceil(count / ANSWER.talk.plot) };
  const food = { now: Math.floor(foodMonths(t)), wants: ANSWER.talk.food };
  if (wants === 'grass') {
    const grain = { now: Math.floor(grainOf(t) / LOAD), wants: Math.ceil(count / QUARREL.grain) };
    return { food, grain, coins: 0 };
  }
  if (wants === 'shore') {
    const landings = t.listOf('landing', ['landing']).filter((b) => !b.site).length;
    return {
      plots: { now: plots.now, wants: Math.ceil(count / SEA.plot) },
      landings: { now: landings, wants: Math.min(SEA.landings, Math.ceil(count / BAND)) },
      food,
      coins: count * ANSWER.talk.coins,
    };
  }
  if (wants === 'land') {
    const farms = t.state.blds.filter((b) => FARMS.includes(b.kind) && !b.site).length;
    return {
      plots,
      farms: { now: farms, wants: Math.ceil(count / BAND) + 1 },
      food,
      coins: count * QUARREL.tools,
    };
  }
  return { plots, food, coins: count * ANSWER.talk.coins };
}
const isMet = (need?: Need) => !need || need.now >= need.wants;
export const canMakePeace = (t: Town, needs: PeaceNeeds): 'talk' | 'coins' | undefined =>
  ![needs.plots, needs.farms, needs.landings, needs.food, needs.grain].every(isMet)
    ? 'talk'
    : t.state.money - needs.coins < t.creditLimit
      ? 'coins'
      : undefined;
/** The town does what it said. Gives the door of the first family that moves in. */
export function keepWord(t: Town, needs: PeaceNeeds): number | undefined {
  const doors = needs.plots ? emptyPlots(t).slice(0, needs.plots.wants) : [];
  if (needs.coins) {
    t.state.money -= needs.coins;
    note(t, 'raids', -needs.coins);
  }
  for (const plot of doors) sendFamily(t, plot);
  for (let left = needs.grain?.wants ?? 0; left > 0; ) {
    const from = t
      .listOf('granaries', ['granary'])
      .reduce<Bld | undefined>(
        (best, b) => ((b.stock.grain ?? 0) > (best?.stock.grain ?? 0) ? b : best),
        undefined,
      );
    const loads = from && takeLoads(t, from.id, left, 'grain').loads;
    if (!loads) break;
    left -= loads;
  }
  return doors[0] && tileAt(t, doors[0].x, doors[0].y);
}
/** How many they are when nobody is on his way: as many as would come next. */
export const menInQuarrel = (t: Town): number => {
  const book = warOf(t)!;
  return book.coming?.men ?? book.quarrel!.men ?? menFor(t, book, book.quarrel!.who);
};
export const needsNow = (t: Town): PeaceNeeds => peaceNeeds(t, quarrelOf(t)!.who, menInQuarrel(t));
/** Somebody walks up to their fires and says it, on any day on which they are not here yet. With somebody on his way this is the answer "talk"
 * to him. */
export function offerPeace(t: Town): boolean {
  const book = warOf(t);
  if (!book?.quarrel || book.coming || book.fight) return false;
  const needs = needsNow(t);
  if (canMakePeace(t, needs)) return false;
  const door = keepWord(t, needs);
  endQuarrel(t, book, 'peace', door);
  return true;
}

// ---------- its course ----------
export function beginQuarrel(t: Town, book: WarBook, who: Enemy) {
  book.quarrel ??= { who, since: t.month(), visits: 0, won: 0, lost: 0 };
}
const LOST: PastRaid['how'][] = ['give', 'lost', 'home'];
/** The month of their last payment, when they begin with the next one that still comes. */
function lastSeptember(t: Town): number {
  const { month, years } = QUARREL.herds;
  const wait = (month - today(t).month + 12) % 12;
  const isPast = !wait && t.state.tick % MONTH >= SCHEDULE.taxes;
  return t.month() + wait + 12 * (years - 1 + Number(isPast));
}
/** One of their visits is over. */
export function countVisit(t: Town, book: WarBook, past: PastRaid) {
  const { quarrel } = book;
  if (!quarrel || quarrel.who !== past.who) return;
  quarrel.visits++;
  quarrel.men = past.men;
  if (past.how === 'won') quarrel.won++;
  if (LOST.includes(past.how)) quarrel.lost++;
  if (past.how === 'talk') endQuarrel(t, book, 'peace');
  else if (quarrel.won >= QUARREL.ends) endQuarrel(t, book, 'won');
  else if (quarrel.lost >= QUARREL.ends) endQuarrel(t, book, 'lost');
  else if (quarrel.visits >= QUARREL.visits) endQuarrel(t, book, 'tired');
}
function endQuarrel(t: Town, book: WarBook, how: QuarrelEnd, place?: number) {
  const { who, men = BAND } = book.quarrel!;
  const month = t.month();
  delete book.quarrel;
  book.settled = [...(book.settled ?? []), { who, month, how }];
  book.rests = month + QUARREL.rests[how];
  if (how === 'peace') {
    // They know how one stands in a row, and they live here now.
    if (ENEMIES[who].wants === 'land')
      book.veterans = Math.min(
        QUARREL.veterans,
        (book.veterans ?? 0) + Math.max(1, Math.floor(men / BAND / 2)),
      );
    if (ENEMIES[who].wants === 'grass') book.herds = lastSeptember(t) + 1;
  }
  if (how === 'lost') book.toll = { who, until: month + QUARREL.toll.months };
  t.revision++;
  say(t, `quarrel-${month}`, QUARREL_NEWS[who][how], place ?? t.map.gate);
}
/** Once in a month: does the bridge come free, and what do the herds bring? */
export function stepQuarrel(t: Town, book: WarBook, month: number) {
  if (book.toll && book.toll.until <= t.month()) {
    say(t, `toll-${t.month()}`, QUARREL_NEWS[book.toll.who].free, t.map.gate);
    delete book.toll;
  }
  if (book.herds === undefined) return;
  if (book.herds <= t.month()) delete book.herds;
  else if (month === QUARREL.herds.month) {
    payWarDay(t, 'herds');
    say(t, `herds-${t.month()}`, QUARREL_NEWS.herds(QUARREL.herds.coins), t.map.gate, 'news');
  }
}
/** What is left of a sale in this month since the start. For who looks ahead too. */
export const keepsAtBridge = (t: Town, month = t.month()) =>
  (warOf(t)?.toll?.until ?? 0) > month ? 1 - QUARREL.toll.part : 1;
/** Something was sold for so many coins, and its cart stops at the bridge. */
export function stopsAtBridge(t: Town, coins: number) {
  const part = coins * (1 - keepsAtBridge(t));
  t.state.money -= part;
  note(t, 'raids', -part);
}
/** What it will be in a month, if the town sells as in the last twelve. */
export const tollAMonth = (t: Town) => Math.ceil((coinTotal(t, 'sold') * QUARREL.toll.part) / 12);
/** All that they would still take, at once, and a little less. */
export const priceOfRoad = (t: Town) => {
  const toll = warOf(t)?.toll;
  const left = toll ? toll.until - t.month() : 0;
  return 10 * Math.ceil((left * tollAMonth(t) * QUARREL.toll.atOnce) / 10);
};
export function buyRoad(t: Town): boolean {
  const book = warOf(t);
  const coins = priceOfRoad(t);
  if (!book?.toll || t.state.money - coins < t.creditLimit) return false;
  t.state.money -= coins;
  if (coins) note(t, 'raids', -coins);
  say(t, `toll-${t.month()}`, QUARREL_NEWS[book.toll.who].free, t.map.gate);
  delete book.toll;
  t.revision++;
  return true;
}
/** The setting is peace now. What was asked is forgotten, and nobody sits at the bridge. */
export function forgetQuarrel(book: WarBook) {
  delete book.quarrel;
  delete book.toll;
  delete book.rests;
  delete book.herds;
}
