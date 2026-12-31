// The mixed loaf. When a bakery has no grain and barley lies in the granary, the baker asks once if he may take half barley. He
// stops by himself when there is grain enough again.
import { LOAD } from '../data/goods';
import { stockOf } from './goods';
import { townFloors } from './hawkers';
import { appetiteOf } from './meals';
import { withinReach } from './places';
import type { Town } from './town';
import type { Bld } from './types';

/** Months of grain for all bread: under the first the baker asks, and from the second on he bakes as before. */
const GRAIN = { short: 1, enough: 3 };
const BARLEY_AT_LEAST = 2 * LOAD;

export const isMixing = (t: Town) => t.state.freePlay?.loaf === 'mixed';
/** The baker waits for an answer. */
export const loafAsked = (t: Town) => t.state.freePlay?.loaf === 'asked';
export function answerLoaf(t: Town, yes: boolean): boolean {
  if (!loafAsked(t)) return false;
  t.state.freePlay!.loaf = yes ? 'mixed' : 'refused';
  t.revision++;
  return true;
}
/** Once a day is often enough: a shortage does not come in an hour. */
export function stepLoaf(t: Town) {
  const book = t.state.freePlay;
  if (!book?.barley) return;
  const { bread } = appetiteOf({ bread: townFloors(t).bread, grain: 0 });
  const months = stockOf(t, 'grain') / Math.max(1, bread);
  if (book.loaf) {
    if (months >= GRAIN.enough || !bread) delete book.loaf;
    return;
  }
  const bakery = t.listOf('bakeries', ['bakery']).some((b) => b.staffed && !b.site);
  if (bakery && bread && months < GRAIN.short && withinReach(t, [t.map.gate], 'barley') >= BARLEY_AT_LEAST)
    book.loaf = 'asked';
}
/** What goes into the next loaf: grain, and by turns barley when he mixes, or when some of it still lies in his shop. */
export function flourOf(t: Town, b: Bld): 'grain' | 'barley' {
  const isTurn = Math.floor(t.state.tick / 7) % 2 === 1;
  return isTurn && (b.stock.barley ?? 0) >= 1 && (b.stock.grain ?? 0) >= 1 ? 'barley' : 'grain';
}
