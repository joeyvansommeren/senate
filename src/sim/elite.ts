// The houses of rich families: what each level asks, and how a house rises, falls, stands empty and fills again. They give no hands:
// their people never stand in "floors", so no rule for homes, workers or meals counts them by accident. All numbers are in
// data/elite.ts. What the servant fetches and what the house uses up is in eliteTable.ts.

import { BEAUTY } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import {
  BEST_HOUSE,
  ELITE,
  ELITE_LEVELS,
  type EliteLevel,
  type EliteNeed,
  type EliteWare,
  LIKED,
  LIKED_WARES,
  type LikedWare,
  WARES,
} from '../data/elite';
import { GOD_HOUSES } from '../data/gods';
import { TOMB } from '../data/greatWorks';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import { ELITE_WORDS } from '../data/text/elite';
import { reachOfShow } from '../data/theatre';
import { MONTH, SCHEDULE } from '../data/year';
import { isCold } from './baths';
import { beautyAt, beautyOf, careChanged } from './beauty';
import { publicWater } from './beautyCare';
import { foodInReach, hasDishes, isFed, kindsEaten, tableOf } from './eliteTable';
import { homesWithin, isOpen } from './errands';
import { foodMonths } from './goods';
import {
  doorsAt,
  doorsOf,
  dryPlaces,
  isJoined,
  stepsAround,
  tileAt,
  tilesIn,
  towerReaches,
  wallGap,
} from './ground';
import { countFloors, nameFamily } from './homes';
import { sendFamily } from './people';
import { quarryBank } from './quarry';
import { rankOf } from './rank';
import { remembersRace, remembersShow } from './shows';
import { addNotice } from './story/wall';
import { moreSteps } from './sundial';
import { savesOnRooms, tooHeavy } from './taxes';
import { theatreOf } from './theatre';
import { staysForTomb } from './tomb';
import type { Town } from './town';
import type { Bld, EliteHouse, Kind } from './types';
import { hasTempleRoof, waterSupply } from './works';

// ---------- all houses of the town ----------
export const elitesOf = (t: Town) => t.listOf('elite', ['elite']);
export const isShut = (b: Bld) => b.house?.shut !== undefined;
/** The level at which people live there now. 0: a plot without a house, or a house with its shutters closed. */
export const liveLevel = (b: Bld): EliteLevel => (b.house && !isShut(b) ? b.house.level : 0);
const liveDef = (b: Bld) => ELITE_LEVELS[liveLevel(b)];

export const peopleInHouses = (t: Town) => elitesOf(t).reduce((sum, b) => sum + liveDef(b).people, 0);
/** Units of food that they eat in a month. The street eats one for each floor. */
export const mealsOfHouses = (t: Town) => elitesOf(t).reduce((sum, b) => sum + liveDef(b).food, 0);
/** Units of all else that they use in a month. */
export function houseTakes(t: Town): Record<EliteWare, number> {
  const takes = { pottery: 0, cloth: 0, wine: 0, oil: 0 };
  for (const b of elitesOf(t))
    for (const good of WARES) takes[good] += (liveDef(b).pack[good] ?? 0) / ELITE.packMonths;
  return takes;
}
/** Do they have this on the table now? */
export const enjoys = (b: Bld, good: LikedWare) => liveLevel(b) > 0 && !!b.house?.left[good];
/** Units of it that all houses use in a month, if they have it. */
export const likedAMonth = (t: Town, good: LikedWare) =>
  elitesOf(t).reduce((sum, b) => sum + (enjoys(b, good) ? LIKED[good].pack / ELITE.packMonths : 0), 0);
export const houseTax = (b: Bld) =>
  b.site
    ? 0
    : liveDef(b).tax + LIKED_WARES.reduce((sum, good) => sum + (enjoys(b, good) ? LIKED[good].coins : 0), 0);

// ---------- the plot ----------
/** So many people in common homes for one house more than there may be now. */
const commonPeople = (t: Town) => countFloors(t) * PEOPLE_PER_FLOOR;
export const eliteLimit = (t: Town) =>
  Math.min(ELITE.most, Math.max(1, Math.floor(commonPeople(t) / ELITE.peopleEach)));
/** The house of the old patron has its place among them. */
export const eliteCount = (t: Town) => t.listOf('rich houses', ['elite', 'patron']).length;
export const offersElite = (t: Town) =>
  !!t.state.freePlay && t.rules.elite && t.rules.vines && rankOf(t) >= ELITE.rank;
