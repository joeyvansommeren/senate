import {
  buildingTicks,
  CROSSINGS,
  type CrossingKind,
  crossingCost,
  isPierMonth,
  PIER_MONTHS,
  STONE_SPANS,
  TIMBER_LASTS,
  TIMBER_WARNS,
  wearsOut,
} from '../data/crossings';
import { LOAD } from '../data/goods';
import { REFUND } from '../data/rules';
import { CROSSING_WORDS as words } from '../data/text/crossings';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { bays, type CrossingLine, crossingLine, crossingsOf, widthOf } from './crossingLine';
import { bridgeStores, crossingOffers, newStreet } from './crossings';
import { payGoods } from './places';
import { planStaff, shareWorkers } from './staff';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Crossing } from './types';

export const refundOfCrossing = (t: Town, c: Crossing) => {
  const { water } = crossingLine(t.map, c.from, c.to, c.kind)!;
  return t.refundAfterRelief(c.id, Math.floor(crossingCost(c.kind, water.length) * REFUND));
};
/** A crossing comes down as one piece, including the approaches that went up with it. */
export function removeCrossing(t: Town, c: Crossing) {
  const book = t.state.freePlay;
  const before = book?.crossings;
  if (!book || !before?.includes(c)) return false;
  const { water } = crossingLine(t.map, c.from, c.to, c.kind)!;
  t.act(
    () => {
      book.crossings = before.filter((other) => other !== c);
      for (const tile of [...c.laid, ...water]) t.state.roads[tile] = 0;
      t.state.money += refundOfCrossing(t, c);
    },
    () => {
      book.crossings = before;
    },
  );
  t.rebuild(true);
  return true;
}

/** A site needs no second clock in the save. Every arch and every pier takes exactly one working month. */
export function masonryAt(t: Town, c: Crossing) {
  const work = c.kind === 'stone' ? c.ticksLeft : c.masons;
  if (!work) return;
  const { piers, arches } = STONE_SPANS[widthOf(t, c)];
  const left = Math.ceil(work / MONTH);
  return left > arches
    ? {
        part: 'pier' as const,
        number: piers + arches - left + 1,
        total: piers,
        waits: !isPierMonth(today(t).month),
      }
    : { part: 'arch' as const, number: arches - left + 1, total: arches, waits: false };
}

export const crossingJobs = (c: Crossing, t?: Town) =>
  !c.closed && (c.ticksLeft || c.masons || c.kind === 'ferry') && !(t && masonryAt(t, c)?.waits)
    ? CROSSINGS[c.masons ? 'stone' : c.kind].hands
    : 0;
export const crossingHands = (t: Town, filled = false) =>
  crossingsOf(t).reduce((sum, c) => sum + (!filled || c.staffed ? crossingJobs(c, t) : 0), 0);

/** The site takes both goods at once or neither of them. */
export function buy(
  t: Town,
  line: CrossingLine,
  coins: number,
  loads: number,
  stone: number,
  change: () => void,
  reverse: () => void,
  street: number[] = [],
) {
  if (t.state.money - coins < t.creditLimit) return words.money(t.creditLimit + coins - t.state.money);
  const goods = loads || stone ? bridgeStores(t, line, street, loads, stone) : undefined;
  if (goods?.why) return goods.why;
  let returnWood = () => {};
  let returnStone = () => {};
  t.act(
    () => {
      if (goods) {
        returnWood = payGoods(t, 'wood', loads * LOAD, goods.timber);
        if (stone) returnStone = payGoods(t, 'stone', stone * LOAD, goods.blocks);
      }
      t.state.money -= coins;
      change();
    },
    () => {
      reverse();
      returnWood();
      returnStone();
    },
  );
  t.rebuild(true);
  return '';
}

/** "street" are tiles on land that the same drag paves: all of it is one thing to take back. */
export function buildCrossing(
  t: Town,
  from: number,
  to: number,
  kind: CrossingKind,
  street: number[] = [],
): Crossing | null {
  const book = t.state.freePlay;
  const offer = crossingOffers(t, from, to, street).find((o) => o.kind === kind);
  if (!book || !offer?.line || offer.why) return null;
  const { line, total, wood, ticks } = offer;
  const paved = newStreet(t, line, street);
  const before = book.crossings;
  const c: Crossing = {
    id: t.state.next,
    kind,
    from,
    to,
    ticksLeft: ticks,
    staffed: false,
    closed: false,
    laid: line.ends.map((end) => end.tile).filter((tile) => !t.state.roads[tile]),
    month: t.month(),
    carts: 0,
    people: 0,
  };
  const reason = buy(
    t,
    line,
    total,
    wood,
    offer.stone ?? 0,
    () => {
      t.state.next++;
      book.crossings = [...(before ?? []), c];
      for (const tile of [...c.laid, ...paved]) t.state.roads[tile] = 1;
      if (c.kind === 'ferry') c.staffed = planStaff(t).staffed.has(c.id);
    },
    () => {
      if (before) book.crossings = before;
      else delete book.crossings;
    },
    street,
  );
  return reason ? null : c;
}

const belongs = (t: Town, c: Crossing) => crossingsOf(t).includes(c);

