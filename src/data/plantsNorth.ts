// What grows in the grass of the north: see plants.ts. Nothing that loves the sun of Italy.
import type { PLANTS, PlantKind } from './plants';

const GRASS: PlantKind = { name: 'deco_1_0_0' };
const FLOWERS: PlantKind = { name: 'deco_1_1_0', open: [2.4, 9.5], closed: 'deco_1_0_0' };
const BLADES: PlantKind = { name: 'deco_1_2_0' };
const PEBBLES: PlantKind = { name: 'deco_1_4_0' };
const LONG_GRASS: PlantKind = { name: 'plant_1_0_0', open: [2.6, 10.8], closed: 'plant_1_4_0' };
const FERN: PlantKind = { name: 'plant_1_1_0', open: [2.8, 10.4], closed: 'plant_1_2_0' };
const STRAW: PlantKind = { name: 'plant_1_4_0' };
const STONES: PlantKind = { name: 'plant_1_11_0' };

/** The small growth of the north, see under() in art/north_woods.py. */
const growth = (variant: number): PlantKind => ({ name: `nunder_1_${variant}_0`, isGrowth: true });
const [BRACKEN, THORNS, HOLLY, RUSHES, MUSHROOMS, BOUGH] = [0, 1, 2, 3, 4, 5].map(growth);
export const NORTH_PLANTS: typeof PLANTS = {
  plain: { often: 0.1, kinds: [GRASS, FLOWERS, BLADES, GRASS, THORNS] },
  lush: { often: 0.2, kinds: [LONG_GRASS, RUSHES, LONG_GRASS, FERN, RUSHES, FLOWERS] },
  meadow: { often: 0.14, kinds: [LONG_GRASS, FLOWERS, BLADES, RUSHES, FLOWERS] },
  dry: { often: 0.14, kinds: [GRASS, STRAW, THORNS, BLADES, STONES] },
  trodden: { often: 0.05, kinds: [BLADES, GRASS] },
  marsh: { often: 0.2, kinds: [RUSHES, LONG_GRASS] },
  sand: { often: 0.1, kinds: [STRAW, PEBBLES] },
  wood: { often: 0.4, kinds: [BRACKEN, THORNS, HOLLY, BRACKEN, MUSHROOMS, BOUGH, THORNS, BRACKEN] },
};
