import { LOAD } from '../data/goods';
import { PATRON } from '../data/patron';
import { fetch } from './carts';
import { add, countUsed } from './goods';
import { patronOf } from './patronHouse';
import { has } from './stores';
import type { Town } from './town';
import type { Bld } from './types';

const jars = ['wine', 'oil'] as const;

/** Keep a partial delivery on the shelf. Only a complete pair feeds the household for a year. */
export function supplyHouse(t: Town, b: Bld) {
  const patron = patronOf(t);
  if (!patron || patron.house !== b.id || b.paused || t.month() < patron.suppliedUntil) return;
  if (jars.some((good) => has(b, good) < LOAD)) {
    for (const good of jars) fetch(t, b, good, LOAD - has(b, good));
    return;
  }
  if (!patron.suppliedUntil) t.settle(b);
  for (const good of jars) {
    add(b, good, -LOAD);
    countUsed(t, good, LOAD);
  }
  patron.suppliedUntil = t.month() + PATRON.supply;
  t.revision++;
}
