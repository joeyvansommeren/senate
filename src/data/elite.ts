// The houses of rich families: they bring no hands, and they pay for what the town has over. A player reads "domus" and the name
// of the family, and never "elite". The rules are in sim/elite.ts, the servant and the shelves in sim/eliteTable.ts, and the
// words in text/elite.ts.
import type { FoodFamily, Good, Stock } from '../sim/types';

/** What the place, the street and the shelves must give. */
export type EliteNeed =
  | 'gate'
  | 'water'
  | 'pleasant'
  | 'quiet'
  | 'air'
  | 'shrine'
  | 'clients'
  | 'fine'
  | 'baths'
  | 'pipe'
  | 'splendid'
  | 'show'
  | 'temple'
  | 'tax'
  | EliteTable;
/** The servant brings these. */
export type EliteTable = 'food' | 'kinds' | EliteWare;
export type EliteWare = 'pottery' | 'cloth' | 'wine' | 'oil';
export const WARES: EliteWare[] = ['pottery', 'cloth', 'wine', 'oil'];

export interface EliteLevelDef {
  /** Everybody in the house, and how many of them are not free: a guess, and only a line of text. No rule reads the second. */
  people: number;
  notFree: number;
  /** What is new from the place at this level. What the level below asks, it asks too. */
  place: EliteNeed[];
  /** Units a month, and of how many kinds. */
  food: number;
  kinds: number;
  /** One pack lasts three months. */
  pack: Partial<Record<EliteWare, number>>;
  /** Coins a month. */
  tax: number;
}
export type EliteLevel = 0 | 1 | 2 | 3 | 4;
/** By level. 0 is the plot, on which nobody lives yet. */
export const ELITE_LEVELS: EliteLevelDef[] = [
  { people: 0, notFree: 0, place: [], food: 0, kinds: 0, pack: {}, tax: 0 },
  {
    people: 10,
    notFree: 4,
    place: ['gate', 'water', 'quiet', 'air', 'pleasant'],
    food: 1,
    kinds: 1,
    pack: { pottery: 1 },
    tax: 15,
  },
  {
    people: 20,
    notFree: 9,
    place: ['shrine', 'clients'],
    food: 2,
    kinds: 2,
    pack: { pottery: 2, cloth: 2, wine: 2 },
    tax: 23,
  },
  {
    people: 30,
    notFree: 16,
    place: ['fine', 'baths', 'pipe'],
    food: 3,
    kinds: 3,
    pack: { pottery: 3, cloth: 4, wine: 5, oil: 3 },
    tax: 38,
  },
  {
    people: 40,
    notFree: 22,
    place: ['splendid', 'show', 'temple'],
    food: 4,
    kinds: 3,
    pack: { pottery: 5, cloth: 5, wine: 10, oil: 5 },
    tax: 48,
  },
];
export const BEST_HOUSE = 4;

export const ELITE = {
  /** The Forum: before that no street has a hand to spare. */
  rank: 2,
  /** One house for so many people in common homes. */
  peopleEach: 300,
  most: 6,
  /** In an old town the patron could come after the six, and then move into a house of his own. Such a town keeps all seven. */
  mostInSave: 7,
  /** Steps to the well, the shrine, the baths and the clients. */
  near: 16,
  /** Floors of common homes whose people come to the door in the morning. */
  clients: 12,
  pipe: { from: 3, water: 2 },
  /** A town with benches shows them something within so many months. */
  showMonths: 12,
  packMonths: 3,
  /** A kind of food counts for so many months after it was on the table. */
  kindMonths: 6,
  /** The street comes first: the servant fetches food only with so many months of it in the town, and leaves so many units of any
   * other good in the stores. */
  foodFirst: 3,
  keepsBack: 10,
  /** Months in a row. */
  up: 3,
  down: 3,
  /** They come back after so many good months, and after so many months in all the name is free. */
  back: 2,
  forgets: 24,
  /** Ticks of scaffolding when a level is added. */
  change: 200,
};

/** The gift of the year. */
export const ELITE_GIFT = {
  from: 2,
  /** One gift for the whole town, from a house without a fall, once in so many months. */
  every: 12,
  /** Then they give the supper, and nobody is angry. */
  waits: 2,
  /** Homes that ate at the long table remember it for so many months. */
  joy: 6,
  /** By level. */
  coins: [0, 0, 60, 120, 200],
  walk: { from: 3, every: 36 },
};
export const isEliteQuestion = (key: string) => key === 'elite-gift';

/** Bread goes first, then grain. Vegetables stay out: they do not keep. */
export const HOUSE_FOOD: Partial<Record<FoodFamily, Good[]>> = {
  grain: ['bread', 'grain'],
  beans: ['beans'],
  pork: ['pork'],
  fish: ['fish'],
  shellfish: ['shellfish'],
};
/** They like these and ask for neither. Nobody moves out for want of them, but while one of them is on the table the house pays so much more
 * a month. A town that has never met the good hears nothing of it. */
export type LikedWare = 'salt' | 'sauce';
export const LIKED: Record<LikedWare, { from: EliteLevel; pack: number; coins: number }> = {
  salt: { from: 2, pack: 2, coins: 2 },
  sauce: { from: 3, pack: 3, coins: 6 },
};
export const LIKED_WARES = Object.keys(LIKED) as LikedWare[];
export const HOUSE_FAMILIES = Object.keys(HOUSE_FOOD) as FoodFamily[];
/** The room of the house. The jars of a patron's house move in with it, so there is room for a load of oil. */
export const ELITE_ROOM: Stock = {
  bread: 12,
  grain: 12,
  beans: 12,
  pork: 12,
  fish: 12,
  shellfish: 12,
  salt: 2,
  sauce: 3,
  pottery: 10,
  cloth: 10,
  wine: 20,
  oil: 20,
};

/** The drawing above the roof when this is what the house misses. */
export const ELITE_SIGNS: Record<EliteNeed, string> = {
  gate: 'street',
  water: 'water',
  pleasant: 'pleasant',
  fine: 'fine',
  splendid: 'fine',
  quiet: 'quiet',
  air: 'air',
  shrine: 'shrine',
  clients: 'plot',
  baths: 'baths',
  pipe: 'aqueduct',
  show: 'theatre',
  temple: 'temple',
  tax: 'coin',
  food: 'food',
  kinds: 'variety',
  pottery: 'pottery',
  cloth: 'cloth',
  wine: 'wine',
  oil: 'oil',
};
