// How much ground a building takes. Nearly all are square, and "size" in BUILDINGS says all of it. A few are longer than wide: they
// have a "depth" too, and it matters to which side they look. Whoever asks about the ground of any building asks here.
import type { Kind } from '../sim/types';
import { BUILDINGS } from './buildings';

/** Tiles along x and along y of the map. */
export type Span = readonly [wide: number, deep: number];
/** One number is a square. */
export type Size = number | Span;
/** A building that stands, or would stand. "front": to which side of the map it looks, as SIDES in view/camera.ts. */
export interface Fronted {
  kind: Kind;
  front?: number;
}
// These are asked for thousands of times in a month, so a square never makes a new pair.
const SQUARES: Span[] = Array.from({ length: 33 }, (_, n): Span => [n, n]);
export const spanOf = (size: Size): Span =>
  typeof size === 'number' ? (SQUARES[size] ?? [size, size]) : size;
export const isOblong = (kind: Kind) => BUILDINGS[kind].depth !== undefined;
export function sizeOf({ kind, front = 0 }: Fronted): Size {
  const { size, depth } = BUILDINGS[kind];
  if (depth === undefined) return size;
  return front % 2 ? [depth, size] : [size, depth];
}
/** The same, always as two numbers. */
export const sidesOf = (b: Fronted): Span => spanOf(sizeOf(b));
