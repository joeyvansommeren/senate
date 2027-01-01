// The library. On winter evenings somebody reads aloud, and who lives near enough to hear it lacks one thing less.

import { LIBRARY } from '../data/greatWorks';
import { today } from './calendar';
import { elitesOf, liveLevel } from './elite';
import { homesWithin } from './errands';
import { isFinished } from './greatWorks';
import { doorsOf, stepsAround } from './ground';
import { sendGuests } from './people';
import type { Town } from './town';
import type { Bld } from './types';

const libraryOf = (t: Town): Bld | undefined => t.listOf('library', ['library'])[0];
/** The list of homes in errands.ts has only plots: a rich house has no errands. So rich houses are
 * looked for apart, by the same steps. */
function allWithin(t: Town, library: Bld): Bld[] {
  const near = stepsAround(t, doorsOf(t, library), LIBRARY.walk);
  const rich = elitesOf(t).filter((b) => doorsOf(t, b).some((door) => near.has(door)));
  return [...homesWithin(t, library, LIBRARY.walk).keys(), ...rich];
}
/** Homes so near that somebody of them comes in the evening. Common homes and rich ones. */
export const homesNearBooks = (t: Town, library: Bld) =>
  doorsOf(t, library).length
    ? allWithin(t, library).filter((b) => (b.kind === 'elite' ? liveLevel(b) > 0 : b.live))
    : [];
/** Many homes ask in each month, so the town keeps the answer until its ways change. Nobody asks whether somebody lives there now, so an
 * opened town has the same ones. */
export function markReaders(t: Town) {
  const library = libraryOf(t);
  t.readers.clear();
  if (!library || !isFinished(library) || !doorsOf(t, library).length) return;
  for (const { id } of allWithin(t, library)) t.readers.add(id);
}
/** An evening in each month of winter. */
export function stepReadings(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== LIBRARY.start || !LIBRARY.months.includes(today(t).month)) return;
  const library = libraryOf(t);
  if (library && library.work!.done >= LIBRARY.door) sendGuests(t, library, homesNearBooks(t, library));
}
