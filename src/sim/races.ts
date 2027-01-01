// The day of the races, once a year. Everybody who is joined to the circus by street and has a seat keeps it in mind for some months,
// and also an afternoon at the theatre: these are two memories. It costs coins, or the player says no.

import { COLOURS, type Colour, RACES, taleOf } from '../data/circus';
import { GIANT_RACES } from '../data/greatWorks';
import { tileHash } from '../data/hash';
import { RACE_NEWS, SIDE_NAMES } from '../data/text/circus';
import { PARTNER_NAMES } from '../data/text/rules';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { districtAt, districtsOf } from './districts';
import { elitesOf, liveLevel } from './elite';
import { quartersWith } from './giants';
import { worksLike } from './greatGround';
import { distancesFromAll, doorsOf, stepsAround, tileAt, xyOf } from './ground';
import { payDay } from './payments';
import { sendGuests } from './people';
import { shopSales, WHOLE_TOWN } from './shows';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

const YEAR = 12;
export const circusOf = (t: Town): Bld | undefined => worksLike(t, 'circus')[0];
const isGiantTrack = (b: Bld) => b.kind === 'greatCircus';
/** Has it a race day? The small track is still there while the giant begins. */
export const hasRaces = (b: Bld) => isGiantTrack(b) || (b.kind === 'circus' && b.work!.done > 0);
/** From its gates on there are horses. */
export const hasHorses = (b: Bld) => isGiantTrack(b) || b.work!.done >= RACES.teams;
/** Country people who come to the races of the giant, and what the sellers below its seats pay on that day. */
export const raceGuests = (b: Bld) =>
  isGiantTrack(b) ? GIANT_RACES.guests + quartersWith(b, 'meals') * GIANT_RACES.meals : 0;
export const raceStalls = (b: Bld) =>
  isGiantTrack(b)
    ? quartersWith(b, 'stalls') * GIANT_RACES.stalls + quartersWith(b, 'meals') * GIANT_RACES.table
    : 0;
/** People with paid work in the houses of the colours in this month since the start. The guests of a race day pay them, and not the town, and
 * that lasts until the month of the next one. So without races they have nothing after it. */
export function paidByGuests(t: Town): number {
  const b = circusOf(t);
  const last = b?.races?.last;
  if (!b || !last || !isGiantTrack(b)) return 0;
  const since = t.month() - Math.floor(last.tick / MONTH);
  return since >= 0 && since <= YEAR ? quartersWith(b, 'party') * GIANT_RACES.party : 0;
}
export interface Party {
  colour: Colour;
  /** The name of its side of the town, or the town that its guests come from. */
  who: string;
  /** None: guests drive for it. */
  homes: Bld[];
  /** Rich families who live on this side. They sit with it, and the size of a side is that of its homes. */
  rich: Bld[];
  hasSeats: boolean;
}
type Side = Pick<Party, 'who' | 'homes' | 'rich'>;

const floorsIn = (homes: Bld[]) => homes.reduce((sum, { floors }) => sum + floors, 0);
function middleOf(t: Town, tiles: number[]): [number, number] {
  const spots = tiles.map((tile) => xyOf(t, tile));
  const mean = (i: 0 | 1) => spots.reduce((sum, spot) => sum + spot[i], 0) / Math.max(1, spots.length);
  return [mean(0), mean(1)];
}
/** The sides of the town with their homes. Named districts come first: then a home outside them belongs to the nearest one. Else the
 * four sides of the middle of all homes. */
