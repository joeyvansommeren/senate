// The river. In some autumns it rises, and in November it stands on the low ground beside it. Everybody hears of it in
// September, and the plan shows that ground before anybody builds there. It breaks nothing: it leaves a bill for what
// stands there, and mud that feeds the next harvest. See docs/plan/24-weather.md.
import { BUILDINGS } from '../data/buildings';
import { HIGH_WATER } from '../data/highWater';
import { TERRAIN } from '../data/terrain';
import { FLOOD, WEATHER_AT } from '../data/weather';
import { MONTH } from '../data/year';
import { note } from './coins';
import { isDryYear } from './drought';
import { priceAt, tilesIn } from './ground';
import { isHidden } from './hidden';
import type { Town } from './town';
import type { Bld, Kind, MapDef } from './types';
import { weatherIn, yearOfTown } from './weather';

const lands = new WeakMap<MapDef, ReadonlySet<number>>();
/** The land that the river can reach: on the lowest level, at most so many steps from it. Rock counts too, so that it stays the
 * same when somebody clears that. The map says it, so it never changes. */
export function lowGround(map: MapDef): ReadonlySet<number> {
  const { height, terrain, size, key } = map;
  const known = lands.get(map);
  if (known) return known;
  const steps = new Map<number, number>();
  if (key in FLOOD.reach)
    terrain.forEach((kind, tile) => {
      if (height[tile] === 0 && (kind === TERRAIN.water || kind === TERRAIN.ford)) steps.set(tile, 0);
    });
  const isWater = (tile: number) =>
    [TERRAIN.water, TERRAIN.ford, TERRAIN.fish, TERRAIN.sea].includes(terrain[tile] as never);
  const low = new Set<number>();
  // A map keeps the order in which its tiles came, so this goes on step by step from the bank.
  for (const [tile, step] of steps) {
    if (step >= FLOOD.reach[key]) continue;
    for (const next of [tile - 1, tile + 1, tile - size, tile + size]) {
      const isBeside = next >= 0 && next < terrain.length && Math.abs((next % size) - (tile % size)) <= 1;
      if (!isBeside || steps.has(next) || height[next] || isWater(next)) continue;
      if (terrain[next] === TERRAIN.mountain) continue;
      steps.set(next, step + 1);
      low.add(next);
    }
  }
  lands.set(map, low);
  return low;
}
/** The low ground of this town. A town that knows no floods has none. */
export const lowTiles = (t: Town): ReadonlySet<number> => (t.state.freePlay?.flood ? lowGround(t.map) : NONE);
const NONE: ReadonlySet<number> = new Set();

/** After the last bill the ground still matters for the grain count, but there is no more damage. */
export function floodRisk(t: Town) {
  const { flood, scenario } = t.state.freePlay ?? {};
  return !!flood && (!scenario || flood.last !== HIGH_WATER.second || flood.paid === undefined);
}

/** Months since the first of September in which the river rose last. */
const monthsSince = (t: Town) => {
  const last = t.state.freePlay?.flood?.last;
  return last === undefined ? Number.POSITIVE_INFINITY : t.state.tick / MONTH - last;
};
export type RiverStage = 'rises' | 'high' | 'mud';
/** What the river does now. After the water its mud lies on the land until the last harvest of the next year. */
export function riverNow(t: Town): RiverStage | undefined {
  const since = monthsSince(t);
  const { comes, goes, mudUntil } = FLOOD;
  if (since < comes) return 'rises';
  if (since < goes) return 'high';
  return since < mudUntil ? 'mud' : undefined;
}
/** It comes, or it is there: the town has enough to think about. */
export const isRiverUp = (t: Town) => ['rises', 'high'].includes(riverNow(t) ?? '');
/** The bill is paid, and the news of it may wait a while for its turn on the wall. */
export const isRiverJustGone = (t: Town) =>
  t.state.freePlay?.flood?.paid !== undefined && monthsSince(t) < FLOOD.goes + 2;
