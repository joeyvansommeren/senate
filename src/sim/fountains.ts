import { GREAT } from '../data/greatWorks';
import { loadOf } from './errands';
import type { Town } from './town';
import type { Bld } from './types';

/** The wall of fountains is a building site for a year. Its pipes open with its last stage. */
export const drinks = (b: Bld) =>
  b.kind !== 'fountainWall' || b.work!.done === GREAT.fountainWall.stages.length;

/** Walls of fountains whose pipes are open. */
export function openWalls(t: Town): number {
  let open = 0;
  for (const b of t.listOf('fountainWall', ['fountainWall'])) if (drinks(b)) open++;
  return open;
}
/** Small ones that nobody needs beside it. Their water could go to baths and gardens. */
export const idleFountains = (t: Town): Bld[] =>
  t.listOf('fountain', ['fountain']).filter((b) => !b.site && !loadOf(t, b.id));
