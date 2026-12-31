import { LOAD } from './goods';
import { ORDERS } from './townOrder';

/** March of year five, for the order due that December. */
export const CONTRACT = {
  firstDue: 4 * 12 + ORDERS.dueIn - ORDERS.asksIn,
  /** A load costs 30 at the usual price. Two loads come in October and two in November. */
  price: 24,
  perVisit: 2 * LOAD,
  /** After a broken bargain the next two years are single orders only. */
  wait: 24,
};
