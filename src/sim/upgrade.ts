// Saves of an older version get the present shape before anything else looks at them. Nothing in them is trusted yet:
// whole.ts comes after this.

import { FIRST_PIPES, TOWER_STAGE } from '../data/bigTown';
import { EVENTS, type EventId } from '../data/events';
import { FAVOUR_HONOUR } from '../data/favours';
import { GOODS, LOAD } from '../data/goods';
import { mapOf } from '../data/maps';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { hasLocalGoals, scenarioHas, scenarioOf } from '../data/scenarios';
import { ORDERS } from '../data/townOrder';
import { partnersOf } from '../data/trade';
import { FLOOD, STORM, WEATHER_AT, WEATHER_YEARS } from '../data/weather';
import { MONTH } from '../data/year';
import { isCoinRecord } from './coins';
import { hasOpenLetter, lastMonthOf } from './events';
import { newFreePlay } from './freePlay';
import { dropFalseGold } from './gold';
import { restoreWinters } from './highWater';
import { isHomeCount, letterFromHome } from './homeCount';
import { dropStaleCrews } from './manyHands';
import { checkPoetBook } from './poetBook';
import { checkRiverYard } from './riverYard';
import { newFlow, rulesOf } from './town';
import { forgetOrders } from './trade';
import type { FreePlay, Good, State, TownEvent } from './types';
import { weddingGifts } from './wedding';
import { canResumeFavour, isFavourBook, isFavourRecord } from './wholeFavours';
import { dropStrangeGods } from './wholeGods';
import { dropStrangeShips } from './wholeShips';
import { dropStaleWork } from './wholeTrust';
import { wholeTwoStreets } from './wholeTwoStreets';

/** Version 1 had only the story and five goods. */
function fromVersion1(old: State): State {
  const flows = { ...Object.fromEntries(GOODS.map((good) => [good, newFlow()])), ...old.flows };
  return { ...old, mode: 'story', flows: flows as State['flows'], freePlay: null };
}

/** Free play from before the sign writer spoke there: he has nothing to read out any more. A need that came later is not for
 * a town that is there already. Its rank is worked out when it opens, and so is its first dangerous summer: see
 * rankOldTown() and fireOldTown(). */
function withVoice(state: State): State {
  if (!state?.freePlay || typeof state.freePlay !== 'object') return state;
  const {
    pleasant: _new,
    fuel: _fuel,
    evenSmoke: _evenSmoke,
    // It keeps its farms, its bean fields and its gardens.
    fields: _fields,
    barley: _barley,
    // Its bills keep plates and clay.
    bricks: _bricks,
    marble: _marble,
    drought: _drought,
    snow: _snow,
    flood: _flood,
    storm: _storm,
    rank: _rank,
    goodMonths: _months,
    fireFrom: _fire,
    // Its neighbours go on as they always did.
    start: _start,
    news: _news,
    favours: _favours,
    patron: _patron,
    trust: _trust,
    twoStreets: _twoStreets,
    contracts: _contracts,
    market: _market,
    taxes: _taxes,
    loans: _loans,
    silver: _silver,
    visits: _visits,
    pit: _pit,
    gold: _gold,
    shore: _shore,
    iron: _iron,
    ...fresh
  } = newFreePlay(mapOf(state.map));
  return { ...state, freePlay: { ...fresh, ...state.freePlay } };
}

/** Until 28 December 2026, Undo could take away two small things that a town needs. A save from then gets them back. */
function mendUndo(state: State): State {
  for (const { kind, work } of state?.blds ?? []) {
    if (kind === 'aqueduct' && work && work.done >= TOWER_STAGE && !work.answer) work.answer = FIRST_PIPES[0];
  }
  if (state?.freePlay && !wholeTwoStreets(state)) delete state.freePlay.twoStreets;
  const council = state?.freePlay?.council;
  if (council?.state === 'asked' && council.chosen >= council.asks.length) council.chosen = 0;
  return dropFalseGold(dropStaleCrews(state));
}

/** Somebody may have played this town for a while in a version that knows no news. What was said there stayed as it was, while
 * the months went by and that version asked its own orders. */
function closeOldNews(state: State): State {
  const events = state?.freePlay?.news?.events;
  if (!events || typeof events !== 'object') return state;
  const now = Math.floor(state.tick / MONTH);
  for (const [key, event] of Object.entries(events)) {
    const id = key.split('-')[0] as EventId;
    if (id === 'order' || event?.state !== 'said' || !Object.hasOwn(EVENTS, id)) continue;
    // Older versions cannot open this visit. Its offer ends by the arrival tick in the running town.
    if (id === 'wolf' && event.arrivalTick !== undefined) continue;
    // Nobody says now that it is over: the town did not feel it.
    if (now > lastMonthOf(id, event))
      Object.assign(event, { state: 'over', outcome: event.taken === undefined ? 'passed' : 'taken' });
  }
  const asked = orderAskedElsewhere(state.freePlay!, now);
  if (asked) events.order = asked;
  return state;
}
/** The order of this year when that version asked it. Without this the town would hear a second one in the same spring, and
 * thanks or blame for the old one would go to the wrong partner. */
