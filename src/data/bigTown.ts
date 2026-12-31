// What a town above 1,400 people needs: the aqueduct, the market hall and the large baths. All numbers of them stand here.
// Two questions stay with the town: which spring the aqueduct drinks from, and who gets its first pipe. The hall asks one:
// what the upper floor is for. Where it stands is the other one, and that needs no rule: carts make its street loud.
import type { Good, Kind } from '../sim/types';
import { LOAD } from './goods';
import type { StageDef } from './works';

export const LARGE_BUILDINGS: Kind[] = ['aqueduct', 'marketHall', 'largeBaths'];

const stage = (
  id: string,
  coins: number,
  pottery: number,
  wood: number,
  hands: number,
  months: number,
): StageDef => ({ id, coins, goods: { pottery: pottery * LOAD, wood: wood * LOAD }, hands, months });

// ---------- the aqueduct ----------
/** The part of the water of its spring that each stage has brought. */
export const WATER_PARTS = [0, 0.15, 0.35, 0.55, 0.8, 1];
/** From this stage on its own tower stands, and serves the land around it. */
export const TOWER_STAGE = 4;
/** A corner of the line costs as much as so many tiles. */
export const CORNER = 4;
/** Who gets the first pipe of the new tower. It leads straight there, and nothing is lost on the way. */
export const FIRST_PIPES = ['streets', 'baths', 'gardens'] as const;
export type FirstPipe = (typeof FIRST_PIPES)[number];
/** The part of its water that a place near the tower still takes, if the first pipe is for its kind. */
export const FIRST_PIPE_TAKES: Record<FirstPipe, number> = { streets: 0.75, baths: 0.5, gardens: 0 };

/** Stone piers take loads of stone for the one of timber. Their channel does not leak: it brings so much more water. */
export const WATER_BRIDGE = { stage: 3, tiles: 14, stone: 3, water: 1.25 };
export const pierCount = (length: number) => Math.max(1, Math.round(length / WATER_BRIDGE.tiles));

/** The stages of an aqueduct with so many tiles between its spring and its tower. The pottery is fired pipe, and the bridge
 * stands on timber unless the mayor orders stone piers. */
export function aqueductStages(length: number, stone = false): StageDef[] {
  const pipes = Math.max(1, Math.round(length / 18));
  const piers = pierCount(length);
  const bridge = stage('waterBridge', 120 + 4 * length, 1, piers, 16, 5);
  if (stone) bridge.goods = { pottery: LOAD, stone: piers * WATER_BRIDGE.stone * LOAD };
  return [
    stage('spring', 160, 1, 1, 8, 2),
    stage('highChannel', 100 + 3 * length, pipes, 1, 12, 4),
    bridge,
    { ...stage('waterTower', 300, 2, 2, 12, 4), asks: FIRST_PIPES },
    stage('twinChannel', 120 + 4 * length, pipes, 2, 12, 5),
  ];
}

// ---------- the market hall ----------
/** Beds for merchants, or an office with honest weights for the farmers around. */
export const UPPER_FLOORS = ['beds', 'weights'] as const;
export type UpperFloor = (typeof UPPER_FLOORS)[number];
export const MARKET_HALL: StageDef[] = [
  stage('marketYard', 150, 1, 1, 6, 1),
  stage('stalls', 200, 1, 2, 8, 2),
  stage('fishHouse', 250, 2, 1, 8, 2),
  { ...stage('upperFloor', 300, 1, 2, 10, 3), asks: UPPER_FLOORS },
];
/** By finished stages. One seller walks one round. The way to that round is not a part of its 48 steps. */
export const HALL = [
  { sellers: 0, reach: 0, hands: 0 },
  { sellers: 1, reach: 4, hands: 3 },
  { sellers: 2, reach: 8, hands: 5 },
  { sellers: 2, reach: 12, hands: 6 },
  { sellers: 2, reach: 16, hands: 8 },
];
/** The hall and its stage from which on farmers from outside sell a cart of grain there, on this tick of a month. */
export const MARKET_DAY = { tick: 210, stage: 2 };
/** They have grain to sell after their harvest. For honest weights they also come in winter. */
export const FARMERS_COME = { usual: [8, 9, 10, 11], weights: [8, 9, 10, 11, 12, 1, 2, 3] };
/** Merchants who sleep in the town look longer at its shelves: each partner buys so many more loads a year of each of these.
 * One hall has beds enough. */
export const BEDS: { loads: number; goods: Good[] } = { loads: 3, goods: ['pottery', 'cloth'] };

// ---------- the baths ----------
/** Units of wood a month. */
export const FUEL = { baths: 2, largeBaths: 4 };
