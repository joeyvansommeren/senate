// The shift of a workplace: its people come, work, rest, go on, and go. It is only a picture and changes no goods.
// It runs on the calm clock of life.ts, so it never hurries when the town does. Equal workplaces near each other are a
// third of a shift apart, so they never do the same thing at the same time.
import { BUILDINGS } from '../data/buildings';
import type { Bld } from '../sim/types';
import { chance } from './life';

const SECOND = 1000;
/** When each part of a shift ends, in milliseconds. */
export const PARTS = {
  /** They come, one after the other. */
  opens: 10 * SECOND,
  works: 70 * SECOND,
  /** One goes on, and the others stand together. */
  rests: 85 * SECOND,
  worksOn: 110 * SECOND,
  /** They go, and one stays. */
  ends: 120 * SECOND,
};
export const SHIFT = PARTS.ends;

export interface Shift {
  /** Counts the shifts of this workplace. */
  number: number;
  /** Milliseconds since it began. */
  time: number;
}
/** "start" is the part of a shift by which this workplace is ahead of the clock. */
export function shiftAt(clock: number, start: number): Shift {
  const now = clock + start * SHIFT;
  const number = Math.floor(now / SHIFT);
  return { number, time: now - number * SHIFT };
}

/** Equal workplaces within so many tiles look at each other. */
const NEAR = 10;
const isNear = (a: Bld, b: Bld) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= NEAR;

/** Where in its shift each workplace is, by its id. It looks only at older ones, so nothing changes for a workplace
 * because another one comes. */
export function shiftStarts(blds: Bld[]): Map<number, number> {
  const starts = new Map<number, number>();
  const seen: Bld[] = [];
  for (const b of blds) {
    if (!BUILDINGS[b.kind].jobs && !b.work) continue;
    const near = seen.filter((other) => other.kind === b.kind && isNear(other, b));
    const last = near.at(-1);
    // After three of them a small step more, so that the fourth is not the same as the first.
    const start = last ? starts.get(last.id)! + (near.length % 3 ? 1 / 3 : 1 / 3 + 1 / 9) : chance(b.id, 3);
    starts.set(b.id, start % 1);
    seen.push(b);
  }
  return starts;
}

/** How many of its people you see: one for three workers, at least one and at most four. */
export const crewSize = (jobs: number) => Math.max(1, Math.min(4, Math.round(jobs / 3)));

/** In one shift of three somebody helps, and in one half of them one goes home after the rest. */
export const hasHelper = (id: number, shift: Shift) => (shift.number + id) % 3 === 0;
export const goesEarly = (id: number, shift: Shift) => chance(id, shift.number * 5 + 1) < 0.5;
