// The four rates, and what families remember of a heavy one. Each kind of home has one number, its strain. The player never sees the
// number: he sees what it means, and from which month on.

import { COIN } from '../data/coin';
import { ELITE, ELITE_LEVELS } from '../data/elite';
import { BEST_QUALITY, PEOPLE_PER_FLOOR } from '../data/homes';
import { CLERKS, TAX_CLASSES, TAXES } from '../data/taxes';
import { TAX_NOTICES } from '../data/text/money';
import { isCoinShort } from './coin';
import { elitesOf, houseTax, liveLevel } from './elite';
import { taxGift } from './gods';
import { doorsOf, pathBetween } from './ground';
import { isHidden } from './hidden';
import { countPeople, missingNeeds } from './homes';
import { send } from './people';
import { paysLender } from './scenario';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, FreePlay, Need, Rate, TaxClass } from './types';

type Taxes = NonNullable<FreePlay['taxes']>;
export const newTaxes = (): Taxes => ({
  rate: { small: 'usual', good: 'usual', great: 'usual' },
  strain: { small: 0, good: 0, great: 0 },
});
/** Only a town that began with these rates has them. */
export const taxesOf = (t: Town): Taxes | undefined => (t.rules.taxes ? t.state.freePlay?.taxes : undefined);

/** Are the rates on the page? An episode can hide them, but never one that somebody pays today: families leave because of it. */
export const showsTaxes = (t: Town) => {
  const taxes = taxesOf(t);
  return !!taxes && (!isHidden(t, 'taxes') || Object.values(taxes.rate).some((rate) => rate !== 'usual'));
};
/** Which rate a home pays. The houses of rich families are the great ones: their usual tax stands in data/elite.ts. */
export const taxClassOf = ({ q, house }: Pick<Bld, 'q' | 'house'>): TaxClass =>
  house ? 'great' : q >= BEST_QUALITY ? 'good' : 'small';
/** Homes of this kind in which people live. */
export const homesOfClass = (t: Town, of: TaxClass) =>
  of === 'great'
    ? elitesOf(t).filter((b) => liveLevel(b) > 0)
    : t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.floors > 0 && taxClassOf(b) === of);
/** A great house has no floors that work, so its people count as those of so many floors. The clerk counts their tiles all the same. */
const floorsOf = (homes: Bld[]) =>
  homes.reduce(
    (sum, b) => sum + (b.house ? ELITE_LEVELS[liveLevel(b)].people / PEOPLE_PER_FLOOR : b.floors),
    0,
  );

// ---------- the books ----------
/** From so many people on somebody can keep books here. */
export const canHaveClerks = (t: Town) =>
  !!taxesOf(t) && (countPeople(t) >= CLERKS.people || t.listOf('clerks', ['clerks']).length > 0);
/** Floors whose books are kept now. */
export const floorsInBooks = (t: Town) =>
  t.listOf('clerks', ['clerks']).filter((b) => b.staffed && !b.site && !b.paused).length * CLERKS.floors;
/** Clerks' houses that these kinds of homes need for a heavy tax. */
export const clerksNeeded = (t: Town, classes: TaxClass[]) =>
  Math.max(
    1,
    Math.ceil(classes.reduce((sum, one) => sum + floorsOf(homesOfClass(t, one)), 0) / CLERKS.floors),
  );
const heavyOnes = ({ rate }: Taxes) => TAX_CLASSES.filter((one) => rate[one] === 'heavy');
/** Are there enough books for all that is heavy, and for this kind as well? */
export const hasBooks = (t: Town, more: TaxClass[] = []): boolean => {
  const taxes = taxesOf(t);
  if (!taxes) return false;
  const classes = [...new Set([...heavyOnes(taxes), ...more])];
  return floorsInBooks(t) / CLERKS.floors >= clerksNeeded(t, classes);
};

