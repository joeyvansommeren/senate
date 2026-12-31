// Free play: the carts of a store itself. They follow the orders "fetches" and "clears out".
import { cartUnits, SMALLEST_TRIP } from '../data/goods';
import { bringAway, isOut, sendCart } from './carts';
import { doorsOf } from './ground';
import { nearest, placesFor } from './places';
import { comingTo, goingFrom } from './promises';
import { availableAt, has, isOpenStore, orderOf, roomFor, setOrder } from './stores';
import type { Town } from './town';
import type { Bld, Good } from './types';

export function followOrders(t: Town, b: Bld) {
  for (const good of Object.keys(b.orders ?? {}) as Good[]) {
    const { kind } = orderOf(b, good);
    if (kind === 'fetches') fetchFromOthers(t, b, good);
    if (kind === 'clears') clearOut(t, b, good);
  }
}

/** Never from a store that fetches the same good, else two stores would pull at one load for ever. */
function fetchFromOthers(t: Town, b: Bld, good: Good) {
  const room = roomFor(t, b, good);
  if (room < SMALLEST_TRIP || isOut(t, b, good)) return;
  const sources = placesFor(t, good).filter(
    (o) =>
      o !== b &&
      isOpenStore(o) &&
      orderOf(o, good).kind !== 'fetches' &&
      availableAt(t, o, good) >= SMALLEST_TRIP,
  );
  const trip = nearest(t, doorsOf(t, b), sources);
  if (trip) sendCart(t, b, trip, good, 0, Math.min(cartUnits(good), room, availableAt(t, trip.place, good)));
}

function clearOut(t: Town, b: Bld, good: Good) {
  // A cart on the road may still come back with its load.
  const isEmpty =
    !has(b, good) && !comingTo(t, b.id, good) && !goingFrom(t, b.id, good) && !isOut(t, b, good);
  if (isEmpty) setOrder(t, b.id, good, { kind: 'refuses', loads: 0 });
  else bringAway(t, b, good, availableAt(t, b, good));
}
