// Is the trade of a saved town whole? The totals of the year, the traders on the road and the orders belong together: each part
// alone may look good, and still open a way around the limits.

import { BEDS } from '../data/bigTown';
import { OFFERING } from '../data/gods';
import { ALL_GOODS, LOAD } from '../data/goods';
import { LENDS } from '../data/lenders';
import { FREE_PLAY_START, type ModeRules } from '../data/modes';
import { LAKE_PORT, OWN_SCALES, POST_EXPORTS } from '../data/posts';
import { PRICES } from '../data/prices';
import { scenarioOf } from '../data/scenarios';
import { ORDERS } from '../data/townOrder';
import { MOST_IN_ORDER, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { thanksIn } from './townOrder';
import { areOrdersWhole, countedFor, mostLoads } from './trade';
import type { FreePlay, Good, MapDef, Partner, State, TownStart, TradeRow, TradeTrip } from './types';

/** Units of this good that a trader carries or was promised, and that count for the limits of his year. The order of the
 * year stands outside them. */
export const unitsOfTrip = ({ stops, load, ordered }: TradeTrip, way: TradeRow['way'], good: Good) =>
  stops.reduce(
    (sum, stop) =>
      sum +
      (stop.good === good && !stop.forOrder && (stop.way === 'out') === (way === 'sell') ? stop.units : 0),
    way === 'sell' ? (load[good] ?? 0) - (ordered?.good === good ? ordered.units : 0) : 0,
  );

/** On the first tick of January the old year is still open. */
function isYearOpen(tick: number, year: number, start: TownStart) {
  const months = start.month - 1 + Math.floor(tick / MONTH);
  const now = start.year + Math.floor(months / 12);
  return year === now || (months % 12 === 0 && tick % MONTH === 0 && year === now - 1);
}

/** Orders as other towns still know them: only in a town that has news, and only what its partners really trade. */
function areKnownBefore({ news, trade: { before } }: FreePlay, map: MapDef, rules: ModeRules, now: number) {
  if (before === undefined) return true;
  const names = Array.isArray(before) ? before.map((one) => `${one?.partner} ${one?.good}`) : [];
  return (
    !!news &&
    names.length > 0 &&
    new Set(names).size === names.length &&
    before.every(
      ({ partner, good, kind, loads, month }) =>
        partnersOf(map).includes(partner) &&
        (kind === 'buy' || kind === 'sell') &&
        mostLoads({ rules }, partner, good, kind) > 0 &&
        Number.isInteger(loads) &&
        loads >= 0 &&
        loads <= MOST_IN_ORDER &&
        Number.isInteger(month) &&
        month >= 0 &&
        month <= now,
    )
  );
}

export function isTradeWhole({ freePlay, walkers, tick }: State, map: MapDef, rules: ModeRules): boolean {
  const partners = partnersOf(map);
  const { scenario } = freePlay!;
  const start = scenario ? scenarioOf(scenario.id).start : FREE_PLAY_START;
  const { orders, done, year, paid = 0 } = freePlay!.trade;
  const thanks = thanksIn(freePlay!.order, year);
  const trips = walkers.flatMap(({ trip, place }) => (trip ? [{ trip, place }] : []));
  // An offering to Mercury opens a load more, and may be over by now. The next one to any god comes only after the year in which
  // that load could leave, so the last one tells it.
  const isMercurys = rules.gods && freePlay!.gods?.last?.god === 'mercury';
  const fits = (partner: Partner, good: Good, way: TradeRow['way']) => {
    const units = done[partner][way === 'sell' ? 'sold' : 'bought'][good] ?? 0;
    const active = trips
      .filter(({ trip }) => trip.partner === partner && trip.year === year)
      .reduce((sum, { trip }) => sum + unitsOfTrip(trip, way, good), 0);
    const isThanked = way === 'sell' && thanks?.partner === partner && thanks.good === good;
    const beds = way === 'sell' && rules.bigTown && BEDS.goods.includes(good) ? BEDS.loads : 0;
    const usual = mostLoads({ rules }, partner, good, way);
    const favour = way === 'sell' && usual && isMercurys ? OFFERING.sales.each : 0;
    // An inn and a port move the limits, and they may be gone by now.
    const isLake = rules.posts && partner === LAKE_PORT.partner;
    const posts = (isLake ? usual * (LAKE_PORT.times - 1) : 0) + (usual && freePlay!.posts ? OWN_SCALES : 0);
    const need = usual + posts + (isThanked ? ORDERS.thanks : 0) + beds + favour;
    // Where prices move he takes more than he uses, at a low price.
    const takesMore = way === 'sell' && rules.prices && freePlay!.market;
    return units >= active && units <= (takesMore ? need * PRICES.takes * LENDS.needs : need) * LOAD;
  };
  const beds = rules.bigTown ? BEDS.loads * BEDS.goods.length * partners.length : 0;
  const favour = isMercurys ? OFFERING.sales.all : 0;
  const exports = partners.map((partner) => countedFor(done[partner].sold));
  return (
    isYearOpen(tick, year, start) &&
    Number.isFinite(paid) &&
    paid >= 0 &&
    areOrdersWhole({ rules }, orders) &&
    areKnownBefore(freePlay!, map, rules, Math.floor(tick / MONTH)) &&
    partners.every(
      (partner) =>
        orders[partner].vegetables === undefined &&
        done[partner].sold.vegetables === undefined &&
        done[partner].bought.vegetables === undefined,
    ) &&
    // He goes to the first of his stops, or home when there is none.
    trips.every(
      ({ trip, place }) =>
        (trip.dues === undefined || (trip.dues >= 0 && trip.dues < 1e6)) &&
        trip.year <= year &&
        trip.stops[0]?.place === place,
    ) &&
    partners.every((partner) =>
      ALL_GOODS.every((good) => fits(partner, good, 'sell') && fits(partner, good, 'buy')),
    ) &&
    exports.reduce((sum, units) => sum + units, 0) <=
      (rules.exports.at(-1)!.loads + beds + favour + (rules.posts ? POST_EXPORTS.port.at(-1)!.loads : 0)) *
        LOAD
  );
}
