// Goods that leave the town for good. A goal of an episode asks for them, the player sets them aside load by load, and on the last day
// the boat takes them. From that moment they are in no store: nobody eats, sells or spoils them. The books count them as used when
// they are set aside, and take that back when he puts them back, so nothing is ever made of nothing.
import { ALL_GOODS, LOAD } from '../data/goods';
import { ASIDE_FOOD, ASIDE_ROOM } from '../data/sagas/form';
import type { ScenarioGoal } from '../data/scenarios/form';
import { SAGA_WORDS } from '../data/text/sagas';
import { noteBought } from './counts';
import { mealsOfHouses } from './elite';
import { countMade, countUsed, foodUnits } from './goods';
import { countFloors } from './homes';
import { FOODS } from './meals';
import { giveBack, openPlaces, payGoods, roomPlan } from './places';
import { countAgain, goalsToday, isSettled, scenarioGoals } from './scenario';
import { availableAt } from './stores';
import type { Town } from './town';
import { foodLeaving } from './trade';
import type { Good, ScenarioBook, Stock } from './types';

// ---------- loads that a letter brings or takes ----------
const sourcesOf = (t: Town, good: Good) =>
  openPlaces(t, [t.map.gate], good).map((store) => ({ store, units: availableAt(t, store, good) }));
/** Units in stores with a way to the gate that nobody has promised. */
export const unitsToGive = (t: Town, good: Good) =>
  sourcesOf(t, good).reduce((sum, { units }) => sum + Math.max(0, units), 0);
export function takeGoods(t: Town, good: Good, loads: number) {
  payGoods(t, good, Math.min(loads * LOAD, unitsToGive(t, good)), sourcesOf(t, good));
}
/** They came from somebody else, so no goal counts them as made here. What finds no room waits at the gate: goods never vanish. */
export function bringGoods(t: Town, good: Good, loads: number) {
  bringIn(t, good, loads * LOAD);
}
function bringIn(t: Town, good: Good, units: number) {
  const left = giveBack(t, good, units);
  countMade(t, good, units - left);
  noteBought(t, good, units - left);
  if (left) waitAtGate(t, { [good]: left });
}
export function waitAtGate(t: Town, goods: Stock) {
  const book = t.state.freePlay!;
  for (const [good, units] of Object.entries(goods) as [Good, number][])
    if (units > 0) book.atGate = { ...book.atGate, [good]: (book.atGate?.[good] ?? 0) + units };
}
/** As often as the sign writer looks: is there room now? */
export function fetchFromGate(t: Town) {
  const book = t.state.freePlay!;
  const waiting = book.atGate;
  if (!waiting) return;
  delete book.atGate;
  for (const [good, units] of Object.entries(waiting) as [Good, number][]) bringIn(t, good, units);
}
/** Whole loads for which there is room. */
export const roomInStores = (t: Town, good: Good) =>
  Math.max(0, Math.floor(roomPlan(t, (b) => !b.site).room(good) / LOAD));
/** Is there room for all of these at once? */
export function hasRoomForAll(t: Town, loads: Partial<Record<Good, number>>): boolean {
  const plan = roomPlan(t, (b) => !b.site);
  return (Object.entries(loads) as [Good, number][]).every(
    ([good, n]) => n <= 0 || !plan.take(good, n * LOAD),
  );
}

// ---------- setting aside ----------
/** Loads of one good, of any food, or of all. */
export const asideNow = ({ aside = {} }: ScenarioBook, what: Good | 'food' | 'all') =>
  Math.floor(
    (Object.entries(aside) as [Good, number][]).reduce(
      (sum, [good, units]) =>
        sum + (what === 'all' || good === what || (what === 'food' && FOODS.includes(good)) ? units : 0),
      0,
    ) / LOAD,
  );
const asksFor = ({ measure, parts }: ScenarioGoal) =>
  (parts ?? [{ measure }]).flatMap((part) =>
    part.measure.startsWith('aside:') ? [part.measure.slice(6)] : [],
  );
