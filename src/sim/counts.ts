// What a goal can ask of a whole year or of a great thing: loads that were made here, partners who bought, coins that were left
// over, a feast with its offering, the stages of a work, and people by the quality of their homes. Goals of a saga and the aims of
// a free town ask the same questions. Only two of them need a memory of their own, "counts" in the book of free play. A town
// without such a goal has none, and is saved as it always was.
import { BEAUTY } from '../data/beauty';
import type { CountName } from '../data/counts';
import { GOD_IDS, type God } from '../data/gods';
import { ALL_GOODS, LOAD } from '../data/goods';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import { TERRAIN } from '../data/terrain';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { beautyOf } from './beauty';
import { today } from './calendar';
import { coinTotal } from './coins';
import { elitesOf, liveLevel } from './elite';
import { greatsOf, isFinished } from './greatWorks';
import { doorsOf, isJoined, neighbours } from './ground';
import { eatsThreeFoods } from './meals';
import { unitsBought } from './resale';
import { ownShips } from './ships';
import type { Town } from './town';
import type { Bld, Good, Kind, Partner, YearCounts } from './types';

const YEAR = 12;
/** An offering belongs to the next feast within a year. */
export const OFFERING_LASTS = 12;
/** The level of a house that its panel calls "Great domus". */
const GREAT_DOMUS = 3;

/** From now on the town keeps these two lists. What it bought before this day and still has is known: see resale.ts. */
export function beginCounts(t: Town) {
  const { freePlay } = t.state;
  if (!freePlay || freePlay.counts) return;
  const counts: YearCounts = { bought: {}, feasts: {}, paid: takenSoFar(t) };
  for (const good of Object.keys(freePlay.trade.bought ?? {}) as Good[]) {
    const lots = freePlay.trade.bought![good]!;
    if (!unitsBought(freePlay.trade.bought, good, t.month())) continue;
    counts.bought[good] = Array.from({ length: YEAR }, (_, i) =>
      lots.reduce((sum, { month, units }) => sum + (month === t.month() - YEAR + 1 + i ? units : 0), 0),
    );
  }
  freePlay.counts = counts;
}
/** Units that came into the town for coins. */
export function noteBought(t: Town, good: Good, units: number) {
  const bought = t.state.freePlay?.counts?.bought;
  if (!bought) return;
  bought[good] ??= new Array(YEAR).fill(0);
  bought[good][YEAR - 1] += units;
}
/** On the same tick as the list of all goods: see beginMonth() in goods.ts. */
export function turnBought(t: Town) {
  for (const list of Object.values(t.state.freePlay?.counts?.bought ?? {})) {
    list.shift();
    list.push(0);
  }
}

/** The day of a feast: had the god his offering before it? That is a fact of this day. Whatever comes later changes nothing. */
export function countFeast(t: Town, god: God) {
  const { counts, gods } = t.state.freePlay!;
  const { last, favour } = gods ?? {};
  if (!counts || last?.god !== god || t.month() - last.month > OFFERING_LASTS) return;
  counts.feasts[god] = t.month();
  // The people have seen it, so nobody can take the offering back.
  if (favour?.god === god) favour.used = true;
}

/** Loads that were made here in the last twelve months. */
export function madeInYear(t: Town, good: Good): number {
  const sum = (list: number[] | undefined) => (list ?? []).reduce((all, units) => all + units, 0);
  const bought = sum(t.state.freePlay?.counts?.bought[good]);
  return Math.floor(Math.max(0, sum(t.state.flows[good]?.made) - bought) / LOAD);
}
/** A partner has paid for these at the edge of the map. */
export function countPaid(t: Town, partner: Partner, units: number) {
  const { counts } = t.state.freePlay!;
  if (!counts) return;
  const { year } = today(t);
  if (counts.paid?.year !== year) counts.paid = { year, units: {} };
  counts.paid.units[partner] = (counts.paid.units[partner] ?? 0) + units;
}
/** What each of them took since 1 January, as the book of trade has it: without the loads that are only promised to a cart. */
function takenSoFar(t: Town): NonNullable<YearCounts['paid']> {
  const { trade } = t.state.freePlay!;
  const { year } = today(t);
  const units: Partial<Record<Partner, number>> = {};
  if (trade.year === year)
    for (const partner of partnersOf(t.map)) {
      let took = Object.values(trade.done[partner].sold).reduce((a, b) => a + b, 0);
      for (const { trip } of t.state.walkers) {
        if (trip?.partner !== partner || trip.year !== year) continue;
        for (const { way, units: some, forOrder } of trip.stops) if (way === 'out' && !forOrder) took -= some;
        for (const [good, some] of Object.entries(trip.load))
          took -= some - (trip.ordered?.good === good ? trip.ordered.units : 0);
      }
      if (took > 0) units[partner] = took;
    }
  return { year, units };
}
/** Partners who took at least one load since 1 January. */
export function partnersThisYear(t: Town): number {
  const { counts } = t.state.freePlay!;
  const { year, units } = counts ? (counts.paid ?? { year: 0, units: {} }) : takenSoFar(t);
  return year === today(t).year ? Object.values(units).filter((some) => some >= LOAD).length : 0;
}
/** Coins that came in and did not go out in the last twelve months. Loans, gifts and rewards are no work of the town. */
const OWN_WORK = [
  'taxes',
  'sold',
  'gold',
  'silver',
  'wages',
  'upkeep',
  'building',
  'works',
  'bought',
  'interest',
] as const;
export const leftOverInYear = (t: Town) =>
  Math.floor(OWN_WORK.reduce((sum, kind) => sum + coinTotal(t, kind), 0));
