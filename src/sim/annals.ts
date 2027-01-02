// The annals: on the first of January the year that ended gets a line and three numbers. Its picture belongs to the
// browser and not to the town: see src/ui/annals.ts.

import {
  ANNAL_LINES,
  type AnnalLine,
  FULL_CHEST,
  GREW,
  MAY_RETURN,
  RETURNS_AFTER,
  SHRANK,
  SOLD_MORE,
} from '../data/annals';
import { isDistrictName } from '../data/districts';
import { MOST_FAMILIES } from '../data/families';
import { GOD_IDS, type God, godOf } from '../data/gods';
import { LOAD } from '../data/goods';
import { HANDSOME } from '../data/homes';
import { FREE_PLAY_START } from '../data/modes';
import { RANKS, type RankDef } from '../data/rank';
import { ANNAL_WORDS, quietNames, ROME_LINES, theatreYear } from '../data/text/annals';
import { SHOWS } from '../data/theatre';
import { withPartners } from '../data/trade';
import { ENEMIES } from '../data/war/enemies';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { coinFace } from './coin';
import { dealFor } from './contracts';
import { favoursDone } from './favours';
import { riverNow } from './flood';
import { godTemples } from './gods';
import { hasPaidGold } from './gold';
import { flow } from './goods';
import { countPeople } from './homes';
import { FAMILY } from './names';
import { rankOf } from './rank';
import type { Town } from './town';
import { isSentInTime } from './townOrder';
import { paidUnits } from './trade';
import type {
  AnnalYear,
  CouncilWork,
  FavourId,
  FreePlay,
  MapDef,
  Notice,
  PastRaid,
  QuarrelEnd,
} from './types';

/** The first opening can lose the year's line to greater news. It never moves to a later year. */
export function recordOpening(t: Town, work: keyof NonNullable<FreePlay['opened']>) {
  const book = t.state.freePlay;
  if (!book) return;
  book.opened ??= {};
  book.opened[work] ??= today(t).year;
}

/** What a condition may look at. */
interface YearFacts {
  t: Town;
  book: FreePlay;
  /** The year that ended, and the one before it. */
  year: Omit<AnnalYear, 'line'>;
  before?: AnnalYear;
  /** Did the sign writer paint a notice with this key in the year? In these months, if they are given. */
  painted: (key: string, months?: number[]) => boolean;
}

const WINTER = [12, 1, 2];
const NO_FOOD = ['foodFirst', 'foodLast'];

/** The town has this rank now. As each rank stands in the book once, that is the year in which it came. A town that rose
 * twice in one year writes down the higher one. */
const isRank =
  (id: RankDef['id']) =>
  ({ t }: YearFacts) =>
    RANKS[rankOf(t) - 1]?.id === id;

/** The council asked for it, and in this year it was finished. The book of a year is closed on the first of January, so its
 * January lies twelve months back. */
const isAsked =
  (work: CouncilWork) =>
  ({ t, book: { council } }: YearFacts) =>
    !!council?.stones.some((stone) => stone.work === work && stone.month >= t.month() - 12);

/** The town kept its word. In a year with greater news the line waits for the next one. */
const isFavour =
  (id: FavourId) =>
  ({ t }: YearFacts) =>
    favoursDone(t).includes(id);

/** Somebody came to this town in the year that ended: see data/visits.ts. */
function cameThisYear({ t, book }: YearFacts, id: 'boatman' | 'wolf') {
  const event = book.news?.events[id];
  return (event?.state === 'said' || event?.state === 'over') && event.at >= t.month() - 12;
}

