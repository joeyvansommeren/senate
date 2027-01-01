// Is what a save tells about vines, olive trees, presses, wine and oil possible?

import { BUILDINGS } from '../data/buildings';
import { sidesOf } from '../data/footprint';
import { WATER } from '../data/irrigation';
import { MODES } from '../data/modes';
import { POST_KINDS } from '../data/posts';
import { TERRAIN } from '../data/terrain';
import { GROVE, PLANTS, PRESS_GOODS, PRESSES } from '../data/vines';
import { MONTH } from '../data/year';
import { isNearPress } from './groveLand';
import type { Bld, Kind, MapDef, State } from './types';
import { allowsFarmhouses } from './wholeFields';

const PLANTED: number[] = [TERRAIN.farmland, TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry];
const count = (n: unknown, most = Number.MAX_SAFE_INTEGER) =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
const part = (n: unknown, most: number) => Number.isFinite(n) && (n as number) >= 0 && (n as number) <= most;
/** Besides its own places, a good lies at the quay, the port and the inn until its trader comes. */
const KEEPERS: Record<'wine' | 'oil', Kind[]> = {
  wine: ['patron', 'elite', 'winePress', 'store', 'food', 'marketHall', 'quay', ...POST_KINDS],
  oil: ['patron', 'elite', 'olivePress', 'store', 'goods', 'marketHall', 'quay', ...POST_KINDS],
};

/** Tiles on which a plant cannot stand: below houses, ruins, streets, ditches, crops and the pits of a quarry. */
function takenLand({ freePlay: book, blds, roads }: State, map: MapDef): Set<number> {
  const taken = new Set<number>();
  for (const b of [...blds, ...(book?.ruins ?? [])]) {
    const [wide, deep] = sidesOf(b);
    for (let y = 0; y < deep; y++) for (let x = 0; x < wide; x++) taken.add((b.y + y) * map.size + b.x + x);
  }
  for (const [tile, level] of roads.entries()) if (level) taken.add(tile);
  for (const { tiles } of book?.irrigation?.ditches ?? []) for (const tile of tiles) taken.add(tile);
  for (const tile of book?.irrigation?.troughs ?? []) taken.add(tile);
  for (const land of [book?.fields, book?.pit?.floors])
    for (const tile of Object.keys(land ?? {})) taken.add(Number(tile));
  return taken;
}
/** A town may have been played for some months by a version that knows no vines. It built on them, tore presses down, and its homes
 * moved out. What is left over then is ended here, and never a reason to refuse the town. */
export function settleGroves(state: State, map: MapDef) {
  const book = state?.freePlay;
  if (!book || !Array.isArray(state.blds) || !Array.isArray(state.roads)) return;
  for (const b of state.blds)
    if (b.kind !== 'plot' || !b.live) {
      delete b.oil;
      delete b.wine;
    }
  const { groves } = book;
  if (!groves || typeof groves !== 'object') return;
  const taken = takenLand(state, map);
  const presses = new Set(state.blds.filter((b) => PRESSES.includes(b.kind)).map(({ id }) => id));
  for (const [tile, grove] of Object.entries(groves)) {
    if (taken.has(Number(tile))) delete groves[Number(tile)];
    else if (grove?.press && !presses.has(grove.press)) grove.press = 0;
  }
}

export function wholeGroves(state: State, map: MapDef): boolean {
  const { freePlay: book, blds, flows, walkers, tick } = state;
  const groves = book?.groves;
  const enabled = !!book?.fields && allowsFarmhouses(book) && MODES[state.mode].vines;
  if (!enabled) {
    const isTouched = (b: Bld) =>
      PRESSES.includes(b.kind) ||
      b.press !== undefined ||
      b.oil !== undefined ||
      b.wine !== undefined ||
      b.stock.oil !== undefined ||
      b.stock.wine !== undefined ||
      b.orders?.oil !== undefined ||
      b.orders?.wine !== undefined;
    return (
      groves === undefined &&
      !flows.wine &&
      !flows.oil &&
      !blds.some(isTouched) &&
      !walkers.some((w) => w.carry === 'wine' || w.carry === 'oil' || w.trip?.load.wine || w.trip?.load.oil)
    );
  }
  if (groves !== undefined && (!groves || typeof groves !== 'object' || Array.isArray(groves))) return false;
  const presses = new Map<number, Bld>();
  for (const b of blds) {
    if (PRESSES.includes(b.kind)) presses.set(b.id, b);
    const { press } = b;
    if (press !== undefined) {
      if (!presses.has(b.id) || !press) return false;
      const { care } = PLANTS[b.kind === PLANTS.vine.press ? 'vine' : 'olive'];
      if (!part(press.tended, care) || !part(press.work, 12 * BUILDINGS[b.kind].jobs)) return false;
      if (!count(press.bits, 999) || !count(press.jars)) return false;
      if (press.jars && b.kind !== PLANTS.vine.press) return false;
    }
    for (const good of ['wine', 'oil'] as const) {
      if (b.stock[good] !== undefined && !KEEPERS[good].includes(b.kind)) return false;
      // One more delivery can come in the last month of the one before it.
      const most = 1 + (good === 'wine' ? PRESS_GOODS.wineMonths : PRESS_GOODS.oilMonths);
      if (b[good] !== undefined && (b.kind !== 'plot' || !b.live || !count(b[good], most))) return false;
    }
  }
  if (!groves) return true;
  const now = Math.floor(tick / MONTH);
  const taken = takenLand(state, map);
  const tended = new Map<number, number>();
  for (const [key, grove] of Object.entries(groves)) {
    const tile = Number(key);
    if (String(tile) !== key || !count(tile, map.size ** 2 - 1) || !grove) return false;
    const { plant, press, since, picked } = grove;
    if (typeof plant !== 'string' || !Object.hasOwn(PLANTS, plant)) return false;
    if (!Number.isInteger(since) || since > now) return false;
    if (picked !== undefined && (!Number.isInteger(picked) || picked > now || picked < since)) return false;
    if (taken.has(tile)) return false;
    const isDrained = map.terrain[tile] === TERRAIN.marsh && book!.drained?.[tile] === WATER.drain;
    if (!PLANTED.includes(map.terrain[tile]) && !isDrained) return false;
    if (press === 0) continue;
    const b = presses.get(press);
    if (!b || b.kind !== PLANTS[plant].press || !isNearPress({ map }, b, tile)) return false;
    tended.set(press, (tended.get(press) ?? 0) + 1);
  }
  return [...tended.values()].every((plants) => plants <= GROVE.most);
}
