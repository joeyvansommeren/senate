// The sentence at the top of each page of the ledger: what its numbers mean. Plain functions from numbers to words, so
// that a test can read them. The words are in src/data/text/ui.ts.

import { FOOD_WARNING } from '../data/story';
import {
  COIN_NAMES,
  LOSSES,
  MONTH_NAMES,
  PEOPLE_PAGE,
  CONCLUSIONS as SAY,
  SERVICE_NAMES,
  TIPS,
  TROUBLES,
} from '../data/text';
import type { CoinKind } from '../sim/types';

/** From this many months of food down the player must know it. */
export const LITTLE_FOOD = FOOD_WARNING.first;

export const lower = (text: string) => text[0].toLowerCase() + text.slice(1);
export const upper = (text: string) => text[0].toUpperCase() + text.slice(1);

// ---------- names ----------
/** "Your house" and "The old conduit" are one place with a name of its own. */
const isOnly = (name: string) => /^(The|Your) /.test(name);
const pluralOf = (name: string) => {
  if (name.endsWith('s')) return name;
  return /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;
};
/** Kiln, 3 -> "3 kilns". Bakery, 1 -> "a bakery". */
export function countOf(name: string, n: number) {
  if (isOnly(name)) return lower(name);
  if (n !== 1) return `${n} ${lower(pluralOf(name))}`;
  return `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${lower(name)}`;
}
/** a, b and c */
export const listOf = (words: string[]) =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

// ---------- the same trouble in several places ----------
/** Kiln, 3, "Waits for clay" -> "3 kilns wait for clay". */
export function joinedTrouble(name: string, n: number, why: string) {
  const who = n === 1 ? name : countOf(name, n);
  const verb = /^(Waits|Needs) /.test(why);
  if (!verb) return `${who}: ${lower(why)}`;
  if (n === 1) return `${who} ${lower(why)}`;
  const each = why.startsWith('Needs ') ? ` ${TROUBLES.each}` : '';
  return `${who} ${lower(why).replace('s ', ' ')}${each}`;
}

// ---------- the note at the pointer ----------
/** More names than this are only "more". */
const MOST_NAMES = 3;
/** "17 homes lose food and the watch". Empty if nothing is lost. */
export function lossSays(homes: number, services: (keyof typeof SERVICE_NAMES)[], places: number) {
  const names = services.map((name) => SERVICE_NAMES[name]);
  const short = names.length > MOST_NAMES ? [...names.slice(0, MOST_NAMES), LOSSES.more] : names;
  return [homes > 0 && LOSSES.homes(homes, listOf(short)), places > 0 && LOSSES.places(places)]
    .filter(Boolean)
    .join('. ');
}

export interface PlaceFacts {
  good: string;
  units: number;
  /** What it takes from the land, for example oaks. */
  land?: string;
  /** The others who live from the same land. "loses": they give less then. */
  shares: { name: string; tiles: number; loses: boolean }[];
  /** The place that keeps the good. Without a route, give the reason. */
  store: { name: string; steps?: number; missing?: string };
}
/** "100 pork a year. Takes 5 oaks from the forester. Granary 12 steps". */
export function placeSays({ good, units, land, shares, store }: PlaceFacts) {
  const [most] = [...shares].sort((a, b) => Number(b.loses) - Number(a.loses) || b.tiles - a.tiles);
  const who = most && `the ${lower(most.name)}`;
  return [
    TIPS.yields(units, lower(good)),
    most &&
      land &&
      (most.loses && land !== 'fish' ? TIPS.takes(most.tiles, land, who) : TIPS.shares(land, who)),
    store.steps === undefined
      ? (store.missing ?? TIPS.noStore(lower(store.name)))
      : TIPS.storeNear(store.name, store.steps),
  ]
    .filter(Boolean)
    .join('. ');
}

