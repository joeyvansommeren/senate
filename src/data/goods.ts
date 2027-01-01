// Goods: how much is made, stored, carried and sold.
import type { FoodFamily, Good, Kind, Stock, StoreOrder } from '../sim/types';
import { ELITE_ROOM } from './elite';

/** Units in one load. */
export const LOAD = 20;

export interface GoodDef {
  /** Only food has a family. */
  family?: FoodFamily;
  /** Where it lies for everybody. The first kind goes before the next one. */
  keepers: Kind[];
  /** Coins for a load in free play: what the town gets, and what it pays. Without them nobody trades it. */
  sells?: number;
  costs?: number;
  /** The first order of each store in free play: "Takes up to" so many loads. All of one keeper together fill it just once,
   * so that one good never takes the place of another. */
  share: number;
}
/** Every good. The code never names one, except in the story. Names are in text/rules.ts. */
export const GOOD_DEFS: Record<Good, GoodDef> = {
  grain: { family: 'grain', keepers: ['granary', 'family'], sells: 22, costs: 30, share: 14 },
  bread: { family: 'grain', keepers: ['granary'], share: 7 },
  beans: { family: 'beans', keepers: ['granary'], sells: 26, costs: 35, share: 3 },
  pork: { family: 'pork', keepers: ['granary'], sells: 34, costs: 45, share: 3 },
  fish: { family: 'fish', keepers: ['granary'], sells: 32, costs: 42, share: 3 },
  clay: { keepers: ['store'], sells: 18, costs: 25, share: 5 },
  wood: { keepers: ['store'], sells: 28, costs: 38, share: 5 },
  pottery: { keepers: ['store'], sells: 70, costs: 95, share: 6 },
  wool: { keepers: ['store'], sells: 30, costs: 40, share: 4 },
  cloth: { keepers: ['store'], sells: 70, costs: 95, share: 4 },
  // Stone can come from the quarry or from Rome when the first baths open.
  // A bought block is much dearer than one from an own quarry. It is for who has none.
  stone: { keepers: ['store'], sells: 39, costs: 110, share: 4 },
  vegetables: { family: 'vegetables', keepers: ['granary'], share: 2 },
  // Porridge, as grain is, and what a brewer needs.
  barley: { family: 'grain', keepers: ['granary'], share: 6 },
  // Only a town with a press has these. No partner sells them.
  wine: { keepers: ['store'], sells: 60, share: 3 },
  oil: { keepers: ['store'], sells: 55, share: 3 },
  // Only where the brewer may stay. At this price barley for him is worth as much as the wheat that it replaces, no more.
  beer: { keepers: ['store'], sells: 80, share: 3 },
  brick: { keepers: ['store'], sells: 28, costs: 38, share: 4 },
  // Only from partners. Nobody buys it back.
  bronze: { keepers: ['store'], costs: 120, share: 2 },
  // In blocks, as stone. The mountain near Luna gives it, and the rock at Comum. Who buys a block and sells it again loses, also with
  // Mercury on his side and a coin for each load at the quay and below the arch: a test adds all of that up.
  marble: { keepers: ['store'], sells: 42, costs: 85, share: 2 },
  // Only for the mint of a town whose own bronze is out. Nobody buys it from us.
  silver: { keepers: ['store'], costs: 250, share: 2 },
  // Bars. A town knows it from its first shipyard or ironworks on: see wares.ts.
  iron: { keepers: ['store'], sells: 45, costs: 60, share: 3 },
  // From the shore. Shells do not keep, so no partner fetches them from far.
  shellfish: { family: 'shellfish', keepers: ['granary'], sells: 26, costs: 35, share: 2 },
  salt: { keepers: ['store'], sells: 36, costs: 50, share: 3 },
  sauce: { keepers: ['store'], sells: 78, costs: 105, share: 3 },
};
export const ALL_GOODS = Object.keys(GOOD_DEFS) as Good[];
/** The ten original goods. Every town has their books from its first day, so this list never grows: with an eleventh one no older
 * town would open. */
