// Treat older towns and unfinished trials alike. A lost invitation cannot take a town with it.

import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { MOST_FAMILIES } from '../data/families';
import { sizeOf } from '../data/footprint';
import { LOAD } from '../data/goods';
import { mapOf } from '../data/maps';
import { MODES } from '../data/modes';
import { PATRON, takesWalk } from '../data/patron';
import { MONTH } from '../data/year';
import { pieceTiles } from './beautyLayout';
import { tilesIn } from './ground';
import { newBuilding } from './town';
import type { Bld, Patronage, State } from './types';

export const count = (n: number, max: number) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const id = (n: number, state: State) => n > 0 && count(n, state.next - 1);

function validBook(state: State, p: Patronage) {
  const now = Math.floor(state.tick / MONTH);
  if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
  if ('months' in p)
    return (
      !('house' in p || 'home' in p) &&
      !!p.months &&
      typeof p.months === 'object' &&
      !Array.isArray(p.months) &&
      Object.entries(p.months).every(([key, run]) => id(Number(key), state) && count(run, now + 1))
    );
  if (!count(p.family, MOST_FAMILIES - 1)) return false;
  if ('home' in p) return !('house' in p) && id(p.home, state);
  return (
    id(p.house, state) && count(p.suppliedUntil, now + PATRON.supply) && count(p.again, now + PATRON.between)
  );
}

function soundHouse(state: State, b: Bld) {
  if (
    b.floors !== 0 ||
    b.q !== 0 ||
    !b.live ||
    !b.stock ||
    typeof b.stock !== 'object' ||
    Array.isArray(b.stock)
  )
    return false;
  if (
    !Object.entries(b.stock).every(
      ([key, n]) => (key === 'wine' || key === 'oil') && Number.isFinite(n) && n >= 0 && n <= LOAD,
    )
  )
    return false;
  return standsFree(state, b, (other) => other.kind !== 'patron');
}

/** Is its ground level, inside the map and its own? The rich houses ask the same. */
export function standsFree(state: State, b: Bld, counts: (other: Pick<Bld, 'id' | 'kind'>) => boolean) {
  const map = mapOf(state.map);
  const { size } = BUILDINGS[b.kind];
  if (!count(b.x, map.size - size) || !count(b.y, map.size - size) || !count(b.site, SITE_TICKS[size]))
    return false;
  const tiles = new Set(tilesIn({ map }, b.x, b.y, size));
  const book = state.freePlay!;
  for (const piece of book.pieces ?? []) {
    if (piece.id === b.id) return false;
    // A wall on the edge of the garden may border the house, but cannot run through it.
    if (piece.across !== undefined) {
      if (tiles.has(piece.tile) && tiles.has(piece.across)) return false;
    } else if (pieceTiles({ map }, piece).some((tile) => tiles.has(tile))) return false;
  }
  if ([state.beats, state.walkers, book.crossings ?? []].some((list) => list.some(({ id }) => id === b.id)))
    return false;
  for (const tile of tiles)
    if (
      state.roads[tile] ||
      map.height[tile] !== map.height[b.y * map.size + b.x] ||
      book.fields?.[tile] ||
      book.groves?.[tile] ||
      book.pit?.floors?.[tile] !== undefined
    )
      return false;
  if (
    book.irrigation?.ditches.some((ditch) => ditch.tiles.some((tile) => tiles.has(tile))) ||
    book.irrigation?.troughs.some((tile) => tiles.has(tile))
  )
    return false;
  return ![...state.blds, ...(state.freePlay?.ruins ?? [])].some(
    (other) =>
      counts(other) &&
      (other.id === b.id || tilesIn({ map }, other.x, other.y, sizeOf(other)).some((i) => tiles.has(i))),
  );
}

/** Before settling groves and after the rich houses, remove any stray house. Return whether a public building lost its extra reach. */
export function dropFalsePatron(state: State): boolean {
  if (!Array.isArray(state?.blds)) return false;
  const book = state.freePlay;
  if (
    book &&
    (!MODES.freePlay.patron ||
      !MODES.freePlay.vines ||
      state.mode !== 'freePlay' ||
      book.scenario ||
      !book.fields ||
      !book.patron ||
      !validBook(state, book.patron))
  )
    delete book.patron;
  const patron = book?.patron && 'house' in book.patron ? book.patron : undefined;
  if (Array.isArray(book?.ruins)) book.ruins = book.ruins.filter((r) => r?.kind !== 'patron');
  const gone = new Set<number>();
  let lostWalk = false;
  let kept = false;
  const buildings: Bld[] = [];
  for (const b of state.blds) {
    if (
      b?.portico !== undefined &&
      !(book?.elite?.walks.includes(b.id) && takesWalk(b.kind) && count(b.portico, MOST_FAMILIES - 1)) &&
      (!patron?.suppliedUntil || !patron.again || b.portico !== patron.family || !takesWalk(b.kind))
    ) {
      if (takesWalk(b.kind)) lostWalk = true;
      delete b.portico;
    }
    if (b?.kind !== 'patron') buildings.push(b);
    else if (!kept && patron && b.id === patron.house && soundHouse(state, b)) {
      // Only a site, its shelves and the pause belong to this house. A trial may have left other work here.
      const house = newBuilding(b.id, 'patron', b.x, b.y);
      house.site = b.site;
      house.stock = b.stock;
      house.paused = b.paused === true;
      buildings.push(house);
      kept = true;
    } else gone.add(b.id);
  }
  state.blds = buildings;
  if (patron && !kept) gone.add(patron.house);
  if (gone.size && Array.isArray(state.walkers)) {
    for (const b of state.blds) gone.delete(b.id);
    state.walkers = state.walkers.filter((w) => !gone.has(w.bld));
  }
  if (
    patron &&
    patron.walk !== undefined &&
    (!id(patron.walk, state) || patron.again > Math.floor(state.tick / MONTH))
  )
    delete patron.walk;
  for (const list of ['queue', 'wall'] as const) {
    if (!Array.isArray(book?.[list])) continue;
    book[list] = book[list].filter(
      (n) =>
        typeof n?.key !== 'string' ||
        !n.key.startsWith('patron-') ||
        // The walk of a rich house has the same words.
        (n.key === 'patron-built' && !!book.elite?.walks.length) ||
        (!!book.patron &&
          n.kind === 'news' &&
          typeof n.text === 'string' &&
          count(n.tick, state.tick) &&
          (n.place === undefined || count(n.place, state.roads.length - 1))),
    );
  }
  return lostWalk;
}
