// The same doors, reservations and cart streets as a real fetch, without its distance limit.
import { BUILDINGS } from '../data/buildings';
import { distancesFrom, doorsOf } from './ground';
import { FOODS } from './meals';
import { nearest, placesFor } from './places';
import { availableAt, isOpenStore } from './stores';
import type { Town } from './town';
import type { Bld } from './types';

export function foodRoad(t: Town, shop: Bld) {
  if (shop.kind !== 'food' || shop.site || t.isTest) return;
  const stores = placesFor(t, 'grain').filter(
    (b) => isOpenStore(b) && FOODS.some((good) => availableAt(t, b, good) > 0),
  );
  const trip = nearest(t, doorsOf(t, shop), stores);
  if (!trip) return;
  const { way, place } = trip;
  // A ferry can cost more than one tile. End the solid line on the last reachable bank.
  const distances = distancesFrom(t, way[0], true);
  const limit = BUILDINGS.food.fetch!;
  const stop = way.findIndex((tile) => distances.tilesTo(tile) > limit);
  const tiles = distances.tilesTo(way.at(-1)!);
  return { way, place, tiles, stop: stop < 0 ? way.length - 1 : stop - 1, short: Math.max(0, tiles - limit) };
}
