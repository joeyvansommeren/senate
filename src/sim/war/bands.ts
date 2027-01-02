// Bands: sixteen workers of one part of the town, each with a home, a name and a trade. They are called out of their workshops, and the
// panel says before that which ones will stand still.
import { STAFF_GROUPS } from '../../data/buildings';
import { FAMILY_NAMES_ALL } from '../../data/families';
import { textHash } from '../../data/hash';
import { WORKERS_PER_FLOOR } from '../../data/homes';
import type { Piece } from '../../data/war/pieces';
import { BANDS, FIGHT } from '../../data/war/rules';
import { type OurUnit, sizeOf, UNITS } from '../../data/war/units';
import { countPeople } from '../homes';
import { jobsOf, planStaff, shareWorkers } from '../staff';
import type { Town } from '../town';
import type { Band, Bld, Kind, Man, WarBook } from '../types';
import { drillLeft, isArmed, lacksOf, wantsOf, warOf } from './book';

export const FIRST_NAMES_COUNT = 20;

const trades = (t: Town): Kind[] => {
  const kinds = new Set(Object.values(STAFF_GROUPS).flat());
  // A place with ten hands gives ten times as many men as one with one.
  const now = t.state.blds
    .filter((b) => b.staffed && kinds.has(b.kind))
    .flatMap((b) => new Array<Kind>(Math.max(0, jobsOf(t, b))).fill(b.kind));
  return now.length ? now : ['store'];
};

/** Homes with a man to spare, the nearest to this one first. A home gives one man for each floor, and no more. */
function* menNear(t: Town, from: Bld | undefined, used: Map<number, number>): Generator<Bld> {
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live && !b.site);
  const way = (b: Bld) => (from ? Math.abs(b.x - from.x) + Math.abs(b.y - from.y) : 0);
  homes.sort((a, b) => way(a) - way(b) || a.id - b.id);
  for (const home of homes) for (let n = used.get(home.id) ?? 0; n < home.floors; n++) yield home;
}
const usedHomes = (bands: Band[]) => {
  const used = new Map<number, number>();
  for (const { men } of bands) for (const { home } of men) used.set(home, (used.get(home) ?? 0) + 1);
  return used;
};

/** Fills the places of a band with its neighbours. */
function fill(t: Town, band: Band) {
  const book = warOf(t)!;
  const size = sizeOf(band.unit);
  if (band.men.length >= size) return;
  const from = t.bld(band.men[0]?.home) ?? startOf(t, book.bands);
  const kinds = trades(t);
  for (const home of menNear(t, from, usedHomes(book.bands))) {
    if (band.men.length >= size) return;
    // The number of his place, so that two men of one home are two.
    const n = textHash(home.id, band.id, band.men.length, t.month());
    band.men.push({
      home: home.id,
      first: n % FIRST_NAMES_COUNT,
      family: home.family ?? (n >>> 5) % FAMILY_NAMES_ALL.length,
      trade: kinds[(n >>> 9) % kinds.length],
    });
  }
}
/** People who could row: three of each floor, without those who stand in a band. someMen() finds them all. */
export function countRowers(t: Town): number {
  const used = usedHomes(warOf(t)!.bands);
  return t.state.blds.reduce(
    (sum, b) =>
      b.kind === 'plot' && b.live && !b.site
        ? sum + Math.max(0, b.floors - (used.get(b.id) ?? 0)) + (WORKERS_PER_FLOOR - 1) * b.floors
        : sum,
    0,
  );
}
/** So many people of the town who row today: a few from each street near the shed, and nobody who stands in a band. */
export function someMen(t: Town, count: number, seed: number): Man[] {
  const [shed] = t.listOf('ship sheds', ['shipshed']);
  const men: Man[] = [];
  const used = usedHomes(warOf(t)!.bands);
  // One for each floor, as for a band. In a small town a second and a third one of a floor work too, and come as well.
  for (let round = 0; round < WORKERS_PER_FLOOR && men.length < count; round++) {
    const taken = round ? new Map<number, number>() : used;
    for (const home of menNear(t, shed, taken)) {
      if (men.length >= count) break;
      const n = textHash(home.id, 'rows', men.length, seed);
      men.push({
        home: home.id,
        first: n % FIRST_NAMES_COUNT,
        family: home.family ?? (n >>> 5) % FAMILY_NAMES_ALL.length,
        trade: 'shipshed',
      });
    }
  }
  return men;
}
/** Where the next band begins: the home that is farthest from the other bands, so that each part of the town has its own. */
function startOf(t: Town, bands: Band[]): Bld | undefined {
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live && !b.site);
  const others = bands.flatMap(({ men }) => t.bld(men[0]?.home) ?? []);
  if (!others.length) {
    const [armoury] = t.listOf('armouries', ['armoury']);
    return homes.reduce<Bld | undefined>(
      (best, b) => (!best || (armoury && gap(b, armoury) < gap(best, armoury)) ? b : best),
      undefined,
    );
  }
  const room = (b: Bld) => Math.min(...others.map((o) => gap(b, o)));
  return homes.reduce<Bld | undefined>((best, b) => (!best || room(b) > room(best) ? b : best), undefined);
}
const gap = (a: Bld, b: Bld) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export const hasArmoury = (t: Town) => t.listOf('armouries', ['armoury']).some((b) => !b.site);
export const mostBands = (t: Town) => Math.min(BANDS.most, Math.floor(countPeople(t) / BANDS.people));
export type BandProblem = 'peace' | 'armoury' | 'full' | 'field' | 'veterans';
export function bandProblem(t: Town, unit: OurUnit): BandProblem | undefined {
  const book = warOf(t);
  if (!book || !isArmed(t)) return 'peace';
  if (!hasArmoury(t)) return 'armoury';
  if (book.bands.length >= mostBands(t)) return 'full';
  if (unit === 'veteran' && book.bands.filter((b) => b.unit === unit).length >= (book.veterans ?? 0))
    return 'veterans';
  if (UNITS[unit].drill && !t.listOf('drill fields', ['drillfield']).some((b) => !b.site)) return 'field';
  return undefined;
}
/** Sixteen people say yes. Nobody leaves his work for it yet. */
export function formBand(t: Town, unit: OurUnit): Band | undefined {
  if (bandProblem(t, unit)) return undefined;
  const book = warOf(t)!;
  const signs = new Set(book.bands.map(({ sign }) => sign));
  const sign = Array.from({ length: BANDS.most }, (_, i) => i).find((i) => !signs.has(i))!;
  const band: Band = { id: t.state.next++, unit, sign, men: [], arms: {}, drill: 0, skill: 0 };
  fill(t, band);
  book.bands.push(band);
  dealPieces(t);
  // Outside of winter half of them drill from today on.
  shareWorkers(t);
  t.revision++;
  return band;
}
/** They go home. Their arms go back to the armoury. */
export function dropBand(t: Town, id: number) {
  const book = warOf(t);
  const band = book?.bands.find((b) => b.id === id);
  if (!book || !band || book.fight) return;
  for (const [piece, n] of Object.entries(band.arms) as [Piece, number][]) book.pieces[piece] += n;
  book.bands = book.bands.filter((b) => b !== band);
  dealPieces(t);
  shareWorkers(t);
  t.revision++;
}

