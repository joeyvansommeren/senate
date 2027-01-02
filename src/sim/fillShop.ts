// A shop with nothing to sell. First the store in its reach, then what lies in that store, and never the next shop beside it.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { STREET_COST } from '../data/rules';
import { STREET_WORDS } from '../data/text/goodStreet';
import { RANK_ACT_WORDS } from '../data/text/rankActs';
import { buildSites } from './buildSites';
import { doorsAt, doorsOf, neighbours, tileAt, tilesBetween, xyOf } from './ground';
import { countFloors } from './homes';
import { sellsFood } from './market';
import { FOODS } from './meals';
import { nearPlaces, wantedOf } from './nearPlaces';
import { placesFor } from './places';
import { availableAt, isOpenStore, orderOf } from './stores';
import type { Town } from './town';
import type { Bld, Good, GuideTool } from './types';
import { canPayYear } from './yearPay';

export interface Fill {
  task: string;
  tool: GuideTool | null;
  place: number;
  isExact: true;
  id?: string;
  good?: Good;
  coins?: number;
}
export const keeperOf = (shop: Bld) => (sellsFood(shop) ? 'granary' : 'store');
const soldBy = (shop: Bld): Good[] => (sellsFood(shop) ? FOODS : ['pottery']);

/** The free place for a granary or a store from which the cart of this door is home the soonest, or the street that opens one. Undefined if
 * no cart would come that far. */
export function keeperNear(
  t: Town,
  doors: number[],
  kind: 'granary' | 'store',
  fetch: number,
  task: string,
): Fill | undefined {
  const { size, cost } = BUILDINGS[kind];
  const far = (there: number[]) => tilesBetween(t, doors, there, true);
  let best: { place: number; tiles: number } | undefined;
  for (const place of buildSites(t, kind)) {
    const tiles = far(doorsAt(t, ...xyOf(t, place), size));
    if (tiles <= fetch && (!best || tiles < best.tiles)) best = { place, tiles };
  }
  if (best) return { task, tool: kind, place: best.place, isExact: true };
  for (const { street } of nearPlaces(t, doors[0], wantedOf(t, kind))) {
    const starts = neighbours(t, street[0]).filter((tile) => t.state.roads[tile]);
    if (far(starts) + street.length > fetch) continue;
    const coins = street.length * STREET_COST + cost;
    return {
      task: RANK_ACT_WORDS.streetFor(kind),
      tool: 'street',
      place: street.at(-1)!,
      isExact: true,
      id: 'street-for',
      coins,
    };
  }
  return undefined;
}

/** One granary has one cart, and with so many floors to feed it is always on its way. */
const FLOORS_A_GRANARY = 50;
/** The shop has a store near, food lies there, and still the shelf runs empty: then the town needs one more cart, and so one more granary. */
export function moreCarts(t: Town, shop: Bld): Fill | undefined {
  const granaries = t.state.blds.filter((b) => b.kind === 'granary' && !b.paused);
  if (
    !granaries.length ||
    granaries.some((b) => b.site) ||
    granaries.length * FLOORS_A_GRANARY >= countFloors(t)
  )
    return undefined;
  if (t.state.money < BUILDINGS.granary.cost || !canPayYear(t, 'granary')) return undefined;
  return keeperNear(
    t,
    doorsOf(t, shop),
    'granary',
    BUILDINGS[shop.kind].fetch ?? 0,
    RANK_ACT_WORDS.moreCarts,
  );
}

/** What fills this shop. Undefined if its store is near and has something: then the cart is only on its way. */
export function fillShop(t: Town, shop: Bld): Fill | undefined {
  const keeper = keeperOf(shop);
  const fetch = BUILDINGS[shop.kind].fetch ?? 0;
  const doors = doorsOf(t, shop);
  const goods = soldBy(shop);
  const stores = placesFor(t, goods[0]).filter(isOpenStore);
  const units = (b: Bld, good: Good) => availableAt(t, b, good);
  // Two stores that both fetch never take from each other.
  const fetches = (b: Bld, good: Good) => orderOf(b, good).kind === 'fetches';
  const near = stores
    .map((b) => ({ b, tiles: tilesBetween(t, doors, doorsOf(t, b), true) }))
    .filter(({ tiles }) => tiles <= fetch)
    .sort((one, other) => one.tiles - other.tiles)
    .map(({ b }) => b);
  if (!near.length)
    return stores.length || keeper === 'granary'
      ? keeperNear(t, doors, keeper, fetch, RANK_ACT_WORDS.closer(shop.kind, keeper))
      : undefined;
  if (near.some((b) => goods.some((good) => units(b, good) > 0))) return undefined;
  // It is near and empty, and somewhere else the same lies high.
  const rich = goods
    .flatMap((good) =>
      stores
        .filter((b) => !near.includes(b) && !fetches(b, good))
        .map((b) => ({ good, units: units(b, good) })),
    )
    .sort((one, other) => other.units - one.units)[0];
  const to = rich && near.find((b) => b.kind === keeper && !fetches(b, rich.good));
  if (!rich || rich.units < 2 * LOAD || !to) return undefined;
  const task = STREET_WORDS.fetch(to.kind, rich.good);
  return {
    task,
    tool: null,
    place: tileAt(t, to.x, to.y),
    isExact: true,
    id: 'street-fetch',
    good: rich.good,
  };
}
