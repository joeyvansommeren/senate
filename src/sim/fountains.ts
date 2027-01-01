import { BUILDINGS } from '../data/buildings';
import { sidesOf } from '../data/footprint';
import { EVENINGS, OVERFLOW } from '../data/fountains';
import { GREAT } from '../data/greatWorks';
import { FOUNTAIN_EVENINGS } from '../data/text/greatWorks';
import { MONTH } from '../data/year';
import { hasFirstPipe, waterFor, waterWith } from './aqueduct';
import { publicWater } from './beautyCare';
import { today } from './calendar';
import { loadOf } from './errands';
import { dryPlaces, tileAt } from './ground';
import { between } from './peace';
import { sendGuests } from './people';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, Kind } from './types';
import { waterSupply } from './works';

/** The wall of fountains is a building site for a year. Its pipes open with its last stage. */
export const drinks = (b: Bld) =>
  b.kind !== 'fountainWall' || b.work!.done === GREAT.fountainWall.stages.length;

/** Walls of fountains whose pipes are open. */
export function openWalls(t: Town): number {
  let open = 0;
  for (const b of t.listOf('fountainWall', ['fountainWall'])) if (drinks(b)) open++;
  return open;
}
/** Small ones that nobody needs beside it. Their water could go to baths and gardens. */
export const idleFountains = (t: Town): Bld[] =>
  t.listOf('fountain', ['fountain']).filter((b) => !b.site && !loadOf(t, b.id));

/** Homes that fetch their water there. */
export const drinkers = (t: Town, wall: Bld) =>
  t.state.blds.filter((b) => (b.kind === 'plot' || b.kind === 'elite') && b.live && b.at.water === wall.id);
/** On a warm evening they stay a while beside the water. Who has sat there bears trouble a month longer. */
export function stepEvenings(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== EVENINGS.start) return;
  const { month, year } = today(t);
  const wall = t.listOf('fountainWall', ['fountainWall'])[0];
  if (!wall || !EVENINGS.months.includes(month) || !drinks(wall) || dryPlaces(t).has(wall.id)) return;
  const homes = drinkers(t, wall);
  if (!homes.length) return;
  for (const home of homes) home.joyUntil = Math.max(home.joyUntil ?? 0, t.state.tick + EVENINGS.joy * MONTH);
  sendGuests(t, wall, homes);
  if (month !== EVENINGS.months[0]) return;
  const line = FOUNTAIN_EVENINGS[(((t.month() / 12) | 0) + wall.id) % FOUNTAIN_EVENINGS.length];
  addNotice(t, t.state.freePlay!, 'news', `evening-${year}`, line, tileAt(t, wall.x + 1, wall.y + 1));
}
/** Is the good memory of this home one of an evening at the fountains? */
export const isEveningJoy = ({ joyUntil = 0 }: Bld) => joyUntil % MONTH === EVENINGS.start;

const isBath = (kind: Kind) => kind === 'baths' || kind === 'largeBaths';
type Place = Pick<Bld, 'kind' | 'x' | 'y'>;
const isNear = (wall: Place, b: Place) => between(wall, sidesOf(wall), b, sidesOf(b)) < OVERFLOW.reach;
/** Do these baths get what runs over at an open wall of fountains? A dry wall gives nothing. dryPlaces() shares the water out to the
 * fountains first, so it knows that before it asks here about the baths. */
export const isBelowWall = (t: Town, b: Place) =>
  isBath(b.kind) &&
  t
    .listOf('fountainWall', ['fountainWall'])
    .some((wall) => drinks(wall) && isNear(wall, b) && !dryPlaces(t).has(wall.id));
/** Baths that would get it from a wall here. */
export const bathsBelow = (t: Town, wall: Place): Bld[] =>
  t.listOf('all baths', ['baths', 'largeBaths']).filter((b) => isNear(wall, b));
/** Units that baths near it no longer take from the pipes, or would not take. One that has a pipe of its own may take no less. */
export const overflowGives = (t: Town, wall: Place) =>
  bathsBelow(t, wall).reduce((sum, { kind, x, y }) => {
    const hasPipe = hasFirstPipe(t, 'baths', x, y);
    return sum + waterWith(kind, hasPipe, false) - waterWith(kind, hasPipe, true);
  }, 0);
/** Units that the town needs to have left when its pipes open. Baths near it give back what they no longer take. */
export const waterForWall = (t: Town, wall: Place) =>
  Math.max(0, waterFor(t, wall.kind, wall.x, wall.y) - overflowGives(t, wall));
/** What is left for a new bath when the pipes of this wall open, if that is too little. A bath near the wall takes half. Undefined when a
 * bath stands in the town, or when there is water enough. */
export function tooLittleForBaths(t: Town, wall: Place): number | undefined {
  if (t.listOf('all baths', ['baths', 'largeBaths']).length) return undefined;
  const left = waterSupply(t) - publicWater(t) - waterForWall(t, wall);
  return left < BUILDINGS.baths.water! * OVERFLOW.takes ? Math.max(0, Math.floor(left)) : undefined;
}