/** The goal of this day that asks for goods. */
const asideGoal = (t: Town) => goalsToday(t).find((goal) => asksFor(goal).length > 0 && !isSettled(t, goal));
/** The last day of that goal, if it is not the day of the count. */
export const asideDay = (t: Town) => scenarioGoals(t).find(({ id }) => id === asideGoal(t)?.id)?.day ?? '';
/** What they ask for, and how much of it is on board: six food, two pottery, one wood. */
export function asideParts(t: Town): { what: string; now: number; of: number }[] {
  const goal = asideGoal(t);
  const book = t.state.freePlay?.saga?.book;
  if (!goal || !book) return [];
  return (goal.parts ?? [goal]).map(({ measure, of }) => {
    const what = measure.slice('aside:'.length) as Good | 'food' | 'all';
    return { what, now: Math.min(of, asideNow(book, what)), of };
  });
}
/** What the player can put into the boat now: a row for each good. Empty if nobody leaves. */
export function asideRows(t: Town): { good: Good; aside: number; free: number }[] {
  const goal = asideGoal(t);
  const aside = t.state.freePlay?.saga?.book.aside ?? {};
  if (!goal) return [];
  const wanted = asksFor(goal);
  return t.rules.goods
    .filter(
      (good) =>
        wanted.includes(good) || (wanted.includes('food') && FOODS.includes(good)) || wanted.includes('all'),
    )
    .map((good) => ({
      good,
      aside: Math.floor((aside[good] ?? 0) / LOAD),
      free: Math.floor(unitsToGive(t, good) / LOAD),
    }));
}
/** Why this load cannot be set aside now. Empty if it can. */
export function whyNotAside(t: Town, good: Good): string {
  const book = t.state.freePlay?.saga?.book;
  const rows = asideRows(t);
  if (book?.state !== 'open' || !rows.length) return SAGA_WORDS.nobody;
  const row = rows.find((one) => one.good === good);
  if (!row) return SAGA_WORDS.notAsked(good);
  if (asideNow(book, 'all') >= ASIDE_ROOM) return SAGA_WORDS.full;
  if (!row.free) return SAGA_WORDS.none(good);
  const month = countFloors(t) + mealsOfHouses(t);
  // What a trader has on his cart is eaten somewhere else.
  const ours = foodUnits(t) - foodLeaving(t);
  if (FOODS.includes(good) && ours - LOAD < ASIDE_FOOD * month) return SAGA_WORDS.food;
  return '';
}
/** Sets one load aside. Gives the reason if that is not possible. */
export function setAside(t: Town, good: Good): string {
  const why = whyNotAside(t, good);
  if (why) return why;
  const { book } = t.state.freePlay!.saga!;
  payGoods(t, good, LOAD, sourcesOf(t, good));
  book.aside = { ...book.aside, [good]: (book.aside?.[good] ?? 0) + LOAD };
  t.revision++;
  countAgain(t);
  return '';
}
/** Why this load cannot come back now. Empty if it can. */
export function whyNotBack(t: Town, good: Good): string {
  const book = t.state.freePlay?.saga?.book;
  if (book?.state !== 'open' || !asideGoal(t) || (book.aside?.[good] ?? 0) < LOAD) return SAGA_WORDS.nobody;
  return hasRoomForAll(t, { [good]: 1 }) ? '' : SAGA_WORDS.noRoom(good);
}
/** Puts one load back into a store. The goal counts again: see updateGoals(). */
export function takeBack(t: Town, good: Good): string {
  const why = whyNotBack(t, good);
  if (why) return why;
  const { book } = t.state.freePlay!.saga!;
  const units = book.aside![good]!;
  giveBack(t, good, LOAD);
  countUsed(t, good, -LOAD);
  book.aside![good] = units - LOAD;
  if (!book.aside![good]) delete book.aside![good];
  t.revision++;
  countAgain(t);
  return '';
}
/** On the last day, also half full. */
export function boatLeaves(t: Town) {
  const saga = t.state.freePlay?.saga;
  if (!saga?.book.aside) return;
  saga.left = Object.fromEntries(
    ALL_GOODS.flatMap((good) => (saga.book.aside![good] ? [[good, saga.book.aside![good]]] : [])),
  );
  delete saga.book.aside;
}