function orderAskedElsewhere({ order, news }: FreePlay, now: number): TownEvent | undefined {
  if (!order || !Number.isInteger(order.due)) return undefined;
  const cycle = FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + order.due) / 12);
  const last = news!.events.order;
  if (last && last.cycle >= cycle) return undefined;
  const { partner, good, state } = order;
  const at = Math.min(now, Math.max(0, order.due - ORDERS.dueIn + ORDERS.asksIn));
  const event = { cycle, at, until: at, partner, good };
  // He takes a "not this year" back until the last day for an answer.
  const canAnswer = order.due - now > ORDERS.dueIn - ORDERS.answerUntil;
  const isOpen = state === 'asked' || state === 'taken' || (state === 'refused' && canAnswer);
  return isOpen ? { ...event, state: 'said' } : { ...event, state: 'over', outcome: state };
}

/** Weather is no reason to refuse a town. What this version does not know, or what makes no sense, goes. */
function dropStrangeWeather(state: State): State {
  const book = state?.freePlay;
  if (!book || typeof book !== 'object') return state;
  const years = !book.scenario && book.start !== undefined ? WEATHER_YEARS[state.map] : undefined;
  if (book.snow !== undefined && (book.snow !== true || !years?.snow || !MODES.freePlay.snow))
    delete book.snow;
  const isKept = (id: 'flood' | 'storm') =>
    years?.[id] && book.level !== 'calm' && MODES.freePlay[id] && isWeatherBook(book[id], id, state.tick);
  if (book.storm !== undefined && !isKept('storm')) delete book.storm;
  if (book.scenario && scenarioHas(book.scenario.id, 'flood'))
    book.flood = restoreWinters(state.tick, book.flood);
  else if (book.flood !== undefined && !isKept('flood')) delete book.flood;
  return state;
}
/** The month in which it came last, always the same one of the year, and what it cost. */
function isWeatherBook(one: unknown, id: 'flood' | 'storm', tick: number): boolean {
  if (!one || typeof one !== 'object' || Array.isArray(one)) return false;
  const { last, paid, trees, ...rest } = one as NonNullable<FreePlay['storm']>;
  if (Object.keys(rest).length) return false;
  if (last === undefined) return paid === undefined && trees === undefined;
  const river = id === 'flood';
  const since = tick - last * MONTH;
  if (!Number.isSafeInteger(last) || since < WEATHER_AT || last < (river ? FLOOD.after : STORM.after))
    return false;
  if (last % 12 !== (river ? FLOOD.rises : STORM.month)) return false;
  const due = river ? FLOOD.goes * MONTH + WEATHER_AT : Math.round(STORM.to * MONTH);
  if (since < due) return paid === undefined && trees === undefined;
  if (paid === undefined || !Number.isSafeInteger(paid) || paid < 0) return false;
  if (river) return trees === undefined;
  return (
    paid <= STORM.most && trees !== undefined && Number.isInteger(trees) && trees >= 0 && trees <= STORM.trees
  );
}

/** Another version of the game knew a good that this town does not know. Nobody can carry out orders for it. */
function dropStrangeOrders(state: State): State {
  if (!state?.freePlay) return state;
  const rules = rulesOf(state);
  forgetOrders(state, rules.goods);
  const book = state.freePlay.scenario;
  if (
    book?.readySince !== undefined &&
    (!scenarioOf(book.id).earlyCount ||
      book.state !== 'open' ||
      !Number.isSafeInteger(book.readySince) ||
      book.readySince < 0 ||
      book.readySince > state.tick)
  )
    delete book.readySince;
  if (book) checkRiverYard(book, state.tick);
  if (book) checkPoetBook(book, state);
  if (book && book.home !== undefined && (!scenarioOf(book.id).after || !isHomeCount(book.home)))
    delete book.home;
  if (book && book.grainWaiting !== undefined) {
    const def = scenarioOf(book.id);
    const letter = def.moments.find((m) => m.carried && Object.hasOwn(book.told, m.id));
    const loads =
      book.id === 'the-wedding-ladder'
        ? weddingGifts(def, book)
        : letter && letterFromHome(letter, book.home).does.food;
    const units = book.grainWaiting;
    if (!loads || !Number.isFinite(units) || units <= 0 || units > loads * LOAD) delete book.grainWaiting;
  }
  if (book && book.byBoat !== undefined) {
    const seasons = book.byBoat;
    const boat = partnersOf(mapOf(state.map)).find((one) => rules.partners[one].onlyBoat);
    if (!boat || !seasons || typeof seasons !== 'object' || Array.isArray(seasons)) delete book.byBoat;
    else {
      const first = scenarioOf(book.id).start.year;
      const { trade } = state.freePlay;
      // Previous years keep only the season. For this year the book of trade still has every sale.
      for (const [year, stock] of Object.entries(seasons)) {
        const possible = (good: Good, units: number) => {
          if (!rules.goods.includes(good)) return false;
          const limit = rules.partners[boat].buys[good];
          if (!limit || !Number.isFinite(units) || units < 0 || units > limit * LOAD + 1e-6) return false;
          return Number(year) !== trade.year || units <= (trade.done[boat].sold[good] ?? 0) + 1e-6;
        };
        if (
          !/^-?\d+$/.test(year) ||
          Number(year) < first ||
          Number(year) > trade.year ||
          !stock ||
          typeof stock !== 'object' ||
          Array.isArray(stock) ||
          !Object.entries(stock).every(([good, n]) => possible(good as Good, n))
        )
          delete seasons[year];
      }
      if (!Object.keys(seasons).length) delete book.byBoat;
    }
  }
  return state;
}

