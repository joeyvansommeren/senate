// Baths burn wood. Towns from before this rule keep their warm water: see "fuel" in types.ts.
import { FUEL } from '../data/bigTown';
import { MONTH } from '../data/year';
import { shareErrands } from './errands';
import { add, countUsed } from './goods';
import { doorsOf, dryPlaces } from './ground';
import { has } from './stores';
import type { Town } from './town';
import type { Bld } from './types';

export const burnsWood = (t: Town, b: Bld): b is Bld & { kind: keyof typeof FUEL } =>
  t.rules.bigTown && !!t.state.freePlay?.fuel && (b.kind === 'baths' || b.kind === 'largeBaths');
export const isCold = (t: Town, b: Bld) => burnsWood(t, b) && (b.heatedUntil ?? 0) <= t.state.tick;

/** The next fire is lit one tick before the old one is out, so that nobody finds cold water while there is wood. */
export function heatBaths(t: Town, b: Bld) {
  if (!burnsWood(t, b) || (b.heatedUntil ?? 0) > t.state.tick + 1 || !doorsOf(t, b).length) return;
  const wood = FUEL[b.kind];
  if (has(b, 'wood') < wood || dryPlaces(t).has(b.id)) return;
  const wasCold = isCold(t, b);
  add(b, 'wood', -wood);
  countUsed(t, 'wood', wood);
  b.heatedUntil = Math.max(t.state.tick, b.heatedUntil ?? 0) + MONTH;
  // People come at once, and not on the first of the next month.
  if (wasCold) shareErrands(t);
}
