// The fields that a player lays around his farmhouses. Each crop has its own months, so two or three of them keep the ten
// people of a house at work nearly the whole year. One crop alone asks the town for help in its harvest.
import type { FieldCrop, Good } from '../sim/types';

export interface CropDef {
  good: Good;
  /** Coins for a tile: seed, and a man with a plough. */
  coins: number;
  /** The months in which it grows and in which it is cut. The first one that grows is the month in which it is sown. */
  grows: number[];
  reaps: number[];
  /** Months of care for a full field. A little less than it has, so that a late start still gives something. */
  care: number;
  /** Units from one tile of good land. */
  units: number;
  /** Months of one man to cut a tile and carry it in. */
  reap: number;
  /** What a tile gives without water, as a part of good land, where that is not as FIELDS.soil says. */
  onGrass?: number;
  /** The part that still grows in a month of a dry spring, on land that no ditch reaches. Without it nothing is lost. */
  dry?: number;
  /** It is picked again and again, one month after the last time, and lives only on wet land. */
  isPicked?: true;
}

export const CROPS: Record<FieldCrop, CropDef> = {
  // The safe one, for poor ground and poor years. Its ripe ears fall, so what is not cut in June is lost.
  barley: {
    good: 'barley',
    coins: 2,
    grows: [3, 4, 5],
    reaps: [6],
    care: 2.5,
    units: 8,
    reap: 1,
    onGrass: 0.79,
    dry: 0.92,
  },
  beans: {
    good: 'beans',
    coins: 2,
    grows: [11, 12, 1, 2, 3, 4],
    reaps: [5],
    care: 5,
    units: 8.4,
    reap: 0.75,
  },
  wheat: {
    good: 'grain',
    coins: 2,
    grows: [3, 4, 5],
    reaps: [6, 7],
    care: 2.5,
    units: 10,
    reap: 1.5,
    dry: 0.45,
  },
  millet: {
    good: 'grain',
    coins: 2,
    grows: [3, 4, 5, 6, 7],
    reaps: [8, 9],
    care: 4,
    units: 10.5,
    reap: 1.4,
    dry: 0.58,
  },
  vegetables: {
    good: 'vegetables',
    coins: 3,
    grows: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    reaps: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    care: 1,
    units: 0.8,
    reap: 0.1,
    isPicked: true,
  },
};
export const FIELD_CROPS = Object.keys(CROPS) as FieldCrop[];

export const FIELDS = {
  /** Tiles from the house, on all sides and also in the corners. */
  reach: 3,
  /** Tiles that the people of one house can care for. */
  most: 40,
  /** In these months there is only light work, whatever grows: weeding, and birds. So these people are enough. Beans, which
   * fill the winter, would not pay the wages of all ten. */
  winter: { months: [11, 12, 1, 2], hands: 4 },
  /** The most people of the town that help one house in its harvest. */
  helpers: 20,
  /** What a tile gives, as a part of good dry land. Crops grow on grass too, and water makes up for a part of it. */
  soil: { good: 1, grass: 0.6 },
  water: { good: 0.1, grass: 0.15 },
  /** Tiles that come with a new farmhouse, so that nobody waits a year for his first harvest. Half of its hands stay free
   * for a second crop. */
  first: 20,
  /** On grass it is larger, until it gives as much as that would on good land, up to so many tiles. */
  firstOnGrass: 32,
  /** So much of a first harvest is better than a longer wait. Millet still gives this when he builds in June. */
  enough: 0.35,
  /** Loads of beans that a granary takes in a town with farmhouses: one house can give five. */
  beanShelf: 6,
  /** Men of one house who walk over the land at the same time, and ticks that one stays at his tile. */
  walkers: 3,
  stays: 130,
};
/** The rain stays away from April to June in one spring of each five years: not in the first two years of a town, and never in
 * two years in a row, so the last year of the five is always a good one. Below the Alps it is one of eight. */
export const DROUGHT = {
  from: 4,
  months: 3,
  every: 5,
  after: 2,
  /** A town with fewer coins on that day is spared, as the news spare a poor one. */
  coins: 200,
  below: { comum: 8 } as Record<string, number>,
};
/** Pictures of a crop from the seed to the ripe field. */
export const FIELD_STEPS = 6;

/** Two people tread the wheel, as long as anything grows. It lifts water by one level. */
export const PUMP = { months: [3, 4, 5, 6, 7, 8, 9, 10, 11], lift: 1 };
