// The table of a home in free play: what it buys, what it eats each month, and what its last meals say about it.
// Every other rule that asks how much food people want asks here.
import { ALL_GOODS, GOOD_DEFS, SMALLEST_TRIP } from '../data/goods';
import { BEST_QUALITY, HANDSOME_WANTS, MEALS } from '../data/homes';
import { moveOld } from './fresh';
import { has } from './stores';
import type { Bld, Good } from './types';

/** Food of another family than bread and porridge. */
export const OTHER_FOOD = ALL_GOODS.filter((good) => {
  const { family } = GOOD_DEFS[good];
  return family && family !== GOOD_DEFS.bread.family;
});
/** What becomes porridge. Barley goes first, for the baker can only use grain. */
export const PORRIDGE: Good[] = ['barley', 'grain'];
const porridgeOf = (units: (good: Good) => number) => PORRIDGE.reduce((sum, good) => sum + units(good), 0);
export const FOODS = ALL_GOODS.filter((good) => GOOD_DEFS[good].family);

// ---------- the pantry ----------
/** Bread and porridge are one food. Group the foods once, then look at the pantry as it is now. */
const foodFamilies = [...new Set(FOODS.map((good) => GOOD_DEFS[good].family))].map((family) =>
  FOODS.filter((good) => GOOD_DEFS[good].family === family),
);
export function foodsInPantry({ pantry }: Bld) {
  if (!pantry) return 0;
  let count = 0;
  for (const foods of foodFamilies) {
    for (const good of foods) {
      if ((pantry[good] ?? 0) <= 0) continue;
      count++;
      break;
    }
  }
  return count;
}

/** A home from before pantries has months of food, but no units yet. */
export function pantryOf(home: Bld) {
  if (!home.pantry) {
    const bread = Math.min(home.got.bread, home.got.food) * home.floors;
    home.pantry = { bread, grain: home.got.food * home.floors - bread };
  }
  return home.pantry;
}
const inPantry = (home: Bld, good: Good) => pantryOf(home)[good] ?? 0;
const sumOf = (home: Bld, goods: Good[]) => goods.reduce((sum, good) => sum + inPantry(home, good), 0);
/** Those with the most units first. Equal ones stay in the order of the goods table. */
const mostFirst = (goods: Good[], units: (good: Good) => number) =>
  [...goods].sort((a, b) => units(b) - units(a));

// ---------- meals ----------
export const mealsOf = (home: Bld) => home.meals ?? [];
const lastMeals = (home: Bld) => mealsOf(home).slice(-MEALS.kept);
export const breadMeals = (home: Bld) => lastMeals(home).filter((good) => good === 'bread').length;
export const eatsBread = (home: Bld) => breadMeals(home) >= MEALS.bread;
/** Vegetables beside bread or fish are a food of their own, although the dish has the name of the bread or the fish. */
export const ateGreens = (home: Bld) => home.greens !== undefined && home.greens < mealsOf(home).length;
export const eatsVaried = (home: Bld) =>
  (home.greens ?? MEALS.kept) < MEALS.kept || lastMeals(home).some((good) => OTHER_FOOD.includes(good));
/** Kinds of food on its table: bread and two others are three. */
export const foodsOf = (home: Bld) => {
  const families = new Set(mealsOf(home).map((good) => GOOD_DEFS[good].family));
  if (ateGreens(home)) families.add('vegetables');
  return families.size;
};
export const eatsThreeFoods = (home: Bld) => foodsOf(home) >= HANDSOME_WANTS.foods;
/** The other food that they had last. A fine table does not have it twice in a row. */
const lastOther = (home: Bld) =>
  mealsOf(home)
    .filter((good) => OTHER_FOOD.includes(good))
    .at(-1);
const othersOf = (home: Bld, isFine: boolean, units: (good: Good) => number) => {
  const others = mostFirst(OTHER_FOOD, units);
  const last = isFine ? lastOther(home) : undefined;
  return last ? [...others.filter((good) => good !== last), last] : others;
};

/** got.food is 1 for the meal of this month, and 1 more for each month that lies in the pantry. */
export const countMonths = (home: Bld) => {
  home.got.food = 1 + Math.floor(sumOf(home, FOODS) / home.floors);
};

function isTurnOfOther(home: Bld) {
  const last = mealsOf(home).slice(1 - MEALS.kept);
  return last.length === MEALS.kept - 1 && last.every((good) => good === 'bread');
}