// ---------- the pages ----------
/** What stands on the page "Town": one thing each. */
export interface TownFacts {
  people: number;
  /** How many things need the player. */
  things: number;
  isPoor: boolean;
  isHungry: boolean;
}
/** How much there is to do, and what comes first. */
export function townSays({ people, things, isPoor, isHungry }: TownFacts) {
  if (!things) return people ? SAY.calm : SAY.nobody;
  const first = things > 1 && (isHungry ? SAY.foodFirst : isPoor && SAY.moneyFirst);
  return [SAY.things(things), first].filter(Boolean).join(' ');
}

/** Places without hands: their names, and how many of each. */
export type Still = [name: string, count: number][];
export function peopleSay(facts: { people: number; short: number; free: number; still: Still }) {
  const { people, short, free, still } = facts;
  if (!people) return SAY.nobody;
  if (short) {
    const count = still.reduce((sum, [, n]) => sum + n, 0);
    const places = still.map(([name, n]) => countOf(name, n));
    if (!count) return SAY.hands(short);
    const stops = still.length > 2 ? SAY.waits(count) : SAY.still(upper(listOf(places)), count === 1);
    return `${SAY.hands(short)} ${stops}`;
  }
  return free ? SAY.free(free) : SAY.allWork;
}

/** The first month of the harvest, and the last. */
export interface FoodFacts {
  people: number;
  food: number;
  /** The month of now, 1 to 12. */
  month: number;
  /** There are fields, and they are cut from this month to that month. */
  harvest?: [first: number, last: number];
}
export function foodSays({ people, food, month, harvest }: FoodFacts) {
  if (!people) return SAY.noEaters;
  const ends =
    food < 1 ? SAY.noFood : food >= 12 ? SAY.stored(food) : SAY.untilMonth(food, monthAfter(month, food));
  if (!harvest || food >= 12) return ends;
  const [first, last] = harvest;
  if (month >= first && month <= last) return `${ends} ${SAY.harvestNow}`;
  const wait = (first - month + 12) % 12;
  return `${ends} ${food > wait ? SAY.afterHarvest : SAY.harvestIn(MONTH_NAMES[first - 1])}`;
}
const monthAfter = (month: number, months: number) => MONTH_NAMES[(month - 1 + months) % 12];

/** "missing" are the names of the goods that somebody waits for. */
export function goodsSay({ missing, sold, any }: { missing: string[]; sold: number; any: boolean }) {
  if (missing.length) return SAY.missing(upper(listOf(missing.map(lower))), missing.length === 1);
  if (sold >= 1) return SAY.sold(sold);
  return any ? SAY.notSold : SAY.noGoods;
}

// The headline and footer add the same visible rows, including one-off costs.
export function moneySays(record: [CoinKind, number][], now: number) {
  const says = now > 0 ? SAY.earns(now) : now < 0 ? SAY.loses(-now) : SAY.even;
  const [most] = record.filter(([, coins]) => coins < 0).sort((a, b) => a[1] - b[1]);
  return most ? `${says} ${SAY.mostTo(lower(COIN_NAMES[most[0]]))}` : says;
}

/** What most homes of one quality want: "9 want fountain water". Hunger goes first. */
export function homesWant(hungry: number, wants: [name: string, count: number][]) {
  if (hungry) return PEOPLE_PAGE.noFood(hungry);
  const [most] = [...wants].sort((a, b) => b[1] - a[1]);
  return most ? PEOPLE_PAGE.want(most[1], lower(most[0])) : '';
}

// ---------- goals ----------
export interface Dated {
  main: boolean;
  now: number;
  of: number;
  state: 'open' | 'done' | 'lost';
  /** Months until its date. */
  due?: number;
}
const A_YEAR = 12;
/** The goal that the folded list shows: the one with the nearest date, else the first big one that needs work. */
export function nearestGoal<G extends Dated>(goals: G[]): G | undefined {
  const open = goals.filter(({ state }) => state === 'open');
  const [dated] = open
    .filter(({ due = A_YEAR + 1, now, of }) => due <= A_YEAR && now < of)
    .sort((a, b) => a.due! - b.due! || Number(b.main) - Number(a.main));
  return dated ?? open.find(({ main, now, of }) => main && now < of) ?? open[0];
}