export function eliteProblem(t: Town): 'closed' | 'limit' | undefined {
  if (!offersElite(t)) return 'closed';
  if (eliteCount(t) >= eliteLimit(t)) return 'limit';
}
export const eliteLimitWords = (t: Town) => {
  const next = eliteCount(t) + 1;
  return next > ELITE.most ? ELITE_WORDS.most : ELITE_WORDS.limit(next * ELITE.peopleEach);
};
export const newHouse = (): EliteHouse => ({ level: 0, good: 0, bad: 0, left: {}, ate: {}, gave: 0 });

// ---------- the pipe ----------
/** Pipes drink after the fountains and the baths, and before the gardens: so a new fountain can dry a court, and never the other way
 * round. The oldest house comes first. */
function pipes(t: Town) {
  const houses = elitesOf(t).filter((b) => liveLevel(b) >= ELITE.pipe.from);
  const given = new Set<number>();
  let left = waterSupply(t) - publicWater(t);
  for (const b of houses)
    if (left >= ELITE.pipe.water && towerReaches(t, b.x, b.y)) {
      given.add(b.id);
      left -= ELITE.pipe.water;
    }
  return { given, left };
}
export const waterOfHouses = (t: Town) => (elitesOf(t).length ? pipes(t).given.size * ELITE.pipe.water : 0);
function hasPipe(t: Town, b: Bld) {
  const { given, left } = pipes(t);
  if (liveLevel(b) >= ELITE.pipe.from) return given.has(b.id);
  return left >= ELITE.pipe.water && towerReaches(t, b.x, b.y);
}

// ---------- what a level asks ----------
/** Who gives it. The first one is the tool that the panel offers. Each god has an altar and a roof as good as those of Ceres. */
export const ELITE_GIVERS: Record<'water' | 'shrine' | 'baths', Kind[]> = {
  water: ['fountain', 'fountainWall', 'well'],
  shrine: ['shrine', 'temple', ...GOD_HOUSES],
  baths: ['baths', 'largeBaths'],
};
/** Everything that a house of this level asks, the first thing first. A Fine place is Pleasant too, so only the last word counts. */
export function asksOf(level: number): EliteNeed[] {
  const defs = ELITE_LEVELS.slice(1, level + 1);
  const beauty: EliteNeed[] = ['pleasant', 'fine', 'splendid'];
  const place = defs.flatMap((def) => def.place);
  const best = beauty.filter((need) => place.includes(need)).at(-1);
  const { food, kinds, pack } = ELITE_LEVELS[level];
  return [
    ...place.filter((need) => !beauty.includes(need) || need === best),
    ...(food ? (['food'] as const) : []),
    ...(kinds > 1 ? (['kinds'] as const) : []),
    ...WARES.filter((good) => pack[good]),
  ];
}

const SMOKY = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => BUILDINGS[kind].smoke !== undefined);
const isSmoky = (t: Town, b: Bld) =>
  b.kind !== 'quarry' || (!b.site && !b.paused && !!quarryBank(t, b)?.left);
/** What makes the air bad here. */
export const smokeNear = (t: Town, b: Bld) =>
  t.listOf('smoke', SMOKY).find((o) => wallGap(o, b) <= BUILDINGS[o.kind].smoke! && isSmoky(t, o));

/** Floors of common homes near enough to come to the door in the morning. */
export function clientsOf(t: Town, b: Bld) {
  let floors = 0;
  for (const home of homesWithin(t, b, ELITE.near).keys()) if (home.live) floors += home.floors;
  return floors;
}
export const clientHomes = (t: Town, b: Bld) =>
  [...homesWithin(t, b, ELITE.near).keys()].filter((home) => home.live);

function isNear(t: Town, b: Bld, kinds: Kind[], works: (place: Bld) => boolean, steps: number = ELITE.near) {
  // The servant asks this many times a day, so the town keeps the lists. If a place works now is asked afresh.
  const places = t.listOf(kinds.join(), kinds).filter(works);
  if (!places.length) return false;
  const near = stepsAround(t, doorsOf(t, b), steps);
  return places.some((place) => doorsOf(t, place).some((door) => near.has(door)));
}
const isWet = (t: Town, b: Bld) => !t.rules.bigTown || !dryPlaces(t).has(b.id);

