// What a hawker gives at the door. His goods stay in the stock of his shop until a home takes them.

import { BEER_MONTHS } from '../data/beer';
import { BUILDINGS } from '../data/buildings';
import { BREAD_KEPT, POTTERY_MONTHS } from '../data/goods';
import { CLOTH_MONTHS, COMES_ALONG, HANDSOME, HANDSOME_WANTS, MEALS } from '../data/homes';
import { TABLE } from '../data/text';
import { PRESS_GOODS } from '../data/vines';
import { houseTakes, likedAMonth } from './elite';
import { moveOld } from './fresh';
import { add, countUsed, onTheWay } from './goods';
import { hasNeed, needsOf } from './homes';
import { sellsFood, sellsGoods } from './market';
import {
  appetiteOf,
  FOODS,
  mealsOf,
  OTHER_FOOD,
  portionsShort,
  putAway,
  shelvesFor,
  shopping,
} from './meals';
import { placesFor } from './places';
import { homesOn } from './rounds';
import { trouble } from './staff';
import { availableAt, has, isOpenStore } from './stores';
import type { Town } from './town';
import type { Bld, Good, Need } from './types';
import { knowsWare } from './wares';

const DECENT = 2;
const COMFORTABLE = 3;
const MONTHS = BUILDINGS.food.visitMonths!;

/** A shop only needs the first reason to wait. Leave the full, ordered list to the home panel. */
function lacksOnly(t: Town, home: Bld, quality: number, allowed: Need[]) {
  const needs = needsOf(t);
  for (let level = 1; level <= quality && level < needs.length; level++)
    for (const need of needs[level]) if (!allowed.includes(need) && !hasNeed(t, home, need)) return false;
  return true;
}

/** Bread is for homes that are Decent, or that lack only bread for it. Others cook their grain as porridge. */
const BREAD: Need[] = ['bread'];
export const takesBread = (t: Town, home: Bld) => home.q >= DECENT || lacksOnly(t, home, DECENT, BREAD);

/** Plates are for homes that are Decent, or that lack only what comes to the door. Others would break them for nothing. */
const AT_THE_DOOR: Need[] = ['goods', 'bread', 'food'];
const takesPlates = (t: Town, home: Bld) => home.q >= DECENT || lacksOnly(t, home, DECENT, AT_THE_DOOR);

/** Cloth is dear, so it goes only to homes that lack nothing else that has to be built. */
const takesCloth = (t: Town, home: Bld) =>
  t.rules.meals &&
  (home.q >= COMFORTABLE || (home.q >= DECENT && lacksOnly(t, home, COMFORTABLE, COMES_ALONG)));

/** What the hawkers bring to a house that is Handsome, or that lacks only this for it. Nobody else changes his table for it. */
const COMES_TO_HANDSOME: Need[] = [...COMES_ALONG, 'thirdFood', 'newCloth'];
export const livesFinely = (t: Town, home: Bld) =>
  t.rules.handsome &&
  (home.q >= HANDSOME || (home.q >= COMFORTABLE && lacksOnly(t, home, HANDSOME, COMES_TO_HANDSOME)));

/** Homes with people on the rounds of this shop. */
export const homesOf = (t: Town, shop: Bld) => homesOnRounds(t, shop).filter((home) => home.live);

/** With the empty plots. Every shop and bakery asks this many times a month, so the town keeps it. */
function homesOnRounds(t: Town, shop: Bld): Bld[] {
  const known = t.customers.get(shop.id);
  if (known) return known;
  const ids = new Set<number>();
  for (const beat of t.state.beats)
    if (shop.beats.includes(beat.id)) for (const id of homesOn(t, beat.tiles)) ids.add(id);
  const homes = [...ids].map((id) => t.bld(id)!);
  t.customers.set(shop.id, homes);
  return homes;
}

/** Floors on the rounds of a food shop that eat bread, and floors that eat grain. */
export function hungryFloors(t: Town, shop: Bld) {
  const floors = { bread: 0, grain: 0 };
  for (const home of homesOf(t, shop)) floors[takesBread(t, home) ? 'bread' : 'grain'] += home.floors;
  return floors;
}
export const plateFloors = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + (takesPlates(t, home) ? home.floors : 0), 0);