export function closeCrossing(t: Town, c: Crossing, closed: boolean) {
  if (!belongs(t, c) || c.closed === closed) return false;
  t.act(
    () => {
      c.closed = closed;
    },
    () => {
      c.closed = !closed;
    },
  );
  t.rebuild(true);
  return true;
}

/** A broken span keeps a footpath. Nothing here is chance: only the years break a deck. */
export function damageCrossing(t: Town, c: Crossing, bay: number) {
  if (!belongs(t, c) || c.kind === 'ferry' || c.kind === 'stone' || c.ticksLeft || c.damagedBay !== undefined)
    return false;
  const line = crossingLine(t.map, c.from, c.to, c.kind)!;
  if (!Number.isInteger(bay) || !bays(line.water.length)[bay]) return false;
  c.damagedBay = bay;
  t.rebuild(true);
  return true;
}

/** Months until this deck gives way. Undefined for what never does, and for a deck that is new or broken now. */
export const monthsOfDeck = (t: Town, c: Crossing) =>
  !t.rules.stone || c.since === undefined || c.ticksLeft || c.damagedBay !== undefined
    ? undefined
    : Math.max(0, c.since + TIMBER_LASTS - t.month());
export const isWorn = (t: Town, c: Crossing) => (monthsOfDeck(t, c) ?? Infinity) <= TIMBER_WARNS;
/** The carts are heaviest in the middle, so that is where a deck gives way. */
const weakBay = (t: Town, c: Crossing) => Math.floor(bays(widthOf(t, c)).length / 2);

/** An old deck of timber gives way after a year of warning. People still pass on a plank. */
function wearDecks(t: Town) {
  for (const c of crossingsOf(t)) {
    const left = monthsOfDeck(t, c);
    if (left === TIMBER_WARNS)
      addNotice(t, t.state.freePlay!, 'important', `${OLD_DECK}${c.id}-${c.since}`, words.old, c.from);
    if (left !== 0 || !damageCrossing(t, c, weakBay(t, c))) continue;
    addNotice(t, t.state.freePlay!, 'important', `bridge-${c.id}-${c.since}`, words.worn, c.from);
    delete c.since;
  }
}

const OLD_DECK = 'deck-';
/** The old bridge that a notice is about, as long as it can still be mended in time. */
export const deckOf = (t: Town, key: string) =>
  crossingsOf(t).find((c) => key === `${OLD_DECK}${c.id}-${c.since}` && isWorn(t, c));
export const isDeckNotice = (key: string) => key.startsWith(OLD_DECK);

/** What the broken bay costs, or the worn one before it breaks. */
export function repairOf(t: Town, c: Crossing) {
  const line = crossingLine(t.map, c.from, c.to, c.kind)!;
  const width = bays(line.water.length)[c.damagedBay ?? weakBay(t, c)];
  return {
    line,
    coins: crossingCost(c.kind, width),
    wood: CROSSINGS[c.kind].wood * width,
    ticks: buildingTicks(c.kind, width),
  };
}

/** A broken bay is a site for some days. A worn one is mended board by board, and the carts go on. */
export function mendCrossing(t: Town, c: Crossing) {
  const { damagedBay: bay, since } = c;
  if (!belongs(t, c) || c.ticksLeft || (bay === undefined && !isWorn(t, c))) return words.sound;
  const { line, coins, wood, ticks } = repairOf(t, c);
  if (bay === undefined) {
    return buy(
      t,
      line,
      coins,
      wood,
      0,
      () => {
        c.since = t.month();
      },
      () => {
        // Perhaps it gave way in the meantime.
        if (c.damagedBay === undefined) c.since = since;
      },
    );
  }
  return buy(
    t,
    line,
    coins,
    wood,
    0,
    () => {
      c.ticksLeft = ticks;
    },
    () => {
      c.damagedBay = bay;
      c.ticksLeft = 0;
      // The last plank may already have started a new life for the deck.
      if (since === undefined) delete c.since;
      else c.since = since;
    },
  );
}

export function stepCrossings(t: Town) {
  let finished = false;
  let shared = false;
  if (t.rules.stone && t.state.tick % MONTH === 0) wearDecks(t);
  for (const c of crossingsOf(t)) {
    if (!(c.ticksLeft || c.masons) || c.closed) continue;
    if (c.kind === 'stone' || c.masons) {
      // Share at the change of season, or a full summer would miss the first two ticks and cost a year.
      if (!shared && t.state.tick % MONTH === 0 && masonryAt(t, c)?.part === 'pier') {
        const month = today(t).month;
        if (month === PIER_MONTHS.first || month === PIER_MONTHS.last + 1) {
          shareWorkers(t);
          shared = true;
        }
      }
      if (masonryAt(t, c)?.waits) continue;
    }
    if (crossingJobs(c) && !c.staffed) continue;
    if (c.masons) {
      if (--c.masons) continue;
      delete c.masons;
      c.kind = 'stone';
      finished = true;
      continue;
    }
    if (--c.ticksLeft) continue;
    delete c.damagedBay;
    if (t.rules.stone && wearsOut(c.kind)) c.since = t.month();
    finished = true;
  }
  if (!finished) return;
  // A new list, so that nobody goes by what these bridges were before.
  const book = t.state.freePlay!;
  book.crossings = [...book.crossings!];
  t.rebuild(true);
}