/** What lies in the armoury goes to the men who have nothing, the oldest band first. */
export function dealPieces(t: Town) {
  const book = warOf(t);
  if (!book) return;
  for (const band of book.bands)
    for (const { piece, men } of lacksOf(band)) {
      const some = Math.min(men, book.pieces[piece]);
      if (!some) continue;
      book.pieces[piece] -= some;
      band.arms[piece] = (band.arms[piece] ?? 0) + some;
    }
}

/** Who goes leaves his arms. */
export function handIn(book: WarBook, band: Band) {
  for (const piece of Object.keys(band.arms) as Piece[]) {
    const more = band.arms[piece]! - wantsOf(band.unit, piece, band.men.length);
    if (more <= 0) continue;
    band.arms[piece]! -= more;
    book.pieces[piece] += more;
  }
}

/** Those of a band whose home still stands. */
export function whoLives(t: Town, { men }: Band): Man[] {
  const room = new Map<number, number>();
  return men.filter(({ home }) => {
    const b = t.bld(home);
    const n = (room.get(home) ?? 0) + 1;
    room.set(home, n);
    return !!b?.live && n <= b.floors;
  });
}
/** Who moved away, or whose home burned down, leaves the band and his arms. */
function leaveLost(t: Town, book: WarBook, band: Band) {
  const before = band.men.length;
  band.men = whoLives(t, band);
  if (band.men.length < before) handIn(book, band);
}
/** Another family moves in on this plot. Who lived there before took his grief, his wounds and his place in a band along. */
export function familyMovedIn(t: Town, home: Bld) {
  const book = t.state.freePlay?.war;
  if (!book) return;
  for (const man of book.stone) if (man.home === home.id) man.moved = true;
  book.hurt = book.hurt.filter((one) => one.home !== home.id);
  for (const band of book.bands) {
    const before = band.men.length;
    band.men = band.men.filter((man) => man.home !== home.id);
    if (band.men.length < before) handIn(book, band);
  }
}
/** The day has come: those of these bands who still live here. */
export function whoStands(t: Town, bands: Band[]): Band[] {
  for (const band of bands) leaveLost(t, warOf(t)!, band);
  return bands.filter(({ men }) => men.length > 0);
}
/** On the first of the month: who moved away leaves the band, and a neighbour takes his place. */
export function lookAtBands(t: Town) {
  const book = warOf(t)!;
  for (const band of book.bands) {
    if (band.called) continue;
    leaveLost(t, book, band);
    if (isArmed(t)) fill(t, band);
  }
  dealPieces(t);
}

/** The men leave their work, or go back to it. */
export function callBands(t: Town, bands: Band[], on: boolean) {
  for (const band of bands) {
    if (on) band.called = true;
    else delete band.called;
  }
  shareWorkers(t);
  t.revision++;
}

/** Which places would stand still if these bands left now. It looks at the plan of the whole town, with them and without them. */
export function whatStops(t: Town, bands: Band[]): Kind[] {
  const wanted = bands.filter((b) => !b.called);
  if (!wanted.length) return [];
  const before = planStaff(t).staffed;
  for (const b of wanted) b.called = true;
  try {
    const after = planStaff(t).staffed;
    return t.state.blds.filter((b) => before.has(b.id) && !after.has(b.id)).map((b) => b.kind);
  } finally {
    for (const b of wanted) delete b.called;
  }
}
export const learn = (band: Band) => {
  band.skill = Math.min(FIGHT.skill.most, band.skill + 1);
};
/** The band wants a drill, and there is no field for it. */
export const lacksField = (t: Town, band: Band) =>
  drillLeft(band) > 0 && !t.listOf('drill fields', ['drillfield']).some((b) => !b.site && !b.paused);
