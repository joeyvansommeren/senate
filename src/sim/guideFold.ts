import { FREE_HUNGER } from '../data/text/freePlay';
import type { Town } from './town';
import type { GuideStep } from './types';

// A preference travels beside the save, never in the rules or the planner's state.
const folded = new WeakSet<Town>();
export const growthFolded = (t: Town) => folded.has(t);
export function foldGrowth(t: Town, fold: boolean) {
  if (fold && t.state.freePlay && !t.state.freePlay.scenario) folded.add(t);
  else folded.delete(t);
}

export function growthStep(t: Town, step: GuideStep | null) {
  if (!t.state.freePlay || t.state.freePlay.scenario || !step) return false;
  return step.tool === 'plot' || step.tool === 'fountain' || ['plots', 'hands', 'conduit'].includes(step.id);
}

/** A lack of hands can change the name of a hunger task. The warning still belongs to it. */
export function urgentStep(step: GuideStep | null) {
  return (
    !!step &&
    (['hunger', 'earn', 'debt', 'poor', 'cutOff', 'build-again', 'tents'].includes(step.id) ||
      step.say === FREE_HUNGER.say)
  );
}

export function visibleStep(t: Town, step: GuideStep | null, foldedRank: boolean) {
  if (urgentStep(step)) return step;
  return foldedRank || (growthFolded(t) && growthStep(t, step)) ? null : step;
}
