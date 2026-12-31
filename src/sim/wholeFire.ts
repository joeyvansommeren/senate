// Is everything about fire in a save whole? Heat and visits, the one warning, the ruins and the families without a door.

import { BUILDINGS } from '../data/buildings';
import { MOST_FAMILIES } from '../data/families';
import { canBurn, FIRE, shareSide } from '../data/fire';
import { MAX_FLOORS } from '../data/homes';
import { WATER } from '../data/irrigation';
import { LEVELS } from '../data/levels';
import { TERRAIN } from '../data/terrain';
import { MONTH } from '../data/year';
import { groundFor } from './ground';
import type { Bld, FreePlay, MapDef, Ruin, State, Stock } from './types';

const isWhole = (n: unknown, from: number, to: number) =>
  Number.isInteger(n) && (n as number) >= from && (n as number) <= to;
/** What whole.ts knows about goods and orders. */
interface Checks {
  isStock: (stock: Stock) => boolean;
  areOrders: (orders: NonNullable<Ruin['orders']>) => boolean;
}

export function wholeFire({ blds, freePlay, roads, tick }: State, map: MapDef, checks: Checks): boolean {
  const now = Math.floor(tick / MONTH);
  const isMonth = (n: unknown) => isWhole(n, 0, now);
  const areRoofsWhole = blds.every(
    ({ kind, site, heat, watched, risen }) =>
      (heat === undefined || (!!freePlay && canBurn(kind) && !site && isWhole(heat, 0, FIRE.limit))) &&
      (watched === undefined || (!!freePlay && canBurn(kind) && isMonth(watched))) &&
      (risen === undefined || (!!freePlay && canBurn(kind) && isMonth(risen))),
  );
  if (!areRoofsWhole || !freePlay) return areRoofsWhole;
  const { fire, ruins = [], homeless = [] } = freePlay;
  return (
    (fire === undefined || isWarningWhole(blds, freePlay, now)) &&
    Array.isArray(ruins) &&
    areRuinsWhole(blds, freePlay, ruins, roads, map, checks) &&
    ruins.every(({ month }) => isMonth(month)) &&
    Array.isArray(homeless) &&
    homeless.every(
      (one) =>
        !!one &&
        isWhole(one.id, 1, 1e9) &&
        isFloors(one.floors) &&
        isMonth(one.month) &&
        (one.family === undefined || isWhole(one.family, 0, MOST_FAMILIES - 1)),
    )
  );
}
const isFloors = (floors: number) => isWhole(floors, 1, Math.max(...MAX_FLOORS));

/** Somebody may have pulled the named roofs down this month. If they stand, they are at the limit. */
function isWarningWhole(blds: Bld[], { fire, level, fireFrom = FIRE.safeMonths }: FreePlay, now: number) {
  if (!fire || !isWhole(fire.month, fireFrom, now)) return false;
  const roof = blds.find((b) => b.id === fire.id);
  const next = blds.find((b) => b.id === fire.neighbour);
  if ([fire.id, fire.neighbour].some((id) => id !== undefined && !Number.isInteger(id))) return false;
  if (fire.saved !== undefined && (fire.saved !== true || fire.id !== undefined)) return false;
  if (![undefined, 1, 2].includes(fire.burnt) || (fire.id !== undefined && fire.burnt === 2)) return false;
  if (fire.id === undefined) return fire.neighbour === undefined;
  if (now - fire.month > (LEVELS[level ?? 'roman']?.fireWarning ?? 0)) return false;
  if (roof && roof.heat !== FIRE.limit) return false;
  return !next || (next.heat === FIRE.limit && (!roof || shareSide(roof, next)));
}

/** Ruins stand on free ground on which their building could stand, each with its own. */
function areRuinsWhole(
  blds: Bld[],
  { drained }: FreePlay,
  ruins: Ruin[],
  roads: number[],
  map: MapDef,
  checks: Checks,
) {
  if (!ruins.length) return true;
  const taken = new Set<number>();
  const tilesAt = ({ kind, x, y }: Pick<Bld, 'kind' | 'x' | 'y'>) => {
    const { size } = BUILDINGS[kind];
    return Array.from(
      { length: size * size },
      (_, i) => (y + Math.floor(i / size)) * map.size + x + (i % size),
    );
  };
  for (const b of blds) for (const tile of tilesAt(b)) taken.add(tile);
  return ruins.every((r) => {
    if (!r || !Object.hasOwn(BUILDINGS, r.kind) || !canBurn(r.kind)) return false;
    const last = map.size - BUILDINGS[r.kind].size;
    if (!isWhole(r.x, 0, last) || !isWhole(r.y, 0, last)) return false;
    // People live only in homes, and a home without people has no quality.
    if (!isWhole(r.q, 0, MAX_FLOORS.length - 1) || !isWhole(r.floors, 0, MAX_FLOORS[r.q])) return false;
    if (r.family !== undefined && !isWhole(r.family, 0, MOST_FAMILIES - 1)) return false;
    if ((r.kind !== 'plot' && r.floors) || (!r.floors && r.q)) return false;
    if (!checks.isStock(r.lost) || (r.orders !== undefined && !checks.areOrders(r.orders))) return false;
    const ground = groundFor(r.kind);
    return tilesAt(r).every((tile) => {
      // Marsh that a ditch dried is good land.
      const soil = drained?.[tile] === WATER.drain ? TERRAIN.farmland : map.terrain[tile];
      const isFree = !taken.has(tile) && !roads[tile] && ground.includes(soil);
      taken.add(tile);
      return isFree;
    });
  });
}
