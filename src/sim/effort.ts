// Free play pays workers for each tick, so they also give something for each tick: who is there for a moment, on the day
// that somebody looks, gives only the goods of a moment. Each producer counts the ticks with all its workers that have
// not given anything yet. The episodes pay once a month and look only now and then, as they always did.
import { MADE } from '../data/making';
import { MONTH } from '../data/year';
import { doorsOf, isJoined } from './ground';
import { showDay } from './shows';
import type { Town } from './town';
import type { Bld, Kind } from './types';

/** Workshops with goods that come in or go out. Fields, herds and boats have their seasons, and shops wait for people. */
export const WORKSHOPS: Kind[] = [
  'family',
  'kiln',
  'brewhouse',
  'brickyard',
  'ironworks',
  ...(Object.keys(MADE) as Kind[]),
];
/** Places that can work between cart trips. */
export const DAILY_WORK = new Set<Kind>([
  ...WORKSHOPS,
  'goldWasher',
  'quarry',
  'mint',
  'baths',
  'largeBaths',
]);
// Every street change (including a bridge closing) clears Town.doors. Even a workshop whose
// own doorstep stayed put then gets a new list, and must find its way to the gate again.
const cutOff = new WeakMap<number[], boolean>();
/** Free play: no street leads from this workshop to the gate, so it pays nobody and makes nothing. In the episodes a cut
 * street has never stopped the work, and it stays so. */
export function isCutOff(t: Town, b: Bld) {
  if (!t.state.freePlay || !WORKSHOPS.includes(b.kind)) return false;
  const doors = doorsOf(t, b);
  let lost = cutOff.get(doors);
  if (lost === undefined) {
    lost = !isJoined(t, [t.map.gate], doors);
    cutOff.set(doors, lost);
  }
  return lost;
}

const PRODUCERS: Kind[] = [
  ...(Object.keys(MADE) as Kind[]),
  ...([
    'farm',
    'farmhouse',
    'beans',
    'pigs',
    'sheep',
    'landing',
    'weir',
    'shorehut',
    'pans',
    'ironworks',
  ] as const),
  ...(['winePress', 'olivePress'] as const),
];
/** On the day of a show nobody goes to the fields. */
const FIELD_WORK: Kind[] = ['farm', 'farmhouse', 'beans'];
const countsEffort = (t: Town) => t.rules.wages === 'worked';

export function countEffort(t: Town) {
  if (!countsEffort(t)) return;
  const rest = t.rules.theatre && showDay(t);
  for (const b of t.listOf('producers', PRODUCERS)) {
    if (rest && FIELD_WORK.includes(b.kind)) continue;
    if (b.staffed && !b.site && !isCutOff(t, b)) b.effort = Math.min(MONTH, (b.effort ?? 0) + 1);
  }
}

/** The part of the last so many ticks in which the workers were there. The count begins again. */
export function shareWorked(t: Town, b: Bld, ticks: number): number {
  if (!countsEffort(t)) return b.staffed ? 1 : 0;
  const share = ticks ? Math.min(1, (b.effort ?? 0) / ticks) : 1;
  b.effort = 0;
  return share;
}

/** Whole units that a workshop makes in this tick, spread evenly over the month. In free play one unit stays ready until
 * unitIsMade() is called, so that it may wait for room. */
export function unitsNow(t: Town, b: Bld, tickOfMonth: number, perMonth: number): number {
  if (countsEffort(t)) {
    b.effort = Math.min(MONTH / perMonth, b.effort ?? 0);
    return b.effort * perMonth >= MONTH ? 1 : 0;
  }
  const until = (tick: number) => Math.floor((tick * perMonth) / MONTH);
  return until(tickOfMonth) - until(tickOfMonth - 1);
}
export function unitIsMade(t: Town, b: Bld) {
  if (countsEffort(t)) b.effort = 0;
}
