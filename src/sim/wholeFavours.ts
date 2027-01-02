// Are the favours of a saved town whole? Their names lead to words and rules, so an unknown one is never let in.

import { allOf } from '../data/allOf';
import { COLD_KILNS, DOORS, FAVOUR_IDS, favourAnswerUntil, TABLE } from '../data/favours';
import { MAX_FLOORS, PEOPLE_PER_FLOOR } from '../data/homes';
import { FREE_PLAY_START } from '../data/modes';
import { MOST_MONTHS_BACK } from '../data/war/rules';
import { MONTH } from '../data/year';
import type { Favour, FavourBook, FavourOutcome, State } from './types';

const OUTCOMES = allOf<FavourOutcome>({ done: true, missed: true, refused: true, gone: true });
const isObject = (now: unknown) => typeof now === 'object' && now !== null && !Array.isArray(now);
const isCount = (now: unknown, from = 0) => Number.isSafeInteger(now) && (now as number) >= from;

export const isFavourRecord = (one: FavourBook['past'][number]) =>
  isObject(one) && FAVOUR_IDS.includes(one.id) && isCount(one.month) && OUTCOMES.includes(one.outcome);

export function isOpenFavour(favour: Favour): boolean {
  if (!isObject(favour)) return false;
  const { id, state, asked, due, wants, got, more, lost, bld } = favour;
  if (state !== 'asked' && state !== 'taken') return false;
  if (!isCount(asked) || !isCount(due, asked + 1) || !isCount(wants)) return false;
  if (id === 'table')
    return (
      isCount(bld, 1) &&
      wants === TABLE.months &&
      (lost === undefined || (state === 'taken' && isCount(lost))) &&
      (more === undefined || (state === 'taken' && isCount(more, 1) && more <= MOST_MONTHS_BACK)) &&
      due === asked + TABLE.within + (more ?? 0) &&
      (got === undefined || (state === 'taken' && isCount(got) && got < wants))
    );
  if (bld !== undefined || got !== undefined || more !== undefined || lost !== undefined) return false;
  const month = (n: number) => ((n + FREE_PLAY_START.month - 1) % 12) + 1;
  if (id === 'kilns')
    return (
      wants === 0 && COLD_KILNS.asks.includes(month(asked)) && due - asked === COLD_KILNS.ends - month(asked)
    );
  if (id === 'doors')
    return (
      wants >= DOORS.least + DOORS.people &&
      wants % PEOPLE_PER_FLOOR === 0 &&
      month(due) === DOORS.month &&
      due - asked >= 6 &&
      due - asked < 18
    );
  // The retired promise asked for five to twelve months of food by the next December.
  return id === 'winter' && month(due) === 12 && due - asked <= 12 && wants >= 5 && wants <= 12;
}

/** Time may have passed in a version that did not count promises. Never award one retroactively. */
export function canResumeFavour(state: State, favour: Favour) {
  if (!isOpenFavour(favour)) return false;
  const now = Math.floor(state.tick / MONTH);
  if (favour.asked > now || now >= favour.due) return false;
  if (favour.state === 'asked' && now >= favourAnswerUntil(favour)) return false;
  if (favour.id === 'doors')
    return favour.wants <= state.roads.length * Math.max(...MAX_FLOORS) * PEOPLE_PER_FLOOR;
  if (favour.id !== 'table') return true;
  const shop = state.blds.find((b) => b.id === favour.bld);
  // A shop removed since the last look still gets its ordinary "gone" ending.
  return (
    favour.bld! < state.next && (!shop || shop.kind === 'food') && (favour.got ?? 0) <= now - favour.asked
  );
}

export const isFavourBook = (book: FavourBook) => isObject(book) && Array.isArray(book.past);

export const areFavours = (book: FavourBook): boolean =>
  isFavourBook(book) && book.past.every(isFavourRecord) && (book.now === undefined || isOpenFavour(book.now));