const HAPPENED: Record<AnnalLine, (f: YearFacts) => boolean> = {
  vicus: isRank('vicus'),
  forum: isRank('forum'),
  praefectura: isRank('praefectura'),
  municipium: isRank('municipium'),

  comfort: ({ painted }) => painted('deed-comfort'),
  favourTable: isFavour('table'),
  favourWinter: isFavour('winter'),
  favourDoors: isFavour('doors'),
  favourKilns: isFavour('kilns'),
  contractKept: ({ t, book: { contracts, order } }) =>
    !!contracts?.deal &&
    !!order &&
    order.due === contracts.deal.firstDue + 12 &&
    order.due === t.month() - 1 &&
    !!dealFor(t, order) &&
    isSentInTime(t, order),
  contractBroken: ({ t, book }) => book.contracts?.broken === t.month() - 1,
  order: ({ t, book: { order } }) =>
    !!order && isSentInTime(t, order) && order.due > t.month() - 12 && order.due <= t.month(),
  barge: ({ painted }) => painted('deed-barge'),
  table: ({ painted }) => painted('deed-table'),
  ten: ({ painted }) => painted('deed-years'),
  thousand: ({ year, before }) => passes(1000, year, before),

  winter: ({ painted }) => NO_FOOD.some((key) => painted(key, WINTER)) && painted('foodLast'),
  hunger: ({ painted }) => painted('foodLast'),
  debt: ({ painted }) => painted('credit'),
  trustLeft: ({ t, book }) => !!book.trust?.left && book.trust.left.month > t.month() - 12,
  trustStayed: ({ book, painted }) => !!book.trust && painted('trust-stayed'),
  left: ({ year, before }) => !!before && year.people < before.people * (1 - SHRANK),

  boatman: (f) => cameThisYear(f, 'boatman'),
  wolf: (f) => cameThisYear(f, 'wolf'),

  // In a year with greater news it waits for the next one.
  coin: ({ t }) => !!coinFace(t),
  theatre: ({ t }) =>
    t.rules.theatre &&
    t
      .listOf('theatre', ['theatre'])
      .some((b) => (b.theatre?.last?.tick ?? -Infinity) >= t.state.tick - 12 * MONTH),
  councilTheatre: isAsked('theatre'),
  councilFood: isAsked('food'),
  councilTemple: isAsked('temple'),
  councilHall: isAsked('marketHall'),
  councilAqueduct: isAsked('aqueduct'),
  councilPipe: isAsked('pipe'),
  councilLargeBaths: isAsked('largeBaths'),
  councilBridge: isAsked('bridge'),
  councilBaths: isAsked('baths'),
  councilFountain: isAsked('fountain'),
  councilWatch: isAsked('watch'),
  councilSquare: isAsked('square'),
  councilGarden: isAsked('garden'),
  councilStatue: isAsked('statue'),

  oaks: ({ painted }) => painted('deed-oaks'),
  shearing: ({ painted }) => painted('deed-shearing'),
  gold: ({ t }) => hasPaidGold(t),
  bridge: ({ painted }) => painted('deed-bridge'),
  first: ({ before }) => !before,
  greatBronze: ({ painted }) => painted('great-bronzeOpening'),
  greatTemple: ({ painted }) => painted('great-templeFeast'),
  circus: ({ painted }) => painted('great-circusStone'),
  lighthouse: ({ painted }) => painted('great-lightFire'),
  greatSundial: ({ painted }) => painted('great-sundialLines'),
  roundTomb: ({ painted }) => painted('great-tombGarden'),
  library: ({ painted }) => painted('great-libraryOpening'),
  basilica: ({ painted }) => painted('great-forumOpening'),
  amphitheatre: ({ painted }) => painted('great-bowlAwning'),
  colosseum: ({ painted }) => painted('great-coloOpening'),
  greatCircus: ({ painted }) => painted('great-circBox'),
  fountainWall: ({ painted }) => painted('great-wallWater'),
  peaceAltar: ({ painted }) => painted('great-altarColours'),
  greatArch: ({ painted }) => painted('great-archReliefs'),
  temple: ({ book, year }) => book.opened?.temple === year.year,
  ...godYears(),
  quarrelPeace: isQuarrelOver('peace'),
  quarrelWon: isQuarrelOver('won'),
  quarrelLost: isQuarrelOver('lost'),
  quarrelTired: isQuarrelOver('tired'),
  seaLost: isRaid(true, 'lost', 'home', 'give'),
  seaWon: isRaid(true, 'won'),
  seaTalk: isRaid(true, 'talk'),
  raidLost: isRaid(false, 'lost', 'home', 'give'),
  raidWon: isRaid(false, 'won'),
  raidTalk: isRaid(false, 'talk'),
  raidPaid: (facts) => isRaid(false, 'pay')(facts) || isRaid(true, 'pay')(facts),
  fiveHundred: ({ year, before }) => passes(500, year, before),
  grew: ({ year, before }) =>
    !!before && year.people >= before.people * (1 + GREW.part) && year.people >= before.people + GREW.people,
  baths: ({ book, year }) => book.opened?.baths === year.year,
  channel: ({ book, year }) => book.opened?.channel === year.year,
  sold: ({ year, before }) =>
    !!before && year.sold >= SOLD_MORE.loads * LOAD && year.sold >= before.sold * SOLD_MORE.times,
  chest: ({ year }) => year.coins >= FULL_CHEST,
  cloth: ({ t }) => flow(t, 'cloth').made > 0,
  stone: ({ t }) => t.state.roads.some((road) => road === 3),

  river: ({ t }) => riverNow(t) === 'mud' && t.month() - t.state.freePlay!.flood!.last! < 12,
  storm: ({ t }) => t.month() - (t.state.freePlay?.storm?.last ?? Number.NEGATIVE_INFINITY) < 12,
  snow: ({ t, painted }) => !!t.state.freePlay?.snow && painted('snow'),

  // A saga lives in other years than those of these lines.
  rome: ({ t, year }) => !t.state.freePlay?.years && year.year in ROME_LINES,
  quietWell: () => true,
  quietRoof: () => true,
  quietRain: () => true,
  quietNames: () => true,
  quietStreet: () => true,
  quietBread: () => true,
};
/** The last raid of this year ended like this, on the road or from the water. */
function isRaid(byBoat: boolean, ...hows: PastRaid['how'][]) {
  return ({ t }: YearFacts) =>
    !!t.state.freePlay?.war?.past.some(
      ({ who, how, month }) =>
        month >= t.month() - 12 && hows.includes(how) && !!ENEMIES[who].water === byBoat,
    );
}
function isQuarrelOver(end: QuarrelEnd) {
  return ({ t }: YearFacts) =>
    !!t.state.freePlay?.war?.settled?.some(({ how, month }) => month >= t.month() - 12 && how === end);
}
/** The year is over, so the last twelve months are all of it. */
function godYears() {
  const opened = (god: God) => (f: YearFacts) =>
    godTemples(f.t).some((b) => godOf(b) === god && (b.god!.opened ?? -12) >= f.t.month() - 12);
  return Object.fromEntries(GOD_IDS.map((god) => [god, opened(god)])) as Record<
    God,
    (f: YearFacts) => boolean
  >;
}
const passes = (people: number, year: { people: number }, before?: AnnalYear) =>
  year.people >= people && (before?.people ?? 0) < people;

