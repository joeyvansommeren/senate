// The family of an old town house may live there from now on. Its address, its name, its jars and its walks stay.
import { ELITE } from '../data/elite';
import { PATRON } from '../data/patron';
import { newHouse } from './elite';
import { newBook } from './eliteGift';
import { patronOf } from './patronHouse';
import type { Town } from './town';
import type { Bld } from './types';

/** The level of the domus. */
const MOVES_IN_AT = 2;
export const mayMoveIn = (t: Town, b: Bld) =>
  t.rules.elite && !b.site && b.kind === 'patron' && patronOf(t)?.house === b.id;

export function moveIn(t: Town, b: Bld): boolean {
  if (!mayMoveIn(t, b)) return false;
  const book = t.state.freePlay!;
  const { family, again } = patronOf(t)!;
  const now = t.month();
  // Undo of the old plot would bring back a question that nobody asks any more.
  t.settle(b);
  Object.assign(b, {
    kind: 'elite',
    family,
    paused: false,
    house: {
      ...newHouse(),
      level: MOVES_IN_AT,
      // They bring what they need for the first months.
      left: { pottery: ELITE.packMonths, cloth: ELITE.packMonths, wine: ELITE.packMonths },
      ate: { grain: now, fish: now },
      gave: now,
    },
  });
  book.elite ??= newBook();
  book.elite.walks.push(...t.state.blds.filter((o) => o.portico === family).map(({ id }) => id));
  // Three years lie between two walks, whoever gives them. "again" is the first month of the next one.
  if (again) book.elite.walked = Math.min(now, Math.max(0, again - PATRON.between));
  delete book.patron;
  book.queue = book.queue.filter(({ key }) => !key.startsWith('patron-'));
  t.rebuild();
  return true;
}
