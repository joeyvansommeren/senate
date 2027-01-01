// The day of the races, once a year. Everybody who is joined to the circus by street and has a seat keeps it in mind for some months,
// and also an afternoon at the theatre: these are two memories. It costs coins, or the player says no.
import { COLOURS, type Colour, RACES, taleOf } from '../data/circus';
import { tileHash } from '../data/hash';
import { RACE_NEWS, SIDE_NAMES } from '../data/text/circus';
import { PARTNER_NAMES } from '../data/text/rules';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { districtAt, districtsOf } from './districts';
import { elitesOf, liveLevel } from './elite';
import { distancesFromAll, doorsOf, stepsAround, tileAt, xyOf } from './ground';
import { sendGuests } from './people';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

export const circusOf = (t: Town): Bld | undefined => t.listOf('circus', ['circus'])[0];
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
    .slice(0, RACES.seated[b.work!.done]);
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
  if (!doors.length || !b.work!.done) return glad;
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
export const priceOfRaces = (b: Bld) => RACES.price[b.work!.done];
/** The player says whether there are races this year. */
export function setRaces(t: Town, b: Bld, on: boolean) {
  if (b.kind !== 'circus') return;
  if (on) delete b.races?.off;
  else b.races = { ...b.races, off: true };
  t.revision++;
}
export function stepRaces(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== RACES.start) return;
  const b = circusOf(t);
  const { month, year } = today(t);
  if (!b?.work?.done || month !== RACES.month) return;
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
  const coins = priceOfRaces(b);
  if (t.state.money - coins < t.creditLimit) return say(RACE_NEWS.poor);
  t.state.money -= coins;
  note(t, 'works', -coins);
  const glad = gladHomes(t, b);
  for (const [home, months] of glad) home.raceUntil = t.state.tick + months * MONTH;
  const { colour, who } = partiesOf(t, b)[tileHash(b.id, t.month()) % COLOURS.length];
  b.races = { ...b.races, last: { tick: t.state.tick, won: colour, homes: glad.size } };
  const told = RACE_NEWS.teams[taleOf(year)];
  say((b.work.done < RACES.teams ? RACE_NEWS.onFoot : told)(colour, who));
  sendGuests(
    t,
    b,
    [...glad.keys()].filter(({ kind }) => kind === 'plot'),
  );
}