/** How much of the low ground is under water, 0 to 1. For the picture. */
export function riverDepth(t: Town): number {
  if (riverNow(t) !== 'high') return 0;
  const since = monthsSince(t);
  const depth =
    t.state.freePlay?.scenario && t.state.freePlay.flood?.last === HIGH_WATER.first
      ? HIGH_WATER.firstDepth
      : 1;
  return Math.min(depth, (since - FLOOD.comes) / FLOOD.spreads, (FLOOD.goes - since) / FLOOD.spreads);
}
/** Count the mud at harvest. The farm can also look ahead once the river has been announced. */
export function mudOn(t: Town, tile: number, month = t.month()) {
  const last = t.state.freePlay?.flood?.last;
  if (last === undefined || month < last + FLOOD.goes || month >= last + FLOOD.mudUntil) return 1;
  return lowTiles(t).has(tile) ? FLOOD.mud : 1;
}

/** Built for the water. */
const AT_HOME: Kind[] = ['landing', 'quay', 'pump', 'slip', 'port'];
/** Coins for a building of this kind on this place, each time that the river comes. */
export function floodPrice(t: Town, kind: Kind, x: number, y: number, floors = 1): number {
  if (AT_HOME.includes(kind)) return 0;
  const low = lowTiles(t);
  if (!low.size || !tilesIn(t, x, y, BUILDINGS[kind].size).some((tile) => low.has(tile))) return 0;
  return kind === 'plot' ? FLOOD.floor * floors : Math.ceil(priceAt(t, kind, x, y) * FLOOD.repair);
}
const priceNow = (t: Town, b: Bld) =>
  b.site || (b.kind === 'plot' && !b.live) ? 0 : floodPrice(t, b.kind, b.x, b.y, b.floors);
export const onLowGround = (t: Town): Bld[] => t.state.blds.filter((b) => priceNow(t, b) > 0);
/** What the river would cost now. It never takes more than a part of the chest. */
export function floodBill(t: Town): number {
  const all = t.state.blds.reduce((sum, b) => sum + priceNow(t, b), 0);
  return Math.min(all, Math.max(0, Math.floor(t.state.money * FLOOD.most)));
}

/** Coins that the river takes on this very tick. */
export function floodPaidNow(t: Town) {
  const { last, paid = 0 } = t.state.freePlay?.flood ?? {};
  const isDay = last !== undefined && t.state.tick === (last + FLOOD.goes) * MONTH + WEATHER_AT;
  return isDay ? paid : 0;
}
/** The month in which the bill comes, as long as it is still ahead. */
export function floodDue(t: Town) {
  const { last, paid } = t.state.freePlay?.flood ?? {};
  return last === undefined ||
    paid !== undefined ||
    !Number.isFinite(monthsSince(t)) ||
    t.month() > last + FLOOD.goes
    ? undefined
    : last + FLOOD.goes;
}

/** On the first of a month. */
export function stepFlood(t: Town) {
  const book = t.state.freePlay?.flood;
  if (!book) return;
  const month = t.month();
  if (month % 12 === FLOOD.rises) {
    if (isHidden(t, 'flood')) return;
    if (t.state.freePlay!.scenario) {
      if (month !== HIGH_WATER.first && month !== HIGH_WATER.second) return;
    } else {
      if (weatherIn(t, yearOfTown(t)) !== 'flood') return;
      // A poor town is spared, as the news spare it.
      if (month < FLOOD.after || t.state.money < FLOOD.coins) return;
      // A spring without rain fills no river.
      if (t.state.freePlay!.drought && isDryYear(t, yearOfTown(t))) return;
    }
    t.state.freePlay!.flood = { last: month };
    t.revision++;
  } else if (book.last !== undefined && month === book.last + FLOOD.goes) {
    if (t.state.freePlay!.scenario) t.settleRemovals((b) => priceNow(t, b) > 0);
    const paid = floodBill(t);
    book.paid = paid;
    t.state.money -= paid;
    note(t, 'upkeep', -paid);
    t.revision++;
  }
}
