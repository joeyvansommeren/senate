import { MODES } from '../data/modes';
import { WORK_WORDS } from '../data/text/trust';
import { WINTER_SHIFT, WORK_YEAR } from '../data/trust';
import { MONTH } from '../data/year';
import type { State } from './types';

const between = (n: number, most: number) => Number.isFinite(n) && n >= 0 && n <= most;
const count = (n: number, most: number) => Number.isInteger(n) && between(n, most);

/** At the turn of a month the old bill still stands until the first tick of the new one. */
export function wholeTrust(state: State) {
  const { tick, freePlay } = state;
  const year = freePlay?.trust;
  if (year === undefined) return true;
  if (!year || !freePlay || !MODES.freePlay.trust || state.mode !== 'freePlay' || freePlay.scenario)
    return false;
  const { months, unpaid, last, shift, winter, hired, warning, left } = year;
  const paidThrough = Math.max(0, Math.floor((tick - 1) / MONTH));
  const march = paidThrough - (paidThrough % WORK_YEAR.months);
  const december = (march + WORK_YEAR.months - WINTER_SHIFT.months) * MONTH;
  const plot = (id: number) => {
    if (!count(id, state.next - 1) || !id) return false;
    // A house may have burned or been removed since the last payday. Its number cannot be reused.
    const b = state.blds.find((b) => b?.id === id);
    return !b || b.kind === 'plot';
  };
  return (
    count(months, paidThrough - march) &&
    between(unpaid, months) &&
    (last === undefined || (march > 0 && between(last, WORK_YEAR.months))) &&
    count(shift, Math.min(tick - paidThrough * MONTH, winter)) &&
    count(winter, Math.max(0, tick - december)) &&
    winter - shift <= Math.max(0, paidThrough * MONTH - december) &&
    (hired === undefined || (hired === true && tick >= december)) &&
    (warning === undefined ||
      (!!warning &&
        freePlay.level !== 'calm' &&
        warning.since === march &&
        (last ?? 0) >= WORK_YEAR.shortfall &&
        plot(warning.home))) &&
    (left === undefined ||
      (!!left &&
        freePlay.level !== 'calm' &&
        count(left.month, march) &&
        left.month >= 2 * WORK_YEAR.months &&
        left.month % WORK_YEAR.months === 0 &&
        plot(left.home)))
  );
}

/** Never give an old town a new work year, or refuse a town for a stray wage book or notice. */
export function dropStaleWork(state: State): State {
  const book = state?.freePlay;
  if (!book || typeof book !== 'object') return state;
  if (!wholeTrust(state)) delete book.trust;
  for (const list of ['queue', 'wall'] as const) {
    if (!Array.isArray(book[list])) continue;
    book[list] = book[list].filter((n) => {
      if (typeof n?.key !== 'string' || !n.key.startsWith('trust-')) return true;
      if (
        !book.trust ||
        !count(n.tick, state.tick) ||
        typeof n.text !== 'string' ||
        !n.text.trim() ||
        n.place === undefined ||
        !count(n.place, state.roads.length - 1)
      )
        return false;
      if (n.key === 'trust-stayed') return n.kind === 'news';
      // If the saved words did not warn the player, they cannot justify a departure.
      return (
        n.kind === 'important' &&
        (n.key === 'trust-left' || (n.text === WORK_WORDS.warn && /^trust-warn-\d+-\d+$/.test(n.key)))
      );
    });
  }
  return state;
}