const FIRST_GOODS = [
  ...(['grain', 'bread', 'beans', 'pork', 'fish'] as const),
  ...(['clay', 'wood', 'pottery', 'wool', 'cloth'] as const),
] as const satisfies readonly Good[];
export const GOODS: Good[] = [...FIRST_GOODS];
/** Goods that came later. Each opens its books on first use, and goodsWith() in modes.ts says which towns know it: the compiler asks
 * there for every new one. */
export type LaterGood = Exclude<Good, (typeof FIRST_GOODS)[number]>;
export const LATER_GOODS = ALL_GOODS.filter((good) => !GOODS.includes(good));
/** These come in great blocks: whole loads only, and one of them fills an ox cart. */
export const BLOCKS: Good[] = ['stone', 'marble'];
export const isBlock = (good: Good | undefined) => good === 'stone' || good === 'marble';
export const cartUnits = (good: Good) => (isBlock(good) ? LOAD : CART_UNITS);
export const firstOrder = (good: Good): StoreOrder => ({ kind: 'takes', loads: GOOD_DEFS[good].share });
/** Units that one cart carries. */
export const CART_UNITS = 4 * LOAD;
/** A cart does not leave for fewer units than this, unless that is all that is asked or the shelf is empty. */
export const SMALLEST_TRIP = 10;
/** In a hungry town, with food for fewer months than this, the merchant sells so many loads in one visit. */
export const HUNGRY_TOWN = { months: 2, loads: 3 };
/** Units that one farm hand carries at the harvest. */
export const SACK = 10;
/** Part of the food in a granary or in the family house that spoils each month. */
export const SPOILS: Partial<Record<Good, number>> = { grain: 0.01, shellfish: 0.5 };
/** The same of fish that lay there in one of these months, in a town that counts its fish. Salt keeps it: see shore.ts. Only the
 * heat does it: with a loss in all months a small landing had one home less in its second March, too few hands for the kiln, and
 * so nobody wrote for the first order. */
export const FISH_SPOILS = 0.05;
export const HOT_MONTHS = [6, 7, 8];
/** A home takes one unit of pottery for each floor, and that lasts so many months. */
export const POTTERY_MONTHS = 4;
/** A food shop keeps at least so many units of grain, and food for so many months for the homes on its round. */
export const FOOD_SHOP = { grainAtLeast: 2 * LOAD, grainMonths: 3, breadMonths: 2 };

/** Older towns and scenarios keep their original shelves. */
export const OLD_QUAY: Stock = {
  grain: 80,
  fish: 80,
  pottery: 80,
  wool: 80,
  cloth: 80,
  wine: 80,
  oil: 80,
  beer: 80,
};

/** What may wait in an inn or a port. */
const POST_SHELF: Stock = Object.fromEntries(
  ALL_GOODS.filter((good) => !['stone', 'vegetables'].includes(good)).map((good) => [good, 12 * LOAD]),
);

