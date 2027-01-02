// Are there bakers enough? A bakery costs the wages of twelve people, and where bread fails at one door it is often the way and not the oven.
import { BREAD_PER_MONTH } from '../data/goods';
import { takesBread } from './hawkers';
import { isOpenStore } from './stores';
import type { Town } from './town';

/** A little more than the homes eat, for the days when a cart is late. */
const SPARE = 1.25;
/** Nobody puts out an oven for a few coins and lights it again when two families move in. */
export const PLENTY_OF_BREAD = 2;
/** Could the ovens that burn now, without so many of them, bake for every home that eats bread? */
export function ovensEnough(t: Town, without = 0, spare = SPARE): boolean {
  const { blds } = t.state;
  const ovens = blds.filter((b) => b.kind === 'bakery' && !b.paused && isOpenStore(b)).length - without;
  const wanted = blds.reduce((sum, b) => sum + (b.live && takesBread(t, b) ? b.floors : 0), 0);
  return ovens > 0 && ovens * BREAD_PER_MONTH >= wanted * spare;
}
