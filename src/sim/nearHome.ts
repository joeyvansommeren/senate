import { BEST_QUALITY } from '../data/homes';
import { missingNeeds } from './homes';
import { isComfortable } from './rank';
import { homesOn } from './rounds';
import type { Town } from './town';

/** Prefer the fewest missing needs, then the higher quality. Equal homes stay in building order. */
export function nearHome(t: Town) {
  const candidates = t.state.blds
    .filter((home) => home.kind === 'plot' && home.live && !home.site && !isComfortable(home))
    .map((home) => ({ home, needs: missingNeeds(t, home, BEST_QUALITY) }))
    .sort((a, b) => a.needs.length - b.needs.length || b.home.q - a.home.q);
  const next = candidates.find(({ needs }) => needs.length) ?? candidates[0];
  if (!next) return;
  const round =
    t.state.beats.findIndex((beat) => !beat.broken && homesOn(t, beat.tiles).has(next.home.id)) + 1;
  return { ...next, round };
}
