// The great works: what each stage takes and what it gives.
import type { Kind, Stock } from '../sim/types';
import { GOD_IDS } from './gods';
import { LOAD } from './goods';

export interface StageDef {
  id: string;
  coins: number;
  goods: Stock;
  hands: number;
  months: number;
  /** A question of this stage. The answer stays with the building: see Work in types.ts. */
  asks?: readonly string[];
}
/** These take twice the hands for half the time: see sim/manyHands.ts. The large baths go up in one go, in some seconds. */
export const SHARES_WORK: Kind[] = [
  'temple',
  'aqueduct',
  'marketHall',
  'theatre',
  ...GOD_IDS,
  ...(['port', 'gateInn'] as const),
];
export const WORKS: Record<'conduit' | 'temple', StageDef[]> = {
  conduit: [
    { id: 'channel', coins: 100, goods: {}, hands: 6, months: 1 },
    { id: 'tower', coins: 200, goods: { wood: 3 * LOAD, clay: 2 * LOAD }, hands: 8, months: 2 },
  ],
  temple: [
    { id: 'altar', coins: 100, goods: {}, hands: 4, months: 1 },
    { id: 'platform', coins: 200, goods: { clay: 4 * LOAD }, hands: 10, months: 2 },
    { id: 'walls', coins: 200, goods: { wood: 5 * LOAD }, hands: 10, months: 2 },
    { id: 'roof', coins: 200, goods: { wood: 5 * LOAD, clay: 6 * LOAD }, hands: 10, months: 2 },
    { id: 'opening', coins: 200, goods: { pottery: 2 * LOAD }, hands: 4, months: 1 },
  ],
};
/** Free play: one more stage of the conduit, after those above. */
export const SECOND_CHANNEL: StageDef = {
  id: 'second',
  coins: 400,
  goods: { clay: 6 * LOAD, wood: 4 * LOAD },
  hands: 10,
  months: 3,
};
/** Water that the mended conduit gives, and with the second channel. */
export const CONDUIT_WATER = 12;
export const SECOND_WATER = 40;
/** The altar serves so many floors, so far away. */
export const ALTAR = { reach: 16, maxFloors: 120 };
/** The open temple has a feast on the first day of this month, each year. */
export const FEAST_MONTH = 8;
/** From the platform on, homes this near settle sooner. */
export const TEMPLE_SETTLES = { reach: 16, months: 3 };
/** From the walls on, extra harvest hands carry this much more. */
export const TEMPLE_HARVEST = 1.1;
