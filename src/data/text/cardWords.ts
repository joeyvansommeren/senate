// The names on the cards that open with a right click, and their buttons. What a card tells stands in cards.ts, and what
// people say in voices.ts.
import type { Job, Kind } from '../../sim/types';
import type { CardThing } from './cards';
import { FIELD_NAMES } from './fieldWater';
import { plural } from './format';
import type { NorthThing } from './northCards';

/** Who walks there. A round has a name for each kind of building that sends it. */
export const JOB_NAMES: Record<Exclude<Job, 'round'> | 'porter', string> = {
  porter: 'Porter',
  cart: 'Carter',
  resident: 'A neighbour',
  mover: 'A new family',
  merchant: 'Merchant',
  hand: 'Farm hand',
  herder: 'Herder',
  farmer: 'Farmer',
  woodman: 'Woodman',
  ox: 'Ox driver',
  boat: 'Fishing boat',
  barge: 'Barge',
  stranger: 'Somebody',
  master: 'Builders from away',
  pedlar: 'Pedlar',
};
export const ROUND_NAMES: Partial<Record<Kind, string>> = {
  food: 'Food seller',
  marketHall: 'Market seller',
  goods: 'Pottery seller',
  yard: 'Builder',
  watch: 'Watchman',
};
/** Those of another land come with it: see src/view/lands.ts. */
export const THING_NAMES: Record<Exclude<CardThing, NorthThing>, string> = {
  ditch: FIELD_NAMES.ditch,
  intake: FIELD_NAMES.intake,
  fieldTrough: FIELD_NAMES.fieldTrough,
  vegetables: FIELD_NAMES.vegetables,
  vineRow: 'Vine',
  oliveTree: 'Olive tree',
  drainedLand: FIELD_NAMES.drainedLand,
  river: 'The river',
  lake: 'The lake',
  ford: 'The ford',
  falls: 'The falls',
  mountain: 'The mountain',
  hill: 'A hill',
  meadow: 'Meadow',
  clay: 'Clay',
  rocks: 'Rocks',
  rockField: 'A field of rock',
  ironOre: 'Iron ore',
  pit: 'A pit',
  oak: 'Oak',
  pine: 'Pine',
  cypress: 'Cypress',
  olive: 'Olive tree',
  reeds: 'Reeds',
  sea: 'Salt water',
  ground: 'Open ground',
  gate: 'The gate',
  stone: 'The stone of the town',
  /** On the card stands the name of the member too, see stoneOf below. */
  councilStone: 'A stone of the council',
  deer: 'Deer',
  boar: 'Boar',
  goat: 'Wild goat',
  yardGoat: 'Goat',
  hare: 'Hare',
  heron: 'Heron',
  duck: 'Duck',
  dog: 'Dog',
  sheep: 'Sheep',
  pig: 'Pig',
  snake: 'A snake',
  snakeKeeper: 'The keeper of the granary',
  snakeMason: 'A mason',
  snakeMother: 'A mother and her son',
  snakeNeighbour: 'A neighbour',
  snakeSkin: 'The skin of a snake',
  harbourMan: 'A man with a rope',
  harbourWoman: 'A boatwoman and her son',
  harbourKnot: 'A knot',
  harbourLamp: 'The lamp on the quay',
  poet: 'Ruso, the poet',
  wolf: 'A wolf',
  wolfNeighbour: 'A neighbour',
  wolfSmith: 'The smith',
  wolfBowl: 'A bowl at the door',
  brewer: 'The man with the kettle',
  beerMule: 'Mule',
  donkey: 'Donkey',
  ox: 'Ox',
  boat: 'Boat',
  barge: 'Barge',
  cart: 'Cart',
};

export const CARD_WORDS = {
  walk: 'Walk along',
  round: 'Show the round',
  home: 'Show the home',
  panel: 'Open the panel',
  /** Once, beside the pointer that rests on somebody. */
  lesson: 'Right click to hear more',
  stoneOf: (name: string) => `The stone of ${name}`,
  /** On the stone at the gate, if the player gave the town a name. */
  gateOf: (town: string) => `The gate of ${town}`,
};

/** What a place offers to somebody who wants to build. A name for each row, and what stands beside it. */
export const GROUND_WORDS = {
  rows: {
    good: 'Good for',
    level: 'Level',
    street: 'Street',
    water: 'Water',
    surroundings: 'Surroundings',
    district: 'District',
  },
  field: 'Wheat or beans',
  clay: 'A clay pit',
  meadow: 'Sheep',
  bank: 'Boats',
  homes: 'Homes and workshops',
  tiles: (n: number) => `${n} by ${n} tiles`,
  slope: 'Too steep here',
  noStreet: 'None beside it',
  steps: (what: string, n: number) => `${what}, ${n} ${plural(n, 'step', 'steps')}`,
  noWater: (reach: number) => `None within ${reach} steps`,
};
