// Geometry shared by the street card, the two ways through a tile and the reader of saves.
import { CROSSINGS, type CrossingKind, crossingLevels } from '../data/crossings';
import { UPHILL_STEPS } from '../data/rules';
import { DEEP, PAVABLE, TERRAIN } from '../data/terrain';
import { cutAt, plankStride } from './ditchLine';
import type { Town } from './town';
import type { Crossing, MapDef } from './types';
import { isBarred } from './war/wallLine';

export { bays } from '../data/crossings';

export interface CrossingLine {
  water: number[];
  deck: number;
  ends: { tile: number; level: number }[];
}
export const crossingsOf = (t: Town): Crossing[] => t.state.freePlay?.crossings ?? NONE;
const NONE: Crossing[] = [];
export const isBank = (map: MapDef, tile: number) =>
  PAVABLE.includes(map.terrain[tile]) && map.terrain[tile] !== TERRAIN.ford;

/** Signed stride, or zero for a diagonal, a point or a tile off the map. */
export function stride({ size }: MapDef, from: number, to: number) {
  if (![from, to].every((tile) => Number.isInteger(tile) && tile >= 0 && tile < size * size)) return 0;
  const direction = Math.sign(to - from);
  if (from % size === to % size) return direction * size;
  return Math.floor(from / size) === Math.floor(to / size) ? direction : 0;
}

export const widthOf = (t: Town, c: Crossing) => (c.to - c.from) / stride(t.map, c.from, c.to) - 1;

export function crossingLine(map: MapDef, from: number, to: number, kind: CrossingKind): CrossingLine | null {
  const step = stride(map, from, to);
  if (!step || !isBank(map, from) || !isBank(map, to)) return null;
  const width = (to - from) / step - 1;
  const { min, max } = CROSSINGS[kind];
  if (width < min || width > max) return null;
  const water = Array.from({ length: width }, (_, i) => from + (i + 1) * step);
  if (!water.every((tile) => DEEP.includes(map.terrain[tile]))) return null;
  const { height } = map;
  const levels = crossingLevels(kind, width);
  const deck =
    kind === 'ferry' ? 0 : Math.max(height[from], height[to], ...water.map((tile) => height[tile] + levels));
  const ends: CrossingLine['ends'] = [];
  for (const [bank, inland] of [
    [from, -step],
    [to, step],
  ]) {
    // The end on the bank is the first step of a ramp. Each further step takes one tile inland.
    const length = Math.max(1, deck - height[bank]);
    for (let i = 0; i < length; i++) {
      const tile = bank + i * inland;
      if ((i && stride(map, bank, tile) !== inland) || !isBank(map, tile)) return null;
      const level = Math.max(height[bank], deck - i - 1);
      if (height[tile] > level) return null;
      ends.push({ tile, level });
    }
  }
  return { water, deck, ends };
}

export const isOpenCrossing = (c: Crossing) =>
  !c.closed && (!c.ticksLeft || c.damagedBay !== undefined) && (c.kind !== 'ferry' || c.staffed);
export const admitsCarts = (c: Crossing) => c.kind !== 'planks' && c.damagedBay === undefined;

interface Part {
  crossing: Crossing;
  water: boolean;
  level: number;
  step: number;
}
// Each change of the set of crossings gives the town a new list. Two towns on the same map need separate ways.
const known = new WeakMap<Crossing[], Map<number, Part>>();
export function crossingAt(t: Town, tile: number) {
  const all = crossingsOf(t);
  if (!all.length) return;
  let index = known.get(all);
  if (!index) {
    index = new Map();
    for (const crossing of all) {
      const { from, to, kind } = crossing;
      const { water, deck, ends } = crossingLine(t.map, from, to, kind)!;
      const step = Math.abs(stride(t.map, from, to));
      for (const tile of water) index.set(tile, { crossing, water: true, level: deck, step });
      for (const { tile, level } of ends) index.set(tile, { crossing, water: false, level, step });
    }
    known.set(all, index);
  }
  return index.get(tile);
}

/** Restore only the upper floor. Time can pass between another street being laid and its undo. */
export function syncDecks(t: Town) {
  const { roads } = t.state;
  for (const c of crossingsOf(t)) {
    const { water } = crossingLine(t.map, c.from, c.to, c.kind)!;
    // An open deck keeps the look that it has, like every other street.
    for (const tile of water) roads[tile] = isOpenCrossing(c) ? roads[tile] || 1 : 0;
  }
}

export function streetHeight(t: Town, tile: number) {
  return crossingAt(t, tile)?.level ?? t.map.height[tile];
}

/** Zero is a wall. Neighbouring decks have no door in the rail, but one street goes over two ditches side by side. The ferry
 * has no hill. */
export function streetStep(t: Town, a: number, b: number) {
  if (isBarred(t, a, b)) return 0;
  if (t.state.freePlay?.irrigation?.ditches.length) {
    const from = cutAt(t, a);
    if (from && Math.abs(a - b) !== plankStride(t.map, from.line, from.i)) return 0;
    const to = cutAt(t, b);
    if (to && Math.abs(a - b) !== plankStride(t.map, to.line, to.i)) return 0;
  }
  const hasDeck = crossingsOf(t).length > 0;
  const first = hasDeck ? crossingAt(t, a) : undefined;
  const last = hasDeck ? crossingAt(t, b) : undefined;
  if (first?.water || last?.water) {
    if (
      !first ||
      !last ||
      first.crossing !== last.crossing ||
      Math.abs(a - b) !== first.step ||
      !isOpenCrossing(first.crossing)
    )
      return 0;
    if (first.crossing.kind === 'ferry') return first.water ? 2 : 1;
  }
  const climb = (last?.level ?? t.map.height[b]) - (first?.level ?? t.map.height[a]);
  return Math.abs(climb) > 1 ? 0 : climb > 0 ? UPHILL_STEPS : 1;
}

/** Steps for errands and fetch limits: hills do not count, but a ferry takes longer. */
export function walkingLength(t: Town, way: number[]) {
  let total = way.length - 1;
  if (crossingsOf(t).length) for (let i = 0; i < way.length - 1; i++) if (onFerry(t, way[i])) total++;
  return total;
}
export function onFerry(t: Town, tile: number) {
  const part = crossingAt(t, tile);
  return part?.water && part.crossing.kind === 'ferry';
}