/** What comes on the table first. After two meals with bread it is the turn of something else. */
function menu(home: Bld, wantsBread: boolean, isFine: boolean): Good[] {
  const units = (good: Good) => inPantry(home, good);
  if (!wantsBread) return mostFirst(FOODS, units);
  const others = othersOf(home, isFine, units);
  return isTurnOfOther(home) ? [...others, ...PORRIDGE, 'bread'] : ['bread', ...PORRIDGE, ...others];
}

// A few vegetables finish the fish or beans. On a bread day they stretch the loaf.
// The first ingredient names the dish. A single supper still costs one portion per floor.
const WITH_VEGETABLES: Good[] = ['fish', 'beans', 'bread'];
function sideDish(home: Bld, good: Good): Good | undefined {
  if (good === 'vegetables')
    return (
      WITH_VEGETABLES.find((one) => inPantry(home, one) + inPantry(home, good) >= home.floors) ??
      WITH_VEGETABLES.reduce((a, b) => (inPantry(home, b) > inPantry(home, a) ? b : a))
    );
  if (WITH_VEGETABLES.includes(good)) return 'vegetables';
}

/** The missing portions in a dish of this name. At least one portion has to be the named food. */
export function portionsShort(home: Bld, good: Good) {
  const have = home.pantry?.[good] ?? 0;
  const side = home.pantry && sideDish(home, good);
  return Math.max(have ? 0 : 1, home.floors - have - (side ? (home.pantry?.[side] ?? 0) : 0));
}

function fullDish(home: Bld, goods: Good[]): Good[] | undefined {
  for (const good of goods) {
    const have = inPantry(home, good);
    if (have >= home.floors) {
      // Serve a fresh side while it keeps. Leave at least one portion of the named dish.
      if (home.floors > 1 && home.pantry?.vegetables && WITH_VEGETABLES.includes(good))
        return [good, 'vegetables'];
      return [good];
    }
    if (!have || !home.pantry?.vegetables) continue;
    const side = sideDish(home, good);
    if (side && have + inPantry(home, side) >= home.floors) return [good, side];
  }
}

/** One meal a month: a unit for each floor, of one kind if there is enough of it. False if they stay hungry. */
export function eat(
  home: Bld,
  wantsBread: boolean,
  isFine = false,
  missed?: (home: Bld, portions: number) => void,
): boolean {
  const pantry = pantryOf(home);
  const { floors } = home;
  const goods = menu(home, wantsBread, isFine).filter((good) => inPantry(home, good) > 0);
  const isEnough = sumOf(home, goods) >= floors;
  const whole = fullDish(home, goods);
  let left = floors;
  let dish: Good | undefined;
  let most = 0;
  let hasGreens = false;
  for (const good of whole ?? goods) {
    const side = whole?.[1] === 'vegetables' && good === whole[0] ? 1 : 0;
    const units = Math.min(left - side, inPantry(home, good));
    if (good === 'vegetables' && units) {
      moveOld(home, units);
      hasGreens = true;
    }
    pantry[good] = inPantry(home, good) - units;
    left -= units;
    // The dish has the name of what is most on the plate: three fish and a leek are fish.
    if (units > most) [dish, most] = [good, units];
  }
  if (!isEnough) {
    home.got.food = 0;
    missed?.(home, floors - left);
    return false;
  }
  if (hasGreens) home.greens = 0;
  else if (home.greens !== undefined && ++home.greens >= HANDSOME_WANTS.meals) delete home.greens;
  home.meals = [...mealsOf(home), dish!].slice(-(isFine ? HANDSOME_WANTS.meals : MEALS.kept));
  countMonths(home);
  return true;
}

// ---------- at the door ----------
/** What the home takes from this shop now, up to three months of meals. "spare" is other food that no home with bread on
 * its table waits for. */
