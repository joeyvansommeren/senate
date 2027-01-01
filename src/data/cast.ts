// The one table of looks: which pictures of art/ stand for the same thing. To add a look, draw it and write its name here.
// The rules know none of this.

import type { God } from './gods';

/** People of the town. Each also exists with a water jar: the name with "_jar". At most a third of them wear red, blue or
 * yellow. */
export const RESIDENTS = [
  'manA',
  'womanC',
  'manF',
  'womanD',
  'boy',
  'manD',
  'womanA',
  'manC',
  'womanE',
  'manB',
  'oldwoman',
  'manE',
  'womanB',
  'girl',
  'oldman',
];

/** The same work in other clothes. Who has no row here has one look. */
export const LOOKS: Record<string, string[]> = {
  resident: RESIDENTS,
  foodman: ['foodman', 'foodmanB', 'foodwoman'],
  potman: ['potman', 'potmanB', 'potwoman'],
  farmer: ['farmer', 'farmerB', 'farmerC'],
  /** The same three as the farmers: whoever comes back with a sack wears what he wore on the field. */
  sack: ['sackB', 'sack', 'sackC'],
  /** Driver and donkey. The cart itself shows what it carries. Seven of the eight also go on foot with a small load, see porterOf() in
   * porters.ts. Who does that seldom drives more often here. */
  cart: [
    ...['D A', 'A B', 'C A', 'H B', 'D B', 'F A', 'C B', 'E B'],
    ...['D A', 'B A', 'H A', 'A A', 'D B', 'C A', 'F B', 'G A'],
  ],
  /** A second person of the same trade. */
  watchman: ['watchman', 'watchmanB'],
  baker: ['baker', 'bakerB'],
  builder: ['builder', 'builderB'],
  /** Who comes out of the door and takes a load: the letter of its pictures, take_. */
  hand: ['A', 'B', 'C', 'D', 'E', 'F'],
};

/** Who comes to the temple of a god. He wears what anybody here could wear. */
export const STRANGERS: Record<God, string> = {
  jupiter: 'oldman',
  minerva: 'womanD',
  venus: 'matron',
  diana: 'womanE',
  vulcan: 'manD',
  hercules: 'manF',
  portunus: 'manB',
  mercury: 'potman',
};

/** Light over a whole home: as it was built, warm from the sun, dusty from the street, washed by the rain. */
export const HOME_TINTS = [0xffffff, 0xffeed8, 0xeae2d8, 0xf2eef4];
/** Cloth of the awnings. Their stripes are grey in the art, and the game gives them one of these colours. */
export const HOME_CLOTHS = [0xb0584a, 0x5f86a3, 0xc99a45, 0x748d5e, 0xe9e0cc, 0x8d5f6e];
/** What makes one roof differ from the next: nothing on half of them, then a patch of new tiles, a skylight or a chimney. */
export const ROOF_MARKS = [0, 0, 0, 1, 2, 3];
/** The home of a well-to-do family. */
export const HANDSOME_HOUSE = {
  quality: 4,
  picture: 'home4',
  /** More floors are not drawn. */
  floors: 4,
  /** Dark red ochre, on one in six. It takes the place of the light above on homes whose cloth has one of these numbers. */
  ochre: 0xe6c5b4,
  ochreCloths: [1],
  /** Who comes out of its door: the lady of the house, and the nurse with a child. Each also has pictures with "_stand". */
  people: ['matron', 'nurse'],
};
/** How many pictures each home has beside the tint. */
export const HOME_SHAPES = 3;

/** Small things before a door, see art/signs.py: the name of the picture and its variant. */
export const SIGNS_AT_DOOR = {
  /** The player stopped the work. One cloth of three. */
  trestle: ['trestle_1_0', 'trestle_1_1', 'trestle_1_2'],
  /** Nobody works here: the tools are put down. */
  tools: ['tools_1_0'],
  /** No street comes here any more: grass on the threshold. */
  grass: ['deco_1_0', 'deco_1_1'],
  birth: ['door_1_0'],
  wedding: ['door_1_1'],
  mourning: ['door_1_2'],
  washing: ['washing_1_0', 'washing_1_1', 'washing_1_2'],
  pots: ['beside_1_0'],
  jars: ['beside_1_1'],
  sheaves: ['beside_1_2'],
  basket: ['beside_1_3'],
  firewood: ['beside_1_4'],
  flowers: ['beside_1_5'],
} as const;
export type DoorSign = keyof typeof SIGNS_AT_DOOR;
