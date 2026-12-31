// Is what a save tells about farmhouses and their fields possible? What follows from the map is not in it.

import { BUILDINGS } from '../data/buildings';
import { CROPS, FIELDS } from '../data/fields';
import { WATER } from '../data/irrigation';
import { MODES } from '../data/modes';
import { scenarioFields } from '../data/scenarios';
import { TERRAIN } from '../data/terrain';
import { PRESSES } from '../data/vines';
import { springsOf } from './aqueduct';
import { isInReach } from './fieldLand';
import type { Bld, FreePlay, MapDef, State } from './types';

const SOWN: number[] = [TERRAIN.farmland, TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry];
const count = (n: unknown, most: number) =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
/** A tile never gives more than this, in thousandths of a unit. */
const MOST =
  1000 *
    Math.max(...Object.values(CROPS).map(({ units }) => units)) *
    (FIELDS.soil.good + FIELDS.water.good) +
  1000;

/** The crops, ditches and presses in a save must all belong to the same farming rules. */
export const allowsFarmhouses = (book: FreePlay) => !book.scenario || scenarioFields(book.scenario.id);

export function wholeFields(state: State, map: MapDef): boolean {
  const { freePlay: book, blds, walkers, roads } = state;
  const fields = book?.fields;
  const enabled =
    fields !== undefined && allowsFarmhouses(book!) && MODES[state.mode].fields && MODES[state.mode].water;
  if (fields !== undefined && (!enabled || !fields || typeof fields !== 'object' || Array.isArray(fields)))
    return false;
  const houses = new Map<number, Bld>();
  for (const b of blds) {
    const isHouse = b.kind === 'farmhouse';
    if (isHouse) houses.set(b.id, b);
    if ((isHouse || b.kind === 'pump') && !enabled) return false;
    if (enabled && ['farm', 'beans'].includes(b.kind)) return false;
    if ((b.reaped !== undefined || b.bits !== undefined) && !isHouse) return false;
    if (b.reaped !== undefined && !(Number.isFinite(b.reaped) && b.reaped >= 0)) return false;
    if (b.bits !== undefined && !Object.values(b.bits).every((bits) => count(bits, 999))) return false;
  }
  const presses = new Set(blds.filter(({ kind }) => PRESSES.includes(kind)).map(({ id }) => id));
  if (walkers.some((w) => w.job === 'farmer' && !houses.has(w.bld) && !presses.has(w.bld))) return false;
  if (book?.gardensWait !== undefined && !(enabled && count(book.gardensWait, Number.MAX_SAFE_INTEGER)))
    return false;
  if (!fields) return true;
  const built = new Set<number>();
  for (const b of [...blds, ...(book!.ruins ?? [])]) {
    const side = BUILDINGS[b.kind].size;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) built.add((b.y + y) * map.size + b.x + x);
    if ('line' in b && b.line) for (const tile of b.line) built.add(tile);
  }
  for (const { tile } of springsOf(map)) built.add(tile);
  for (const { tiles } of book!.irrigation?.ditches ?? []) for (const tile of tiles) built.add(tile);
  for (const tile of book!.irrigation?.troughs ?? []) built.add(tile);
  const worked = new Map<number, number>();
  // isInReach() only wants the size of the map.
  const ground = { map } as Parameters<typeof isInReach>[0];
  for (const [key, field] of Object.entries(fields)) {
    const tile = Number(key);
    if (String(tile) !== key || !count(tile, map.size ** 2 - 1) || !field) return false;
    if (!Object.hasOwn(CROPS, field.crop) || !count(field.grown, 1000) || !count(field.made, MOST))
      return false;
    if (field.cut !== undefined && field.cut !== true) return false;
    if (roads[tile] || built.has(tile)) return false;
    const isDrained = map.terrain[tile] === TERRAIN.marsh && book!.drained?.[tile] === WATER.drain;
    if (!SOWN.includes(map.terrain[tile]) && !isDrained) return false;
    if (!field.farm) {
      if (field.farm !== 0) return false;
      continue;
    }
    const house = houses.get(field.farm);
    if (!house || !isInReach(ground, house, tile)) return false;
    worked.set(field.farm, (worked.get(field.farm) ?? 0) + 1);
  }
  return [...worked.values()].every((tiles) => tiles <= FIELDS.most);
}
