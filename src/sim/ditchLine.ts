// A line includes neither the river nor the outlet. The first tile on land holds the intake.
import { PUMP } from '../data/fields';
import { BUILDABLE, DEEP, TERRAIN } from '../data/terrain';
import { stride } from './crossingLine';
import type { Town } from './town';
import type { Ditch, Irrigation, MapDef } from './types';

export function beside(map: MapDef, a: number, b: number) {
  const step = stride(map, a, b);
  return step !== 0 && step === b - a;
}
export const freshBank = ({ terrain }: MapDef, tile: number) => terrain[tile] === TERRAIN.water;
export const ditchGround = (land: number) =>
  BUILDABLE.includes(land) || land === TERRAIN.farmland || land === TERRAIN.marsh;

/** A cut into a river bed ends below the bank even on the level tidal flats. */
export const drains = (map: MapDef, { tiles, outlet }: Ditch) =>
  outlet !== undefined || map.height[tiles.at(-1)!] < map.height[tiles[0]];

/** A pump stands at the water from which it lifts, and its ditch begins at most one level above that. */
function isLifted(map: MapDef, { source, pump, tower, tiles }: Ditch) {
  if (tower !== undefined || !Number.isInteger(pump) || !freshBank(map, pump!)) return false;
  const [across, down] = [source % map.size, Math.floor(source / map.size)].map((at, i) =>
    Math.abs(at - (i ? Math.floor(pump! / map.size) : pump! % map.size)),
  );
  return (
    across + down <= 2 &&
    BUILDABLE.includes(map.terrain[source]) &&
    map.height[tiles[0]] <= map.height[pump!] + PUMP.lift
  );
}

export function soundLine(map: MapDef, line: Ditch) {
  const { source, tower, tiles, outlet } = line;
  if (!Array.isArray(tiles) || !tiles.length || !beside(map, source, tiles[0])) return false;
  if (
    line.pump !== undefined
      ? !isLifted(map, line)
      : tower === undefined
        ? !freshBank(map, source)
        : tower !== true || !BUILDABLE.includes(map.terrain[source])
  )
    return false;
  const end = tiles.at(-1)!;
  if (
    outlet !== undefined &&
    (source === outlet ||
      !beside(map, end, outlet) ||
      !DEEP.includes(map.terrain[outlet]) ||
      map.height[outlet] > map.height[end])
  )
    return false;
  return tiles.every((tile, i) => {
    const before = i ? tiles[i - 1] : source;
    return (
      ditchGround(map.terrain[tile]) &&
      beside(map, before, tile) &&
      // The pump has lifted it to its head.
      ((!i && line.pump !== undefined) || map.height[before] >= map.height[tile])
    );
  });
}

/** Only an unbroken straight length takes a deck. It carries a street across, never along the water. */
export function plankStride(map: MapDef, { tiles }: Ditch, i: number) {
  if (!i || tiles[i + 1] - tiles[i] !== tiles[i] - tiles[i - 1]) return 0;
  return Math.abs(tiles[i] - tiles[i - 1]) === 1 ? map.size : 1;
}

interface Cut {
  line: Ditch;
  i: number;
}
const known = new WeakMap<Irrigation, { cuts: Map<number, Cut>; troughs: Set<number> }>();
function index(plan: Irrigation) {
  let found = known.get(plan);
  if (!found) {
    found = { cuts: new Map(), troughs: new Set(plan.troughs) };
    for (const line of plan.ditches)
      for (const [i, tile] of line.tiles.entries()) found.cuts.set(tile, { line, i });
    known.set(plan, found);
  }
  return found;
}
export function cutAt(t: Town, tile: number) {
  const plan = t.state.freePlay?.irrigation;
  return plan && index(plan).cuts.get(tile);
}
export function dug(t: Town, tile: number) {
  const plan = t.state.freePlay?.irrigation;
  return !!plan && (index(plan).cuts.has(tile) || index(plan).troughs.has(tile));
}
