// The round tomb belongs to one rich family. Once a year they eat there and give something to the town, and who has a grave
// here does not leave at the first trouble.

import { ELITE_GIFT } from '../data/elite';
import { type Size, sidesOf } from '../data/footprint';
import { TOMB } from '../data/greatWorks';
import { TOMB_NEWS } from '../data/text/greatWorks';
import { today } from './calendar';
import { clientHomes, elitesOf, liveLevel } from './elite';
import { isFinished } from './greatWorks';
import { tileAt } from './ground';
import { payDay } from './payments';
import { between } from './peace';
import { sendGuests } from './people';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

const tombOf = (t: Town): Bld | undefined => t.listOf('roundTomb', ['roundTomb'])[0];
/** Nobody lies among the homes of the living. */
export const areHomesNear = (t: Town, x: number, y: number, size: Size) =>
  t.listOf('homes of all', ['plot', 'elite']).some((b) => between({ x, y }, size, b, sidesOf(b)) < TOMB.away);
/** And nobody builds a home beside a grave, also when only its stakes stand there. */
export const isGraveNear = (t: Town, x: number, y: number, size: Size) => {
  const tomb = tombOf(t);
  return !!tomb && between({ x, y }, size, tomb, sidesOf(tomb)) < TOMB.away;
};
/** The family that would build one: in the best house, and the longest here. */
export const familyForTomb = (t: Town): Bld | undefined =>
  elitesOf(t)
    .filter((b) => b.family !== undefined && liveLevel(b) >= TOMB.from)
    .sort((a, b) => liveLevel(b) - liveLevel(a) || a.id - b.id)[0];
/** The house of the family whose names stand there. Undefined when nobody of them lives in the town. */
export const houseOfTomb = (t: Town, tomb: Bld): Bld | undefined =>
  elitesOf(t).find((b) => b.family !== undefined && b.family === tomb.family && liveLevel(b) > 0);
/** Who eats there on the next 21 February: the family itself, or when it is gone for good the one that would look after the garden. */
export function heirOfTomb(t: Town, tomb: Bld): Bld | undefined {
  if (!isFinished(tomb)) return undefined;
  const isKnown = elitesOf(t).some((b) => b.family !== undefined && b.family === tomb.family);
  return isKnown ? houseOfTomb(t, tomb) : familyForTomb(t);
}
/** Months that this house holds out longer, because its dead lie here. */
export function staysForTomb(t: Town, house: Bld): number {
  const tomb = tombOf(t);
  return tomb && isFinished(tomb) && house.family !== undefined && tomb.family === house.family
    ? TOMB.stays
    : 0;
}
export const giftOfTomb = (house: Bld) => ELITE_GIFT.coins[liveLevel(house)];

/** On 21 February. When the family is gone for good, another one looks after the garden and the names. */
export function stepTomb(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== TOMB.start) return;
  const tomb = tombOf(t);
  const { month, year } = today(t);
  if (!tomb || month !== TOMB.month || !isFinished(tomb)) return;
  const house = heirOfTomb(t, tomb);
  if (!house) return;
  tomb.family = house.family;
  sendGuests(t, tomb, [house, ...clientHomes(t, house)]);
  const coins = payDay(t, tomb);
  if (!coins) return;
  const line = TOMB_NEWS[(((t.month() / 12) | 0) + tomb.id) % TOMB_NEWS.length](coins);
  addNotice(t, t.state.freePlay!, 'news', `tomb-${year}`, line, tileAt(t, tomb.x + 1, tomb.y + 1));
}
