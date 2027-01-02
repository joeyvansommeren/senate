// The plans of the town: when does it lie flat, and when do the rounds show.
import { BEAUTY } from '../data/beauty';
import { BEST_QUALITY, HANDSOME } from '../data/homes';
import { beautyOf } from '../sim/beauty';
import { hasRoof, heatStep } from '../sim/fire';
import { floodPrice, floodRisk } from '../sim/flood';
import { missingNeeds } from '../sim/homes';
import { tools } from '../sim/story';
import type { Town } from '../sim/town';
import type { Bld, Need, Walker } from '../sim/types';
import { isCartJob } from './carts';
import type { View } from './view';

const HEAT_SIGNS = ['heat1', 'heat2', 'heat3'];
export function safetySign(t: Town, b: Bld) {
  const heat = hasRoof(b) ? heatStep(b.heat) : 0;
  if (heat) return HEAT_SIGNS[heat - 1];
  // The ground waves skip occupied tiles. A single low corner puts the whole building at risk.
  if (t.state.freePlay?.scenario && floodRisk(t) && !b.site && b.live && floodPrice(t, b.kind, b.x, b.y))
    return 'lowGround';
}

/** In the plans, and while you draw a round, the town lies flat so that the streets are free. */
export const isFlat = (v: View) =>
  ['rounds', 'errands', 'busy', 'safety', 'drinking', 'labour', 'meals', 'worship'].includes(v.lens) ||
  v.drawing ||
  !!v.hints.round ||
  !!v.hints.near ||
  v.chosen.beat !== undefined;

/** True when the rounds are drawn on the map. */
export const showsRounds = (v: View) => v.lens === 'rounds' || v.drawing || v.chosen.beat !== undefined;

/** Only trips that answer the plan, or the person the player picked, stay in full colour. */
export function tripAlpha(v: View, w: Walker) {
  if (v.chosen.walker === w.id || v.follow?.walker === w.id) return 1;
  if (v.lens === 'busy') return isCartJob(w) ? 1 : 0.25;
  if (v.lens === 'errands') return w.job === 'resident' && w.stays === undefined ? 1 : 0.25;
  return v.lens === 'rounds' && w.job !== 'round' ? 0.25 : 1;
}

/** The best quality that a home can reach with the tools of this moment. */
export function bestQuality(t: Town) {
  const open = tools(t);
  if (open.includes('baths')) return t.rules.handsome ? HANDSOME : BEST_QUALITY;
  return open.includes('fountain') ? 2 : 1;
}
/** The homes that the player asked about and that still miss it. */
export const askedNow = (v: View, t: Town): number[] =>
  v.asked?.ids.filter((id) => {
    const home = t.bld(id);
    return home?.live && missingNeeds(t, home, BEST_QUALITY).includes(v.asked!.need);
  }) ?? [];
/** Carts pass this home, and it would mind: a quiet street is one of the things that it misses for the next step. */
export const wantsQuiet = (t: Town, home: Bld, best = bestQuality(t)) =>
  home.live && missingNeeds(t, home, Math.min(best, home.q + 1)).includes('quiet');
const NEARLY_FINE = BEAUTY.fine - 2;
/** What the plan "Missing" shows above a home: the first thing between it and a better home. */
export function wantedBy(t: Town, home: Bld, best = bestQuality(t)): Need | undefined {
  if (!home.live) return undefined;
  // Nobody has to become Handsome, so a Comfortable home asks only when its surroundings are nearly Fine.
  const isContent = home.q === BEST_QUALITY && beautyOf(t, home) < NEARLY_FINE;
  return missingNeeds(t, home, isContent ? BEST_QUALITY : Math.min(best, home.q + 1))[0];
}
