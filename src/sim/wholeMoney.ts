// The books of money in a save: the shelves of the partners. A wrong book is no reason to refuse a town. It is dropped, and the
// town goes on at the usual prices, as one from before these books.

import { BEDS } from '../data/bigTown';
import { OFFERING, POWER } from '../data/gods';
import { ALL_GOODS, LOAD } from '../data/goods';
import { GREAT_ARCH } from '../data/greatWorks';
import { CARRIAGE } from '../data/hulls';
import { LENDS, LOANS } from '../data/lenders';
import { MODES } from '../data/modes';
import { DUES_OF, LAKE_PORT, OWN_SCALES } from '../data/posts';
import { PRICES } from '../data/prices';
import { MIXES, SILVER } from '../data/silver';
import { RATES, TAX_CLASSES, TAXES } from '../data/taxes';
import { ORDERS } from '../data/townOrder';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { unitsOf } from './resale';
import { rulesOf } from './town';
import { forgetOrders, mostLoads, priceOf } from './trade';
import type { BoughtLoads, BoughtUnits, FreePlay, Good, MapDef, Partner, State, Stock } from './types';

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

/** More than all tolls and the carriage together never came in with a load. */
const MOST_WITH_A_LOAD = POWER.portunus + DUES_OF.heavy.coins + GREAT_ARCH.toll + CARRIAGE;
/** What the town bought. An older town has no such list. */
function isBought(book: unknown, tick: number): book is BoughtLoads | undefined {
  if (book === undefined) return true;
  const now = Math.floor(tick / MONTH);
  return (
    isFields(book) &&
    Object.entries(book).every(
      ([good, list]) =>
        ALL_GOODS.includes(good as Good) &&
        Array.isArray(list) &&
        list.every(
          (one, i) =>
            isFields(one) &&
            hasOnly(one, ['month', 'units', 'coins']) &&
            isWhole(one.month, i ? list[i - 1].month + 1 : 0, now) &&
            Number.isFinite(one.units) &&
            (one.units as number) > 0 &&
            Number.isFinite(one.coins) &&
            (one.coins as number) >= 0 &&
            (one.coins as number) <= ((one.units as number) / LOAD) * MOST_WITH_A_LOAD + 1e-6,
        ),
    )
  );
}

/** Goods that wait for the second cart of who sells them, since a month that has been. */
function areBehind(state: State, map: MapDef) {
  const behind: unknown = state.freePlay?.trade.behind;
  if (behind === undefined) return true;
  const rules = rulesOf(state);
  return (
    rules.secondCart &&
    isFields(behind) &&
    (Object.entries(behind) as [Partner, unknown][]).every(
      ([partner, goods]) =>
        partnersOf(map).includes(partner) &&
        isFields(goods) &&
        Object.entries(goods).every(
          ([good, month]) =>
            rules.goods.includes(good as Good) &&
            mostLoads({ rules }, partner, good as Good, 'buy') > 0 &&
            isWhole(month, 0, Math.floor(state.tick / MONTH)),
        ),
    )
  );
}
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
  // A wrong list of what it bought falls away too, and then it bought nothing.
  if (book.trade && !isBought(book.trade.bought, state.tick)) delete book.trade.bought;
  // And a list of goods that wait and cannot be: then nobody waited.
  if (book.trade && !areBehind(state, map)) delete book.trade.behind;
  for (const [key, isRight] of Object.entries(BOOKS) as [keyof FreePlay, (s: State, m: MapDef) => boolean][])
    if (book[key] !== undefined && (state.mode !== 'freePlay' || book.scenario || !isRight(state, map)))
      delete (book as unknown as Record<string, unknown>)[key];
  // Without its book silver is no good here, and nobody can carry out an order for it.
  if (!book.silver && state.mode === 'freePlay') forgetOrders(state, rulesOf(state).goods);
}
/** What a trader has in writing: no more bought goods than he carries, and only prices that somebody can name. */
function areTripsPaid(state: State): boolean {
  const rules = rulesOf(state);
  const most = (good: Good) =>
    Math.ceil(priceOf({ rules }, good, 'sell') * (1 + PRICES.highest) * (1 + POWER.mercury / 100));
  return state.walkers.every(({ trip }) => {
    if (!trip) return true;
    const { load, pays = {}, plain = {}, resold } = trip;
    return (
      isBought(resold, state.tick) &&
      (Object.entries(resold ?? {}) as [Good, BoughtUnits[]][]).every(
        ([good, lots]) => unitsOf(lots) <= (load[good] ?? 0) + 1e-6,
      ) &&
      (Object.entries(pays) as [Good, number][]).every(([good, coins]) => coins <= most(good)) &&
      (Object.entries(plain) as [Good, number][]).every(([good, coins]) => coins <= (pays[good] ?? -1))
    );
  });
}
export const wholeMoney = (state: State, map: MapDef): boolean =>
  isBought(state.freePlay?.trade.bought, state.tick) &&
  areBehind(state, map) &&
  areTripsPaid(state) &&
  (Object.entries(BOOKS) as [keyof FreePlay, (s: State, m: MapDef) => boolean][]).every(
    ([key, isRight]) =>
      state.freePlay?.[key] === undefined || (!state.freePlay.scenario && isRight(state, map)),
  );