export function shopping(
  shop: Bld,
  home: Bld,
  wantsBread: boolean,
  spare: number,
  isFine = false,
): [good: Good, units: number][] {
  const { floors } = home;
  const taken: Partial<Record<Good, number>> = {};
  const left = (good: Good) => has(shop, good) - (taken[good] ?? 0);
  const take = (good: Good, wanted: number) => {
    const units = Math.max(0, Math.min(wanted, left(good)));
    if (units) taken[good] = (taken[good] ?? 0) + units;
    return units;
  };
  let lacks = MEALS.kept * floors - sumOf(home, FOODS);
  if (wantsBread) {
    lacks -= take('bread', MEALS.bread * floors - inPantry(home, 'bread'));
    // One portion of vegetables goes beside the next dish, whatever else lies there. Who had some lately leaves them for the
    // next door: so ten portions a month are enough for thirty homes.
    const greens = inPantry(home, 'vegetables');
    const areForgotten = (home.greens ?? MEALS.kept) >= MEALS.kept - 1;
    if (!greens && areForgotten) lacks -= take('vegetables', 1);
    let other = floors - sumOf(home, OTHER_FOOD) + greens;
    const others = othersOf(home, isFine, left);
    // With a vegetable on the plate one portion of the fish is left over. Three beans beside that fish are no dish, so he buys
    // a whole one: else the family would eat bread again.
    if (greens || taken.vegetables || home.greens !== undefined) {
      const dishes = others.filter((good) => good !== 'vegetables');
      const isWhole = dishes.some((good) => inPantry(home, good) >= floors);
      const dish = dishes.find((good) => inPantry(home, good) + left(good) >= floors);
      if (!isWhole && dish) lacks -= take(dish, floors - inPantry(home, dish));
      if (isWhole || dish) other = 0;
    }
    // More than a meal in scraps can sit behind the bread for ever. With just one mixed meal,
    // leave the extra portion for the next door unless this home needs variety to gain or keep Comfortable.
    const needsVariety = (home.q >= BEST_QUALITY || (home.cloth ?? 0) > 0) && !eatsVaried(home);
    const finishDish = other < 0 || (other === 0 && needsVariety);
    if (finishDish && isTurnOfOther(home) && !fullDish(home, others)) {
      // One portion finishes the dish at most doors. Three scraps of three foods need more, and no later visit would bring it: for
      // the shop those scraps are a meal. Where variety is due he completes the dish that lacks least.
      const lacking = (good: Good) => floors - inPantry(home, good);
      const whole = others.filter(
        (good) => left(good) >= lacking(good) && (needsVariety || lacking(good) === 1),
      );
      if (whole.length) {
        const dish = whole.reduce((a, b) => (lacking(b) < lacking(a) ? b : a));
        lacks -= take(dish, lacking(dish));
      }
    }
    for (const good of others) {
      // They do not keep, so nobody buys a second dish of them.
      const lying = good === 'vegetables' ? greens + (taken.vegetables ?? 0) : 0;
      const units = take(good, other - lying);
      other -= units;
      lacks -= units;
    }
    for (const good of [...PORRIDGE, 'bread' as const]) lacks -= take(good, lacks);
  } else {
    let free = spare;
    // Barley and grain stand on one shelf here.
    const shelf = (good: Good) => (good === 'grain' ? porridgeOf(left) : left(good));
    for (const kind of mostFirst(['grain', ...OTHER_FOOD], shelf))
      for (const good of kind === 'grain' ? PORRIDGE : [kind]) {
        const units = take(good, kind === 'grain' ? lacks : Math.min(lacks, free));
        if (kind !== 'grain') free -= units;
        lacks -= units;
      }
  }
  // The next meal goes before everything else. Nobody starves beside a full basket, whoever it was for.
  let hungry = floors - sumOf(home, FOODS) - Object.values(taken).reduce((sum, units) => sum + units, 0);
  for (const good of [...PORRIDGE, ...OTHER_FOOD, 'bread' as const]) hungry -= take(good, hungry);
  return Object.entries(taken) as [Good, number][];
}
/** Puts what he bought in the pantry. Who missed the meal of this month eats at once. */
export function putAway(
  home: Bld,
  bought: [good: Good, units: number][],
  wantsBread: boolean,
  isFine = false,
) {
  const pantry = pantryOf(home);
  for (const [good, units] of bought) pantry[good] = inPantry(home, good) + units;
  if (home.got.food > 0) countMonths(home);
  else if (sumOf(home, FOODS) >= home.floors) eat(home, wantsBread, isFine);
}

// ---------- how much people want ----------
/** Units a month: bread, food of another family, and anything at all. */
export interface Appetite {
  bread: number;
  other: number;
  any: number;
}
/** For so many floors that want bread, and so many that cook what there is. */
export const appetiteOf = (floors: { bread: number; grain: number }): Appetite => ({
  bread: (floors.bread * MEALS.bread) / MEALS.kept,
  other: (floors.bread * (MEALS.kept - MEALS.bread)) / MEALS.kept,
  any: floors.grain,
});