/** The parts of this tick. Every home asks, and the books are the same for all of them. */
const known = new WeakMap<Town, { key: string; parts: Record<TaxClass, Rate> }>();
/** The rate that is really asked: without books a heavy one is the usual one. */
export function ratesNow(t: Town): Record<TaxClass, Rate> | undefined {
  const taxes = taxesOf(t);
  if (!taxes) return undefined;
  if (!heavyOnes(taxes).length) return taxes.rate;
  const key = `${t.state.tick} ${t.revision}`;
  const last = known.get(t);
  if (last?.key === key) return last.parts;
  const isKept = hasBooks(t);
  const parts = Object.fromEntries(
    TAX_CLASSES.map((one) => [one, taxes.rate[one] === 'heavy' && !isKept ? 'usual' : taxes.rate[one]]),
  ) as Record<TaxClass, Rate>;
  known.set(t, { key, parts });
  return parts;
}
/** The part of the usual tax that this home pays. */
export function taxPart(t: Town, home: Bld): number {
  const rates = ratesNow(t);
  return rates ? TAXES.part[rates[taxClassOf(home)]] : 1;
}

// ---------- what they keep in mind ----------
const isCalm = (t: Town) => t.state.freePlay?.level === 'calm';
/** The strain after one more month at this rate. In twelfths, so that thirds and quarters stay exact. */
export function strainAfter(t: Town, strain: number, rate: Rate): number {
  const { forgets, month, least, most } = TAXES;
  const forgot = 1 / (t.state.freePlay?.level === 'stern' ? forgets.stern : forgets.usual);
  const next = rate === 'usual' && strain > 0 ? Math.max(0, strain - forgot) : strain + month[rate];
  return Math.min(most, Math.max(least, Math.round(next * 12) / 12));
}
const strainOf = (t: Town, home: Bld) => taxesOf(t)?.strain[taxClassOf(home)] ?? 0;
/** They count their coins, and add no floor. */
export const savesOnRooms = (t: Town, home: Bld) => strainOf(t, home) >= TAXES.noRooms;
/** They wait with everything that makes a home better. */
export const savesOnAll = (t: Town, home: Bld) => strainOf(t, home) >= TAXES.noBetter;

/** Months since the start in which a heavy tax from now on is felt. Undefined: never. A month is felt on its first day, when the tax
 * is paid. */
export interface HeavyDates {
  /** The first month without new rooms. */
  rooms: number;
  /** The first month in which families leave, or in which a great house shuts rooms. Nobody does on Calm. */
  leave?: number;
}
export function heavyDates(t: Town, of: TaxClass): HeavyDates {
  let strain = taxesOf(t)?.strain[of] ?? 0;
  let month = t.month();
  let rooms = strain >= TAXES.noRooms ? month : undefined;
  while (strain <= TAXES.leave) {
    strain = strainAfter(t, strain, 'heavy');
    month++;
    if (strain >= TAXES.noRooms) rooms ??= month;
  }
  // A great house waits for its third bad month, and this was the first.
  const leave = of === 'great' ? month + ELITE.down - 1 : month;
  return { rooms: rooms!, ...(!isCalm(t) && { leave }) };
}

/** The first of the month, after the taxes are in. */
export function stepTaxes(t: Town) {
  const taxes = taxesOf(t);
  const rates = ratesNow(t);
  if (!taxes || !rates) return;
  // The rate of this month, before anybody leaves and the books change.
  const asked = { ...rates };
  for (const one of TAX_CLASSES) {
    const homes = homesOfClass(t, one);
    const before = taxes.strain[one];
    // Nobody lives there, so nobody pays and nobody remembers more.
    const rate = homes.length ? asked[one] : 'usual';
    const now = strainAfter(t, before, rate);
    taxes.strain[one] = now;
    if (rate !== 'heavy') continue;
    const tells = (key: string, text: string) =>
      addNotice(t, t.state.freePlay!, 'important', `tax-${key}-${one}-${t.month()}`, text);
    if (before < TAXES.noRooms && now >= TAXES.noRooms) tells('rooms', TAX_NOTICES.rooms(one));
    if (isCalm(t)) continue;
    const isLast = now <= TAXES.leave && strainAfter(t, now, 'heavy') > TAXES.leave;
    if (isLast) tells('soon', TAX_NOTICES.soon(one));
    // The great houses count their own bad months: see tooHeavy().
    if (one === 'great' || now <= TAXES.leave) continue;
    if (before <= TAXES.leave) tells('leave', TAX_NOTICES.leave(one));
    floorsLeave(t, homes);
  }
}
/** Heavy for so long that a great house counts this as a bad month, like one without water at the door. */
export const tooHeavy = (t: Town, of: TaxClass) =>
  !isCalm(t) && (taxesOf(t)?.strain[of] ?? 0) > TAXES.leave && ratesNow(t)?.[of] === 'heavy';
