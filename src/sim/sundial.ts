// The great sundial. Its needle comes over the water, and once it has its lines each bath serves more homes.

import { BUILDINGS } from '../data/buildings';
import { type Size, sidesOf } from '../data/footprint';
import { HOURS } from '../data/greatWorks';
import { walkSteps } from '../data/patron';
import { PORT } from '../data/posts';
import { BARGE_MONTHS } from '../data/trade';
import { today } from './calendar';
import { homesWithin } from './errands';
import { isFinished } from './greatWorks';
import { between } from './peace';
import { sendGuests } from './people';
import { waterPosts } from './posts';
import type { Town } from './town';
import type { Bld, Kind } from './types';
import { wayToEdge } from './water';

/** A quay or a port that a ship reaches, near enough to roll the stone from there. */
export const hasQuayNear = (t: Town, x: number, y: number, size: Size) =>
  waterPosts(t).some(
    (b) =>
      !b.site &&
      // A port is an empty yard until it has its pier.
      (b.kind !== 'port' || b.work!.done >= PORT.pier) &&
      !b.paused &&
      between({ x, y }, size, b, sidesOf(b)) < HOURS.quay &&
      !!wayToEdge(t, b),
  );
export const isSailing = (t: Town) => {
  const { month } = today(t);
  return month >= BARGE_MONTHS[0] && month <= BARGE_MONTHS[1];
};
/** She is here. The town stands on the bank for a day. */
export function shipComes(t: Town, b: Bld) {
  sendGuests(
    t,
    b,
    [...homesWithin(t, b, HOURS.walk).keys()].filter(({ live }) => live),
  );
}
const isBath = (kind: Kind) => kind === 'baths' || kind === 'largeBaths';
export const knowsHours = (t: Town) => t.listOf('greatSundial', ['greatSundial']).some(isFinished);
/** Steps that people walk to this place beside its own number: below a covered walk, or when they know the hour. */
export const moreSteps = (t: Town, b: Pick<Bld, 'kind' | 'portico'>) =>
  walkSteps(b) + (isBath(b.kind) && knowsHours(t) ? HOURS.steps : 0);
/** Floors that a bath serves beside those of its own number. */
export const floorsByHour = (kind: 'baths' | 'largeBaths') =>
  Math.floor((BUILDINGS[kind].maxFloors ?? 0) * HOURS.floors);
/** Homes that no bath of today reaches, and that would walk there if they knew the hour. One look at the longer way is enough: it says how
 * many steps each of them is away. */
export function homesByHour(t: Town): Bld[] {
  const near = new Set<Bld>();
  const far = new Set<Bld>();
  for (const b of t.listOf('all baths', ['baths', 'largeBaths'])) {
    if (b.site || b.paused) continue;
    const reach = (BUILDINGS[b.kind].reach ?? 0) + walkSteps(b);
    for (const [home, steps] of homesWithin(t, b, reach + HOURS.steps))
      if (home.live) (steps <= reach ? near : far).add(home);
  }
  return [...far].filter((home) => !near.has(home));
}
