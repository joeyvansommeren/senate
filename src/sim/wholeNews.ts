// Is the news of a saved town whole? Each event belongs to a partner of this map, its months fit its state, and what follows
// from something else names the good that it is about.
import { allOf } from '../data/allOf';
import { EVENTS, type EventId, type Outcome } from '../data/events';
import { canBurn } from '../data/fire';
import { GOOD_DEFS } from '../data/goods';
import { partnersOf } from '../data/trade';
import { SNAKE } from '../data/visits';
import { MONTH } from '../data/year';
import { lastMonthOf } from './events';
import type { MapDef, State, TownEvent } from './types';

const isWhole = (n: unknown, from: number, to: number) =>
  Number.isInteger(n) && (n as number) >= from && (n as number) <= to;
const OUTCOMES = allOf<Outcome>({
  ...{ done: true, late: true, letDown: true, refused: true, taken: true, passed: true },
});
const FIELDS = allOf<keyof TownEvent>({
  ...{ cycle: true, state: true, at: true, until: true, partner: true, good: true, about: true, bld: true },
  ...{ tick: true, arrivalTick: true, taken: true, saved: true, outcome: true },
});
const YEARS = { from: -100, to: 1e6 };

/** An old town keeps its own rules. A stray visit entry or notice is safe to leave behind at loading. */
export function settleVisits(state: State, map: MapDef) {
  const { freePlay, tick } = state ?? {};
  if (!freePlay || typeof freePlay !== 'object') return;
  const book = freePlay.news;
  const canVisit = freePlay.visits === true && !!book && !freePlay.scenario && state.mode === 'freePlay';
  if (!canVisit) delete freePlay.visits;
  if (book && typeof book === 'object' && (!canVisit || !isWhole(book.councilAskedAt, 0, tick)))
    delete book.councilAskedAt;
  const events = book?.events;
  if (events && typeof events === 'object')
    for (const key of Object.keys(events))
      if (key.startsWith('boatman-') || key.startsWith('wolf-')) delete events[key as EventId];
  for (const id of ['boatman', 'wolf'] as const) {
    const event = events?.[id];
    const building =
      event?.bld !== undefined && Array.isArray(state.blds)
        ? state.blds.find((b) => b?.id === event.bld)
        : undefined;
    const fits = !building || (id === 'boatman' ? building.kind === 'quay' : canBurn(building.kind));
    if (canVisit && fits && isEvent(id, event, tick, map)) continue;
    if (events && typeof events === 'object') delete events[id];
    for (const place of ['wall', 'queue'] as const)
      if (Array.isArray(freePlay[place]))
        freePlay[place] = freePlay[place].filter(
          (notice) =>
            typeof notice?.key !== 'string' ||
            (!notice.key.startsWith(`news-${id}-`) &&
              !(id === 'wolf' && notice.key === 'wolf-buckets-settled')),
        );
  }
  if (freePlay.scenario && book?.events && !Object.keys(book.events).length && book.asked === undefined)
    delete freePlay.news;
}

export function wholeNews({ freePlay, tick }: State, map: MapDef): boolean {
  const book = freePlay?.news;
  if (book === undefined) return true;
  if (!book || typeof book !== 'object' || freePlay?.scenario) return false;
  const now = Math.floor(tick / MONTH);
  const { asked, events } = book;
  return (
    freePlay!.start !== undefined &&
    (asked === undefined || isWhole(asked, 0, now)) &&
    (book.councilAskedAt === undefined || isWhole(book.councilAskedAt, 0, tick)) &&
    !!events &&
    typeof events === 'object' &&
    Object.entries(events).every(
      ([key, event]) => isKey(key, event) && isEvent(key.split('-')[0] as EventId, event, tick, map),
    )
  );
}
/** What follows from something with a partner is written down for each of them. */
function isKey(key: string, event: TownEvent | undefined): boolean {
  const [id, partner, ...rest] = key.split('-');
  if (!Object.hasOwn(EVENTS, id) || rest.length) return false;
  const isForOne = !!EVENTS[id as EventId].after;
  return partner === undefined ? !isForOne || !event?.partner : isForOne && partner === event?.partner;
}
function isEvent(id: EventId, event: TownEvent | undefined, tick: number, map: MapDef): boolean {
  const now = Math.floor(tick / MONTH);
  if (!event || typeof event !== 'object') return false;
  if (!Object.keys(event).every((field) => (FIELDS as string[]).includes(field))) return false;
  const { cycle, state, at, until, partner, good, about, bld, taken, saved, outcome } = event;
  const { change, after, offer, maps, isVisit, cause } = EVENTS[id];
  const isKnown = state === 'said' || state === 'over';
  // The weather has no partner.
  const isTrade = !!change && ('closes' in change || 'price' in change || 'parts' in change);
  const goodsAreKnown = [good, about].every((one) => one === undefined || Object.hasOwn(GOOD_DEFS, one));
  if (maps && !maps.includes(map.key)) return false;
  return (
    ['waits', 'said', 'over', 'skipped'].includes(state) &&
    (after ? isWhole(cycle, 0, now) : isWhole(cycle, YEARS.from, YEARS.to)) &&
    isWhole(at, 0, isKnown ? now : 1e9) &&
    isWhole(until, isKnown ? 0 : at, 1e9) &&
    (partner === undefined || partnersOf(map).includes(partner)) &&
    goodsAreKnown &&
    // What changes something says with whom, and for which good.
    // Whose shelf is full of our plates is known only on the day itself.
    (!isTrade || !isKnown || partner !== undefined) &&
    (!isTrade || !isKnown || ('closes' in change && change.closes === 'road') || good !== undefined) &&
    (!isTrade || state !== 'said' || !('price' in change) || !!GOOD_DEFS[good!].costs) &&
    // On its last day it is still there until the town looks.
    (state !== 'said' || !change || now <= lastMonthOf(id, event)) &&
    (state === 'over' ? OUTCOMES.includes(outcome!) : outcome === undefined) &&
    // Only a visitor comes to a building, and only what somebody offered can be taken or refused.
    (bld === undefined ? !isVisit || !isKnown : !!isVisit && isWhole(bld, 1, Number.MAX_SAFE_INTEGER)) &&
    (taken === undefined || (!!offer && isKnown && isWhole(taken, at, Math.min(now, at + offer)))) &&
    (outcome !== 'refused' || id === 'order' || (!!offer && taken === undefined)) &&
    // The barge that brought him, the wolf's entrance, and any call still on its way.
    (event.arrivalTick === undefined ||
      (cause === 'smell' &&
        isKnown &&
        isVisitTick(event.arrivalTick, at, Math.min(tick, event.tick ?? tick)))) &&
    ((cause === 'smell' && event.tick === undefined) ||
      isVisitTick(
        event.tick,
        cause === 'barge' && isKnown ? at : cause === 'smell' ? taken : undefined,
        tick,
      )) &&
    (saved === undefined ||
      (id === 'snake' && taken !== undefined && isWhole(saved, 0, SNAKE.saves * SNAKE.months)))
  );
}

function isVisitTick(tick: number | undefined, month: number | undefined, now: number): boolean {
  if (month === undefined) return tick === undefined;
  return isWhole(tick, month * MONTH, Math.min(now, (month + 1) * MONTH - 1));
}
