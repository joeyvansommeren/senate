// Does the food last? A short look ahead with the numbers that a player can see: what is in the stores, what the
// fields bring in July, and what the merchant sells. The forecast in the ledger is exact but slow; this is quick.
import { FARM, LOAD, ROOM } from '../data/goods';
import { today } from './calendar';
import { handsBringUsually } from './farms';
import { foodMonths } from './goods';
import { countFloors } from './homes';
import { foodOfLand, monthsAhead } from './outlook';
import { grainOnCart, merchantOf } from './story/merchant';
import type { Town } from './town';
import type { Bld } from './types';

/** Two years: then a town that eats more than its fields give is found out, also just after a harvest. */
export const LOOK_AHEAD = 24;
const YEAR = 12;
const [MARCH] = FARM.grows;
const [, JULY] = FARM.cutIn;

/** Units from this field in a year in which nothing goes wrong. */
function fullHarvest(t: Town, farm: Bld) {
  const byHands = t.state.policy.harvest === 'help' ? (1 - FARM.alone) * handsBringUsually(t, farm) : 0;
  return FARM.harvest * Math.min(1, FARM.alone + byHands);
}

/** What still comes from this field in the present year. A farm that came late has a small field. */
function restOfHarvest(t: Town, farm: Bld) {
  const { month, part } = today(t);
  const { grown, cut } = farm.crop!;
  const monthsToGrow = Math.max(0, FARM.grows[1] + 1 - Math.max(MARCH, month + part));
  const field = month < MARCH ? 1 : Math.min(1, grown + monthsToGrow / FARM.staffedMonths);
  return fullHarvest(t, farm) * field * (1 - cut);
}

/** Units of grain that all granaries and the family house can keep. */
export const grainRoom = (t: Town) =>
  t.state.blds.reduce(
    (sum, b) => sum + (b.kind === 'granary' || b.kind === 'family' ? ROOM[b.kind]!.grain! : 0),
    0,
  );

/** Units that the merchant brings when so much is left. A usual cart, unless the walk asks for the real one. */
type Cart = (left: number) => number;

/** Goes month by month through the next two years. "look" sees the units that are left on the first of each month,
 * and stops the walk when it returns true. */
function walk(
  t: Town,
  floors: number,
  buyBelow: number,
  look: (left: number, i: number, month: number) => boolean,
  cart: Cart = () => merchantOf(t).grainLoads * LOAD,
) {
  const farms = t.state.blds.filter((b) => b.kind === 'farm' && !b.paused);
  const sum = (units: (farm: Bld) => number) => farms.reduce((all, farm) => all + units(farm), 0);
  const later = sum((farm) => fullHarvest(t, farm));
  const first = today(t).month;
  const room = grainRoom(t);
  let left = foodMonths(t) * countFloors(t);
  for (let i = 0; i <= LOOK_AHEAD; i++) {
    const month = ((first - 1 + i) % YEAR) + 1;
    if (look(left, i, month)) return;
    if (left < buyBelow * floors) left += cart(left);
    // What finds no place in a store is no food.
    if (month === JULY)
      left = Math.min(
        Math.max(left, room),
        left + (i < YEAR && first <= JULY ? sum((farm) => restOfHarvest(t, farm)) : later),
      );
    left -= floors;
  }
}

/** Months until so many floors have nothing left to eat, at most LOOK_AHEAD. */
export function monthsFed(t: Town, floors: number, buyBelow = t.state.policy.buyBelow): number {
  if (t.isTest || !floors) return LOOK_AHEAD;
  if (t.state.freePlay) return monthsAhead(t, floors, LOOK_AHEAD);
  let fed = LOOK_AHEAD;
  walk(t, floors, buyBelow, (left, i) => {
    if (left < 0) fed = i - 1;
    return left < 0;
  });
  return fed;
}

/** Months of food that the town will have on the next first of this month, with the people of today. */
export function foodOn(t: Town, day: number): number {
  const floors = countFloors(t);
  let food = LOOK_AHEAD;
  if (floors)
    walk(t, floors, t.state.policy.buyBelow, (left, i, month) => {
      if (!i || month !== day) return false;
      food = Math.max(0, left) / floors;
      return true;
    });
  return food;
}

export const foodLasts = (t: Town, floors: number) =>
  monthsFed(t, floors) >= LOOK_AHEAD || (!t.state.freePlay && merchantFeeds(t, floors));

/** Can so many floors live from what the merchant really brings, larger carts for a hungry town included? Only if the
 * coins of today pay for a year of it. */
function merchantFeeds(t: Town, floors: number) {
  const room = grainRoom(t);
  let bought = 0;
  let isFed = true;
  walk(
    t,
    floors,
    t.state.policy.buyBelow,
    (left) => {
      isFed = left >= 0;
      return !isFed;
    },
    (left) => {
      const units = Math.min(grainOnCart(t, left / floors), Math.max(0, room - left));
      bought += units;
      return units;
    },
  );
  const aYear = (bought * YEAR) / LOOK_AHEAD;
  return isFed && (aYear / LOAD) * merchantOf(t).grainPrice <= t.state.money;
}

/** Mice, damp and a slow harvest take the rest. */
const KEPT = 0.9;
/** Floors that the fields feed, year after year. In free play also beans, pigs and boats. */
export const floorsOfFields = (t: Town) => (t.state.freePlay ? foodOfLand(t) / YEAR : floorsOfFarms(t));
const floorsOfFarms = (t: Town) =>
  (t.state.blds.reduce((sum, b) => sum + (b.kind === 'farm' && !b.paused ? fullHarvest(t, b) : 0), 0) *
    KEPT) /
  YEAR;
