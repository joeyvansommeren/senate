// How high the way over a crossing lies, in pixels. The rules know one level for each tile; here the deck is level from bank
// to bank, and each ramp climbs one level on each of its tiles. Everything that asks for a height on a bridge asks here.
import { type CrossingLine, crossingAt, crossingLine, crossingsOf } from '../sim/crossingLine';
import type { Town } from '../sim/town';
import type { Crossing, MapDef } from '../sim/types';
import { LEVEL } from './camera';

export type CrossingPlan = Pick<Crossing, 'kind' | 'from' | 'to' | 'since' | 'masons'> &
  Partial<Pick<Crossing, 'ticksLeft' | 'closed' | 'damagedBay' | 'staffed' | 'sailing'>>;

/** A crossing as a line on the map. "q" counts tiles along it, as x or as y. */
export interface Span {
  line: CrossingLine;
  alongX: boolean;
  /** The tile of the line on the other side of the map: its y, or its x. */
  row: number;
  /** The water goes from q = low to q = high. */
  low: number;
  high: number;
  /** Levels between the deck and the bank at either end. */
  rises: [low: number, high: number];
  /** Levels of the water. */
  water: number;
  /** From bank "from" to bank "to" q grows (1) or shrinks (-1). */
  way: 1 | -1;
}

export function findSpan(map: MapDef, c: CrossingPlan): Span | null {
  const line = crossingLine(map, c.from, c.to, c.kind);
  if (!line) return null;
  const { size, height } = map;
  const alongX = Math.floor(c.from / size) === Math.floor(c.to / size);
  const along = (tile: number) => (alongX ? tile % size : Math.floor(tile / size));
  const [first, last] = c.from < c.to ? [c.from, c.to] : [c.to, c.from];
  return {
    line,
    alongX,
    row: alongX ? Math.floor(first / size) : first % size,
    low: along(first) + 1,
    high: along(last),
    rises: c.kind === 'ferry' ? [0, 0] : [line.deck - height[first], line.deck - height[last]],
    water: height[line.water[0]],
    way: c.from < c.to ? 1 : -1,
  };
}
const spans = new WeakMap<Crossing, Span>();
export function spanOf(t: Town, c: Crossing): Span {
  let span = spans.get(c);
  if (!span) {
    span = findSpan(t.map, c)!;
    spans.set(c, span);
  }
  return span;
}

/** Levels above 0 at a place along a bridge, also on its ramps. */
export function levelAt({ line, low, high, rises }: Span, q: number) {
  const inland = q < low ? low - q : q - high;
  return line.deck - Math.max(0, Math.min(inland, rises[q < low ? 0 : 1]));
}

/** Pixels above level 0 of a deck or a ramp at this point of the map. Undefined where there is none, and on a ferry. */
export function deckAt(t: Town, x: number, y: number): number | undefined {
  if (!crossingsOf(t).length) return undefined;
  const part = crossingAt(t, Math.floor(y) * t.map.size + Math.floor(x));
  if (!part || part.crossing.kind === 'ferry') return undefined;
  const span = spanOf(t, part.crossing);
  return levelAt(span, span.alongX ? x : y) * LEVEL;
}

/** The level at which a street meets the outer side of a ramp. Undefined on all other tiles. */
export function rampFoot(t: Town, tile: number): number | undefined {
  if (!crossingsOf(t).length) return undefined;
  const part = crossingAt(t, tile);
  return part && !part.water && part.crossing.kind !== 'ferry' ? part.level : undefined;
}
/** The level of a ramp at the middle of one of its sides, [dx, dy] from its own middle: a side street meets it halfway up. */
export function rampSide(t: Town, tile: number, dx: number, dy: number) {
  const span = spanOf(t, crossingAt(t, tile)!.crossing);
  const q = span.alongX ? (tile % t.map.size) + (1 + dx) / 2 : Math.floor(tile / t.map.size) + (1 + dy) / 2;
  return levelAt(span, q);
}
/** The highest deck of the town, in pixels. */
export const highestDeck = (t: Town) =>
  crossingsOf(t).reduce((most, c) => Math.max(most, spanOf(t, c).line.deck * LEVEL), 0);
