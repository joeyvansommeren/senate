// Are the shipyard, the ships and the new goods of a saved town whole? A book that this version cannot read is dropped, and the town
// stays: no town is shut because of a boat.

import { ALL_GOODS } from '../data/goods';
import { HULLS, type HullKind, isWarHull } from '../data/hulls';
import type { ModeRules } from '../data/modes';
import { DUES, GUESTS } from '../data/posts';
import { BRINE, isShoreKind, OYSTERS } from '../data/shore';
import { PARTNER_DEFS } from '../data/trade';
import { PRESS_GOODS } from '../data/vines';
import { WARES } from '../data/wares';
import { MONTH } from '../data/year';
import { stepsOf } from './slip';
import type { Bld, Good, GuestPartner, Partner, Ship, State } from './types';

const isObject = (now: unknown): now is Record<string, unknown> =>
  typeof now === 'object' && now !== null && !Array.isArray(now);
const isWhole = (now: unknown, from: number, to: number): now is number =>
  Number.isInteger(now) && (now as number) >= from && (now as number) <= to;
const isKind = (kind: unknown): kind is HullKind => typeof kind === 'string' && Object.hasOwn(HULLS, kind);
const isFlag = (now: unknown) => now === undefined || now === true;

/** Only a shipyard has a hull. Its work belongs to the step that runs. */
export function wholeSlip({ kind, hull, work }: Bld): boolean {
  if (kind !== 'slip') return hull === undefined;
  if (!work || work.answer !== undefined || work.double || work.second || work.crew) return false;
  if (hull === undefined) return !work.done && !work.running && !Object.keys(work.got).length;
  if (!isObject(hull) || !isKind(hull.kind) || !isFlag(hull.sail)) return false;
  if (hull.home !== undefined && !Number.isInteger(hull.home)) return false;
  if (hull.mends !== undefined && !Number.isInteger(hull.mends)) return false;
  const steps = stepsOf({ hull });
  if (!isWhole(work.done, 0, steps.length - 1)) return false;
  const { goods, months } = steps[work.done];
  return (
    (!work.running || isWhole(work.ticksLeft, 1, Math.round(months * MONTH))) &&
    Object.entries(work.got).every(
      ([good, units]) => !work.running || isWhole(units, 0, goods[good as Good] ?? 0),
    )
  );
}

const isShip = (one: unknown, state: State): one is Ship =>
  isObject(one) &&
  isKind(one.kind) &&
  isWhole(one.id, 1, state.next - 1) &&
  isWhole(one.since, 0, Math.floor(state.tick / MONTH)) &&
  Number.isInteger(one.home) &&
  isFlag(one.october) &&
  isFlag(one.torn) &&
  isFlag(one.hit) &&
  isFlag(one.guard) &&
  isFlag(one.crewed) &&
  (isWarHull(one.kind) ? !one.october && !one.torn : !one.hit && !one.guard && !one.crewed);

/** What makes no sense goes. Nothing in it is trusted yet. */
export function dropStrangeShips(state: State): State {
  const free = state?.freePlay;
  if (!isObject(free)) return state;
  if (free.wares !== undefined) {
    const list = free.scenario || !Array.isArray(free.wares) ? [] : free.wares;
    const known = WARES.filter((ware) => list.includes(ware));
    if (known.length) free.wares = known;
    else delete free.wares;
  }
  if (free.ships !== undefined) {
    const list = free.scenario || !Array.isArray(free.ships) ? [] : free.ships;
    const ids = new Set<number>();
    const ships = list.filter((one) => isShip(one, state) && !ids.has(one.id) && ids.add(one.id));
    if (ships.length) free.ships = ships;
    else delete free.ships;
  }
  dropStrangePosts(state);
  const { shore, pedlar } = free;
  if (shore !== undefined) {
    const isBook = !free.scenario && isObject(shore) && isObject(shore.stock) && isFlag(shore.old);
    if (!isBook) delete free.shore;
    else
      for (const [tile, units] of Object.entries(shore.stock))
        if (!isWhole(Number(tile), 0, state.roads.length - 1) || !(Number.isFinite(units) && units >= 0))
          delete shore.stock[Number(tile)];
  }
  const isPedlar =
    isObject(pedlar) &&
    !!free.shore &&
    ALL_GOODS.includes(pedlar.good) &&
    isWhole(pedlar.month, 0, Math.floor(state.tick / MONTH)) &&
    isWhole(pedlar.units, 1, 1000) &&
    isWhole(pedlar.coins, 1, 100000) &&
    isFlag(pedlar.taken) &&
    (pedlar.told === undefined ||
      (Array.isArray(pedlar.told) &&
        new Set(pedlar.told).size === pedlar.told.length &&
        pedlar.told.every((good) => ALL_GOODS.includes(good))));
  if (pedlar !== undefined && !isPedlar) delete free.pedlar;
  // A trader whose ship is gone goes on as the barge of the partner.
  for (const { trip } of Array.isArray(state.walkers) ? state.walkers : [])
    if (trip?.own !== undefined && !free.ships?.some(({ id }) => id === trip.own)) delete trip.own;
  return state;
}

/** Who came to an inn or a port, and his pages in the book of trade, belong together. A page without its partner goes, and so does a
 * trader who is on the road for him. */
function dropStrangePosts(state: State) {
  const free = state.freePlay!;
  const guests = GUESTS[state.map] ?? [];
  if (free.posts !== undefined) {
    const list =
      !free.scenario && isObject(free.posts) && Array.isArray(free.posts.partners) ? free.posts : null;
    const partners = [...new Set(list?.partners ?? [])].filter((one) =>
      guests.some(({ partner }) => partner === one),
    );
    const dues = list?.dues;
    if (!list || (!partners.length && !dues)) delete free.posts;
    else free.posts = { partners, ...(dues !== undefined && DUES.includes(dues) && { dues }) };
  }
  const isPage = (key: string) =>
    !Object.hasOwn(PARTNER_DEFS, key) ||
    !PARTNER_DEFS[key as Partner].guest ||
    !!free.posts?.partners.includes(key as GuestPartner);
  const market = isObject(free.market) ? free.market : undefined;
  for (const book of [free.trade?.orders, free.trade?.done, market?.sold, market?.bought])
    for (const key of Object.keys(book ?? {})) if (!isPage(key)) delete book![key as Partner];
  for (const partner of free.posts?.partners ?? []) {
    if (!isObject(free.trade?.orders) || !isObject(free.trade?.done)) break;
    free.trade.orders[partner] ??= {};
    free.trade.done[partner] ??= { sold: {}, bought: {} };
    if (isObject(market?.sold)) market.sold[partner] ??= {};
    if (isObject(market?.bought)) market.bought[partner] ??= {};
  }
  if (Array.isArray(state.walkers))
    state.walkers = state.walkers.filter(({ trip }) => !trip || isPage(trip.partner));
}

/** The choice of a place at the water, the age of a bed, and the salt in the vats: each only where it belongs. */
export const wholeShoreWork = ({ kind, live, takes, grown, brine, sauce }: Bld, rules: ModeRules): boolean =>
  (!isShoreKind(kind) || rules.shore) &&
  (takes === undefined || (takes === 'all' && ['landing', 'weir', 'shorehut'].includes(kind))) &&
  (sauce === undefined || (kind === 'plot' && !!live && isWhole(sauce, 0, PRESS_GOODS.oilMonths + 1))) &&
  (grown === undefined || (kind === 'oysterbed' && isWhole(grown, 0, OYSTERS.months))) &&
  (brine === undefined || (kind === 'sauceyard' && isWhole(brine, 0, BRINE)));
