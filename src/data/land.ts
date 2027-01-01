// What the land gives in free play: trees that grow again, and herds, fields and boats with their year.
import type { Good, Kind } from '../sim/types';
import { LOAD } from './goods';
import { TERRAIN } from './terrain';

export const TREES = {
  /** Months until a cut tree is a tree again. */
  growsIn: 72,
  /** A forester cuts one tree in so many months, and it gives so many units of wood. */
  monthsForOne: 2,
  wood: 2 * LOAD,
  /** Ticks that the woodman needs at the tree. */
  chopping: 120,
  /** In a town with pits the tree lies after that, and he trims it for so many ticks until the ox takes the trunk. He
   * goes out earlier by the same time, so the wood comes home on the same day as before. */
  trimming: 240,
  /** With more wood than this at the hut he cuts no other tree. */
  pile: 2 * LOAD,
};

/** Units in a good year, with all workers and all the land that it needs. */
export const YIELDS: Partial<Record<Kind, { good: Good; units: number }>> = {
  claypit: { good: 'clay', units: 360 },
  forester: { good: 'wood', units: 240 },
  farm: { good: 'grain', units: 240 },
  beans: { good: 'beans', units: 120 },
  pigs: { good: 'pork', units: 100 },
  sheep: { good: 'wool', units: 120 },
  landing: { good: 'fish', units: 140 },
  weir: { good: 'fish', units: 60 },
  shorehut: { good: 'shellfish', units: 75 },
  pans: { good: 'salt', units: 100 },
};

/** A herd can lose this part of a full year to a building or a garden before somebody looks for another place. */
export const MEADOW_TO_SPARE = 0.1;

/** Tiles of its own that a herd needs, how far away they may be, and how many of them feed one animal in the picture: so a
 * full herd has 8 pigs or 12 sheep. */
export const HERDS = {
  pigs: { tiles: 8, within: 8, tilesForOne: 1 },
  sheep: { tiles: 16, within: 8, tilesForOne: 4 / 3 },
};
/** Ticks that the herder stays out with his animals. */
export const GRAZING = 200;
/** The part of the pigs that is there in each month, January first: after the winter they grow up again. */
export const PIGS_THERE = [0.4, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1, 1, 0.8, 0.6];

/** A part of the year that ends with a harvest. Work from the first day of "from" on counts for it. */
export interface Rhythm {
  from: number;
  /** Units in each of these months. */
  gives: [month: number, units: number][];
}
export const RHYTHMS: Record<'beans' | 'pigs' | 'sheep' | 'weir' | 'shorehut' | 'pans', Rhythm[]> = {
  // When the eels go down to the sea.
  weir: [{ from: 9, gives: [9, 10, 11].map((month) => [month, 20]) }],
  shorehut: [
    {
      from: 9,
      gives: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6].map((month) => [month, month > 7 || month === 1 ? 8 : 7]),
    },
  ],
  // Three months of sun before the first heap.
  pans: [
    {
      from: 4,
      gives: [
        [7, 30],
        [8, 35],
        [9, 35],
      ],
    },
  ],
  // Two sowings. So a field of June still gives a full picking in October.
  beans: [
    { from: 11, gives: [[5, 60]] },
    { from: 6, gives: [[10, 60]] },
  ],
  pigs: [
    {
      from: 2,
      gives: [
        [11, 40],
        [12, 40],
        [1, 20],
      ],
    },
  ],
  sheep: [
    {
      from: 6,
      gives: [
        [4, 60],
        [5, 60],
      ],
    },
  ],
};

export const FISHING = {
  /** First and last month in which the boats go out. */
  months: [3, 10],
  boats: 2,
  /** Trips of both boats together in one year, and the fish in a full net. */
  trips: 20,
  net: 7,
  /** Ticks at the nets. */
  stay: 90,
  /** A full year up to so many steps over water, "far" units at so many steps, and nothing beyond. */
  nearSteps: 6,
  farSteps: 15,
  far: 90,
  /** Units that one fish ground gives in a year to all landings together. The nearest landing comes first. */
  ground: 210,
};

/** Herders and woodmen walk over these, also where there is no street. */
export const ON_FOOT: number[] = [
  TERRAIN.grass,
  TERRAIN.wood,
  TERRAIN.clay,
  TERRAIN.farmland,
  TERRAIN.ford,
  TERRAIN.meadow,
  TERRAIN.dry,
  TERRAIN.sand,
];