/** Free play: why this home has no bread or no other food on its table. The food may be on its way and only slow, or the
 * town may not have it: the player does something else then. Undefined if the reason lies elsewhere. */
export function tableCause(t: Town, home: Bld, need: Need): string | undefined {
  if (!t.rules.meals || !['bread', 'variety', 'thirdFood'].includes(need)) return undefined;
  const eaten = need === 'thirdFood' ? mealsOf(home) : [];
  const goods: Good[] = need === 'bread' ? ['bread'] : OTHER_FOOD.filter((good) => !eaten.includes(good));
  const shops = t.state.blds.filter((b) => sellsFood(b) && homesOf(t, b).includes(home));
  if (!shops.length) return undefined;
  const lying = goods.find((good) => !portionsShort(home, good));
  if (lying) return TABLE.inPantry(lying);
  const sold = goods.find((good) =>
    shops.some((shop) => !trouble(t, shop) && has(shop, good) >= portionsShort(home, good)),
  );
  if (sold) return TABLE.inShop(sold);
  const stored = goods.find((good) => placesFor(t, good).some((b) => isOpenStore(b) && has(b, good)));
  if (stored) return TABLE.inStore(stored);
  if (goods.some((good) => home.pantry?.[good])) return TABLE.mixed;
  if (need === 'variety') return TABLE.noOther;
  if (need === 'thirdFood') return TABLE.noThird;
  return mealsOf(home).includes('bread') ? TABLE.tooLittleBread : undefined;
}

/** Units of cloth for homes on the round that have none, or almost none. */
export const clothWanted = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + (needsCloth(t, home) ? home.floors : 0), 0);
/** He comes once a month, so he brings the next piece before the last month begins. */
const needsCloth = (t: Town, home: Bld) =>
  (home.cloth ?? 0) <= 1 + (livesFinely(t, home) ? CLOTH_MONTHS - HANDSOME_WANTS.clothMonths : 0) &&
  takesCloth(t, home);

/** Oil is for a house that is Handsome, or that lacks only what comes to the door for it. */
const needsOil = (t: Town, home: Bld) =>
  t.rules.vines && !home.sauce && (home.oil ?? 0) <= 1 && livesFinely(t, home);
export const oilWanted = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + (needsOil(t, home) ? home.floors : 0), 0);
/** Fish sauce does on such a table what oil does. Who has one of the two does not ask for the other. */
const needsSauce = (t: Town, home: Bld) =>
  knowsWare(t, 'sauce') && !home.oil && (home.sauce ?? 0) <= 1 && livesFinely(t, home);
export const sauceWanted = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + (needsSauce(t, home) ? home.floors : 0), 0);
/** Wine is for a street that has what it needs, from Decent on. */
const needsWine = (t: Town, home: Bld) => t.rules.vines && (home.wine ?? 0) <= 1 && home.q >= DECENT;
export const wineWanted = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + Number(needsWine(t, home)), 0);
/** Beer is for Plain and Decent homes: boatmen, porters and stonecutters. Who has wine leaves it. */
const needsBeer = (t: Town, home: Bld) =>
  t.rules.beer && (home.beer ?? 0) <= 1 && !home.wine && home.q > 0 && home.q <= DECENT;
export const beerWanted = (t: Town, shop: Bld) =>
  homesOf(t, shop).reduce((sum, home) => sum + Number(needsBeer(t, home)), 0);
