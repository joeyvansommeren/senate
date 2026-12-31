// Once a year one rich house gives something to the town, and the player says what. One gift for all houses together, so that six
// houses never ask six questions. Nobody is angry about an answer, and who gives none gets the supper.
import { COUNCIL } from '../data/council';
import { ELITE_GIFT } from '../data/elite';
import { TOWN_SHARE } from '../data/patron';
import { ELITE_WORDS } from '../data/text/elite';
import { MONTH } from '../data/year';
import { note } from './coins';
import { isQuietDay } from './council';
import { clientHomes, elitesOf, liveLevel } from './elite';
import { tileAt } from './ground';
import { bestWalk, buildWalk, newDoors, walkRequest } from './patron';
import { landRequest } from './patronHouse';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, EliteBook } from './types';

export type EliteAnswer = 'supper' | 'coins' | 'walk';

const mayGive = (b: Bld | undefined): b is Bld => !!b?.house && liveLevel(b) >= ELITE_GIFT.from;
/** The house that waits for an answer. It may be gone, or shut, since it asked. */
export function giver(t: Town): Bld | undefined {
  const b = t.bld(t.state.freePlay?.elite?.ask?.house);
  return mayGive(b) ? b : undefined;
}
/** What each answer brings today. */
export function giftOf(t: Town, b: Bld) {
  const level = liveLevel(b);
  const { walked = Number.NEGATIVE_INFINITY } = t.state.freePlay!.elite ?? {};
  const { from, every } = ELITE_GIFT.walk;
  const place = level >= from && t.month() - walked >= every ? bestWalk(t) : undefined;
  return {
    supper: clientHomes(t, b).length,
    coins: ELITE_GIFT.coins[level],
    walk: place && { place, homes: newDoors(t, place).length },
  };
}

/** Homes remember a supper as they remember a show. In this month somebody gave one: the words of the panel ask it. */
export const isSupperJoy = (t: Town, home: Bld) =>
  home.joyUntil !== undefined &&
  Math.floor(home.joyUntil / MONTH) - ELITE_GIFT.joy === t.state.freePlay?.elite?.given;

function eatInStreet(t: Town, b: Bld) {
  const until = t.state.tick + ELITE_GIFT.joy * MONTH;
  for (const home of [b, ...clientHomes(t, b)]) home.joyUntil = Math.max(home.joyUntil ?? 0, until);
}

/** False if that is not possible now. */
export function answerGift(t: Town, answer: EliteAnswer): boolean {
  const b = giver(t);
  if (!b) return false;
  const book = t.state.freePlay!;
  const offer = giftOf(t, b);
  const tell = (text: string) => addNotice(t, book, 'news', 'elite-given', text, tileAt(t, b.x, b.y));
  if (answer === 'walk') {
    if (!offer.walk || !buildWalk(t, offer.walk.place, b.family!)) return false;
    book.elite!.walks.push(offer.walk.place.id);
    book.elite!.walked = t.month();
  } else if (answer === 'coins') {
    t.state.money += offer.coins;
    note(t, 'rewards', offer.coins);
    tell(ELITE_WORDS.news.coins(b.family!, offer.coins));
  } else {
    eatInStreet(t, b);
    tell(ELITE_WORDS.news.supper(b.family!));
  }
  b.house!.gave = t.month();
  book.elite!.given = t.month();
  delete book.elite!.ask;
  t.revision++;
  return true;
}
/** The town pays its part only when it has the coins. */
export const canPayWalk = (t: Town) => t.state.money >= TOWN_SHARE;

const isQuiet = (t: Town) => {
  const book = t.state.freePlay!;
  return (
    book.council?.state !== 'asked' &&
    book.bench?.offered !== t.month() &&
    !landRequest(t) &&
    !walkRequest(t) &&
    isQuietDay(t)
  );
};
export function stepEliteGift(t: Town) {
  if (t.state.tick % MONTH !== COUNCIL.sitsAt || !t.rules.elite) return;
  const free = t.state.freePlay!;
  const now = t.month();
  const { ask, given } = free.elite ?? {};
  if (ask) {
    if (!giver(t)) delete free.elite!.ask;
    else if (now - ask.month >= ELITE_GIFT.waits) answerGift(t, 'supper');
    return;
  }
  if (given !== undefined && now - given < ELITE_GIFT.every) return;
  const [b] = elitesOf(t)
    .filter((one) => mayGive(one) && now - one.house!.gave >= ELITE_GIFT.every)
    .sort((one, other) => one.house!.gave - other.house!.gave || one.id - other.id);
  if (!b || !isQuiet(t)) return;
  free.elite ??= newBook();
  free.elite.ask = { house: b.id, month: now };
  addNotice(t, free, 'news', 'elite-gift', ELITE_WORDS.news.gift(b.family!), tileAt(t, b.x, b.y));
  t.revision++;
}
export const newBook = (): EliteBook => ({ walks: [] });
