// Colours and times of the picture. The pixel art has its own colours in art/.

import type { Good } from '../sim/types';
import type { Ware } from './wares';

/** One colour for each round. After the last one they start again. */
export const ROUND_COLOURS = [0x873d33, 0x346072, 0x53375e, 0x6b4a26, 0x3d5530, 0x703949, 0x305953, 0x5a3c29];
export const roundColour = (index: number) => ROUND_COLOURS[index % ROUND_COLOURS.length];

/** A picture in the hand leaves the ground visible. */
export const IN_HAND_ALPHA = 0.8;

export const COLOURS = {
  /** The paper around the map. The page in index.html has the same colour. */
  background: 0xe6e0cf,
  white: 0xffffff,
  ink: 0x2a1d17,
  bronze: 0xc49d70,
  light: 0xfbf5e4,
  /** The rope of a ferry. */
  rope: 0x5a4a38,
  /** Good places, served homes and a new round. */
  good: 0x536b37,
  bad: 0x873d33,
  /** Ground in the hand. The pale rims stay above the picture. */
  build: 0x24dc79,
  buildEdge: 0xafffbd,
  blocked: 0xff5140,
  blockedEdge: 0xffc2a8,
  /** Everything within walking distance, and the reach of the water tower. */
  reach: 0x346072,
  waterReach: 0x5f97a2,
  sign: 0x5a3c29,
  signPaper: 0xf1e6cb,
  /** The sprouts that say how good the land is. */
  sprout: 0xe9f2c4,
  newStreet: 0xd6c39d,
  cartStreet: 0x745037,
  /** The plan "Beauty": Pleasant, Fine and Splendid ground, the line round it, and what spoils a place. */
  beauty: [0xe9e2b4, 0xd8c069, 0xb98a2f],
  beautyLine: 0x7a5c1e,
  spoiled: 0x5a4638,
  /** The plan "Safety": Cool, Warm, Hot and Very hot roofs, and the lines over a roof that nobody watches. */
  heat: [0xece3cd, 0xe2c184, 0xcf8d52, 0x9c4f33],
  unwatched: 0x4a3a30,
  iconPlate: 0xe4d4b2,
  dust: 0xfff6e4,
  /** Dust of stone and dry earth, low over the ground. */
  haze: 0xdccba6,
  kilnSmoke: 0xdcd6cc,
  /** A building that does not work, and a building that cannot stand here. */
  offTint: 0x9d9a94,
  badTint: 0xffd9d2,
};

/** Lies over the soil of a field that a ditch waters. */
export const WET_SOIL = 0xc4cfca;

/**
 * The colour that lies over trees and plants in the middle of each month, from January on.
 * It takes away at most 15% of red, green or blue, so that the picture stays calm.
 */
export const MONTH_TINTS = [
  0xede5e1, 0xedebe0, 0xf3fbe6, 0xf1ffe5, 0xf3ffe3, 0xf9fbdc, 0xfff4da, 0xffecd9, 0xffeeda, 0xfaeddd,
  0xf4e8e0, 0xefe5e1,
];

// ---------- the ground ----------
/** Dark, middle and light: in winter, spring, summer and autumn, or once when it never changes. */
export type SeasonRamp =
  [number[]] | [winter: number[], spring: number[], summer: number[], autumn: number[]];
export interface GroundColours {
  /** The numbers 0 to 7 of a patch of grass. */
  ramp?: SeasonRamp;
  /** The numbers after that. */
  rest: SeasonRamp;
  /** The last numbers of a patch of grass: they have a colour only in their months. */
  flowers?: number[];
}
/** When the four kinds of flowers are open, in months from 0 (1 January) to 12: white, red, blue and the gold of some hearts. */
export const FLOWER_MONTHS: [from: number, to: number][] = [
  [2.2, 6.2],
  [3.4, 6.4],
  [3.0, 7.0],
  [2.6, 7.6],
];
/** Earth, light earth, dark stone, light stone. */
const EARTH_AND_STONE = [0x9a8659, 0xb29f6d, 0x807a68, 0xaaa28b];
const FLOWERS = [0xd8d2b2, 0xb5684f, 0x8b8da4, 0xcfb762];

