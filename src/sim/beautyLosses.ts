// What gardens and homes would lose if something else took their water or their gardeners. Panels say it before the player
// pays: see src/ui/pointer.ts and src/ui/crossingCard.ts.
import { BEAUTY, GARDENERS, PIECES } from '../data/beauty';
import { buildingTicks, type CrossingKind } from '../data/crossings';
import { MONTH } from '../data/year';
import { beautyOf, careChanged, conditionOf } from './beauty';
import { forgetGardeners, withLessWater, workingGardeners } from './beautyCare';
import { piecesOf } from './beautyLayout';
import { stride } from './crossingLine';
import { buildCrossing } from './crossings';
import { shareWorkers } from './staff';
import { Town } from './town';
import type { BeautyBuilding } from './types';

export interface GardenLoss {
  /** Basins that run dry. */
  dry: BeautyBuilding[];
  /** Homes that are no longer Pleasant. */
  homes: number[];
}
const pleasantHomes = (t: Town) =>
  t.state.blds.filter((b) => b.kind === 'plot' && b.live && beautyOf(t, b) >= BEAUTY.pleasant);

/** A new fountain or bath takes so many units of water. Homes come first, so the newest basins run dry. */
export function lossByWater(t: Town, units: number): GardenLoss {
  const wet = piecesOf(t).filter((p) => PIECES[p.kind].water && conditionOf(t, p) === 'kept');
  if (!units || !wet.length) return { dry: [], homes: [] };
  const before = pleasantHomes(t);
  const { revision } = t;
  const loss = withLessWater(t, units, careChanged, () => ({
    dry: wet.filter((p) => conditionOf(t, p) === 'dry'),
    homes: before.filter((b) => beautyOf(t, b) < BEAUTY.pleasant).map(({ id }) => id),
  }));
  // Somebody only looked.
  t.revision = revision;
  return loss;
}

/** A bridge or a ferry wants workers, and gardeners are the first to go. A garden waits some months for them, so only what takes
 * longer costs anything. Asks a copy of the town, so ask once for each plan. */
export function lossByCrossing(t: Town, from: number, to: number, kind: CrossingKind, street: number[]) {
  const gardeners = workingGardeners(t);
  const width = Math.abs(to - from) / Math.abs(stride(t.map, from, to) || 1) - 1;
  const isShort = kind !== 'ferry' && buildingTicks(kind, width) <= GARDENERS.patience * MONTH;
  if (!gardeners || isShort) return { gardeners: 0, homes: [] };
  const copy = new Town(t.map, structuredClone(t.state));
  if (!buildCrossing(copy, from, to, kind, street)) return { gardeners: 0, homes: [] };
  forgetGardeners(copy);
  shareWorkers(copy);
  const still = new Set(pleasantHomes(copy).map(({ id }) => id));
  return {
    gardeners: gardeners - workingGardeners(copy),
    homes: pleasantHomes(t)
      .map(({ id }) => id)
      .filter((id) => !still.has(id)),
  };
}