/** One floor of fifty packs, from the fullest homes first. The house itself is never left empty. */
function floorsLeave(t: Town, homes: Bld[]) {
  const go = Math.ceil(floorsOf(homes) / TAXES.oneOf);
  const fullest = homes
    .filter(({ floors }) => floors > 1)
    .sort((a, b) => b.floors - a.floors || a.id - b.id)
    .slice(0, go);
  for (const home of fullest) {
    home.floors--;
    t.news.push({ what: 'down', id: home.id });
    const way = pathBetween(t, doorsOf(t, home), [t.map.gate]);
    if (way) send(t, 'mover', home.id, way, { leaves: true });
  }
  if (fullest.length) t.rebuild();
}
/** The tax asks for no more than the usual one. */
export const isHeavyNow = (t: Town) => {
  const rates = ratesNow(t);
  return !!rates && TAX_CLASSES.some((one) => rates[one] === 'heavy' && homesOfClass(t, one).length > 0);
};
export const isTaxNoticeTrue = (t: Town, key: string) =>
  taxesOf(t)?.rate[key.split('-')[2] as TaxClass] === 'heavy';

// ---------- the player ----------
/** Another rate. It counts from the next first of the month. False if somebody has to keep books first. */
export function setRate(t: Town, of: TaxClass, rate: Rate): boolean {
  const taxes = taxesOf(t);
  if (!taxes || taxes.rate[of] === rate) return false;
  if (rate === 'heavy' && !hasBooks(t, [of])) return false;
  const old = taxes.rate[of];
  const month = t.month();
  taxes.rate[of] = rate;
  t.revision++;
  // What was paid is paid, so only the same month gives the old rate back.
  t.remember(
    () => {
      taxes.rate[of] = old;
      t.revision++;
      return true;
    },
    () => t.month() !== month || taxes.rate[of] !== rate,
  );
  return true;
}

// ---------- for the page ----------
/** Coins a year of these homes at the usual rate. Those in the street of a lender pay him. */
export const usualTax = (t: Town, homes: Bld[]) =>
  homes.reduce((sum, b) => {
    if (paysLender(t, b)) return sum;
    return sum + (b.house ? 12 * houseTax(b) : b.site ? 0 : b.floors * t.rules.taxPerFloor[b.q]);
  }, 0) *
  (isCoinShort(t) ? COIN.taxes : 1) *
  taxGift(t);
export interface PossibleTax {
  homes: number;
  /** Coins more in a year if each of them were one step better. */
  coins: number;
  /** What most of them lack, and who lacks it. */
  need: Need;
  lack: number[];
}
/** What the small homes could pay if they had what they miss. Undefined if there is nothing to win. */
export function possibleTax(t: Town): PossibleTax | undefined {
  const lacks = new Map<Need, number[]>();
  const rates = ratesNow(t);
  const taxAt = (home: Bld) => usualTax(t, [home]) * TAXES.part[rates?.[taxClassOf(home)] ?? 'usual'];
  let coins = 0;
  let homes = 0;
  for (const home of homesOfClass(t, 'small')) {
    const [need] = missingNeeds(t, home, home.q + 1);
    if (!need) continue;
    homes++;
    // A Decent home that becomes better pays by the rate of the better ones.
    coins += taxAt({ ...home, q: home.q + 1 }) - taxAt(home);
    lacks.set(need, [...(lacks.get(need) ?? []), home.id]);
  }
  if (coins < 1) return undefined;
  const [most] = [...lacks].sort((a, b) => b[1].length - a[1].length);
  return most && { homes, coins, need: most[0], lack: most[1] };
}
/** People in the homes of this kind. */
export const peopleOfClass = (t: Town, of: TaxClass) => floorsOf(homesOfClass(t, of)) * PEOPLE_PER_FLOOR;
