// Streets get better with the homes beside them, and never go back.

import { BEAUTY } from '../data/beauty';
import { STREET_STEPS } from '../data/rules';
import { PAVING } from '../data/stone';
import { beautyAt } from './beauty';
import { doorsOf, stepsAround } from './ground';
import type { Town } from './town';

/** 0 = earth, 1 = gravel, 2 = stone. */
export const streetLevel = (t: Town, tile: number) => {
  const road = t.state.roads[tile];
  if (road === PAVING.level) return 2;
  if (road && t.rules.beauty && beautyAt(t, tile) >= BEAUTY.pleasant) return 2;
  return Math.max(0, road - 1) as 0 | 1 | 2;
};

/** Once a month: gravel near a Plain door, stone near a Decent one. */
export function improveStreets(t: Town) {
  if (t.isTest) return;
  const { roads } = t.state;
  let better = false;
  for (const home of t.state.blds) {
    if (home.kind !== 'plot' || !home.live || !home.q) continue;
    const level = home.q === 1 ? 2 : 3;
    for (const tile of stepsAround(t, doorsOf(t, home), STREET_STEPS).keys()) {
      if (roads[tile] >= level) continue;
      roads[tile] = level;
      better = true;
    }
  }
  // The picture draws the ground again when it sees a new revision.
  if (better) t.revision++;
}