// A domus has no assigned well. Show the best public source it can reach.
export function eliteWaterSource(t: Town, b: Bld) {
  const available = (o: Bld) => isOpen(o) && isWet(t, o);
  if (isNear(t, b, ['fountain', 'fountainWall'], available)) return 'fountain';
  return isNear(t, b, ['well'], available) ? 'well' : 'dry';
}

/** The grass alone is no theatre: they want a bench. */
const WITH_BENCHES = 2;
function sawShow(t: Town, b: Bld) {
  const theatre = theatreOf(t);
  const done = theatre?.work?.done ?? 0;
  if (!theatre || done < WITH_BENCHES) return false;
  const near = stepsAround(t, doorsOf(t, b), reachOfShow('reading', done));
  const steps = Math.min(...doorsOf(t, theatre).map((door) => near.get(door) ?? Infinity));
  return (theatre.theatre?.past ?? []).some(
    ({ tick, show }) => t.state.tick - tick < ELITE.showMonths * MONTH && steps <= reachOfShow(show, done),
  );
}

/** Does this house have what a house of this level asks? The house need not be at that level yet: then the goods of a new pack must
 * lie on its shelf. Before anybody lives there the servant has no shelf, and the town itself must have them. */
export function hasHouseNeed(t: Town, b: Bld, need: EliteNeed, level: number): boolean {
  const isEmpty = !liveLevel(b);
  switch (need) {
    case 'gate':
      return isJoined(t, [t.map.gate], doorsOf(t, b));
    case 'water':
      return isNear(t, b, ELITE_GIVERS.water, (o) => isOpen(o) && isWet(t, o));
    case 'pleasant':
    case 'fine':
    case 'splendid':
      return beautyOf(t, b) >= BEAUTY[need];
    case 'quiet':
      return t.peace.has(b.id) || !doorsOf(t, b).some((door) => t.busy[door]);
    case 'air':
      return !smokeNear(t, b);
    case 'shrine':
      return isNear(t, b, ELITE_GIVERS.shrine, isOpen);
    case 'clients':
      return clientsOf(t, b) >= ELITE.clients;
    case 'baths':
      return isNear(
        t,
        b,
        ELITE_GIVERS.baths,
        (o) => isOpen(o) && isWet(t, o) && !isCold(t, o),
        ELITE.near + moreSteps(t, { kind: 'baths' }),
      );
    case 'pipe':
      return hasPipe(t, b);
    case 'show':
      // A reading at the library is as good.
      return t.readers.has(b.id) || sawShow(t, b);
    case 'temple':
      return t.listOf('houses of all gods', ['temple', ...GOD_HOUSES]).some(hasTempleRoof);
    case 'tax':
      return !tooHeavy(t, 'great');
    case 'food':
      return isEmpty ? foodMonths(t) >= ELITE.foodFirst && foodInReach(t, b) : isFed(t, b);
    case 'kinds':
      return kindsEaten(t, b) >= ELITE_LEVELS[level].kinds;
    default:
      return hasDishes(t, b, need, level);
  }
}
/** After more than a year of heavy tax they miss nothing else, and still they go. */
export const missingAt = (t: Town, b: Bld, level: number): EliteNeed[] => [
  ...(tooHeavy(t, 'great') ? (['tax'] as const) : []),
  ...asksOf(level).filter((need) => !hasHouseNeed(t, b, need, level)),
];
const isReady = (t: Town, b: Bld, level: number) =>
  !tooHeavy(t, 'great') && asksOf(level).every((need) => hasHouseNeed(t, b, need, level));

/** What the house asks for now: to stay as it is, or else to rise. */
export function houseGoal(t: Town, b: Bld): { level: number; missing: EliteNeed[]; falls: boolean } {
  const level = liveLevel(b);
  const missing = level ? missingAt(t, b, level) : [];
  if (missing.length || level === BEST_HOUSE) return { level, missing, falls: missing.length > 0 };
  return { level: level + 1, missing: missingAt(t, b, level + 1), falls: false };
}
/** A supper in the street is a good memory in this house too. */
const patienceOf = (t: Town, b: Bld) =>
  ELITE.down + Number(remembersShow(t, b)) + Number(remembersRace(t, b)) + staysForTomb(t, b);
/** The most bad months in a row that a house can have: with both memories, and with a grave of its own. The check of a save asks it. */
export const MOST_BAD = ELITE.down + 1 + 1 + TOMB.stays - 1;
export const monthsToFall = (t: Town, b: Bld) => Math.max(1, patienceOf(t, b) - (b.house?.bad ?? 0));