/** Steady has no rules of its own, and a scenario neither. What another version wrote there is dropped. */
function dropStrangeLevel(state: State): State {
  const free = state?.freePlay as
    | (Omit<FreePlay, 'levelRules' | 'level'> & {
        level?: FreePlay['level'];
        levelRules?: unknown;
        operatingDebt?: unknown;
      })
    | null
    | undefined;
  // Upkeep uses the level itself even when levelRules is absent.
  if (free?.scenario && hasLocalGoals(scenarioOf(free.scenario.id))) delete free.level;
  const isKnown = free?.level && free.level !== 'roman' && !free.scenario && state.mode === 'freePlay';
  if (free && (free.levelRules !== true || !isKnown)) delete free.levelRules;
  const isCalm = free?.levelRules === true && free.level === 'calm';
  if (free) delete free.operatingDebt;
  const gift = free?.restartGift;
  if (free && gift !== undefined) {
    const year = FREE_PLAY_START.year + Math.floor((FREE_PLAY_START.month - 1 + state.tick / MONTH) / 12);
    if (
      !isCalm ||
      !Number.isInteger(gift?.year) ||
      gift.year < FREE_PLAY_START.year ||
      gift.year > year ||
      !Number.isInteger(gift.next) ||
      gift.next < 1 ||
      gift.next > state.next
    )
      delete free.restartGift;
  }
  const coins = state?.coins;
  if (coins?.forgiven !== undefined) {
    if (!isCalm || !isCoinRecord({ forgiven: coins.forgiven })) delete coins.forgiven;
  }
  return state;
}

/** Another version of the game knew a favour that this one does not know: nobody here can say what it asked. */
function dropStrangeFavours(state: State): State {
  const free = state?.freePlay;
  const book = free?.favours;
  if (!free) return state;
  if (book !== undefined) {
    if (state.mode !== 'freePlay' || free.scenario || !free.news || !isFavourBook(book)) delete free.favours;
    else {
      if (book.now !== undefined && !canResumeFavour(state, book.now)) delete book.now;
      const month = Math.floor(state.tick / MONTH);
      if (
        book.now?.state === 'asked' &&
        (free.order?.state === 'asked' || free.council?.state === 'asked' || hasOpenLetter(free.news, month))
      )
        delete book.now;
      book.past = book.past.filter((one) => isFavourRecord(one) && one.month <= month);
    }
  }
  // An old promise may also have left a stone. Keep the stones for promises we can still read.
  if (Array.isArray(free.pieces)) {
    const names = new Set(
      free.favours?.past.filter(({ outcome }) => outcome === 'done').map(({ id }) => FAVOUR_HONOUR + id),
    );
    free.pieces = free.pieces.filter(
      (piece) =>
        piece?.kind !== 'trophy' ||
        typeof piece.honour !== 'string' ||
        !piece.honour.startsWith(FAVOUR_HONOUR) ||
        names.delete(piece.honour),
    );
  }
  // A favour earns its stone through the book alone. Older towns can have stray lines but no book.
  if (Array.isArray(free.deeds))
    free.deeds = free.deeds.filter((key) => typeof key !== 'string' || !key.startsWith(FAVOUR_HONOUR));
  for (const list of ['queue', 'wall'] as const)
    if (Array.isArray(free[list]))
      free[list] = free[list].filter((notice) => {
        const key = notice?.key;
        if (typeof key !== 'string' || !key.startsWith(FAVOUR_HONOUR)) return true;
        const id = key.split('-')[2];
        return (
          (free.favours?.now?.id === id || free.favours?.past.some((one) => one.id === id)) &&
          notice.kind === 'news' &&
          typeof notice.text === 'string' &&
          Number.isSafeInteger(notice.tick) &&
          (notice.place === undefined ||
            (Number.isInteger(notice.place) && notice.place >= 0 && notice.place < state.roads.length))
        );
      });
  return state;
}

export const upgrade = (state: State, version: number): State =>
  version === 1
    ? dropFalseGold(fromVersion1(state))
    : dropStaleWork(
        dropStrangeGods(
          dropStrangeFavours(
            dropStrangeLevel(
              dropStrangeOrders(
                dropStrangeShips(closeOldNews(mendUndo(dropStrangeWeather(withVoice(state))))),
              ),
            ),
          ),
        ),
      );
