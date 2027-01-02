// What a ship of war is for: who is on board, and how much she counts before anybody strikes a blow. How she is built is in data/hulls.ts,
// how she fights in units.ts, and the rules are in sim/war/fleet.ts and sim/war/sea.ts. See docs/plan/35-war.md.
import type { WarHull } from '../hulls';
import type { Water } from '../shore';

export interface WarShipDef {
  /** Spears of a band that serves on the ships. Without them she stays in her shed. The rowers are in HULLS. */
  marines: number;
  /** So many men in boats count her for as many as themselves, and row on. */
  counts: number;
  /** The setting in which the town may order her. */
  setting?: 'wars';
  /** The water before the yard. Without it any water on which a ship has room. */
  water?: Water;
}
export const WAR_SHIPS: Record<WarHull, WarShipDef> = {
  guardboat: { marines: 0, counts: 11 },
  liburna: { marines: 4, counts: 24 },
  trireme: { marines: 8, counts: 40, setting: 'wars', water: 'sea' },
};

export const FLEET = {
  /** Ships that lie in one shed, and the most of one town. */
  bays: 3,
  most: 6,
  /** Months in which a ship on guard is rowed, and her rowers are paid. In the others nobody comes over the water. */
  months: [4, 10],
  /** One looks after the shed as long as a ship lies there. */
  keeper: 1,
};
