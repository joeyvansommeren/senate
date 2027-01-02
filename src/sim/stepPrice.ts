// What a task costs who does it now: the building, the first field of a farmhouse, and the street to it.
import { BUILDINGS } from '../data/buildings';
import { STREET_COST } from '../data/rules';
import { previewFarm } from './fields';
import { xyOf } from './ground';
import { newStreetFor } from './nearPlaces';
import { rebuildPrice, ruinAt } from './ruins';
import type { Town } from './town';
import type { GuideStep, Kind } from './types';

export type LandOffer = NonNullable<GuideStep['offers']>[number];
/** All that this land costs before it feeds somebody. */
export function landPrice(t: Town, { tool, place, needsStreet }: LandOffer): number {
  const kind = tool as Kind;
  const land = kind === 'farmhouse' ? previewFarm(t, ...xyOf(t, place)).cost : BUILDINGS[kind].cost;
  return land + (needsStreet ? (newStreetFor(t, kind, place)?.length ?? 0) : 0) * STREET_COST;
}
/** The least that this task asks for. Zero if it is no building. */
export function priceOfTask(t: Town, { id, tool, place, offers }: GuideStep): number {
  const ruin = id === 'build-again' && place !== undefined ? ruinAt(t, place) : undefined;
  if (ruin) return rebuildPrice(ruin).coins;
  if (offers?.length) return Math.min(...offers.map((offer) => landPrice(t, offer)));
  if (!tool || !(tool in BUILDINGS)) return 0;
  return tool === 'farmhouse' && place !== undefined
    ? landPrice(t, { tool, place })
    : BUILDINGS[tool as Kind].cost;
}
