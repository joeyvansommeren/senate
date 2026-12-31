import { SITE_TICKS } from './buildings';
import { MONTH, SCHEDULE, TILE_TICKS } from './year';

// Coins and loads of wood per water tile, except the ferry, which has one price for the whole line.
export const CROSSINGS = {
  planks: { min: 1, max: 2, coins: 15, wood: 0.5, hands: 0, stops: 'boats', levels: 1 },
  timberLow: { min: 1, max: 8, coins: 20, wood: 0.5, hands: 6, stops: 'boats', levels: 1 },
  timberHigh: { min: 3, max: 8, coins: 35, wood: 0.75, hands: 6, stops: 'ships', levels: 2 },
  ferry: { min: 3, max: 20, coins: 120, wood: 0, hands: 4, stops: 'none', levels: 0 },
  stone: {
    min: 1,
    max: 14,
    coins: 20,
    wood: 0.5,
    stone: 1,
    hands: 10,
    stops: 'ships',
    levels: 2,
    boatsFrom: 3,
  },
} as const;
export type CrossingKind = keyof typeof CROSSINGS;
/** So many months a timber deck carries carts. Then one bay gives way, and has to be mended. Stone never does that. */
export const TIMBER_LASTS = 8 * 12;
/** In its last year everybody hears it, and it can be mended while the carts go on. */
export const TIMBER_WARNS = 12;
export const wearsOut = (kind: CrossingKind) => kind === 'timberLow' || kind === 'timberHigh';
export const PIER_MONTHS = { first: 6, last: 9 };
export const isPierMonth = (month: number) => month >= PIER_MONTHS.first && month <= PIER_MONTHS.last;
/** A short arch over a brook has no room for a boat. */
export const crossingStops = (kind: CrossingKind, width: number) =>
  kind === 'stone' && width < CROSSINGS.stone.boatsFrom ? 'boats' : CROSSINGS[kind].stops;
export const crossingLevels = (kind: CrossingKind, width: number) =>
  crossingStops(kind, width) === 'boats' ? 1 : CROSSINGS[kind].levels;

/** The piers stand between tiles. Both banks see the same sequence. */
export function bays(width: number): number[] {
  if (width <= 2) return [width];
  const end = width % 3 === 1 ? 2 : width % 3 === 2 ? 1 : 0;
  const middle = new Array((width - 2 * end) / 3).fill(3);
  return end ? [end, ...middle, end] : middle;
}

/** One month for each pier, then one for each arch. The banks support the two ends. */
export const STONE_SPANS = Array.from({ length: CROSSINGS.stone.max + 1 }, (_, width) => {
  const arches = bays(width).length;
  return { piers: arches - 1, arches };
});
export const TIMBER_PER_MONTH = 4;
export const FERRY = { people: 8, loading: SCHEDULE.loading, tileTicks: TILE_TICKS * 2 };

/** From one bank to the other, with everybody on board. */
export const ferryTicks = (width: number) => FERRY.loading + FERRY.tileTicks * width;

/** One cart from the edge of one bank to the edge of the other. The first half step climbs, so it takes twice as long. */
export const bridgeTicks = (width: number) => TILE_TICKS * (width + 0.5);

export const crossingCost = (kind: CrossingKind, width: number) =>
  CROSSINGS[kind].coins * (kind === 'ferry' ? 1 : width);
export const buildingTicks = (kind: CrossingKind, width: number) => {
  if (kind === 'ferry') return 0;
  if (kind === 'planks') return SITE_TICKS[1];
  if (kind === 'stone') {
    const { piers, arches } = STONE_SPANS[width];
    return (piers + arches) * MONTH;
  }
  return Math.ceil(width / TIMBER_PER_MONTH) * MONTH;
};
