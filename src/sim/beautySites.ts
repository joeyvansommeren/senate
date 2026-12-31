// The same ground rules apply to a single piece, a whole drag and a saved town.

import { GARDENERS, PIECES } from '../data/beauty';
import { FAVOUR_HONOUR } from '../data/favours';
import { BUILDABLE, PAVABLE } from '../data/terrain';
import { BEAUTY_PROBLEMS, PLACE_PROBLEMS } from '../data/text/rules';
import { WORKS } from '../data/works';
import { MONTH } from '../data/year';
import { isWaterLand } from './aqueduct';
import {
  border,
  crossesWall,
  forgetLayout,
  insideBuilding,
  layout,
  overStreet,
  type PieceSite,
  pieceAt,
  piecesOf,
  pieceTiles,
} from './beautyLayout';
import { crossingAt } from './crossingLine';
import { dug } from './ditchLine';
import { favoursDone } from './favours';
import { isField } from './fieldLand';
import { inside, neighbours, wrongGround, xyOf } from './ground';
import { Town } from './town';
import type { MapDef, State } from './types';

/** What gives the right to a memorial, and has none yet: deeds, and great works that are finished. A great work that has a
 * memorial already is remembered in "seen", also when it is gone: see buildDesign(). */
export function honours(t: Town) {
  const free = t.state.freePlay;
  if (!free) return [];
  const all = new Set(free.deeds);
  for (const kind of ['conduit', 'temple'] as const) {
    const key = `work-${kind}`;
    if (
      free.seen.includes(key) ||
      t.state.blds.some((b) => b.kind === kind && b.work!.done >= WORKS[kind].length)
    )
      all.add(key);
  }
  for (const id of favoursDone(t)) all.add(`${FAVOUR_HONOUR}${id}`);
  for (const p of piecesOf(t)) if (p.honour) all.delete(p.honour);
  return [...all];
}

/** No purchase earns a memorial. A player can name the deed or use the oldest one left. */
export function sitesFor(t: Town, sites: PieceSite[], roads: Set<number>) {
  const taken = new Map<number, PieceSite>();
  const walls = new Set<number>();
  let rights: Set<string> | undefined;
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < t.map.size ** 2;
  for (const p of sites) {
    const { tile, across, kind } = p;
    if (!valid(tile) || !Object.hasOwn(PIECES, kind)) return PLACE_PROBLEMS.outside;
    const def = PIECES[kind];
    if (def.earned) {
      rights ??= new Set(honours(t));
      p.honour ??= rights.values().next().value;
      if (!p.honour || !rights.delete(p.honour)) return BEAUTY_PROBLEMS.honour;
    } else if (p.honour !== undefined) return BEAUTY_PROBLEMS.honour;
    if (def.joins === 'wall') {
      if (across === undefined || !valid(across) || !neighbours(t, tile).includes(across))
        return BEAUTY_PROBLEMS.border;
      if (tile > across) [p.tile, p.across] = [across, tile];
      // A wall stands on the border, so a crop may grow on both sides of it.
      if (dug(t, tile) || dug(t, across)) return PLACE_PROBLEMS.taken;
      const edge = border(tile, across);
      if (walls.has(edge) || pieceAt(t, tile, across) || insideBuilding(t, tile, across))
        return PLACE_PROBLEMS.taken;
      const owner = pieceAt(t, tile);
      if (owner && owner === pieceAt(t, across)) return PLACE_PROBLEMS.taken;
      const blocked = [tile, across].find((i) => !PAVABLE.includes(t.map.terrain[i]));
      if (blocked !== undefined) return wrongGround(t, [blocked]);
      // A gate in the middle of a ramp would stand in the air.
      const ramp = crossingAt(t, tile)?.crossing;
      if (ramp && ramp === crossingAt(t, across)?.crossing) return PLACE_PROBLEMS.taken;
      walls.add(edge);
      continue;
    }
    const [x, y] = xyOf(t, tile);
    if (across !== undefined || !inside(t, x + def.size - 1, y + def.size - 1)) return PLACE_PROBLEMS.outside;
    const tiles = pieceTiles(t, p);
    if (crossesWall(t, tiles)) return PLACE_PROBLEMS.taken;
    for (const i of tiles) {
      // A deck and its ramps carry nothing: a hedge would hang over the water when the bridge closes.
      if (
        taken.has(i) ||
        dug(t, i) ||
        isField(t, i) ||
        t.buildingAt[i] ||
        pieceAt(t, i) ||
        crossingAt(t, i) ||
        isWaterLand(t, i)
      )
        return PLACE_PROBLEMS.taken;
      if (t.state.roads[i] || roads.has(i)) {
        if (!overStreet(kind)) return PLACE_PROBLEMS.taken;
      } else if (!BUILDABLE.includes(t.map.terrain[i])) return wrongGround(t, [i]);
      if (t.map.height[i] !== t.map.height[tile]) return PLACE_PROBLEMS.slope;
      taken.set(i, p);
    }
  }
  if (walls.size)
    for (const { tile, across } of sites)
      if (across !== undefined && taken.has(tile) && taken.get(tile) === taken.get(across))
        return PLACE_PROBLEMS.taken;
  return '';
}

export function wholeBeauty(state: State, map: MapDef) {
  const free = state.freePlay!;
  const { pieces = [], gardeners = 0, pleasant = false } = free;
  if (!Array.isArray(pieces) || typeof pleasant !== 'boolean') return false;
  if (!Number.isInteger(gardeners) || gardeners < 0 || gardeners % GARDENERS.crew) return false;
  if (!pieces.length) return !gardeners;
  // Read a candidate as a plan on the original ground, so a save cannot overlap buildings or forge a deed.
  const town = new Town(map, {
    ...state,
    blds: structuredClone(state.blds),
    freePlay: { ...free, pieces: [] },
  });
  const now = Math.floor(state.tick / MONTH);
  if (
    pieces.some(
      ({ tended }) => tended !== undefined && !(Number.isInteger(tended) && tended >= 0 && tended <= now),
    )
  )
    return false;
  const sites = pieces.map((p) => ({ ...p }));
  if (sitesFor(town, sites, new Set())) return false;
  if (sites.some((p, i) => p.tile !== pieces[i].tile || p.honour !== pieces[i].honour)) return false;
  town.state.freePlay!.pieces = pieces;
  forgetLayout(town);
  return gardeners <= layout(town).crews.length * GARDENERS.crew;
}