/** Has this god had a feast with an offering since that month? */
export const hadFeast = (t: Town, god: God, since = 0) =>
  (t.state.freePlay?.counts?.feasts[god] ?? -1) >= since;
/** People in homes of this quality or a better one. */
export const peopleInHomes = (t: Town, quality: number) =>
  t
    .listOf('plot', ['plot'])
    .reduce((sum, { live, q, floors }) => sum + (live && q >= quality ? floors : 0), 0) * PEOPLE_PER_FLOOR;
export const greatHouses = (t: Town) => elitesOf(t).filter((b) => liveLevel(b) >= GREAT_DOMUS).length;
/** Finished stages of the best one of this kind: a port, a temple, a great work. */
export const stagesDone = (t: Town, kind: Kind) =>
  t.listOf(kind, [kind]).reduce((most, b) => Math.max(most, b.work?.done ?? 0), 0);
export const finishedGreats = (t: Town) => greatsOf(t).filter(isFinished).length;

const livingHomes = (t: Town) => t.listOf('plot', ['plot']).filter(({ live }) => live);
const isQuiet = (t: Town, home: Bld) =>
  t.peace.has(home.id) || !doorsOf(t, home).some((door) => t.busy[door]);

const WATER: number[] = [TERRAIN.water, TERRAIN.sea];
/** A landing stands in the water. Where a street joins it to the gate, somebody can walk to the boats. */
const hasStreetToWater = (t: Town) =>
  t.listOf('landing', ['landing']).some((b) => !b.site && isJoined(t, [t.map.gate], doorsOf(t, b))) ||
  t.state.roads.some(
    (road, tile) =>
      road > 0 &&
      neighbours(t, tile).some((next) => WATER.includes(t.map.terrain[next])) &&
      isJoined(t, [t.map.gate], [tile]),
  );

/** One number for each name. "since" is the month in which the goal was set: an older feast does not count. */
export function countNow(t: Town, name: CountName, since = 0): number {
  const [what, which] = name.split(':') as [string, string];
  switch (what) {
    case 'made':
      return madeInYear(t, which as Good);
    case 'feast':
      return Number(hadFeast(t, which as God, since));
    case 'stages':
      return stagesDone(t, which as Kind);
    case 'built':
      return t.listOf(which, [which as Kind]).filter(({ site }) => !site).length;
    case 'people':
      return peopleInHomes(t, Number(which));
    case 'partners':
      return partnersThisYear(t);
    case 'leftOver':
      return leftOverInYear(t);
    case 'greatWorks':
      return finishedGreats(t);
    case 'greatHouses':
      return greatHouses(t);
    case 'quietFine':
      return livingHomes(t).filter((home) => isQuiet(t, home) && beautyOf(t, home) >= BEAUTY.fine).length;
    case 'threeFoods':
      return livingHomes(t).filter(eatsThreeFoods).length;
    case 'waterStreet':
      return Number(hasStreetToWater(t));
    case 'ownShips':
      return ownShips(t).length;
  }
  throw new Error(`Nobody can count "${name}"`);
}

/** Is this, from a save, such a book? */
export function areCountsWhole(counts: unknown): counts is YearCounts {
  const { bought, feasts, paid } = (counts ?? {}) as YearCounts;
  const isBook = (book: unknown) => typeof book === 'object' && book !== null && !Array.isArray(book);
  return (
    isBook(bought) &&
    isBook(feasts) &&
    (paid === undefined ||
      (isBook(paid) &&
        Number.isInteger(paid.year) &&
        isBook(paid.units) &&
        Object.entries(paid.units).every(
          ([partner, units]) => Object.hasOwn(PARTNER_DEFS, partner) && Number.isFinite(units) && units >= 0,
        ))) &&
    Object.entries(bought).every(
      ([good, list]) =>
        ALL_GOODS.includes(good as Good) &&
        Array.isArray(list) &&
        list.length === YEAR &&
        list.every((units) => Number.isFinite(units) && units >= 0),
    ) &&
    Object.entries(feasts).every(
      ([god, month]) => GOD_IDS.includes(god as God) && Number.isInteger(month) && month >= 0,
    )
  );
}
