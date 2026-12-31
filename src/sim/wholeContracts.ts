// Treat the bargain as an addition to a perfectly ordinary order. Losing that addition in
// another version must never lose the order, a travelling cart, or the town.
import { CONTRACT } from '../data/contracts';
import { LOAD } from '../data/goods';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { ORDERS, REASONS } from '../data/townOrder';
import { grainSellerOf, PARTNER_DEFS } from '../data/trade';
import { MONTH } from '../data/year';
import type { FreePlay, MapDef, Partner, State, TradeStop, TradeTrip } from './types';

const december = (month: number) =>
  Number.isSafeInteger(month) && month >= CONTRACT.firstDue && (month - CONTRACT.firstDue) % 12 === 0;

function validBook({ freePlay: free, tick, mode }: State, map: MapDef) {
  const book = free?.contracts;
  if (book === undefined) return true;
  if (
    !book ||
    typeof book !== 'object' ||
    Array.isArray(book) ||
    Object.keys(book).some((key) => !['kept', 'broken', 'deal'].includes(key)) ||
    !free?.news ||
    free.scenario ||
    mode !== 'freePlay'
  )
    return false;
  const now = Math.floor(tick / MONTH);
  const { kept, broken, deal } = book;
  if ([kept, broken].some((month) => month !== undefined && (!december(month) || month > now))) return false;
  if (kept !== undefined && (kept === broken || kept < CONTRACT.firstDue + 12)) return false;
  if (deal === undefined) return kept === undefined && broken === undefined;
  if (
    !deal ||
    deal.partner !== grainSellerOf(map) ||
    typeof deal.good !== 'string' ||
    !Object.hasOwn(REASONS, deal.good) ||
    !MODES.freePlay.partners[deal.partner].buys[deal.good]
  )
    return false;
  const { firstDue, units, received } = deal;
  if (
    !december(firstDue) ||
    now < firstDue - 9 ||
    !Number.isInteger(units) ||
    units % LOAD ||
    units < LOAD ||
    units > ORDERS.most * LOAD
  )
    return false;
  if (
    !Array.isArray(received) ||
    received.length !== 2 ||
    !received.every(
      (amount, i) =>
        Number.isFinite(amount) &&
        amount >= 0 &&
        amount <= offeredBy(free, tick, deal.partner, firstDue + 12 * i),
    )
  )
    return false;
  const order = free.order;
  if (!order) return false;
  const last = Math.max(kept ?? -1, broken ?? -1);
  if (last >= firstDue) {
    if (broken === firstDue) {
      if (last !== firstDue || received[1] !== 0) return false;
    } else if (last !== firstDue + 12 || kept === firstDue) return false;
    // A later ordinary order replaces the receipt. Until then both records must agree.
    if (order.due > last) return true;
    if (order.due !== last || order.state !== (last === kept ? 'done' : 'late')) return false;
  } else {
    if (order.state !== 'taken' && order.state !== 'done') return false;
    // At the March boundary the old receipt remains until the sign writer's first look.
    const second = tick >= (firstDue + 3) * MONTH + ORDERS.asksAt;
    if (order.due !== firstDue + (second ? 12 : 0) || tick >= (firstDue + 15) * MONTH + ORDERS.asksAt)
      return false;
  }
  return (
    order.good === deal.good &&
    order.partner === deal.partner &&
    !order.smaller &&
    order.units <= units &&
    units - order.units <= ORDERS.forgives
  );
}

const yearOf = (due: number) => FREE_PLAY_START.year + Math.floor(due / 12);

function offeredBy({ trade }: FreePlay, tick: number, partner: Partner, due: number) {
  const lastVisit = Math.floor((tick - PARTNER_DEFS[partner].comes) / MONTH);
  const limit = Math.max(0, Math.min(2, lastVisit - due + 3)) * CONTRACT.perVisit;
  // The trade book counts reservations too. January clears it for the next year.
  return trade.year === yearOf(due) ? Math.min(limit, trade.done[partner].bought.grain ?? 0) : limit;
}

/** The saved receipt and all grain still on the road must fit into the visits so far. */
function checkStops(state: State, drop: boolean) {
  const deal = state.freePlay?.contracts?.deal;
  const promised = deal ? [...deal.received] : [];
  const agrees = (trip: TradeTrip, stop: TradeStop, due: number) => {
    if (!deal || (due !== deal.firstDue && due !== deal.firstDue + 12)) return false;
    if (trip.year !== yearOf(due) || trip.partner !== deal.partner) return false;
    if (stop.good !== 'grain' || stop.way !== 'in' || stop.price !== CONTRACT.price) return false;
    const index = due === deal.firstDue ? 0 : 1;
    if (index && state.freePlay!.contracts!.broken === deal.firstDue) return false;
    const total = promised[index] + stop.units;
    if (stop.units > CONTRACT.perVisit || total > offeredBy(state.freePlay!, state.tick, deal.partner, due))
      return false;
    promised[index] = total;
    return true;
  };
  for (const { trip } of state.walkers ?? [])
    if (trip)
      for (const stop of trip.stops) {
        if (stop.winter === undefined || agrees(trip, stop, stop.winter)) continue;
        if (!drop) return false;
        delete stop.winter;
        delete stop.price;
      }
  return true;
}

export function settleContracts(state: State, map: MapDef) {
  const free = state?.freePlay;
  if (free && !validBook(state, map)) delete free.contracts;
  checkStops(state, true);
}

export function wholeContracts(state: State, map: MapDef) {
  return validBook(state, map) && checkStops(state, false);
}
