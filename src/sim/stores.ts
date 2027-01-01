// Stores and granaries: what they keep, how much room is left, and the orders of the player.

import { firstOrder, GOOD_DEFS, LOAD, OLD_QUAY, ROOM } from '../data/goods';
import { isPostKind } from '../data/posts';
import { layCartWays } from './errands';
import { roomAtPost } from './posts';
import { allComingTo, comingTo, goingFrom } from './promises';
import type { Town } from './town';
import type { Bld, Good, Kind, StoreOrder, StoreRow } from './types';

export const has = (b: Bld, good: Good) => b.stock[good] ?? 0;
/** All goods in a building. */
const allIn = (b: Bld) => Object.values(b.stock).reduce((sum, units) => sum + units, 0);

/** The kinds of buildings where a good is kept for everybody. The first kind goes before the next one. */
export const keepersOf = (good: Good): Kind[] => GOOD_DEFS[good].keepers;

/** Can goods come in and go out? The grain store of the family house needs no hands. */
export const isOpenStore = (b: Bld) => !b.site && (b.kind === 'family' || (b.staffed && !b.paused));

/** What nobody has asked for yet. */
export const availableAt = (t: Town, b: Bld, good: Good) =>
  Math.max(0, has(b, good) - goingFrom(t, b.id, good));

/** Add the loose units across all eligible stores before counting whole loads. */
export const unitsInStores = (t: Town, stores: Bld[], good: Good) =>
  stores.reduce((sum, b) => sum + availableAt(t, b, good), 0);
export const loadsInStores = (t: Town, stores: Bld[], good: Good) =>
  Math.floor(unitsInStores(t, stores, good) / LOAD);

// ---------- orders ----------
/** The player gives orders here. */
export const hasOrders = (t: Town, b: Bld) => t.rules.sharedRoom[b.kind] !== undefined;
export const orderOf = (b: Bld, good: Good): StoreOrder => b.orders?.[good] ?? firstOrder(good);
/** The new quay trades every cargo of the visiting boats. */
const shelf = (t: Town, b: Bld, good: Good) =>
  isPostKind(b.kind) ? Math.min(roomAtPost(b, good), ROOM[b.kind]?.[good] ?? 0) : quayShelf(t, b, good);
const quayShelf = (t: Town, b: Bld, good: Good) =>
  (b.kind === 'quay' && !t.state.freePlay?.visits ? OLD_QUAY : ROOM[b.kind])?.[good] ?? 0;

/** The most units of this good that the place wants to have: what the order says, or its shelf. */
export function mostKept(t: Town, b: Bld, good: Good) {
  if (!hasOrders(t, b)) return shelf(t, b, good);
  const { kind, loads } = orderOf(b, good);
  return kind === 'takes' || kind === 'fetches' ? loads * LOAD : 0;
}

const takesNone = (t: Town, b: Bld, good: Good) => hasOrders(t, b) && !mostKept(t, b, good);
/** A store that refuses this good, if no other open place takes it. Then an order of the player is the reason why the good
 * does not come, and not a lack of room. */
export function refuserOf(t: Town, good: Good): Bld | undefined {
  const open = t.listOf(`keeps ${good}`, keepersOf(good)).filter(isOpenStore);
  return open.every((b) => takesNone(t, b, good)) ? open[0] : undefined;
}

export function setOrder(t: Town, id: number, good: Good, { kind, loads }: StoreOrder) {
  const b = t.bld(id);
  if (!b || !t.rules.goods.includes(good) || !hasOrders(t, b) || !keepersOf(good).includes(b.kind)) return;
  const most = t.rules.sharedRoom[b.kind]! / LOAD;
  b.orders = { ...b.orders, [good]: { kind, loads: Math.min(most, Math.max(0, Math.round(loads))) } };
  if (good === 'stone') layCartWays(t);
}

/** The goods that this building keeps for everybody, one row for each. Empty if it takes no orders. */
export function storeRows(t: Town, b: Bld): StoreRow[] {
  if (!hasOrders(t, b)) return [];
  return t.rules.goods
    .filter((good) => keepersOf(good).includes(b.kind))
    .map((good) => ({
      good,
      order: orderOf(b, good),
      stock: has(b, good),
      coming: comingTo(t, b.id, good),
      promised: goingFrom(t, b.id, good),
      room: roomFor(t, b, good),
    }));
}

// ---------- room ----------
/** Units that still fit between the walls, whatever the orders and the promises say. A cart that was promised room
 * unloads here, also when the player changed the order in the meantime. */
export function spaceIn(t: Town, b: Bld, good: Good) {
  const shared = t.rules.sharedRoom[b.kind];
  const space = Math.max(0, shared === undefined ? shelf(t, b, good) - has(b, good) : shared - allIn(b));
  return good === 'stone' ? Math.floor(space) : space;
}
/** Units that all goods together may still bring. Infinity where each good has its own shelf. */
export function sharedSpace(t: Town, b: Bld) {
  const shared = t.rules.sharedRoom[b.kind];
  return shared === undefined
    ? Number.POSITIVE_INFINITY
    : Math.max(0, shared - allIn(b) - allComingTo(t, b.id));
}
/** Units that a new cart may bring: what fits, what the order allows, less what is on its way already. */
export function roomFor(t: Town, b: Bld, good: Good) {
  const most = mostKept(t, b, good);
  const room = Math.max(0, Math.min(most - has(b, good) - comingTo(t, b.id, good), sharedSpace(t, b)));
  return good === 'stone' ? Math.floor(room) : room;
}
/** The same without a look at the order: for goods that come back to where they were. */
export const roomToReturn = (t: Town, b: Bld, good: Good) =>
  hasOrders(t, b)
    ? good === 'stone'
      ? Math.floor(sharedSpace(t, b))
      : sharedSpace(t, b)
    : roomFor(t, b, good);