function sidesOfTown(t: Town): Side[] {
  const homes = t.listOf('plot', ['plot']).filter(({ live }) => live);
  const rich = elitesOf(t).filter((b) => liveLevel(b) > 0);
  const share = (sides: Side[], sideOf: (home: Bld) => number) => {
    for (const home of homes) sides[sideOf(home)].homes.push(home);
    for (const house of rich) sides[sideOf(house)].rich.push(house);
    return sides;
  };
  const named = districtsOf(t).slice(0, COLOURS.length);
  if (named.length > 1) {
    const middles = named.map(({ tiles }) => middleOf(t, tiles));
    const sides = named.map(({ name }): Side => ({ who: name, homes: [], rich: [] }));
    return share(sides, (home) => {
      const own = districtAt(t, tileAt(t, home.x, home.y));
      const far = middles.map(([x, y]) => Math.hypot(home.x - x, home.y - y));
      return own && named.includes(own) ? named.indexOf(own) : far.indexOf(Math.min(...far));
    });
  }
  const [x, y] = middleOf(
    t,
    homes.map((home) => tileAt(t, home.x, home.y)),
  );
  const sides = SIDE_NAMES.map((who): Side => ({ who, homes: [], rich: [] }));
  return share(sides, (home) => {
    const [dx, dy] = [home.x - x, home.y - y];
    return Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 0 : 2) : dx > 0 ? 3 : 1;
  });
}
/** Four colours. A side without homes leaves its colour to guests. */
export function partiesOf(t: Town, b: Bld): Party[] {
  const sides = sidesOfTown(t);
  const seated = sides
    .filter(({ homes }) => homes.length)
    .sort((one, other) => floorsIn(other.homes) - floorsIn(one.homes))
    .slice(0, isGiantTrack(b) ? COLOURS.length : RACES.seated[b.work!.done]);
  const guests = partnersOf(t.map).map((partner) => PARTNER_NAMES[partner]);
  let guest = 0;
  return COLOURS.map((colour, i) => {
    const side = sides[i];
    return side?.homes.length
      ? { colour, ...side, hasSeats: seated.includes(side) }
      : { colour, who: guests[guest++ % guests.length], homes: [], rich: side?.rich ?? [], hasSeats: false };
  });
}
/** The homes that would keep the day in mind now, and for how many months. */
export function gladHomes(t: Town, b: Bld): Map<Bld, number> {
  const doors = doorsOf(t, b);
  const glad = new Map<Bld, number>();
  if (!doors.length || !hasRaces(b)) return glad;
  const near = stepsAround(t, doors, RACES.walk);
  const joined = distancesFromAll(t, doors);
  for (const { homes, rich, hasSeats } of partiesOf(t, b))
    for (const home of [...homes, ...rich]) {
      // Who has no meal has no mind for horses.
      if (home.hungry > 0) continue;
      const own = doorsOf(t, home);
      if (hasSeats && own.some((door) => joined.stepsTo(door) >= 0)) glad.set(home, RACES.joy.seat);
      else if (own.some((door) => near.has(door))) glad.set(home, RACES.joy.bank);
    }
  return glad;
}
/** For so long the picture shows the day. */
export const racesNow = (t: Town, b: Bld) =>
  !!b.races?.last && t.state.tick - b.races.last.tick < RACES.lasts;
export const priceOfRaces = (b: Bld) => (isGiantTrack(b) ? GIANT_RACES.price : RACES.price[b.work!.done]);
/** The player says whether there are races this year. */
export function setRaces(t: Town, b: Bld, on: boolean) {
  if (b.kind !== 'circus' && !isGiantTrack(b)) return;
  if (on) delete b.races?.off;
  else b.races = { ...b.races, off: true };
  t.revision++;
}
export function stepRaces(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== RACES.start) return;
  const b = circusOf(t);
  const { month, year } = today(t);
  if (!b || !hasRaces(b) || month !== RACES.month) return;
  if (b.races?.off) {
    // He said it for one year, whether anybody could have come or not.
    delete b.races.off;
    t.revision++;
    return;
  }
  if (!doorsOf(t, b).length) return;
  t.revision++;
  const say = (text: string) =>
    addNotice(t, t.state.freePlay!, 'news', `races-${year}`, text, tileAt(t, b.x + 1, b.y + 1));
  if (payDay(t, b) === undefined) return say(RACE_NEWS.poor);
  const glad = gladHomes(t, b);
  for (const [home, months] of glad) home.raceUntil = t.state.tick + months * MONTH;
  const { colour, who } = partiesOf(t, b)[tileHash(b.id, t.month()) % COLOURS.length];
  const sales = isGiantTrack(b) ? shopSales(t, b, raceGuests(b), WHOLE_TOWN) : 0;
  b.races = {
    ...b.races,
    last: { tick: t.state.tick, won: colour, homes: glad.size, ...(sales && { sales }) },
  };
  const told = RACE_NEWS.teams[taleOf(year)];
  if (sales) say(RACE_NEWS.great[Math.abs(year) % RACE_NEWS.great.length](colour, who, sales));
  else say((hasHorses(b) ? told : RACE_NEWS.onFoot)(colour, who));
  sendGuests(
    t,
    b,
    [...glad.keys()].filter(({ kind }) => kind === 'plot'),
  );
}
