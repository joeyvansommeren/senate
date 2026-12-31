// Free play: where a sensible player puts his town on each map. One closed street that a hawker walks in one round, homes on
// both sides of it, work at its corners, and a second closed street when the first one is full.
import type { Kind } from '../../src/sim/types';
import type { Area } from '../towns';
import type { Spot } from './spots';

export interface Layout {
  /** Closed streets: left, top, right, bottom. */
  loops: Area[];
  /** Streets with corners from the gate past the family house. */
  lanes: Spot[][];
  /** A street that he adds with his second loop: homes stand in one side of it, and the shop there has no way to the store. */
  link?: Spot[];
  /** For each loop: the food shop and the pottery shop stand here, so that their carts do not pass the homes. */
  food: Spot[];
  goods: Spot[];
  /** He looks for a place near this tile. Some kinds have more than one good corner of the map. */
  near: Partial<Record<Kind, Spot[]>>;
}

export const LAYOUTS: Record<string, Layout> = {
  'arretium-open': {
    loops: [
      [13, 24, 31, 29],
      [31, 24, 45, 29],
    ],
    lanes: [
      [
        [3, 24],
        [13, 24],
      ],
      [
        [31, 29],
        [31, 35],
      ],
    ],
    food: [
      [32, 30],
      [32, 31],
    ],
    goods: [
      [12, 25],
      [46, 25],
    ],
    near: {
      store: [[9, 25]],
      granary: [[28, 32]],
      bakery: [[29, 35]],
      kiln: [[2, 25]],
      claypit: [
        [6, 18],
        [13, 50],
      ],
      forester: [[12, 13]],
      pigs: [
        [17, 12],
        [5, 53],
        [40, 57],
      ],
      sheep: [
        [22, 19],
        [35, 20],
        [52, 50],
      ],
      weaver: [[9, 29]],
      farm: [
        [33, 31],
        [27, 45],
        [36, 51],
      ],
      beans: [
        [33, 31],
        [27, 45],
        [36, 51],
      ],
      landing: [[54, 40]],
      quay: [[26, 35]],
    },
  },
  'river-mouth': {
    loops: [
      [39, 33, 57, 38],
      [39, 38, 57, 43],
    ],
    lanes: [
      [
        [61, 33],
        [57, 33],
        [57, 28],
      ],
      [
        [39, 38],
        [39, 41],
      ],
    ],
    link: [
      [59, 38],
      [59, 43],
    ],
    food: [
      [38, 37],
      [38, 42],
    ],
    goods: [
      [58, 34],
      [58, 42],
    ],
    near: {
      store: [[59, 34]],
      granary: [[36, 39]],
      bakery: [[36, 43]],
      kiln: [[61, 27]],
      claypit: [[38, 50]],
      forester: [[42, 53]],
      pigs: [[44, 58]],
      sheep: [
        [42, 29],
        [30, 26],
        [37, 11],
      ],
      weaver: [[60, 38]],
      farm: [
        [41, 24],
        [54, 4],
      ],
      beans: [
        [41, 24],
        [54, 4],
      ],
      landing: [
        [24, 45],
        [22, 58],
        [13, 17],
      ],
      quay: [[32, 33]],
    },
  },
  comum: {
    // A dense quarter at the bay, and one on the terrace above it.
    loops: [
      [101, 67, 119, 72],
      [99, 51, 113, 56],
    ],
    lanes: [
      [
        [124, 72],
        [119, 72],
        [119, 75],
      ],
      [
        [101, 72],
        [101, 77],
      ],
      [
        [101, 67],
        [101, 56],
      ],
    ],
    food: [
      [100, 73],
      [98, 55],
    ],
    goods: [
      [120, 73],
      [114, 52],
    ],
    near: {
      store: [[122, 73]],
      // Between the fields and the homes: a field brings in everything only with a granary near it.
      granary: [
        [102, 78],
        [116, 77],
      ],
      bakery: [[98, 76]],
      kiln: [[125, 62]],
      claypit: [
        [118, 49],
        [57, 38],
      ],
      forester: [[115, 45]],
      pigs: [
        [113, 41],
        [108, 84],
        [80, 82],
      ],
      sheep: [
        [104, 38],
        [105, 30],
        [98, 82],
        [84, 94],
      ],
      weaver: [[122, 77]],
      farm: [
        [95, 93],
        [106, 96],
        [100, 110],
        [87, 105],
      ],
      beans: [
        [95, 93],
        [106, 96],
        [100, 110],
      ],
      landing: [
        [94, 70],
        [97, 61],
        [88, 70],
      ],
      quay: [[100, 65]],
    },
  },
  faesulae: {
    // Keep the homes north of the field. Put both shops at the gate end,
    // close to the store, so the first families can get cloth as well as bread.
    loops: [
      [12, 24, 30, 29],
      [30, 24, 43, 29],
    ],
    lanes: [
      [
        [3, 28],
        [12, 28],
      ],
      [
        [30, 29],
        [30, 37],
      ],
    ],
    food: [
      [11, 25],
      [32, 30],
    ],
    goods: [
      [11, 26],
      [44, 24],
    ],
    near: {
      store: [[7, 29]],
      granary: [[31, 36]],
      bakery: [[32, 37]],
      kiln: [[2, 29]],
      claypit: [[6, 22]],
      forester: [[12, 17]],
      pigs: [
        [17, 16],
        [54, 39],
      ],
      sheep: [
        [21, 36],
        [32, 26],
        [22, 49],
      ],
      weaver: [[9, 33]],
      farm: [
        [29, 33],
        [40, 48],
        [49, 48],
      ],
      beans: [
        [29, 33],
        [40, 48],
        [49, 48],
      ],
      // Land the fish beside the quay, on the granary side of the pass.
      landing: [[32, 50]],
      quay: [[30, 51]],
    },
  },
};
