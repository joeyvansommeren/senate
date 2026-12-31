// Gold in the sand of a stream: where it lies, how much, and what it costs. See docs/plan/14-gold-and-coins.md. No town of ours makes
// coins of it: a money changer weighs the dust and pays.
import { MONTH } from './year';

export interface GoldBank {
  /** The stream between these two rows of the map, the first and the last one included, and so far from this column. */
  rows: [from: number, to: number];
  column: number;
  /** Coins in its sand, before anybody washes. */
  sand: number;
  /** Tiles of springs that the brown water spoils. */
  spoils?: number[];
}
const COMUM_SIZE = 128;
/** Below each fall the stream becomes slow and lays its sand down. The first stretch is the richest, and the farthest. */
export const GOLD_BANKS: Record<string, GoldBank[]> = {
  comum: [
    { rows: [26, 34], column: 98, sand: 540, spoils: [41 * COMUM_SIZE + 98] },
    { rows: [39, 44], column: 96, sand: 450 },
    { rows: [47, 51], column: 94, sand: 390 },
    { rows: [53, 57], column: 96, sand: 390 },
  ],
};

/** Where the stream runs into the lake. */
export const GOLD_MOUTHS: Record<string, [x: number, y: number]> = { comum: [95, 61] };

export const GOLD = {
  /** The water is low, and the people of the fields are free. */
  months: [11, 12, 1, 2],
  hands: 8,
  /** All hands of a whole winter take this part of what is there. So each winter brings less. */
  part: 1 / 3,
  /** Each spring flood lays a little new sand down. */
  flood: 15,
  /** So many months after the last washing the fishers below still have brown water. */
  brown: 8,
  /** And so much of their year stays out. A quarter was nothing to a grown town, so that gold was always right. The whole catch was
   * a trap. */
  fish: 0.5,
  /** The brown water reaches so many tiles into the lake. */
  plume: 10,
  /** They begin a winter only with so many coins in the sand, and go home when so few are left. Without this they would make the
   * water brown for less than their own wages. After about four winters the sand rests for two years. */
  begins: 130,
  ends: 90,
};
const WINTER_TICKS = GOLD.months.length * GOLD.hands * MONTH;
/** The part of the sand that one pair of hands washes in one tick. */
export const GOLD_TICK = 1 - (1 - GOLD.part) ** (1 / WINTER_TICKS);
/** What all hands bring in the first winters from so much sand, with a flood after each. */
export function goldWinters(sand: number, count = 4): number[] {
  let left = sand;
  return Array.from({ length: count }, () => {
    const coins = left * GOLD.part;
    left = Math.min(sand, left - coins + GOLD.flood);
    return coins;
  });
}
