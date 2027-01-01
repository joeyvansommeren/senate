// Building sites: a building works only when it is finished.
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { isGreat } from '../data/greatWorks';
import { recordOpening } from './annals';
import { bringBathStone } from './bathStone';
import { stepCrossings } from './crossingSites';
import { layCartWays, shareErrands } from './errands';
import { shareWorkers } from './staff';
import type { Town } from './town';
import type { Bld, Kind } from './types';

/** A plot has no site: the family pitches its tent as soon as it arrives. */
export const siteTicks = (t: Town, kind: Kind) =>
  t.isTest || kind === 'plot' || isGreat(kind) ? 0 : SITE_TICKS[BUILDINGS[kind].size];

/** What you see: 0 pegs and rope, 1 footings, 2 walls in scaffolding, 3 finished. */
export function siteStage(b: Bld): 0 | 1 | 2 | 3 {
  if (!b.site) return 3;
  return Math.min(2, Math.floor((1 - b.site / SITE_TICKS[BUILDINGS[b.kind].size]) * 3)) as 0 | 1 | 2;
}

const isBath = ({ kind }: Bld) => kind === 'baths' || kind === 'largeBaths';
export function stepSites(t: Town) {
  stepCrossings(t);
  let finished = false;
  for (const b of t.state.blds) {
    if (!b.site) continue;
    b.site--;
    if (b.site) continue;
    finished = true;
    // An older save has no date for its first baths, and the second ones are not the first.
    if (isBath(b) && !t.state.blds.some((other) => other !== b && isBath(other) && !other.site)) {
      bringBathStone(t);
      recordOpening(t, 'baths');
    }
    t.news.push({ what: 'built', id: b.id });
  }
  if (!finished) return;
  // A new store changes where the carts go. The workers come at once: else the guide would miss them for a moment.
  layCartWays(t);
  shareWorkers(t);
  shareErrands(t);
}
