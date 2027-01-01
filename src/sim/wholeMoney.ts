// The books of money in a save: the shelves of the partners. A wrong book is no reason to refuse a town. It is dropped, and the
// town goes on at the usual prices, as one from before these books.

import { BEDS } from '../data/bigTown';
import { OFFERING } from '../data/gods';
import { LOAD } from '../data/goods';
import { LENDS, LOANS } from '../data/lenders';
import { MODES } from '../data/modes';
import { LAKE_PORT, OWN_SCALES } from '../data/posts';
import { PRICES } from '../data/prices';
import { MIXES, SILVER } from '../data/silver';
import { RATES, TAX_CLASSES, TAXES } from '../data/taxes';
import { ORDERS } from '../data/townOrder';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { rulesOf } from './town';
import { forgetOrders, mostLoads } from './trade';
import type { FreePlay, Good, MapDef, Partner, State, Stock } from './types';

const isFields = (one: unknown): one is Record<string, unknown> =>
  typeof one === 'object' && one !== null && !Array.isArray(one);
const hasOnly = (one: object, keys: string[]) => Object.keys(one).every((key) => keys.includes(key));

/** Exactly the partners of this map, only goods that they trade, and never more than a full shelf and one visit. */
function isMarket(state: State, map: MapDef, market: FreePlay['market']): boolean {
  if (!isFields(market) || !hasOnly(market, ['sold', 'bought'])) return false;
  const partners = [...partnersOf(map)].sort().join();
  const rules = rulesOf(state);
  const isPage = (page: unknown, way: 'sell' | 'buy') =>
    isFields(page) &&
    Object.keys(page).sort().join() === partners &&
    Object.entries(page).every(
      ([partner, stock]) =>
        isFields(stock) &&
        (Object.entries(stock as Stock) as [Good, number][]).every(([good, units]) => {
          // A port on the lake doubles the need of one partner, and it may be gone by now.
          const times = rules.posts && partner === LAKE_PORT.partner ? LAKE_PORT.times : 1;
          const need = mostLoads({ rules }, partner as Partner, good, way) * times;
          const most =
            (need + ORDERS.thanks + BEDS.loads + OFFERING.sales.each + (rules.posts ? OWN_SCALES : 0)) *
            PRICES.takes *
            LENDS.needs *
            2 *
            LOAD;
          return need > 0 && Number.isFinite(units) && units > 0 && units <= most;
        }),
    );
  return isPage(market.sold, 'sell') && isPage(market.bought, 'buy');
}

const isWhole = (n: unknown, from: number, to: number) =>
  Number.isSafeInteger(n) && (n as number) >= from && (n as number) <= to;
/** A run needs the bronze of the town, and no copper is out there that no run could have made. */
function isSilver({ freePlay, tick }: State, book: FreePlay['silver']): boolean {
  if (!isFields(book) || !hasOnly(book, ['run', 'fresh', 'hidden', 'good'])) return false;
  const now = Math.floor(tick / MONTH);
  const { run, fresh, hidden, good } = book;
  if (!Array.isArray(fresh) || !isWhole(hidden, 0, 1e6)) return false;
  if (!fresh.every((one) => isFields(one) && isWhole(one.coins, 0, 1e6) && isWhole(one.month, 0, now)))
    return false;
  if (good !== undefined && !isWhole(good, 0, now + SILVER.nameMonths)) return false;
  if (run === undefined) return true;
  return (
    isFields(run) &&
    hasOnly(run, ['mix', 'worked']) &&
    MIXES.includes(run.mix) &&
    isWhole(run.worked, 0, SILVER.ticks - 1) &&
    freePlay?.coin?.state === 'struck'
  );
}
/** No loan above the most, however long nobody paid, and coins that we lent come back within their time. */
function areLoans({ tick }: State, map: MapDef, loans: FreePlay['loans']): boolean {
  if (!isFields(loans) || !hasOnly(loans, ['owe', 'again', 'lent'])) return false;
  const now = Math.floor(tick / MONTH);
  const { owe, again, lent } = loans;
  if (again !== undefined && !isWhole(again, 0, now + LOANS.again)) return false;
  if (
    owe !== undefined &&
    (!isFields(owe) ||
      !hasOnly(owe, ['left', 'part', 'months', 'missed', 'holds']) ||
      !isWhole(owe.left, 1, 1e6) ||
      !isWhole(owe.part, 1, LOANS.most) ||
      !isWhole(owe.months, 1, LOANS.parts) ||
      !isWhole(owe.missed, 0, LOANS.fails) ||
      (owe.holds === undefined ? owe.missed >= LOANS.fails : owe.holds !== true || owe.missed < LOANS.fails))
  )
    return false;
  return (
    lent === undefined ||
    (isFields(lent) &&
      hasOnly(lent, ['partner', 'coins', 'due', 'late']) &&
      partnersOf(map).includes(lent.partner) &&
      LENDS.sums.includes(lent.coins) &&
      isWhole(lent.due, now, now + LENDS.months) &&
      (lent.late === undefined || lent.late === true))
  );
}
const areTaxes = (taxes: FreePlay['taxes']): boolean =>
  isFields(taxes) &&
  hasOnly(taxes, ['rate', 'strain']) &&
  isFields(taxes.rate) &&
  isFields(taxes.strain) &&
  hasOnly(taxes.rate, TAX_CLASSES) &&
  hasOnly(taxes.strain, TAX_CLASSES) &&
  TAX_CLASSES.every((one) => {
    const { rate, strain } = taxes;
    return (
      RATES.includes(rate[one]) &&
      Number.isFinite(strain[one]) &&
      strain[one] >= TAXES.least &&
      strain[one] <= TAXES.most
    );
  });

const WISHES: unknown[] = ['usual', 'best'];
/** Each book, and the question if it can be true. A town that plays a scenario has none. */
const BOOKS: Partial<Record<keyof FreePlay, (state: State, map: MapDef) => boolean>> = {
  silver: (state) => MODES.freePlay.silver && isSilver(state, state.freePlay!.silver),
  loans: (state, map) => MODES.freePlay.lenders && areLoans(state, map, state.freePlay!.loans),
  taxes: (state) => MODES.freePlay.taxes && areTaxes(state.freePlay!.taxes),
  market: (state, map) => MODES.freePlay.prices && isMarket(state, map, state.freePlay!.market),
};

export function settleMoney(state: State, map: MapDef) {
  const book = state?.freePlay;
  if (!isFields(book)) return;
  // An order in words that nobody here knows takes any price.
  for (const orders of Object.values(book.trade?.orders ?? {}))
    for (const order of Object.values(orders ?? {}))
      if (isFields(order) && 'when' in order && (!book.market || !WISHES.includes(order.when)))
        delete order.when;
  for (const [key, isRight] of Object.entries(BOOKS) as [keyof FreePlay, (s: State, m: MapDef) => boolean][])
    if (book[key] !== undefined && (state.mode !== 'freePlay' || book.scenario || !isRight(state, map)))
      delete (book as unknown as Record<string, unknown>)[key];
  // Without its book silver is no good here, and nobody can carry out an order for it.
  if (!book.silver && state.mode === 'freePlay') forgetOrders(state, rulesOf(state).goods);
}
export const wholeMoney = (state: State, map: MapDef): boolean =>
  (Object.entries(BOOKS) as [keyof FreePlay, (s: State, m: MapDef) => boolean][]).every(
    ([key, isRight]) =>
      state.freePlay?.[key] === undefined || (!state.freePlay.scenario && isRight(state, map)),
  );
