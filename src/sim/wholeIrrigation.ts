// Only the cuts and the months belong in a save. Wet tiles and the order along a line follow from the layout.

import { sidesOf } from '../data/footprint';
import { placesOfGood } from '../data/goods';
import { HANDSOME_WANTS } from '../data/homes';
import { WATER } from '../data/irrigation';
import { MODES } from '../data/modes';
import { PAVING } from '../data/stone';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { MONTH } from '../data/year';
import { springsOf } from './aqueduct';
import { crossingLine } from './crossingLine';
import { beside, plankStride, soundLine } from './ditchLine';
import type { MapDef, State } from './types';
import { allowsFarmhouses } from './wholeFields';

const PLACES = placesOfGood('vegetables');
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const ageFits = (old: number | undefined, units = 0) =>
  count(units) && (old === undefined || (count(old) && old > 0 && old <= units));

export function wholeIrrigation(state: State, map: MapDef, year: (list: number[]) => boolean) {
  const { freePlay: book, flows, blds, walkers, roads } = state;
  const enabled = !!book && allowsFarmhouses(book) && MODES[state.mode].water;
  const record = flows.vegetables;
  if (
    record !== undefined &&
    (!enabled ||
      !record ||
      !Array.isArray(record.made) ||
      !Array.isArray(record.used) ||
      !year(record.made) ||
      !year(record.used))
  )
    return false;
  for (const ruin of book?.ruins ?? []) {
    if (ruin.lost.vegetables !== undefined && (!enabled || !count(ruin.lost.vegetables))) return false;
    if (ruin.orders?.vegetables !== undefined && (!enabled || ruin.kind !== 'granary')) return false;
  }
  for (const b of blds) {
    if (b.work?.got.vegetables !== undefined) return false;
    if (b.orders?.vegetables !== undefined && b.kind !== 'granary') return false;
    const age = b.oldVegetables;
    const { greens } = b;
    if (
      greens !== undefined &&
      (!enabled || b.kind !== 'plot' || !b.live || !count(greens) || greens >= HANDSOME_WANTS.meals)
    )
      return false;
    if (
      !enabled &&
      (b.orders?.vegetables !== undefined ||
        b.meals?.includes('vegetables') ||
        b.stock.vegetables !== undefined ||
        b.pantry?.vegetables !== undefined)
    )
      return false;
    if (b.stock.vegetables !== undefined && !PLACES.includes(b.kind)) return false;
    if (b.pantry?.vegetables !== undefined && (b.kind !== 'plot' || !b.live || !b.floors)) return false;
    if (!ageFits(age, b.kind === 'plot' ? b.pantry?.vegetables : b.stock.vegetables)) return false;
  }
  for (const w of walkers) {
    if (w.trip && (w.trip.load.vegetables !== undefined || w.trip.stops.some((s) => s.good === 'vegetables')))
      return false;
    if (w.carry === 'vegetables') {
      if (enabled && w.job === 'round' && w.units === undefined && w.oldVegetables === undefined) continue;
      if (
        !enabled ||
        (w.job !== 'cart' && w.job !== 'hand') ||
        !ageFits(w.oldVegetables, w.units) ||
        !count(w.wanted ?? 0)
      )
        return false;
    } else if (w.oldVegetables !== undefined) return false;
  }
  const plan = book?.irrigation;
  const drained = book?.drained;
  if (drained !== undefined) {
    if (!enabled || !drained || typeof drained !== 'object' || Array.isArray(drained)) return false;
    for (const [key, n] of Object.entries(drained))
      if (
        String(Number(key)) !== key ||
        map.terrain[Number(key)] !== TERRAIN.marsh ||
        !count(n) ||
        !n ||
        n > Math.min(WATER.drain, Math.floor(state.tick / MONTH))
      )
        return false;
  }
  if (plan === undefined) return true;
  if (!enabled || !plan || !Array.isArray(plan.ditches) || !Array.isArray(plan.troughs)) return false;
  if (Object.keys(plan).some((key) => key !== 'ditches' && key !== 'troughs')) return false;
  const taken = new Set(springsOf(map).map((s) => s.tile));
  for (const b of [...blds, ...(book?.ruins ?? [])]) {
    const [wide, deep] = sidesOf(b);
    for (let y = 0; y < deep; y++) for (let x = 0; x < wide; x++) taken.add((b.y + y) * map.size + b.x + x);
    if ('line' in b && b.line) for (const tile of b.line) taken.add(tile);
  }
  for (const c of book?.crossings ?? [])
    for (const { tile } of crossingLine(map, c.from, c.to, c.kind)!.ends) taken.add(tile);
  const cuts = new Set<number>();
  for (const line of plan.ditches) {
    if (!line || !soundLine(map, line)) return false;
    for (const [i, tile] of line.tiles.entries()) {
      // The first street goes on over a ditch like every other one, but it is always there.
      if (taken.has(tile) || cuts.has(tile) || (map.start.includes(tile) && !roads[tile])) return false;
      if (roads[tile] && (!plankStride(map, line, i) || !count(roads[tile]) || roads[tile] > PAVING.level))
        return false;
      cuts.add(tile);
    }
  }
  for (const tile of plan.troughs) {
    if (
      !count(tile) ||
      !BUILDABLE.includes(map.terrain[tile]) ||
      roads[tile] ||
      taken.has(tile) ||
      cuts.has(tile)
    )
      return false;
    if (![1, -1, map.size, -map.size].some((step) => cuts.has(tile + step) && beside(map, tile, tile + step)))
      return false;
    taken.add(tile);
  }
  return true;
}