/** One entry for each patch of src/view/groundPatches.ts, in the same order, and then the water, the sea and the lips of streets. */
export const GROUND_COLOURS: GroundColours[] = [
  // Plain: short grass, the calm floor of everything.
  {
    ramp: [
      [0x646550, 0x858368, 0xb3b2a0],
      [0x55673a, 0x778a4c, 0x9aa562],
      [0x676b3d, 0x8a8a52, 0xaca86c],
      [0x63653f, 0x848250, 0xa59d6a],
    ],
    rest: [EARTH_AND_STONE],
    flowers: FLOWERS,
  },
  // Lush: long grass near the water. It stays green the longest.
  {
    ramp: [
      [0x515a47, 0x717859, 0xa3a88f],
      [0x415c36, 0x62803f, 0x8ba457],
      [0x4a5a37, 0x6d7c46, 0x969e5e],
      [0x4a5736, 0x6c7845, 0x95975a],
    ],
    rest: [EARTH_AND_STONE],
    flowers: FLOWERS,
  },
  // Meadow: green in spring with flowers, blond in summer.
  {
    ramp: [
      [0x6b664f, 0x8f886a, 0xbab5a0],
      [0x566b38, 0x7c9049, 0xa8b262],
      [0x716c3f, 0x9a9252, 0xc2b571],
      [0x6f653d, 0x958453, 0xb8a56e],
    ],
    rest: [EARTH_AND_STONE],
    flowers: FLOWERS,
  },
  // Dry: pale and gold on the hills.
  {
    ramp: [
      [0x7a705a, 0x9d9175, 0xc4bca6],
      [0x73703f, 0x9a9355, 0xbeb473],
      [0x8a7643, 0xb39a5c, 0xd2bd7e],
      [0x826c44, 0xa88c58, 0xc7ae78],
    ],
    rest: [EARTH_AND_STONE],
    flowers: FLOWERS,
  },
  // Trodden: short, with bare earth.
  {
    ramp: [
      [0x65614e, 0x857e64, 0xaaa590],
      [0x626640, 0x83844f, 0xa19c68],
      [0x6e6941, 0x8f8654, 0xada06b],
      [0x69623f, 0x897d52, 0xa69569],
    ],
    rest: [[0x98845f, 0xad9970, 0x7f7a6c, 0xa9a290]],
    flowers: FLOWERS,
  },
  // Marsh: dark wet grass, three depths of pools and their light, then moss, rust and dark rust.
  {
    ramp: [
      [0x474c3c, 0x676a4e, 0x8c8a66],
      [0x3f5238, 0x5f7345, 0x8b985d],
      [0x465337, 0x6a7343, 0x98985c],
      [0x4b4f38, 0x716e46, 0x9d905c],
    ],
    rest: [
      [0x6d8a88, 0x5c7a7a, 0x4c6a6d, 0x97aca6, 0x6d6748, 0x7c6246, 0x65503f, 0xb8b090],
      [0x688f88, 0x547c78, 0x44696a, 0x9dbab0, 0x737a43, 0x87774a, 0x6c6540, 0xd6d0aa],
      [0x6b8f8a, 0x57797a, 0x476769, 0xa1bab2, 0x7b7a45, 0x93774a, 0x7a6040, 0xd0c79c],
      [0x688a88, 0x557577, 0x456467, 0x9ab2ac, 0x7a7146, 0x9b6f48, 0x7f543c, 0xc6b88e],
    ],
  },
  // Sand, with weed in its dark numbers.
  {
    ramp: [
      [0x857f5f, 0xc7b68e, 0xe0d3b2],
      [0x84845a, 0xcdba8c, 0xe6d8b4],
      [0x8a8456, 0xd2be8e, 0xe9dab5],
      [0x887d58, 0xcbb78a, 0xe4d5b1],
    ],
    rest: [[0xb8a478, 0xc9b78c, 0xa1957c, 0xefe6d0]],
  },
  // The floor of a wood: shade, and leaves that fall in autumn.
  {
    ramp: [
      [0x4a4534, 0x67604a, 0x877e61],
      [0x3f4c2e, 0x5c6a3b, 0x808a52],
      [0x464c2f, 0x64683c, 0x878453],
      [0x4e472f, 0x6c623d, 0x8f7f52],
    ],
    rest: [
      [0x6d5b44, 0x877355, 0x716c60, 0x969080, 0x6d5842, 0x7e664a, 0x8c7050, 0x99805c],
      [0x6f6244, 0x8a7c55, 0x716c60, 0x969080, 0x5b6439, 0x666a3e, 0x7a7647, 0x93905a],
      [0x73633f, 0x8d7c52, 0x716c60, 0x969080, 0x68663c, 0x767043, 0x867a4a, 0xa0935c],
      [0x745d3f, 0x8f7550, 0x716c60, 0x969080, 0x86613c, 0x9a6d40, 0xa5673c, 0xb98a4c],
    ],
  },
  // Streets of earth, gravel and stone. They are the same all year.
  { rest: [[0x7a6547, 0x927a56, 0xa98f67, 0xbfa57a, 0xd2ba8f]] },
  { rest: [[0x89847a, 0xa39d90, 0xbcb5a5, 0xd3ccba, 0xa98f67, 0xd2ba8f]] },
  {
    rest: [
      [
        0x3b3936, 0x55524c, 0x6f6b62, 0x89847a, 0xa39d90, 0xbcb5a5, 0xd3ccba, 0xe6e0cf, 0x3a4048, 0x525b66,
        0x6f7985, 0x8f99a2, 0xb0b8bc, 0x6f7a49,
      ],
    ],
  },
  // The clay bank, with some grass.
  {
    rest: [
      [0x7d5b48, 0x997256, 0xb18968, 0xc8a27e, 0x7f7d5b, 0x8f8b68],
      [0x815c48, 0x9f7457, 0xb98d6a, 0xcfaa84, 0x7b8650, 0x868f57],
      [0x855f49, 0xa3775a, 0xbd916d, 0xd3ae87, 0x8a8a52, 0x9b9659],
      [0x7f5a46, 0x9c7155, 0xb58a68, 0xcba680, 0x848250, 0x948f5c],
    ],
  },
  // Farmland that nobody works.
  {
    rest: [
      [0x473527, 0x5c4531, 0x735639, 0x87694b, 0x6f6e4c, 0x7f7d5b],
      [0x4a3728, 0x604732, 0x78593f, 0x8d6d4e, 0x6f7a49, 0x7b8650],
      [0x523d2b, 0x694e36, 0x826144, 0x977554, 0x7f7a4a, 0x8f8852],
      [0x4a3728, 0x604732, 0x78593f, 0x8d6d4e, 0x747248, 0x84804f],
    ],
  },
  // The mud of the bank, roots, and pebbles.
  {
    rest: [
      [
        0x5c4c39, 0x6f5c44, 0x836e52, 0x977f5f, 0xaa9270, 0x4d4030, 0x4d4030, 0x4d4030, 0x6f6b62, 0x89847a,
        0xa39d90, 0xc4bdac,
      ],
    ],
  },
  // The bottom that you see through clear water: sand and stones.
  {
    rest: [
      [0x4f7774, 0x64887f, 0x77978a, 0x8ba698, 0x9db5a5, 0x5c7f7d, 0x5a7873, 0x6b8780, 0x9fb3a6],
      [0x4c7f7a, 0x639284, 0x78a28d, 0x8fb19a, 0xa4c0a8, 0x568883, 0x587c74, 0x6b8d81, 0xa3bba9],
      [0x4d827b, 0x669583, 0x7ea68b, 0x98b698, 0xaec5a6, 0x5a8b83, 0x5d8074, 0x719181, 0xabbfa8],
      [0x4d7c78, 0x638e82, 0x779d8a, 0x8dac97, 0xa1baa4, 0x568480, 0x597a73, 0x6b8a80, 0xa1b7a6],
    ],
  },
  // The river: ten depths from deep to clear, two lights, the wet line below the bank and below grass.
  {
    rest: [
      [
        0x34505a, 0x38565f, 0x3d5d65, 0x44656b, 0x4c6d72, 0x567779, 0x618280, 0x6d8d89, 0x7b9992, 0x89a59c,
        0x93aca4, 0xb3c5bd, 0x4b5f59, 0x40544f, 0xd5dfd9,
      ],
      [
        0x2b515a, 0x2f5861, 0x355f67, 0x3c686e, 0x457175, 0x4f7c7c, 0x5c8883, 0x69948b, 0x789f93, 0x88ac9c,
        0x86aca3, 0xabc6bb, 0x446059, 0x3a544d, 0xdbe7de,
      ],
      [
        0x2c535d, 0x305a64, 0x36626b, 0x3e6b72, 0x477579, 0x528080, 0x5f8c86, 0x6d988e, 0x7da496, 0x8eb09e,
        0x8bb0a6, 0xb0cabe, 0x48635a, 0x3d574e, 0xdfe9e0,
      ],
      [
        0x2f505a, 0x335760, 0x395e66, 0x40676c, 0x496f73, 0x537a7a, 0x5f8581, 0x6b9088, 0x7a9b90, 0x89a798,
        0x8aaaa1, 0xadc3b8, 0x495f56, 0x3e544b, 0xd9e3da,
      ],
    ],
  },
  // The sea: bluer in the deep, greener where it is shallow.
  {
    rest: [
      [
        0x355767, 0x3a5e6d, 0x406674, 0x486f7b, 0x517981, 0x5d8488, 0x6b908f, 0x7b9c96, 0x8ca89e, 0x9db4a7,
        0x8aa8a6, 0xafc2bb, 0x4b5f59, 0x40544f, 0xe0e6dc,
      ],
      [
        0x2c5a6c, 0x316274, 0x386b7b, 0x407582, 0x4b8088, 0x588c8e, 0x689894, 0x7aa59b, 0x8db1a2, 0xa1bda9,
        0x84aeaa, 0xaccac0, 0x446059, 0x3a544d, 0xeaf0e5,
      ],
      [
        0x2d5d71, 0x336679, 0x3a7080, 0x437a87, 0x4f868d, 0x5d9292, 0x6e9e98, 0x81ab9e, 0x95b8a5, 0xa9c3ac,
        0x89b3ad, 0xb2cec3, 0x48635a, 0x3d574e, 0xedf3e7,
      ],
      [
        0x305869, 0x356070, 0x3c6977, 0x45727e, 0x4f7d84, 0x5c888a, 0x6b9490, 0x7ca097, 0x8eac9e, 0xa0b8a6,
        0x87aba7, 0xafc6bd, 0x495f56, 0x3e544b, 0xe6ece1,
      ],
    ],
  },
  // The first line of earth, gravel, (paving), clay and farmland beside the grass: shade and light for each.
  {
    rest: [
      [
        0x7a6547, 0x7a6547, 0x927a56, 0xd2ba8f, 0x89847a, 0xd3ccba, 0x89847a, 0xd3ccba, 0x815c48, 0xcfaa84,
        0x4a3728, 0x604732,
      ],
    ],
  },
  // Cliffs: eight kinds of rock from dark to light, five of earth, wet rock, and two of moss. See relief.ts.
  {
    rest: [
      [
        0x3d3831, 0x544c41, 0x6b6255, 0x837869, 0x9b8f7d, 0xb2a692, 0xc8bca7, 0xdcd1bd, 0x4b3b2b, 0x604d37,
        0x776046, 0x8d7555, 0xa48b67, 0x4b544f, 0x4f5a36, 0x6b7643,
      ],
    ],
  },
  // Walls: eight stones from dark to light, and their coping.
  {
    rest: [
      [
        0x3b3936, 0x55524c, 0x6f6b62, 0x89847a, 0xa39d90, 0xbcb5a5, 0xd3ccba, 0xe6e0cf, 0x89847a, 0xbcb5a5,
        0xd3ccba, 0xe6e0cf, 0x4a3728, 0x5a3c29, 0x745037, 0x8f6747,
      ],
    ],
  },
  // Mountains: eight greys, and eight for the height where the snow lies only in the cold months.
  {
    rest: [
      [
        0x37383a, 0x4b4c4b, 0x61605c, 0x78766f, 0x908c83, 0xa8a398, 0xbfb9ac, 0xd3cdc0, 0x4f545c, 0x6f7780,
        0x929ba3, 0xb2bac0, 0xccd2d5, 0xdde1e2, 0xe9ebea, 0xf3f3f0,
      ],
      [
        0x37383a, 0x4b4c4b, 0x61605c, 0x78766f, 0x908c83, 0xa8a398, 0xbfb9ac, 0xd3cdc0, 0x44474a, 0x5d6063,
        0x787b7c, 0x929492, 0xaeafab, 0xc6c6c0, 0xd9d8d2, 0xe6e4dd,
      ],
      [
        0x37383a, 0x4b4c4b, 0x61605c, 0x78766f, 0x908c83, 0xa8a398, 0xbfb9ac, 0xd3cdc0, 0x37383a, 0x4b4c4b,
        0x61605c, 0x78766f, 0x908c83, 0xa8a398, 0xbfb9ac, 0xd3cdc0,
      ],
      [
        0x37383a, 0x4b4c4b, 0x61605c, 0x78766f, 0x908c83, 0xa8a398, 0xbfb9ac, 0xd3cdc0, 0x3e4042, 0x555759,
        0x6d6f6f, 0x868782, 0xa09e97, 0xb8b4aa, 0xcdc8bc, 0xdeddd6,
      ],
    ],
  },
  // Snow that never melts, and then water that falls, from its shade to foam.
  {
    rest: [
      [
        0x6c7884, 0x8b97a2, 0xa8b2ba, 0xc2cacf, 0xd6dbdd, 0xe5e7e6, 0xefefeb, 0xf8f6ef, 0x3a5a62, 0x4a6f75,
        0x5f8888, 0x7ea39e, 0x9fbdb6, 0xbfd3cb, 0xd8e4dd, 0xedf2ec,
      ],
    ],
  },
  // The shade that a cliff throws on the ground.
  { rest: [Array.from({ length: 16 }, () => 0x261e2c)] },
  // Cut rock in a pit, see pitRock.ts: nine numbers for the walls from dark to light, five for the floor, moss, wet rock.
  // Tufa: brown with a touch of rose, against the yellow brown of the earth.
  {
    rest: [
      [
        0x412e22, 0x553e2d, 0x694e39, 0x7e6045, 0x8b6d4a, 0x9d7d57, 0xad8e64, 0xbc9e73, 0xc8ac86, 0x957955,
        0xa68863, 0xb49872, 0xc1a683, 0xcbb495, 0x6f7446, 0x6b573f,
      ],
    ],
  },
  // Sandstone: light gold.
  {
    rest: [
      [
        0x533d27, 0x6c5132, 0x85653c, 0x9e7a4a, 0xaf8751, 0xc39a5e, 0xd4ad6c, 0xe2bd79, 0xefce8a, 0xb9975d,
        0xceaa6c, 0xdebc7c, 0xeccd89, 0xf6db99, 0x747a4c, 0x776550,
      ],
    ],
  },
  // Limestone: grey in the shade and like cream in the light.
  {
    rest: [
      [
        0x47443d, 0x5f5b52, 0x787368, 0x918b7e, 0x9d947f, 0xb0a78f, 0xc0b69d, 0xcec4aa, 0xdad1b7, 0xa69c86,
        0xb7ae96, 0xc6bca3, 0xd2c9b0, 0xddd5be, 0x707850, 0x7b766a,
      ],
    ],
  },
  // Marble: the lightest, with a cool shade.
  {
    rest: [
      [
        0x4c4e4f, 0x676a6b, 0x7d7e79, 0x96958e, 0xa4a295, 0xb6b3a4, 0xc6c1b1, 0xd3cebc, 0xddd7c7, 0xaca99b,
        0xbdb8a9, 0xcac6b6, 0xd5cfbf, 0xdfd9c9, 0x717a58, 0x868785,
      ],
    ],
  },
  // Rain that stands in a pit: brown and green, and never as blue as the river.
  {
    rest: [
      [0x2a302a, 0x30372f, 0x373f36, 0x3f493f, 0x4a554a, 0x586458, 0x5d5441, 0x5b6a3c, 0x73803f, 0x8c988a],
    ],
  },
];
/** The colour over dry reeds. */
export const WINTER_REED = 0xf4cf9c;