/** Months of the year, 1 to 12, in which a notice was painted, are counted back from the first of January. */
function wasPainted(t: Town, notices: Notice[], key: string, months?: number[]) {
  const now = t.state.tick;
  return notices.some((notice) => {
    if (notice.key !== key || now - notice.tick > 12 * MONTH) return false;
    const month = 12 - Math.floor((now - notice.tick) / MONTH);
    return !months || months.includes(month);
  });
}

/** The first line that is true and does not stand in the book yet. */
function chooseLine(f: YearFacts, annals: AnnalYear[]): AnnalLine {
  const isFree = (line: AnnalLine) => {
    const used = annals.map((year) => year.line).lastIndexOf(line);
    if (used < 0) return true;
    return MAY_RETURN.includes(line) && (line === 'rome' || annals.length - used > RETURNS_AFTER);
  };
  return ANNAL_LINES.find((line) => isFree(line) && HAPPENED[line](f)) ?? 'quietWell';
}

/** The page a free town had just closed when this happened. */
export function annalDate(month: number) {
  const count = FREE_PLAY_START.month - 1 + month;
  return { year: FREE_PLAY_START.year + Math.floor(count / 12), month: (count % 12) + 1 };
}

/** Two January entries in a home, even if its quality changed. Also checked when opening an old offer. */
export function familyInBoth(annals: AnnalYear[] | undefined, month: number) {
  const { year } = annalDate(month);
  const a = annals?.find((one) => one.year === year - 2)?.household;
  const b = annals?.find((one) => one.year === year - 1)?.household;
  if (typeof a?.to === 'number' && typeof b?.to === 'number' && a.family === b.family) return b.family;
}

