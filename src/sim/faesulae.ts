import { OFFERS } from '../data/freePlay';
import { FREE_STEP_WORDS, HILL_GUIDE, NO_MAP_WORDS } from '../data/text/freePlay';
import { xyOf } from './ground';
import type { Town } from './town';
import type { GuideStep } from './types';

/** Keep guide markers off the three by two strip in front of the bank. Players can still build there. */
export function coversPit(t: Town, x: number, y: number, size: number) {
  const [middle, bank] = xyOf(t, t.map.places.clay!);
  return x <= middle + 1 && x + size > middle - 1 && y <= bank + 2 && y + size > bank + 1;
}

/** Both places for a pit share two tiles. A street through either tile can stop the tower. */
export function hillGuide(t: Town, step: GuideStep): GuideStep {
  if (step.id === 'street' && step.say === FREE_STEP_WORDS.street.say)
    return { ...step, say: HILL_GUIDE.street };
  const offers = step.id === 'land' ? step.offers : undefined;
  const noPit =
    step.tool === 'claypit' && step.place === undefined && !t.state.blds.some((b) => b.kind === 'claypit');
  if (noPit || offers?.length === 0)
    return {
      ...step,
      say: HILL_GUIDE.bank,
      task: HILL_GUIDE.clear,
      tool: undefined,
      place: t.map.places.clay,
    };
  if (offers && offers.length < OFFERS.faesulae.length)
    return {
      ...step,
      say: offers.some(({ tool }) => tool === 'claypit') ? step.say : HILL_GUIDE.bank,
      task: NO_MAP_WORDS.choice,
    };
  if (step.id === 'conduit') return { ...step, say: HILL_GUIDE.conduit };
  return step;
}