/** The small heaps of goods beside a building and on a cart: light, middle, dark and the line round them. */
export const GOODS_TONES: Record<
  Exclude<Good, 'stone' | 'vegetables' | Ware>,
  [light: string, middle: string, dark: string, line: string]
> = {
  grain: ['#e2bb9e', '#c49d70', '#8f6747', '#4a3520'],
  barley: ['#e6dcb8', '#c9bd93', '#98906a', '#4a4430'],
  bread: ['#ecd08e', '#d09a4d', '#ad7f3e', '#5c3a1c'],
  beans: ['#d9c79a', '#b39a63', '#86703f', '#463a20'],
  pork: ['#dca595', '#bf7f70', '#94574c', '#4c2a26'],
  fish: ['#b9c6c8', '#8ba0a5', '#61787e', '#2f3f44'],
  clay: ['#d09f81', '#be8668', '#925843', '#5c3229'],
  wood: ['#c49d70', '#8f6747', '#5a3c29', '#2a1d17'],
  pottery: ['#ba6c5a', '#a25244', '#873d33', '#4a2020'],
  wool: ['#efe8d8', '#d3c9b4', '#a89d88', '#5d5546'],
  cloth: ['#e4d3b4', '#b98f86', '#8a5a5f', '#452c30'],
  wine: ['#c98a72', '#a8614c', '#7d4236', '#3f211d'],
  beer: ['#d9b98a', '#a87a44', '#74502c', '#3a2718'],
  brick: ['#cf8460', '#b5603f', '#8c4630', '#4d251a'],
  bronze: ['#c39a55', '#91703f', '#6b4b2d', '#3a2a1a'],
  marble: ['#f2ece0', '#d8cfbf', '#a99e8c', '#574d42'],
  oil: ['#d8b98a', '#b8945f', '#8a6a40', '#43311c'],
  silver: ['#f1ede2', '#c3c4bd', '#83877f', '#3c3f3b'],
};
/** The old channel of stone. */
export const CHANNEL_TONES = {
  top: '#d3ccba',
  topDark: '#bcb5a5',
  light: '#a39d90',
  shade: '#6f6b62',
  dry: '#a98f67',
  dryDark: '#7a6547',
  wet: '#5f97a2',
  wetDark: '#447b8b',
  foam: '#b3d3cf',
};

