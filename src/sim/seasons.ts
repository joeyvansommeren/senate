// Beans, pigs and sheep: they need work for many months and give their goods in a few. What the year gives is the full
// yield, times the part of the months in which it had its workers and its land. So one meadow feeds one herd at a time.

import { WATER } from '../data/irrigation';
import { HERDS, RHYTHMS, type Rhythm, YIELDS } from '../data/land';
import { KNOT } from '../data/scenarios/knot';
import { isShoreKind } from '../data/shore';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { add, countMade } from './goods';
import { atTrough } from './irrigation';
import { isShoreTime, shorePart, tookFromShore } from './shore';
import { roomFor } from './stores';
import type { Town } from './town';
import type { Bld, Season } from './types';

type Seasonal = keyof typeof RHYTHMS;
export type HerdKind = keyof typeof HERDS;
export const isSeasonal = <T extends { kind: Bld['kind'] }>(b: T): b is T & { kind: Seasonal } =>
  b.kind in RHYTHMS;
export const isHerd = (b: { kind: Bld['kind'] }): b is Bld & { kind: HerdKind } => b.kind in HERDS;

/** Months from one month of the year to the next time that it is another one. */
export const monthsFrom = (from: number, to: number) => (to - from + 12) % 12;
/** Many small parts do not add up to exactly the whole in a computer. */
const NEARLY = 1e-6;

/** The part of the year that goes on now. */
export function rhythmNow(t: Town, kind: Seasonal): Rhythm {
  const { month } = today(t);
  return RHYTHMS[kind].reduce((a, b) => (monthsFrom(b.from, month) < monthsFrom(a.from, month) ? b : a));
}

/** This season of a building. A new one begins with empty hands. */
export function seasonOf(t: Town, b: Bld, from: number): Season {
  const since = t.month() - monthsFrom(from, today(t).month);
  if (b.season?.since === since) return b.season;
  // A new building, or one that comes back after an undo, joins a season that others began.
  const isLate = since !== t.month() || t.state.tick % MONTH > SCHEDULE.fieldAt;
  b.season = { since, worked: 0, given: 0, ...(isLate && { late: true }) };
  return b.season;
}

/** The part of the present season that is still ahead for a building that begins now. */
export function partLeft(t: Town, kind: Seasonal, siteTicks: number) {
  const { from, gives } = rhythmNow(t, kind);
  const { month, part } = today(t);
  const months = monthsFrom(from, gives[gives.length - 1][0]) + 1;
  return Math.max(0, 1 - (monthsFrom(from, month) + part + siteTicks / MONTH) / months);
}

export const landPart = (kind: Seasonal, tiles: number, trough = false) =>
  !(kind in HERDS) ? 1 : Math.min(1, tiles / (trough ? WATER.meadow : HERDS[kind as HerdKind].tiles));
/** The part of this season until now in which the workers were there, with all the land that it needs. */
export function workedPart(t: Town, b: Bld, passed = t.month() - (b.season?.since ?? 0) + today(t).part) {
  const worked = b.season?.worked ?? 0;
  return passed <= 0 || worked >= passed - 0.001 ? 1 : worked / passed;
}

/** Called some times a month. "part" is the part of the month since the last time, and "share" how much of it was worked. */
export function stepSeason(t: Town, b: Bld & { kind: Seasonal }, part: number, share: number) {
  const { month } = today(t);
  const rhythm = rhythmNow(t, b.kind);
  const season = seasonOf(t, b, rhythm.from);
  if (!share) return;
  // After its months a place at the water gives nothing more, whatever it missed.
  const shore = !isShoreKind(b.kind) ? 1 : isShoreTime(t, b.kind) ? shorePart(t, b) : 0;
  if (!shore) return;
  season.worked += part * share * shore * landPart(b.kind, b.land?.length ?? 0, atTrough(t, b));
  const passedNow = ((t.state.tick % (2 * SCHEDULE.halfMonth)) - SCHEDULE.fieldAt) / SCHEDULE.fieldEvery + 1;
  const partOfMonth = passedNow * part;
  let ripe = 0;
  for (const [inMonth, units] of rhythm.gives) {
    if (inMonth === month) ripe += units * partOfMonth;
    else if (monthsFrom(rhythm.from, inMonth) < monthsFrom(rhythm.from, month)) ripe += units;
  }
  if (!ripe) return;
  const passed = monthsFrom(rhythm.from, month) + partOfMonth;
  const due = ripe * workedPart(t, b, passed);
  // What finds no room stays in the wood, on the sheep or on the plant, until the season is over.
  const { good } = YIELDS[b.kind]!;
  const units = Math.min(Math.floor(due + NEARLY) - season.given, roomFor(t, b, good));
  if (units <= 0) return;
  // A fleece can settle a bag even after its fold is gone.
  if (!season.given && good === 'wool' && t.state.freePlay?.scenario?.id === KNOT.id) t.settle(b);
  season.given += units;
  if (isShoreKind(b.kind)) tookFromShore(t, b, units);
  add(b, good, units);
  countMade(t, good, units);
}

/** Units in each of the next months, if the workers stay. The first month is the rest of this one. */
export function seasonAhead(t: Town, b: Bld & { kind: Seasonal }, months: number): number[] {
  const { month: first, part } = today(t);
  const now = t.month();
  const land =
    landPart(b.kind, b.land?.length ?? 0, atTrough(t, b)) * (isShoreKind(b.kind) ? shorePart(t, b) : 1);
  const given = b.season?.given ?? 0;
  let coming = 0;
  return Array.from({ length: months }, (_, i) => {
    const month = ((first - 1 + i) % 12) + 1;
    const rhythm = RHYTHMS[b.kind].find(({ gives }) => gives.some(([one]) => one === month));
    if (!rhythm) return 0;
    const passed = monthsFrom(rhythm.from, month);
    const since = now + i - passed;
    if (since > now) return rhythm.gives.find(([one]) => one === month)![1] * land;
    // The season that goes on now: months without workers stay lost, and what it gave is gone.
    const season = b.season?.since === since ? b.season : undefined;
    const ripe = rhythm.gives.reduce(
      (sum, [one, units]) => sum + (monthsFrom(rhythm.from, one) <= passed ? units : 0),
      0,
    );
    const worked = Math.min(1, ((season?.worked ?? 0) + (i + 1 - part) * land) / (passed + 1));
    const units = Math.max(0, ripe * worked - (season ? given : 0) - coming);
    coming += units;
    return units;
  });
}

/** The months in which this building gives something, in their order in the year. */
export const harvestMonths = (kind: Seasonal) =>
  RHYTHMS[kind].flatMap(({ gives }) => gives.map(([month]) => month));
