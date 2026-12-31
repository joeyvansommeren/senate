// Vines and olive trees: plants that need years, on a hill that wheat does not want. See docs/plan/18-vines-and-olives.md.
import type { Good, Kind, Plant } from '../sim/types';

export interface PlantDef {
  press: Kind;
  good: Good;
  /** Coins for one. */
  coins: number;
  /** Months in which one of the people tends them. A little less than all is enough. */
  cares: number[];
  care: number;
  /** Months in which they are picked, in the order of the season. */
  picks: number[];
  /** Units from one plant on the best ground, when it bears in full. */
  units: number;
  /** Months of one man to pick it and to press what it gave. */
  reap: number;
  /** So old at the beginning of the season it bears half, and so old in full. */
  half: number;
  full: number;
}
export const PLANTS: Record<Plant, PlantDef> = {
  vine: {
    press: 'winePress',
    good: 'wine',
    coins: 3,
    cares: [2, 3, 4, 5, 6],
    care: 4,
    picks: [9, 10],
    units: 4,
    reap: 0.4,
    half: 18,
    full: 30,
  },
  olive: {
    press: 'olivePress',
    good: 'oil',
    coins: 2,
    cares: [3],
    care: 0.8,
    picks: [11, 12, 1],
    units: 4,
    reap: 0.6,
    half: 30,
    full: 54,
  },
};
export const PLANT_KINDS = Object.keys(PLANTS) as Plant[];
export const PRESSES: Kind[] = PLANT_KINDS.map((plant) => PLANTS[plant].press);

export const GROVE = {
  /** Tiles from the press, on all sides and also in the corners. */
  reach: 3,
  /** Plants that the people of one press can care for. */
  most: 20,
  /** What a tile gives, as a part of the best: a hill, and all other ground. */
  soil: { hill: 1, other: 0.6 },
  /** High ground so near to a step is a hill. */
  step: 2,
  /** Fewer tiles together are no hill. */
  patch: 6,
  /** Vines that nobody tended still give this part. */
  wild: 0.5,
  /** One man tends, and all of them pick. */
  tends: 1,
  /** The month in which the jars of last autumn are opened, when the barge comes again. */
  opens: 4,
  /** So old a tree gets a thick trunk, in months. */
  old: 15 * 12,
};

/** What homes use. Oil for each floor lasts six months. One unit of wine lasts a home a whole year, of any size: they drink
 * at the counter, and not at home. */
export const PRESS_GOODS = { oilMonths: 6, wineMonths: 12 };
/** A table with oil needs one kind of food less. */
export const OIL_FOR_FOODS = 1;