/** The most units of each good that a building keeps. */
export const ROOM: Partial<Record<Kind, Stock>> = {
  patron: { wine: LOAD, oil: LOAD },
  elite: ELITE_ROOM,
  family: { grain: 15 * LOAD, clay: 40, wood: 20, pottery: 40 },
  store: { clay: 8 * LOAD, wood: 8 * LOAD, pottery: 8 * LOAD },
  granary: { grain: 30 * LOAD, bread: 30 * LOAD },
  claypit: { clay: 60 },
  quarry: { stone: 2 * LOAD, marble: 2 * LOAD },
  forester: { wood: 40 },
  kiln: { clay: 40, wood: 20, pottery: 40 },
  bakery: { grain: 80, bread: 80, barley: 40 },
  food: {
    wine: 20,
    beer: 20,
    vegetables: 40,
    barley: 120,
    grain: 120,
    bread: 120,
    beans: 60,
    pork: 60,
    fish: 60,
    shellfish: 40,
  },
  goods: { pottery: 60, cloth: 40, oil: 20, sauce: 20 },
  marketHall: {
    wine: 40,
    oil: 40,
    beer: 40,
    vegetables: 80,
    barley: 240,
    grain: 240,
    bread: 240,
    beans: 120,
    pork: 120,
    fish: 120,
    shellfish: 80,
    pottery: 120,
    cloth: 80,
    sauce: 40,
  },
  baths: { wood: 12 },
  largeBaths: { wood: 24 },
  farm: { grain: 240 },
  farmhouse: { grain: 240, barley: 240, beans: 120, vegetables: 60 },
  beans: { beans: 60 },
  pigs: { pork: 40 },
  sheep: { wool: 60 },
  landing: { fish: 60 },
  weir: { fish: 40 },
  shorehut: { shellfish: 60 },
  pans: { salt: 60 },
  sauceyard: { fish: 40, salt: 20, sauce: 40 },
  ironworks: { wood: 60, iron: 40 },
  weaver: { wool: 40, cloth: 40 },
  mint: { silver: 2 * LOAD, wood: LOAD },
  brewhouse: { barley: 80, wood: 8, beer: 60 },
  brickyard: { clay: 2 * LOAD, wood: 10, brick: 2 * LOAD },
  // All that the best hill gives in a year is 80. The gift of Minerva, 24 in 100, stands beside it.
  winePress: { wine: 100 },
  olivePress: { oil: 100 },
  // What her hunters bring waits in her yard for a cart.
  diana: { pork: 20 },
  // What waits for the barge, and what the barge brought: one barge full of each.
  quay: {
    ...OLD_QUAY,
    beans: 80,
    pork: 80,
    wood: 80,
    brick: 80,
    bronze: 40,
    marble: 40,
    silver: 80,
    iron: 80,
    salt: 80,
    sauce: 80,
  },
  // By stages, see POST_ROOM: here stand the goods. Blocks of stone go straight from the store.
  port: { ...POST_SHELF, grain: 24 * LOAD },
  gateInn: POST_SHELF,
};

/** Everywhere that this good can lie: where it has room, and where it is kept for everybody. A save is asked against this, so whoever
 * gives a building a new shelf has nothing else to remember. Once a list beside it was forgotten, and a town with wine in its port
 * did not open any more. */
export const placesOfGood = (good: Good): Kind[] => [
  ...new Set([
    ...(Object.keys(ROOM) as Kind[]).filter((kind) => ROOM[kind]![good] !== undefined),
    ...GOOD_DEFS[good].keepers,
  ]),
];

/** Units a month with all workers. */
export const CLAY_PER_MONTH = 30;
export const WOOD_PER_MONTH = 20;
export const BREAD_PER_MONTH = 40;

/** The bakery stops when the town has bread for so many months for all who eat it, but never under so many units. */
export const BREAD_KEPT = { months: 4, atLeast: 2 * LOAD };

/** One firing of a kiln. */
export const FIRING = { clay: 20, wood: 5, months: 2, pottery: 20 };
export const FIRING_NEEDS: Stock = { clay: FIRING.clay, wood: FIRING.wood };
/** What comes out. */
export const FIRED: Good = 'pottery';
/** So many times as fast a kiln burns in June and July if the workshops go on. */
export const BUSY_KILNS = 2;
/** The first firing of a town gives only this part. */
export const FIRST_FIRING = 0.5;

/** The forester needs this many tiles of wood within this many tiles. */
export const FORESTER = { trees: 6, within: 8 };

/** The field. */
export const FARM = {
  good: 'grain' as Good,
  /** Units of a full field. */
  harvest: 240,
  /** Staffed months from March to June for a full field. */
  staffedMonths: 3,
  /** First and last month in which the field grows, in which it is cut, and in which the farm needs its workers. */
  grows: [3, 6],
  cutIn: [6, 7],
  works: [3, 7],
  /** Extra hands in June and July. */
  extraHands: 20,
  /** The part of the field that the farm brings in without extra hands. */
  alone: 0.5,
  /** Street steps between farm and granary that cost nothing. */
  nearSteps: 20,
  /** What each further step costs, as a part of what the extra hands bring. */
  farStepLoss: 0.05,
};
