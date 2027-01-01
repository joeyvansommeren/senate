// Which part of the wall stands on a tile, and whether the gates are shut. Streets, buildings and people ask this, so it knows nothing of
// them.
import { isLine } from '../../data/war/walls';
import type { Town } from '../town';
import type { Wall } from '../types';

const NONE: Wall[] = [];
/** On the map this tile belongs to a wall. It stands in buildingAt, as a pit does. */
export const WALL_IN_LAND = -2;
export const wallsOf = (t: Pick<Town, 'state'>): Wall[] => t.state.freePlay?.war?.walls ?? NONE;

// Each change gives the town a new list.
const known = new WeakMap<Wall[], Map<number, Wall>>();
export function wallAt(t: Pick<Town, 'state'>, tile: number): Wall | undefined {
  const all = wallsOf(t);
  if (!all.length) return undefined;
  let index = known.get(all);
  if (!index) {
    index = new Map(all.flatMap((w) => w.tiles.map((one) => [one, w] as const)));
    known.set(all, index);
  }
  return index.get(tile);
}
/** Ready, or ready but for a broken piece. */
export const isStanding = (w: Wall) => !w.ticksLeft || !!w.broken;
/** Gates and towers with four men in each. Nobody stands on a broken one. */
export const crewed = (t: Pick<Town, 'state'>) =>
  wallsOf(t).filter((w) => !isLine(w.kind) && isStanding(w) && !w.broken).length;
/** The street under a gate. */
export const passageOf = ({ kind, tiles }: Pick<Wall, 'kind' | 'tiles'>) => (kind === 'gate' ? tiles[1] : -1);
export const isShut = (t: Pick<Town, 'state'>) => !!t.state.freePlay?.war?.shut;
/** The streets on both sides of each shut gate, side by side. It is only shut for some weeks, so who comes to one side has a road on the
 * other one. */
export const atTheBar = (t: Pick<Town, 'state'>): number[][] =>
  isShut(t)
    ? wallsOf(t).flatMap((w) => {
        if (w.kind !== 'gate') return [];
        const [a, b] = w.tiles;
        // The street goes across the three tiles of the gate.
        const step = Math.abs(b - a) === 1 ? Math.round(Math.sqrt(t.state.roads.length)) : 1;
        const sides = [b - step, b + step];
        return sides.every((tile) => t.state.roads[tile]) ? [sides] : [];
      })
    : [];
/** Who is before a shut gate waits there. Who stands under it goes on. */
export const waitsAtBar = (t: Pick<Town, 'state'>, next: number) =>
  isShut(t) && wallAt(t, next)?.kind === 'gate';
/** Nobody goes over this step of the street: it is a gate, and it is shut. */
export const isBarred = (t: Pick<Town, 'state'>, a: number, b: number) =>
  isShut(t) && [a, b].some((tile) => wallAt(t, tile)?.kind === 'gate');