/** Units of fish sauce and salt that Handsome homes and rich houses use in a month, if they have it. */
export const seasoningAMonth = (t: Town) => ({
  salt: likedAMonth(t, 'salt'),
  sauce:
    likedAMonth(t, 'sauce') +
    t.state.blds.reduce((sum, b) => sum + (b.sauce ? b.floors / PRESS_GOODS.oilMonths : 0), 0),
});
/** Units of wine, oil and beer that homes use in a month, if the shops have them. */
export function jarsAMonth(t: Town) {
  const { wine, oil } = houseTakes(t);
  const use = { wine, oil, beer: 0 };
  for (const b of t.state.blds) {
    if (b.kind !== 'plot' || !b.live) continue;
    if (b.q >= DECENT) use.wine += 1 / PRESS_GOODS.wineMonths;
    if (t.rules.beer && !b.wine && b.q > 0 && b.q <= DECENT) use.beer += 1 / BEER_MONTHS;
    if (livesFinely(t, b)) use.oil += b.floors / PRESS_GOODS.oilMonths;
  }
  return use;
}
function sellJar(
  t: Town,
  shop: Bld,
  home: Bld,
  good: 'wine' | 'oil' | 'beer' | 'sauce',
  months: number,
): boolean {
  const units = good === 'oil' || good === 'sauce' ? home.floors : 1;
  if (has(shop, good) < units) return false;
  take(t, shop, good, units);
  home[good] = (home[good] ?? 0) + months;
  return true;
}

/** Units of cloth that homes wear out in a month. */
export const clothAMonth = (t: Town) =>
  t.state.blds.reduce(
    (sum, b) =>
      sum +
      (b.kind === 'plot' && b.live && takesCloth(t, b)
        ? b.floors / (livesFinely(t, b) ? HANDSOME_WANTS.clothMonths : CLOTH_MONTHS)
        : 0),
    houseTakes(t).cloth,
  );

/** Floors in the whole town that want bread, and floors that cook what there is. */
export function townFloors(t: Town) {
  const floors = { bread: 0, grain: 0 };
  for (const b of t.state.blds)
    if (b.kind === 'plot' && b.live) floors[takesBread(t, b) ? 'bread' : 'grain'] += b.floors;
  return floors;
}
/** Free play: what a food shop wants on its shelves. "stock" tells what its carts can reach. When little is left in the
 * stores, each shop asks for less, so that the last one does not find everything promised to the others. */
export function foodWanted(t: Town, shop: Bld, stock: (good: Good) => number) {
  const town = townFloors(t);
  const inStores = FOODS.reduce(
    (sum, good) =>
      sum + placesFor(t, good).reduce((all, b) => all + (isOpenStore(b) ? availableAt(t, b, good) : 0), 0),
    0,
  );
  const months = Math.min(MEALS.shelf, Math.max(1, inStores / Math.max(1, town.bread + town.grain)));
  const hasBakery = t.state.blds.some((b) => b.kind === 'bakery' && b.staffed);
  return shelvesFor(hungryFloors(t, shop), appetiteOf(town), stock, months, hasBakery);
}

/** Then the bakery rests, so that enough grain is left for homes that cook porridge. */
export function hasBreadEnough(t: Town) {
  const { bread } = townFloors(t);
  const aMonth = t.rules.meals ? appetiteOf({ bread, grain: 0 }).bread : bread;
  const enough = Math.max(BREAD_KEPT.atLeast, aMonth * BREAD_KEPT.months);
  // Bread in a closed place, or in a shop without anybody who takes it, helps no other street.
  const isLost = (b: Bld) =>
    b.kind === 'elite' || !!trouble(t, b) || (sellsFood(b) && !hungryFloors(t, b).bread);
  const there = t.state.blds.reduce(
    (sum, b) => sum + (has(b, 'bread') && !isLost(b) ? has(b, 'bread') : 0),
    0,
  );
  return there + onTheWay(t, 'bread') >= enough;
}

/** Is there a home on the round without food or plates, and does the shop have something for it? */
export function homesWithNothing(t: Town, shop: Bld) {
  if (sellsFood(shop) && t.rules.meals) {
    if (FOODS.some((good) => has(shop, good)) && homesOf(t, shop).some((home) => home.got.food <= 0))
      return true;
    if (!sellsGoods(shop)) return false;
  }
  if (shop.kind === 'food') {
    const most = Math.max(has(shop, 'grain'), has(shop, 'bread'));
    return most > 0 && homesOf(t, shop).some((home) => home.got.food <= 0 && home.floors <= most);
  }
  return homesOf(t, shop).some(
    (home) =>
      (takesPlates(t, home) && home.got.goods <= 0 && has(shop, 'pottery') >= home.floors) ||
      (needsCloth(t, home) && !home.cloth && has(shop, 'cloth') >= home.floors),
  );
}