/** Pinning a second family replaces the first. Only the player changes the pin. */
export function pinFamily(t: Town, id: number) {
  const book = t.state.freePlay;
  const home = t.bld(id);
  if (!book || !home?.live || home.family === undefined) return;
  if (book.pin?.family === home.family) delete book.pin;
  else book.pin = { family: home.family, q: home.q };
  t.revision++;
}

function household(t: Town, book: FreePlay): AnnalYear['household'] {
  if (!book.pin) return;
  const { family, q: from } = book.pin;
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.live && b.family === family);
  if (home && !home.site) {
    book.pin = { family, q: home.q };
    return { family, from, to: home.q };
  }
  if (
    home ||
    book.ruins?.some((r) => r.family === family && r.floors) ||
    book.homeless?.some((one) => one.family === family)
  )
    return { family, from, to: 'tents' };
  delete book.pin;
  return { family, from, to: 'left' };
}

/** Closes the book of a year. Call this while the trade of that year can still be counted. */
export function writeYear(t: Town, year: number) {
  const book = t.state.freePlay!;
  const annals = book.annals ?? [];
  const numbers = {
    year,
    people: countPeople(t),
    coins: Math.floor(t.state.money),
    // What a merchant only asked for is no sale.
    sold: Math.round(paidUnits(t)),
  };
  const notices = [...book.wall, ...book.queue];
  const line = chooseLine(
    {
      t,
      book,
      year: numbers,
      before: annals.at(-1),
      painted: (key, months) => wasPainted(t, notices, key, months),
    },
    annals,
  );
  const show = line === 'theatre' ? showOfYear(t) : undefined;
  const family = household(t, book);
  book.annals = [
    ...annals,
    { ...numbers, line, ...(show && { show }), ...(family && { household: family }) },
  ];
}

/** What the line about the theatre says stays true when the town forgets the show. */
function showOfYear(t: Town): AnnalYear['show'] {
  const last = t.listOf('theatre', ['theatre'])[0]?.theatre?.last;
  if (!last) return;
  const most = [...last.districts].sort((a, b) => b.people - a.people)[0];
  return {
    kind: last.show,
    people: last.locals + last.strangers,
    ...(most?.name && { district: most.name }),
  };
}

/** The words of a year. Empty for a line that this version of the game does not know. */
export const annalWords = (
  { line, year, show }: Pick<AnnalYear, 'line' | 'year' | 'show'>,
  map: Pick<MapDef, 'partners'> = {},
  family = FAMILY,
): string =>
  withPartners(
    map,
    line === 'theatre' && show
      ? theatreYear(show)
      : line === 'rome'
        ? (ROME_LINES[year] ?? '')
        : line === 'quietNames'
          ? quietNames(family)
          : ((ANNAL_WORDS as Record<string, string>)[line] ?? ''),
  );

const isNumber = Number.isFinite;
const isShowOfYear = (show: AnnalYear['show'] | null) =>
  !!show &&
  Object.hasOwn(SHOWS, show.kind) &&
  Number.isInteger(show.people) &&
  show.people >= 0 &&
  (show.district === undefined || isDistrictName(show.district));
const quality = (n: number) => Number.isInteger(n) && n >= 0 && n <= HANDSOME;
function isHousehold(one: AnnalYear['household']) {
  if (one === undefined) return true;
  return (
    !!one &&
    Number.isInteger(one.family) &&
    one.family >= 0 &&
    one.family < MOST_FAMILIES &&
    quality(one.from) &&
    (one.to === 'left' || one.to === 'tents' || quality(one.to))
  );
}
/** Are these years, from a save, whole? They stand in their order, and each of them once. */
export const areAnnals = (annals: unknown): annals is AnnalYear[] =>
  Array.isArray(annals) &&
  annals.every(
    (one: AnnalYear | null, i) =>
      Number.isInteger(one?.year) &&
      [one!.people, one!.coins, one!.sold].every(isNumber) &&
      typeof one!.line === 'string' &&
      (one!.show === undefined || (one!.line === 'theatre' && isShowOfYear(one!.show))) &&
      isHousehold(one!.household) &&
      (i === 0 || one!.year > annals[i - 1].year),
  );
