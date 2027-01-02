// A food shop or a pottery shop with a cart that reaches nothing stays empty. So nobody is asked to build one there.
import { BUILDINGS } from '../data/buildings';
import { doorsOf, isJoined, tilesBetween } from './ground';
import { placesFor } from './places';
import { isOpenStore } from './stores';
import type { Town } from './town';
import type { Good, Kind } from './types';

/** What a shop sells comes out of one of these. */
export const KEEPER_OF: Partial<Record<Kind, 'granary' | 'store'>> = { food: 'granary', goods: 'store' };
const SOLD: Record<'granary' | 'store', Good> = { granary: 'grain', store: 'pottery' };
/** Does the cart of a shop with these doors reach what it sells? True as long as the town has no such place at all. */
export function cartReaches(t: Town, kind: Kind): (doors: number[]) => boolean {
  const keeper = t.state.freePlay && KEEPER_OF[kind];
  const places = keeper
    ? placesFor(t, SOLD[keeper]).filter((b) => isOpenStore(b) && isJoined(t, [t.map.gate], doorsOf(t, b)))
    : [];
  if (!places.length) return () => true;
  // From the stores, so that all places share the same ways.
  return (doors) => places.some((b) => tilesBetween(t, doorsOf(t, b), doors, true) <= BUILDINGS[kind].fetch!);
}
