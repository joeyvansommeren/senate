// Where a water wheel is worth its two people: beside fresh water, with land one step above it. Lower land needs none, for a
// ditch from the river reaches it by itself.
import { BUILDINGS } from '../data/buildings';
import { PUMP } from '../data/fields';
import { STREET_COST } from '../data/rules';
import { BUILDABLE } from '../data/terrain';
import { ditchGround, dug, freshBank } from './ditchLine';
import { gapTo, inside, neighbours, placeProblem, tileAt, tilesIn, xyOf } from './ground';
import type { Town } from './town';
import type { Bld, MapDef } from './types';

const { size, cost } = BUILDINGS.pump;
interface Place {
  x: number;
  y: number;
}
/** The tiles beside a wheel here that lie one step above the water, whatever stands there now. */
function stepsUp(t: Town, x: number, y: number): number[] {
  const own = tilesIn(t, x, y, size);
  const beside = [...new Set(own.flatMap((tile) => neighbours(t, tile)))].filter(
    (tile) => !own.includes(tile),
  );
  const levels = beside.filter((tile) => freshBank(t.map, tile)).map((tile) => t.map.height[tile]);
  if (!levels.length) return [];
  const level = Math.max(...levels);
  return beside.filter(
    (tile) =>
      ditchGround(t.map.terrain[tile]) &&
      t.map.height[tile] > level &&
      t.map.height[tile] <= level + PUMP.lift,
  );
}
/** Those on which its ditch can begin. The river itself does not reach them. */
export const headsOf = (t: Town, x: number, y: number) =>
  stepsUp(t, x, y).filter((tile) => !t.buildingAt[tile] && !t.state.roads[tile] && !dug(t, tile));

const banks = new WeakMap<MapDef, boolean>();
/** Has this map a bank that a wheel can stand on, with land above it? The land never changes. */
export function hasHighBank(t: Town): boolean {
  let has = banks.get(t.map);
  if (has === undefined) {
    has = t.map.terrain.some((_, tile) => {
      const [x, y] = xyOf(t, tile);
      if (!inside(t, x + size - 1, y + size - 1)) return false;
      const own = tilesIn(t, x, y, size);
      const isFlat = own.every(
        (one) => BUILDABLE.includes(t.map.terrain[one]) && t.map.height[one] === t.map.height[tile],
      );
      return isFlat && stepsUp(t, x, y).length > 0;
    });
    banks.set(t.map, has);
  }
  return has;
}

export interface WheelPlan extends Place {
  /** What the wheel and its street cost together. */
  coins: number;
  /** Tiles of new street from the gate. Its two people have to come there. */
  street: number[];
}
/** A wheel here with the street that it lacks. Nothing where it cannot stand, or where the river does its work already. */
export function proposeWheel(t: Town, x: number, y: number): WheelPlan | undefined {
  const problem = placeProblem(t, 'pump', x, y);
  if (problem && problem !== 'street' && problem !== 'money') return;
  if (!headsOf(t, x, y).length) return;
  const street = problem === 'street' ? gapTo(t, new Set(tilesIn(t, x, y, size))) : [];
  if (!street) return;
  // The street may take the ground of the ditch.
  const laid = new Set(street);
  if (headsOf(t, x, y).every((tile) => laid.has(tile))) return;
  return { x, y, street, coins: cost + street.length * STREET_COST };
}
/** Street and wheel are one step for Undo. */
export function buildWheel(t: Town, { x, y, street }: WheelPlan): Bld | null {
  t.beginStroke();
  const b = !street.length || t.pave(street) ? t.place('pump', x, y) : null;
  t.endStroke();
  if (!b && street.length) t.undo();
  return b;
}

/** So many white places at once, and so many tiles between two of them. */
const MOST = 5;
const APART = 4;
/** Further from every farmhouse no ditch is worth its coins, and a longer street is no advice. */
const FAR = 16;
const LONGEST = 20;
/** The good places nearest to the farmhouses, each with its street. */
export function pumpSpots(t: Town): WheelPlan[] {
  const farms = t.listOf('farmhouses', ['farmhouse']);
  const near = new Map<number, Place & { far: number }>();
  for (const b of farms)
    for (let y = b.y - FAR; y <= b.y + FAR; y++)
      for (let x = b.x - FAR; x <= b.x + FAR; x++) {
        if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) continue;
        const tile = tileAt(t, x, y);
        const far = Math.hypot(b.x + 1 - x, b.y + 1 - y);
        if (far < (near.get(tile)?.far ?? Number.POSITIVE_INFINITY)) near.set(tile, { x, y, far });
      }
  const best: WheelPlan[] = [];
  for (const { x, y } of [...near.values()].sort((a, b) => a.far - b.far)) {
    if (best.some((one) => Math.max(Math.abs(one.x - x), Math.abs(one.y - y)) < APART)) continue;
    const plan = proposeWheel(t, x, y);
    if (!plan || plan.street.length > LONGEST) continue;
    best.push(plan);
    if (best.length === MOST) break;
  }
  return best;
}
