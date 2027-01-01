// A damaged rich house never costs the town: the house goes, and the town opens. Call this before dropFalsePatron(), which then knows
// the covered walks that these houses gave.

import { BEST_HOUSE, ELITE, ELITE_ROOM, HOUSE_FAMILIES, LIKED_WARES, WARES } from '../data/elite';
import { MOST_FAMILIES } from '../data/families';
import { MODES } from '../data/modes';
import { MONTH } from '../data/year';
import { MOST_BAD } from './elite';
import { newBuilding } from './town';
import type { Bld, EliteBook, EliteHouse, State } from './types';
import { count, standsFree } from './wholePatron';

const isRecord = (one: unknown): one is Record<string, unknown> =>
  !!one && typeof one === 'object' && !Array.isArray(one);
/** Numbers with known names only, each from "from" to its own most. */
const areIn = (list: unknown, names: readonly string[], from: number, most: (name: string) => number) =>
  isRecord(list) &&
  Object.entries(list).every(
    ([name, n]) =>
      names.includes(name) && Number.isFinite(n) && (n as number) >= from && (n as number) <= most(name),
  );

function isHouse(house: EliteHouse | undefined, now: number): house is EliteHouse {
  if (!isRecord(house)) return false;
  const { level, good, bad, shut, left, ate, gave } = house;
  return (
    count(level, BEST_HOUSE) &&
    count(good, ELITE.up) &&
    count(bad, MOST_BAD) &&
    (shut === undefined || (level === 1 && count(shut, now))) &&
    areIn(left, [...WARES, ...LIKED_WARES], 1, () => ELITE.packMonths) &&
    Object.values(left).every(Number.isInteger) &&
    areIn(ate, HOUSE_FAMILIES, 0, () => now) &&
    Object.values(ate).every(Number.isInteger) &&
    count(gave, now)
  );
}

/** Only what belongs to such a house is taken over. Undefined if it cannot stand. */
function mended(state: State, b: Bld, names: Set<number | undefined>): Bld | undefined {
  const now = Math.floor(state.tick / MONTH);
  const { house, family, stock } = b;
  if (!isHouse(house, now) || !b.live || b.floors !== 0 || b.q !== 0) return;
  if (!areIn(stock, Object.keys(ELITE_ROOM), 0, (good) => ELITE_ROOM[good as keyof typeof ELITE_ROOM]!))
    return;
  if (!count(b.change, ELITE.change)) return;
  const isNamed = family !== undefined;
  if (isNamed ? !house.level || !count(family, MOST_FAMILIES - 1) || names.has(family) : mustHaveName(house))
    return;
  if (!standsFree(state, b, (other) => other !== b)) return;
  const { level, good, bad, shut, left, ate, gave } = house;
  const fresh = newBuilding(b.id, 'elite', b.x, b.y);
  Object.assign(fresh, { site: b.site, change: b.change, stock });
  if (isNamed) fresh.family = family;
  if (Number.isFinite(b.joyUntil)) fresh.joyUntil = b.joyUntil;
  if (Number.isFinite(b.raceUntil)) fresh.raceUntil = b.raceUntil;
  fresh.house = { level, good, bad, ...(shut !== undefined && { shut }), left, ate, gave };
  return fresh;
}
const mustHaveName = ({ level, shut }: EliteHouse) => level > 0 && shut === undefined;

function mendBook(state: State, book: EliteBook | undefined): EliteBook | undefined {
  if (!isRecord(book) || !Array.isArray(book.walks)) return;
  const now = Math.floor(state.tick / MONTH);
  const { walked, given, ask } = book;
  // The building or the house may be gone: Undo can bring it back.
  const isId = (id: number) => id > 0 && count(id, state.next - 1);
  const walks = [...new Set(book.walks)].filter(isId);
  const asks = isRecord(ask) && count(ask.month, now) && isId(ask.house);
  return {
    walks,
    ...(count(walked!, now) && { walked }),
    ...(count(given!, now) && { given }),
    ...(asks && { ask: { house: ask!.house, month: ask!.month } }),
  };
}

export function dropFalseElite(state: State) {
  if (!Array.isArray(state?.blds)) return;
  const book = state.freePlay;
  const isOn =
    MODES.freePlay.elite &&
    MODES.freePlay.vines &&
    state.mode === 'freePlay' &&
    !!book?.fields &&
    !book.scenario;
  if (Array.isArray(book?.ruins)) book.ruins = book.ruins.filter((r) => r?.kind !== 'elite');
  const houses: Bld[] = [];
  const gone = new Set<number>();
  // No two of them have the same name. The first keeps it. The old home of a patron still has his.
  const names = new Set<number | undefined>();
  for (const [i, b] of state.blds.entries()) {
    if (b?.kind !== 'elite') {
      delete b?.house;
      continue;
    }
    const house = isOn && houses.length < ELITE.mostInSave && mended(state, b, names);
    if (house) {
      state.blds[i] = house;
      houses.push(house);
      names.add(house.family);
    } else gone.add(b.id);
  }
  if (gone.size) {
    state.blds = state.blds.filter((b) => b?.kind !== 'elite' || houses.includes(b));
    // Another building may carry the same number, and keeps its people.
    for (const b of state.blds) gone.delete(b?.id);
    if (Array.isArray(state.walkers)) state.walkers = state.walkers.filter((w) => !gone.has(w?.bld));
  }
  if (book?.elite === undefined) return;
  const mendedBook = isOn ? mendBook(state, book.elite) : undefined;
  if (mendedBook) book.elite = mendedBook;
  else delete book.elite;
}
