// What happens in the families: a child, a wedding, a death. It lasts one month and is only a picture, with one line in
// the panel of the home. At most one home in twenty shows something.
import { SETTLE_MONTHS } from '../data/homes';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { mournedAt } from '../sim/war/book';
import { chance } from './life';
import type { View } from './view';

export type FamilyEvent = 'birth' | 'wedding' | 'mourning';
const ONE_IN = 20;
/** The part of all homes in one month. After hunger more people die. */
const CHANCE = { birth: 0.03, mourning: 0.012, afterHunger: 0.1 };

function eventOf(home: Bld, month: number): FamilyEvent | undefined {
  // It became Decent in the last month, so they can pay for a feast.
  if (home.q === 2 && home.calm === 1 && !home.bad) return 'wedding';
  const luck = chance(home.id * 7 + 3, month);
  if (luck < (home.hungry > 0 ? CHANCE.afterHunger : CHANCE.mourning)) return 'mourning';
  return home.calm >= SETTLE_MONTHS && luck > 1 - CHANCE.birth ? 'birth' : undefined;
}

/** The homes where something happens in this month. */
export function familyEvents(homes: Bld[], month: number): Map<number, FamilyEvent> {
  const found = homes.flatMap((home) => {
    const event = home.live && !home.site && !home.change ? eventOf(home, month) : undefined;
    return event ? [{ id: home.id, event }] : [];
  });
  found.sort((a, b) => chance(a.id, month) - chance(b.id, month));
  return new Map(
    found.slice(0, Math.max(1, Math.floor(homes.length / ONE_IN))).map(({ id, event }) => [id, event]),
  );
}

export interface Families {
  month: number;
  events: Map<number, FamilyEvent>;
}
export const newFamilies = (): Families => ({ month: -1, events: new Map() });
/** Who lost somebody in a fight has the branch of cypress at the door for a whole year, and no other event comes over it. */
export function familyEvent(v: View, t: Town, home: Bld): FamilyEvent | undefined {
  if (mournedAt(t, home.id)) return 'mourning';
  const month = t.month();
  if (v.townLife.families.month !== month) {
    const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
    v.townLife.families = { month, events: familyEvents(homes, month) };
  }
  return v.townLife.families.events.get(home.id);
}