/** What can be a dish of its own. Only in a town without any other food vegetables are one. */
const dishesOf = (others: Good[]) => {
  const dishes = others.filter((good) => good !== 'vegetables');
  return dishes.length ? dishes : others;
};
/** Units that homes may cook, without what waits for homes with bread. All porridge counts as grain. */
function freeFood(town: Appetite, stock: (good: Good) => number): [good: Good, units: number][] {
  const others = OTHER_FOOD.filter((good) => stock(good) > 0);
  const saved = (town.other * MEALS.saved) / Math.max(1, dishesOf(others).length);
  return [
    ...others.map((good): [Good, number] => [good, Math.max(0, stock(good) - saved)]),
    ['grain', porridgeOf(stock)],
  ];
}
/** How homes that cook what there is share their pot: the part of each good, together 1. They empty the fullest shelf
 * first, so that no boat waits for room. But they leave the homes with bread enough other food for half a year. */
export function potOf(town: Appetite, stock: (good: Good) => number): [good: Good, part: number][] {
  const pot = freeFood(town, stock).map(([good, units]): [Good, number] => [
    good,
    units / GOOD_DEFS[good].share,
  ]);
  const all = pot.reduce((sum, [, part]) => sum + part, 0);
  if (!all) return [];
  // The barley of a month goes first into the pot.
  const barley = Math.min(1, stock('barley') / Math.max(1, town.any));
  return pot.flatMap(([good, part]): [Good, number][] =>
    good === 'grain' && barley
      ? [
          ['barley', (barley * part) / all],
          ['grain', ((1 - barley) * part) / all],
        ]
      : [[good, part / all]],
  );
}

/** Units that a food shop wants on its shelves, the most urgent good first. "stock" tells what its carts can reach, its
 * own shelves included, and "months" for how long the food must last. "town" is the appetite of all homes: they need the other food until the next harvest. */
export function shelvesFor(
  floors: { bread: number; grain: number },
  town: Appetite,
  stock: (good: Good) => number,
  months: number,
  hasBakery = false,
): [good: Good, units: number][] {
  const { bread, other, any } = appetiteOf(floors);
  const others = OTHER_FOOD.filter((good) => stock(good) > 0);
  const hasBread = stock('bread') > 0;
  const dishes = dishesOf(others);
  // Vegetables lie beside a dish, so they take no room from the beans and the fish: about one portion for each home.
  const side = floors.bread / MEALS.kept;
  const list = new Map<Good, number>(
    others.map((good) => [good, dishes.includes(good) ? (other * months) / dishes.length : side]),
  );
  let grain = others.length ? 0 : other * months;
  for (const [good, part] of potOf(town, stock)) {
    const units = part * any * months;
    if (PORRIDGE.includes(good)) grain += units;
    else list.set(good, list.get(good)! + units);
  }
  // Homes without bread cook porridge. But a bakery makes bread of the same grain, so what else there is goes first.
  const spare = hasBakery
    ? others.reduce((sum, good) => sum + Math.max(0, stock(good) - list.get(good)!), 0)
    : 0;
  if (!hasBread) grain += Math.max(0, bread * months - spare);
  // Barley first, so that the grain is left for the baker.
  const barley = Math.min(grain, stock('barley'));
  grain -= barley;
  if (stock('grain') > 0 && !barley && (any > 0 || grain > 0)) grain = Math.max(SMALLEST_TRIP, grain);
  // Without grain everybody eats bread. A handful of beans or grain is not enough for these homes either: then the bread that no
  // home with bread on its table waits for fills the pot.
  const free = freeFood(town, stock).reduce((sum, [, units]) => sum + units, 0);
  const spareBread = Math.max(0, stock('bread') - town.bread * MEALS.shelf);
  const short = free < any ? Math.min(any * months - free, spareBread) : 0;
  const isAlone = !porridgeOf(stock) && !others.length;
  const breadUnits = (bread + (isAlone ? any + other : 0)) * months + (isAlone ? 0 : short);
  // What lacks of these two comes as something else, as long as there is some.
  let lacks = Math.max(0, breadUnits - stock('bread')) + Math.max(0, grain - stock('grain'));
  for (const good of others) {
    const more = Math.max(0, Math.min(lacks, stock(good) - list.get(good)!));
    list.set(good, list.get(good)! + more);
    lacks -= more;
  }
  const shelves: [Good, number][] = [
    ['bread', breadUnits],
    ...list,
    ...(barley ? [['barley', Math.max(SMALLEST_TRIP, barley)] as [Good, number]] : []),
    ['grain', grain],
  ];
  return shelves.map(([good, units]) => [good, Math.ceil(units)]);
}
