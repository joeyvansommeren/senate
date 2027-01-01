// The two places where strangers stop: the inn at the gate and the port. Who comes to them, what each stage costs, and what the town may
// ask of a load. The rules are in sim/posts.ts, the words in text/posts.ts. See docs/plan/34-traders-ports-and-the-water.md.
import type { GuestPartner, Kind, Stock } from '../sim/types';
import { LOAD } from './goods';
import type { StageDef } from './works';

export const POST_KINDS = ['port', 'gateInn'] as const;
export type PostKind = (typeof POST_KINDS)[number];
export const isPostKind = (kind: Kind | undefined): kind is PostKind =>
  (POST_KINDS as readonly unknown[]).includes(kind);

const stage = (
  id: string,
  coins: number,
  goods: Stock,
  hands: number,
  months: number,
  asks?: readonly string[],
): StageDef => ({
  id,
  coins,
  goods: Object.fromEntries(Object.entries(goods).map(([good, loads]) => [good, loads * LOAD])),
  hands,
  months,
  ...(asks && { asks }),
});
/** Whose scales stand at the door of the inn: those of the town, which may then ask dues, or their own. */
export const SCALES = ['ours', 'theirs'] as const;
export const POST_STAGES: Record<PostKind, StageDef[]> = {
  // Clay takes the place of the bricks of plan 32, and iron that of its bronze.
  port: [
    stage('portPier', 150, { wood: 4, stone: 2 }, 10, 2),
    stage('portStore', 250, { wood: 3, clay: 6 }, 10, 3),
    stage('portCrane', 150, { wood: 3, iron: 0.5 }, 8, 2),
    stage('portOffice', 200, { stone: 2, clay: 3 }, 8, 2),
    stage('portWall', 300, { stone: 8, wood: 2 }, 14, 4),
  ],
  gateInn: [
    stage('innYard', 120, { wood: 3, clay: 1 }, 6, 2),
    stage('innStable', 160, { wood: 4 }, 8, 2),
    stage('innScales', 200, { wood: 3, stone: 2 }, 8, 2, SCALES),
  ],
};
/** A town that has only a narrow river builds the first three of these, and that is its wharf. See isWharf() in sim/shoreSide.ts. With two a
 * town of 900 people lost a quarter of what the port had brought it. */
export const WHARF_STAGES = 3;
/** A port in the current of a large river has no breakwater. */
export const RIVER_PORT_STAGES = 4;
/** By the number of finished stages. */
export const PORT = { pier: 1, store: 2, crane: 3, office: 4, wall: 5 };
export const INN = { yard: 1, stable: 2, scales: 3 };
/** Hands that carry, count and cook, by finished stages. Ships of our own bring their crews on top. */
export const POST_HANDS: Record<PostKind, number[]> = {
  port: [0, 4, 8, 10, 12, 12],
  gateInn: [0, 3, 4, 5],
};
/** Loads of each good that find room, by finished stages. */
export const POST_ROOM: Record<PostKind, number[]> = {
  port: [0, 6, 12, 12, 12, 12],
  gateInn: [0, 4, 4, 4],
};
/** The warehouse has a floor for the grain of a whole ship, once there is a crane. */
export const GRAIN_FLOOR = 24;
/** The inn stands so many street steps from the gate, at most. */
export const INN_REACH = 12;

// ---------- who comes ----------
/** From which stage on somebody comes to a town on this map. Nobody goes away again: if his place is shut, he waits. */
export const GUESTS: Record<string, { partner: GuestPartner; post: PostKind; stage: number }[]> = {
  'arretium-open': [
    { partner: 'volaterrae', post: 'gateInn', stage: INN.yard },
    { partner: 'perusia', post: 'gateInn', stage: INN.scales },
    { partner: 'florentia', post: 'port', stage: PORT.pier },
  ],
  'river-mouth': [
    { partner: 'volaterrae', post: 'gateInn', stage: INN.yard },
    { partner: 'luca', post: 'gateInn', stage: INN.scales },
    { partner: 'puteoli', post: 'port', stage: PORT.pier },
    { partner: 'massilia', post: 'port', stage: PORT.store },
    { partner: 'utica', post: 'port', stage: PORT.crane },
  ],
  faesulae: [
    { partner: 'volaterrae', post: 'gateInn', stage: INN.yard },
    { partner: 'bononia', post: 'gateInn', stage: INN.scales },
    { partner: 'florentia', post: 'port', stage: PORT.pier },
  ],
  comum: [
    { partner: 'ticinum', post: 'gateInn', stage: INN.yard },
    { partner: 'bergomum', post: 'gateInn', stage: INN.scales },
    { partner: 'raetia', post: 'port', stage: PORT.pier },
  ],
};
/** At Comum the port also makes the trade of an old friend so many times as large. */
export const LAKE_PORT = { partner: 'clavenna', times: 3 } as const;

// ---------- how they come ----------
export type Vessel = 'barge' | 'coaster' | 'grainship';
/** Loads on each, and the first and last month in which it sails. A barge has the months of trade.ts. */
export const VESSELS: Record<Vessel, { loads: number; months: number[] }> = {
  barge: { loads: 4, months: [3, 4, 5, 6, 7, 8, 9, 10] },
  coaster: { loads: 6, months: [4, 5, 6, 7, 8, 9, 10] },
  // The grain ships of Africa: in June, and in August.
  grainship: { loads: 24, months: [6, 8] },
};
/** The crane puts so many loads more on each vessel of a partner. A grain ship brings her own. */
export const CRANE_LOADS = 2;
/** Behind the breakwater coasters sail in these months too. */
export const WALL_MONTHS = [3, 11];
/** Loads on three mules, and on two carts once there is a stable. */
export const MULES = 3;
export const CARAVAN = 4;

/** Loads a year more that a town may sell, by its people. Without new buyers it would change nothing. With both only the port counts: the
 * same merchants hear of the town. */
export const POST_EXPORTS: Record<PostKind, { people: number; loads: number }[]> = {
  gateInn: [
    { people: 0, loads: 0 },
    { people: 600, loads: 4 },
    { people: 900, loads: 6 },
    { people: 1200, loads: 12 },
    { people: 1800, loads: 20 },
    { people: 2400, loads: 28 },
  ],
  port: [
    { people: 0, loads: 0 },
    { people: 750, loads: 6 },
    { people: 900, loads: 12 },
    { people: 1200, loads: 18 },
    { people: 1800, loads: 28 },
    { people: 2400, loads: 36 },
  ],
};
/** Months for whose ships the warehouse collects goods. In winter it fills for the first sail. */
export const COLLECTS = 3;
/** Whoever moors at a port pays so much more for our goods: a ship carries them for far less than an ox. */
export const BY_SHIP = 0.1;
/** With their own scales, each partner by land takes so many loads a year more of the first good on his list. */
export const OWN_SCALES = 2;

// ---------- dues ----------
export const DUES = ['none', 'usual', 'heavy'] as const;
export type Dues = (typeof DUES)[number];
/** Coins for each load, in or out, and the part of their need that partners then take somewhere else. Below zero they take more. */
export const DUES_OF: Record<Dues, { coins: number; less: number }> = {
  none: { coins: 0, less: -0.1 },
  usual: { coins: 3, less: 0 },
  heavy: { coins: 6, less: 0.25 },
};

// ---------- the pedlar ----------
export const PEDLAR = {
  people: 100,
  months: [5, 10],
  /** The tick of the month on which he comes through the gate, and how long he sits at the shop. */
  comes: 90,
  stays: 420,
  units: 10,
  /** What he asks, as a part of the usual price. */
  asks: 1.3,
};