/** The stone at the gate, with red letters as the Romans painted them. */
export const RANK_TONES = {
  stone: {
    front: '#b3a994',
    light: '#cfc6b2',
    shade: '#8a8171',
    top: '#d3ccba',
    side: '#7d7567',
    grain: '#a0967f',
  },
  marble: {
    front: '#dcd6c8',
    light: '#f1ecdf',
    shade: '#b3ab9b',
    top: '#f4f0e6',
    side: '#a49c8d',
    grain: '#cbc4b5',
  },
  letters: '#8c3422',
};

/** The garlands of the feast: leaves, flowers and the poles that carry them. */
export const FEAST_TONES = {
  leaves: ['#4c6a35', '#6d8a45', '#3b5530'],
  flowers: ['#c9584c', '#efe4c4', '#d9a93f'],
  pole: '#a9835a',
  poleDark: '#6b4c33',
};

/** How quickly the picture answers, in milliseconds. */
export const MOTION = {
  /** A new building lands from two pixels above the ground. */
  settle: 180,
  settlePixels: 2,
  dust: 900,
  /** The last bay of the scaffold of a great work, after its stage is ready. */
  lastBay: 450,
  /** One picture of a reed in the wind, and of a school of fish. */
  reeds: 1100,
  fish: 420,
  /** One picture of the mist at the foot of a fall. */
  mist: 340,
  /** Water in a basin, and from a spout. */
  basin: 700,
  spout: 230,
  /** Houses in front of the pointer become clear. */
  fade: 160,
  /** Garlands come and go. */
  garland: 900,
  /** The camera goes to a place that the player asked for. */
  glide: { near: 300, far: 520, short: 750, long: 1100 },
};
/** A house that hides the place under the pointer keeps this much of its colour. */
export const FADED = 0.35;

/** The low blocks that stand for buildings while the town lies flat. */
export const BLOCK_COLOURS = {
  homes: [0xb39470, 0xd3bf9c, 0xe4d4b2, 0xfbf5e4, 0xe9b27e],
  plot: 0xc9b48c,
  other: 0xb8a48a,
  ruin: 0x8b8479,
};

/** The colours of the bands, each with its edge and the tone of its sign. A sign and a name stand beside each colour: see SIGN_NAMES. */
export const SIGNS: { colour: string; edge: string; mark: string }[] = [
  { colour: '#c69a35', edge: '#5e431b', mark: '#3a2a16' },
  { colour: '#8c3a2f', edge: '#47201c', mark: '#f0e2c4' },
  { colour: '#3f6d86', edge: '#1f3a4a', mark: '#f0e2c4' },
  { colour: '#6a4a78', edge: '#36253f', mark: '#f0e2c4' },
  { colour: '#4f6d38', edge: '#2a3b1e', mark: '#f0e2c4' },
  { colour: '#2f3f5c', edge: '#182236', mark: '#e6c465' },
  { colour: '#b5652f', edge: '#5a3017', mark: '#2f1c10' },
  { colour: '#d9ceb0', edge: '#6a5a3c', mark: '#6a2c24' },
];
