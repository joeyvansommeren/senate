// Small plants in the grass. They are only picture, and go when somebody builds there.
import type { Mood } from '../view/moods';

export interface PlantKind {
  /** The picture, see art/plants.py. */
  name: string;
  /** In these months of the year (0 = 1 January, 12 = the end) it shows; else "closed" takes its place. */
  open?: [from: number, to: number];
  closed?: string;
  /** It looks different in each season of the north, and has a shade: see growthAt() in src/view/northLand.ts. */
  isGrowth?: boolean;
}
const GRASS: PlantKind = { name: 'deco_1_0_0' };
const FLOWERS: PlantKind = { name: 'deco_1_1_0', open: [2.4, 9.5], closed: 'deco_1_0_0' };
const BLADES: PlantKind = { name: 'deco_1_2_0' };
const BUSH: PlantKind = { name: 'deco_1_3_0' };
const PEBBLES: PlantKind = { name: 'deco_1_4_0' };
const LONG_GRASS: PlantKind = { name: 'plant_1_0_0', open: [2.6, 10.8], closed: 'plant_1_4_0' };
const FERN: PlantKind = { name: 'plant_1_1_0', open: [2.8, 10.4], closed: 'plant_1_2_0' };
const BRAMBLE: PlantKind = { name: 'plant_1_3_0' };
const STRAW: PlantKind = { name: 'plant_1_4_0' };
const THISTLE: PlantKind = { name: 'plant_1_5_0', open: [4, 8.8], closed: 'plant_1_4_0' };
const BROOM: PlantKind = { name: 'plant_1_6_0', open: [3.8, 5.9], closed: 'plant_1_7_0' };
const POPPIES: PlantKind = { name: 'plant_1_8_0', open: [3.9, 6.2], closed: 'deco_1_2_0' };
const LAVENDER: PlantKind = { name: 'plant_1_9_0', open: [5, 7.8], closed: 'plant_1_7_0' };
const LOG: PlantKind = { name: 'plant_1_10_0' };
const STONES: PlantKind = { name: 'plant_1_11_0' };

/** What grows in each grass, and how often: there are two places on each tile. */
export const PLANTS: Record<Mood, { often: number; kinds: PlantKind[] }> = {
  plain: { often: 0.1, kinds: [GRASS, FLOWERS, BUSH, BLADES, PEBBLES] },
  lush: { often: 0.22, kinds: [LONG_GRASS, LONG_GRASS, BUSH, FERN, FLOWERS, BRAMBLE] },
  meadow: { often: 0.16, kinds: [LONG_GRASS, FLOWERS, POPPIES, POPPIES, STRAW] },
  dry: { often: 0.2, kinds: [STRAW, STRAW, THISTLE, BROOM, STONES, LAVENDER, PEBBLES] },
  trodden: { often: 0.05, kinds: [BLADES, PEBBLES, BUSH] },
  marsh: { often: 0.1, kinds: [LONG_GRASS] },
  sand: { often: 0.1, kinds: [STRAW, PEBBLES] },
  wood: { often: 0.4, kinds: [FERN, BRAMBLE, BRAMBLE, BUSH, LONG_GRASS, LOG, FERN] },
};
