// The assignment of a plot is exact. A domus instead tests access along the street.
import { ELITE } from '../data/elite';
import { isFountain } from '../data/fountains';
import { eliteWaterSource, hasHouseNeed, liveLevel } from '../sim/elite';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

export const sources = ['fountain', 'well', 'pipe', 'dry'] as const;
export type Source = (typeof sources)[number];
export function drinkingWater(t: Town, home: Bld): Source | undefined {
  if (home.kind === 'plot' && home.live) {
    const place = t.bld(home.at.water);
    return isFountain(place?.kind) ? 'fountain' : place?.kind === 'well' ? 'well' : 'dry';
  }
  if (home.kind !== 'elite' || !liveLevel(home)) return;
  const level = liveLevel(home);
  if (level >= ELITE.pipe.from && hasHouseNeed(t, home, 'pipe', level)) return 'pipe';
  return eliteWaterSource(t, home);
}
export function waterCounts(t: Town) {
  const count = { well: 0, fountain: 0, pipe: 0, dry: 0 };
  for (const home of t.state.blds) {
    const source = drinkingWater(t, home);
    if (source) count[source]++;
  }
  return count;
}
