// Farmers from outside sell grain at the hall after their harvest. It is a local purchase, outside the yearly limits of the
// two partners. The player sets the reserve with his grain order: without an order nobody buys. What a cart has promised
// counts against the order.
import { FARMERS_COME, MARKET_DAY } from '../data/bigTown';
import { CART_UNITS, GOOD_DEFS, LOAD, SMALLEST_TRIP } from '../data/goods';
import { grainSellerOf } from '../data/trade';
import { today } from './calendar';
import { sendCart } from './carts';
import { note } from './coins';
import { countMade } from './goods';
import { doorsOf, isJoined } from './ground';
import { storeWithRoom } from './places';
import { marketOf, priceNow, waitsForPrice } from './prices';
import { rememberBought } from './resale';
import { roomFor } from './stores';
import type { Town } from './town';
import { canPay, tradeOrder, underOrder } from './trade';

/** Coins for a unit. The farmers ask what the grain seller asks in that month. */
export const grainPrice = (t: Town, month = t.month(), shelf?: number) =>
  (marketOf(t) ? priceNow(t, grainSellerOf(t.map), 'grain', 'buy', month, shelf) : GOOD_DEFS.grain.costs!) /
  LOAD;
/** The halls to which farmers come in this month of the year. */
export function markets(t: Town, month: number) {
  if (!t.rules.bigTown || tradeOrder(t, grainSellerOf(t.map), 'grain').kind !== 'buy') return [];
  return t.listOf('marketHall', ['marketHall']).filter((b) => {
    const { done, answer } = b.work!;
    const months = answer === 'weights' && done >= 4 ? FARMERS_COME.weights : FARMERS_COME.usual;
    return (
      b.staffed &&
      !b.paused &&
      done >= MARKET_DAY.stage &&
      months.includes(month) &&
      isJoined(t, doorsOf(t, b), [t.map.gate], true)
    );
  });
}

export function marketDay(t: Town, tick: number) {
  if (tick !== MARKET_DAY.tick) return;
  if (waitsForPrice(t, grainSellerOf(t.map), 'grain', 'buy')) return;
  for (const hall of markets(t, today(t).month)) {
    const price = grainPrice(t);
    const wanted = Math.min(
      CART_UNITS,
      underOrder(t, grainSellerOf(t.map), 'grain'),
      canPay(t, 'grain', price * LOAD),
    );
    if (wanted < SMALLEST_TRIP) break;
    const trip = storeWithRoom(t, doorsOf(t, hall), 'grain', SMALLEST_TRIP);
    if (!trip) continue;
    const units = Math.min(wanted, roomFor(t, trip.place, 'grain'));
    const coins = units * price;
    t.state.money -= coins;
    note(t, 'bought', -coins);
    countMade(t, 'grain', units);
    rememberBought(t, 'grain', units);
    sendCart(t, hall, trip, 'grain', units);
  }
}
