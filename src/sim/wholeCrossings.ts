import { BUILDINGS } from '../data/buildings';
import { buildingTicks, CROSSINGS, ferryTicks, wearsOut } from '../data/crossings';
import { MODES } from '../data/modes';
import { scenarioHas } from '../data/scenarios';
import { DEEP } from '../data/terrain';
import { MONTH } from '../data/year';
import { bays, crossingLine, isOpenCrossing } from './crossingLine';
import type { MapDef, State } from './types';

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

/** Reject broken, overlapping or impossible lines before making the tile index. */
export function areCrossingsWhole({ freePlay, roads, blds, tick }: State, map: MapDef) {
  const all = freePlay?.crossings;
  if (all === undefined)
    return !freePlay || roads.every((road, tile) => !road || !DEEP.includes(map.terrain[tile]));
  if (!Array.isArray(all)) return false;
  const taken = new Set<number>();
  for (const b of blds) {
    const size = BUILDINGS[b.kind].size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) taken.add((b.y + y) * map.size + b.x + x);
  }
  for (const c of all) {
    if (!c || typeof c.kind !== 'string' || !Object.hasOwn(CROSSINGS, c.kind)) return false;
    const { from, to, kind, laid, damagedBay, sailing, since, masons } = c;
    if (
      kind === 'stone' &&
      (!MODES.freePlay.stone ||
        (freePlay?.scenario && !scenarioHas(freePlay.scenario.id, 'stone')) ||
        damagedBay !== undefined)
    )
      return false;
    if (
      since !== undefined &&
      (!MODES.freePlay.stone || !wearsOut(kind) || !count(since) || since > Math.floor(tick / MONTH))
    )
      return false;
    const line = crossingLine(map, from, to, kind);
    if (
      masons !== undefined &&
      (!MODES.freePlay.stone ||
        !wearsOut(kind) ||
        !count(masons) ||
        !masons ||
        !line ||
        masons > buildingTicks('stone', line.water.length) ||
        c.ticksLeft ||
        damagedBay !== undefined ||
        since !== undefined)
    )
      return false;
    if (!line || !Array.isArray(laid) || new Set(laid).size !== laid.length) return false;
    const ends = line.ends.map((end) => end.tile);
    if (
      !ends.every((tile) => roads[tile]) ||
      !laid.every((tile) => ends.includes(tile) && !map.start.includes(tile))
    )
      return false;
    if (
      ![c.ticksLeft, c.carts, c.people, c.month].every(count) ||
      c.ticksLeft > buildingTicks(kind, line.water.length)
    )
      return false;
    if (typeof c.closed !== 'boolean' || typeof c.staffed !== 'boolean') return false;
    if (
      damagedBay !== undefined &&
      (kind === 'ferry' || !count(damagedBay) || damagedBay >= bays(line.water.length).length)
    )
      return false;
    if (
      sailing !== undefined &&
      (kind !== 'ferry' ||
        ![from, to].includes(sailing.to) ||
        !count(sailing.until) ||
        sailing.until > tick + ferryTicks(line.water.length))
    )
      return false;
    if (c.month > Math.floor(tick / MONTH) || line.water.some((tile) => !!roads[tile] !== isOpenCrossing(c)))
      return false;
    for (const tile of [...ends, ...line.water]) {
      if (taken.has(tile)) return false;
      taken.add(tile);
    }
  }
  return roads.every((road, tile) => !road || !DEEP.includes(map.terrain[tile]) || taken.has(tile));
}
