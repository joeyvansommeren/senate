// Homes: what each quality wants, what it pays, and how fast it changes.
import type { Need } from '../sim/types';

/** The four qualities are Bare 0, Plain 1, Decent 2 and Comfortable 3. No goal of the game asks for more. */
export const BEST_QUALITY = 3;
/** One step above it, for who wants it: see "handsome" in modes.ts. */
export const HANDSOME = 4;

/** What a home needs for each quality, on top of the needs before it. */
export const NEEDS: Need[][] = [
  [],
  ['water', 'food'],
  ['fountain', 'shrine', 'goods', 'bread'],
  ['baths', 'watch', 'quiet', 'air'],
];

/** Free play: a Comfortable home also wants another meal than bread, and cloth. */
export const NEEDS_WITH_MEALS: Need[][] = [...NEEDS.slice(0, 3), ['variety', 'cloth', ...NEEDS[3]]];

export const NEEDS_WITH_BEAUTY: Need[][] = [
  ...NEEDS_WITH_MEALS.slice(0, BEST_QUALITY),
  [...NEEDS_WITH_MEALS[BEST_QUALITY], 'pleasant'],
];

/** What a Handsome house wants on top of a Comfortable home. It uses only what the town has today. Later oil and wine take the
 * place of the third food, and a school and a theatre the place of the second cloth and the second room of water. */
const FOR_HANDSOME: Need[] = ['fine', 'moreWater', 'thirdFood', 'newCloth'];
/** The same list each time, so that nobody makes a new one for each home. */
export const WITH_HANDSOME = new Map(
  [NEEDS_WITH_MEALS, NEEDS_WITH_BEAUTY].map((needs) => [needs, [...needs, FOR_HANDSOME]]),
);
/** Its table remembers more meals, and so many of them are of another family. Its cloth is new for so many months, and each of
 * its floors has water for two. */
export const HANDSOME_WANTS = { meals: 6, foods: 3, clothMonths: 6, water: 2 };

/** Free play: a home remembers its last three meals, and two of them must be bread for Decent. Other food than grain is
 * saved for so many months for the homes that need it. A shop keeps food for "shelf" months: homes have pantries of their
 * own, and what lies in one shop is lost for the next street. */
export const MEALS = { kept: 3, bread: 2, saved: 6, shelf: 2 };
/** Cloth is dear, so it goes only to homes that lack nothing else that has to be built. These need no building beside the
 * home: a hawker brings them. */
export const COMES_ALONG: Need[] = ['cloth', 'variety', 'bread', 'food', 'goods', 'watch'];
/** One unit of cloth for each floor lasts so many months. */
export const CLOTH_MONTHS = 12;

/** Tax in coins a year for each floor, by quality. */
export const TAX_PER_FLOOR = [0, 16, 28, 40];
/** A Plain town can save for its water and its bakery. A Handsome street also earns from the cloth it can spare. */
export const FREE_TAX_PER_FLOOR = [0, 20, 32, 40, 46];

export const PEOPLE_PER_FLOOR = 10;
export const WORKERS_PER_FLOOR = 3;

/** A home may be this many floors high, by quality. */
export const MAX_FLOORS = [1, 2, 3, 4, 4];

/** After this many bad months in a row a home loses one quality. */
export const BAD_MONTHS = 2;

/** Good months in a row until a home of quality Plain or better is settled. */
export const SETTLE_MONTHS = 4;
/** Ticks of scaffolding when a home improves. */
export const CHANGE_TICKS = 50;
/** A home without food for so many months loses quality; a Bare home without food leaves. */
export const HUNGER = { decline: 2, leave: 3 };
/** A new family has food in its bags for so many months. */
export const FOOD_IN_BAGS = 2;
/** No family comes to a town that has food for fewer months than this. */
export const FOOD_FOR_NEWCOMERS = 1;