// ---------- time ----------
export function stepElite(t: Town, b: Bld, tickOfMonth: number) {
  if (b.site) return;
  if (b.change) b.change--;
  if (tickOfMonth === SCHEDULE.useUp) tableOf(t, b);
  if (tickOfMonth === SCHEDULE.judge + ((b.id * 7) % SCHEDULE.judgeSpread)) judge(t, b);
}

function judge(t: Town, b: Bld) {
  const house = b.house!;
  if (isShut(b)) return judgeShut(t, b, house);
  if (!house.level) {
    if (isReady(t, b, 1)) sendFamily(t, b);
    return;
  }
  if (!isReady(t, b, house.level)) {
    house.good = 0;
    if (++house.bad >= patienceOf(t, b)) fall(t, b, house);
    return;
  }
  house.bad = 0;
  const mayRise = house.level < BEST_HOUSE && !savesOnRooms(t, b);
  house.good = mayRise && isReady(t, b, house.level + 1) ? house.good + 1 : 0;
  if (house.good >= ELITE.up) rise(t, b, house);
}

function judgeShut(t: Town, b: Bld, house: EliteHouse) {
  // The name on the door is free for another family of the town.
  if (t.month() - house.shut! >= ELITE.forgets) delete b.family;
  house.good = isReady(t, b, 1) ? Math.min(ELITE.back, house.good + 1) : 0;
  if (house.good >= ELITE.back) sendFamily(t, b);
}

function setLevel(t: Town, house: EliteHouse, level: number) {
  Object.assign(house, { level, good: 0, bad: 0 });
  // Its court takes water, or gives it back to the gardens.
  careChanged(t);
  t.revision++;
}
const tell = (t: Town, b: Bld, key: string, text: string) =>
  addNotice(t, t.state.freePlay!, 'news', key, text, tileAt(t, b.x, b.y));

function rise(t: Town, b: Bld, house: EliteHouse) {
  setLevel(t, house, house.level + 1);
  b.change = ELITE.change;
  t.news.push({ what: 'up', id: b.id });
  tell(t, b, 'elite-up', ELITE_WORDS.news.up(b.family!, house.level));
}
function fall(t: Town, b: Bld, house: EliteHouse) {
  const [need] = missingAt(t, b, house.level);
  // The gift of the year is for a house without a fall.
  house.gave = t.month();
  if (house.level > 1) {
    setLevel(t, house, house.level - 1);
    tell(t, b, 'elite-down', ELITE_WORDS.news.down(b.family!, need));
  } else {
    setLevel(t, house, 1);
    house.shut = t.month();
    house.left = {};
    house.ate = {};
    delete b.joyUntil;
    delete b.raceUntil;
    tell(t, b, 'elite-left', ELITE_WORDS.news.left(b.family!));
  }
  t.news.push({ what: 'down', id: b.id });
}

/** The two carts are at the door. What they bring lasts until the servant knows the way to the store. */
export function familyArrives(t: Town, b: Bld) {
  const house = b.house!;
  if (house.level && !isShut(b)) return;
  delete house.shut;
  nameFamily(t, b);
  setLevel(t, house, 1);
  house.left = { pottery: 2 };
  house.ate = { grain: t.month() };
  house.gave = t.month();
  b.change = ELITE.change;
  // The family built this house with its own coins, so nobody can take the plot back any more.
  t.settle(b);
  t.news.push({ what: 'move', id: b.id });
  tell(t, b, 'elite-came', ELITE_WORDS.news.came(b.family!));
}

/** What this ground would give a rich house, before anybody pays for it. */
export function eliteSite(t: Town, x: number, y: number) {
  const { size } = BUILDINGS.elite;
  const doors = doorsAt(t, x, y, size);
  const homes = new Set<number>();
  for (const tile of stepsAround(t, doors, ELITE.near).keys())
    for (const id of t.homesAt.get(tile) ?? []) if (t.bld(id)!.live) homes.add(id);
  const here = { kind: 'elite', x, y } as Bld;
  return {
    beauty: Math.max(...tilesIn(t, x, y, size).map((tile) => beautyAt(t, tile))),
    homes: [...homes],
    people: [...homes].reduce((sum, id) => sum + t.bld(id)!.floors, 0) * PEOPLE_PER_FLOOR,
    isBusy: doors.some((door) => t.busy[door]),
    smoke: smokeNear(t, here)?.kind,
  };
}
