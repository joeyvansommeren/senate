import { BUILDINGS } from '../data/buildings';
import { SMALLEST_TRIP } from '../data/goods';
import { FREE_HUNGER } from '../data/text/freePlay';
import { STREET_WORDS as words } from '../data/text/goodStreet';
import { buildSites } from './buildSites';
import type { Free } from './freePlay';
import { doorsAt, doorsOf, tileAt, tilesBetween, xyOf } from './ground';
import { homesOf } from './hawkers';
import { hasNeed } from './homes';
import { doesWorkOf, onSale } from './market';
import { nearest, placesFor } from './places';
import { availableAt, has, hasOrders, isOpenStore, orderOf, roomFor } from './stores';
import { freeHands } from './story/advice';
import type { Town } from './town';
import type { Bld, GuideStep } from './types';

/** A cart from a store can go farther than the shop's cart. No need for a third store. */
export function fetchForStreet(t: Town, homes: Bld[]): GuideStep | undefined {
  for (const [need, kind, good] of [
    ['cloth', 'goods', 'cloth'],
    ['goods', 'goods', 'pottery'],
    ['bread', 'food', 'bread'],
    ['variety', 'food', 'beans'],
    ['variety', 'food', 'fish'],
    ['variety', 'food', 'pork'],
  ] as const) {
    const missing = homes.filter((h) => !hasNeed(t, h, need));
    if (!missing.length) continue;
    const stores = placesFor(t, good).filter(isOpenStore);
    if (stores.length < 2) continue;
    const sources = stores.filter(
      (b) => availableAt(t, b, good) >= SMALLEST_TRIP && orderOf(b, good).kind !== 'fetches',
    );
    if (!sources.length) continue;
    const shops = t.state.blds.filter(
      (s) =>
        doesWorkOf(s, kind) &&
        // A hall sells fish and pork only from its third stage on.
        onSale(s, good) &&
        isOpenStore(s) &&
        homesOf(t, s).some((h) => missing.includes(h)),
    );
    const stocked = stores.filter((b) => has(b, good) > 0 || orderOf(b, good).kind === 'fetches');
    const destinations = stores.filter(
      (b) =>
        hasOrders(t, b) &&
        orderOf(b, good).kind === 'takes' &&
        !has(b, good) &&
        roomFor(t, b, good) >= SMALLEST_TRIP,
    );
    for (const shop of shops) {
      const road = doorsOf(t, shop),
        reach = BUILDINGS[shop.kind].fetch!;
      if (has(shop, good) || nearest(t, road, stocked, reach)) continue;
      const store = nearest(t, road, destinations, reach)?.place;
      if (store && nearest(t, doorsOf(t, store), sources))
        return {
          id: 'street-fetch',
          say: words.say,
          task: words.fetch(store.kind, good),
          place: tileAt(t, store.x, store.y),
          good,
          done: false,
        };
    }
  }
}

/** A nearby site across a field can be an impossibly long trip along the streets.
 * Before buying another granary, check the actual cart journey from the empty shop. */
export function closerGranary({ t, money }: Free, place: number, task: string): GuideStep | undefined {
  const shop = t.bld(t.buildingAt[place]);
  const { cost, jobs, size } = BUILDINGS.granary;
  if (shop?.kind !== 'food' || money < cost || freeHands(t) < jobs) return;
  const from = doorsOf(t, shop),
    reach = BUILDINGS.food.fetch!;
  if (nearest(t, from, placesFor(t, 'grain').filter(isOpenStore), reach)) return;
  let site: number | undefined;
  let closest = reach + 1;
  for (const tile of buildSites(t, 'granary')) {
    const trip = tilesBetween(t, from, doorsAt(t, ...xyOf(t, tile), size), true);
    if (trip < closest) {
      closest = trip;
      site = tile;
    }
  }
  if (site !== undefined)
    return {
      id: 'hunger',
      say: FREE_HUNGER.say,
      task,
      done: false,
      offers: [{ tool: 'granary', place: site }],
    };
}