/** True if the home took something. */
export function sellAtDoor(t: Town, shop: Bld, home: Bld): boolean {
  const meal = sellsFood(shop) && (t.rules.meals ? sellMeals(t, shop, home) : sellFood(t, shop, home));
  if (sellsFood(shop) && needsWine(t, home)) sellJar(t, shop, home, 'wine', PRESS_GOODS.wineMonths);
  if (sellsFood(shop) && needsBeer(t, home)) sellJar(t, shop, home, 'beer', BEER_MONTHS);
  if (sellsGoods(shop) && needsOil(t, home)) sellJar(t, shop, home, 'oil', PRESS_GOODS.oilMonths);
  if (sellsGoods(shop) && needsSauce(t, home)) sellJar(t, shop, home, 'sauce', PRESS_GOODS.oilMonths);
  if (!sellsGoods(shop)) return meal;
  const hasPlates = sellPlates(t, shop, home);
  return sellCloth(t, shop, home) || hasPlates || meal;
}

function take(t: Town, shop: Bld, good: Good, units: number) {
  add(shop, good, -units);
  countUsed(t, good, units);
}

/** One unit for each floor and month, until the pantry is full. */
function sellFood(t: Town, shop: Bld, home: Bld): boolean {
  const { got, floors } = home;
  const monthsOf = (good: Good, have: number) =>
    Math.min(MONTHS - have, Math.floor(has(shop, good) / floors));
  if (takesBread(t, home)) {
    const months = monthsOf('bread', got.bread);
    if (months > 0) {
      take(t, shop, 'bread', months * floors);
      got.bread += months;
      got.food = Math.max(got.food, got.bread);
      return true;
    }
  }
  // Nobody starves beside a full basket of bread, but it does not make him a finer man.
  const good: Good = has(shop, 'grain') < floors && got.food <= 0 ? 'bread' : 'grain';
  const months = monthsOf(good, got.food);
  if (months <= 0) return false;
  take(t, shop, good, months * floors);
  got.food += months;
  return true;
}

/** Free play: food for the pantry. What homes with bread need for their other meal stays in the basket for them. */
function sellMeals(t: Town, shop: Bld, home: Bld): boolean {
  const wantsBread = takesBread(t, home);
  const other = OTHER_FOOD.reduce((sum, good) => sum + has(shop, good), 0);
  const spare = wantsBread || !other ? 0 : Math.max(0, other - hungryFloors(t, shop).bread);
  const isFine = livesFinely(t, home);
  const bought = shopping(shop, home, wantsBread, spare, isFine);
  for (const [good, units] of bought) {
    // The hawker sells the oldest first. A home buys for its next meal, and that comes after the first of the month: what it
    // takes counts as fresh there, or it would rot in the pantry before anybody sat down.
    if (good === 'vegetables') moveOld(shop, units);
    take(t, shop, good, units);
  }
  putAway(home, bought, wantsBread, isFine);
  return bought.length > 0;
}

function sellCloth(t: Town, shop: Bld, home: Bld): boolean {
  if (!needsCloth(t, home) || has(shop, 'cloth') < home.floors) return false;
  // The shop can fetch the next roll early. The family wears this one for all six months.
  const fine = livesFinely(t, home);
  if (fine && (home.cloth ?? 0) > CLOTH_MONTHS - HANDSOME_WANTS.clothMonths) return false;
  take(t, shop, 'cloth', home.floors);
  // Who wants new cloth gives the old piece away.
  home.cloth = fine ? CLOTH_MONTHS : (home.cloth ?? 0) + CLOTH_MONTHS;
  return true;
}

function sellPlates(t: Town, shop: Bld, home: Bld): boolean {
  const { got, floors } = home;
  // He comes once a month, so he fills up before the last month begins.
  if (!takesPlates(t, home) || got.goods >= POTTERY_MONTHS - 1 || has(shop, 'pottery') < floors) return false;
  take(t, shop, 'pottery', floors);
  got.goods += POTTERY_MONTHS;
  return true;
}
