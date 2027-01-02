// Homes: what they have, what they miss, and how they grow or decline.

import { BEAUTY } from '../data/beauty';
import { BUILDINGS, ROUND_SERVICES } from '../data/buildings';
import { FAMILY_NAMES_ALL, MOST_FAMILIES } from '../data/families';
import { isFountain } from '../data/fountains';
import { OFFERING } from '../data/gods';
import { tileHash } from '../data/hash';
import {
  BAD_MONTHS,
  BEST_QUALITY,
  CHANGE_TICKS,
  CLOTH_MONTHS,
  COMES_ALONG,
  HANDSOME,
  HANDSOME_WANTS,
  HUNGER,
  MAX_FLOORS,
  NEEDS,
  NEEDS_WITH_BEAUTY,
  NEEDS_WITH_MEALS,
  PEOPLE_PER_FLOOR,
  SETTLE_MONTHS,
  WITH_HANDSOME,
} from '../data/homes';
import { OIL_FOR_FOODS } from '../data/vines';
import { TEMPLE_SETTLES } from '../data/works';
import { SCHEDULE } from '../data/year';
import { isCold } from './baths';
import { beautyOf, isPleasant } from './beauty';
import { peopleInHouses } from './elite';
import { fullPlace, hasSecondRoom } from './errands';
import { foodLasts } from './food';
import { doorsOf, stepsAround, wallGap } from './ground';
import { livesFinely, takesBread } from './hawkers';
import { levelRules } from './levelRules';
import { eat, eatsBread, eatsVaried, foodsOf } from './meals';
import { mealWatch } from './mealWatch';
import { favourRuns, markUsed } from './offerings';
import { dustGap, quarryBank } from './quarry';
import { floorsOutside, ruinsOf } from './ruins';
import { missedMeal } from './scenario';
import { remembersRace, remembersShow, showDay } from './shows';
import { savesOnAll, savesOnRooms } from './taxes';
import { hearsTheatre, theatreOf } from './theatre';
import type { Town } from './town';
import type { Bld, Kind, Need } from './types';
import { templeStage, templeStageCalled } from './works';

/** Asked many times in a tick, so it is a plain loop. */
export function countFloors(t: Town) {
  let floors = 0;
  for (const b of t.state.blds) floors += b.floors;
  return floors;
}
export const hasPeople = (t: Town) => t.state.blds.some((b) => b.floors > 0);
/** Rich houses count here and never in the floors: their people give no hands. */
export const countPeople = (t: Town) =>
  (countFloors(t) + (t.state.freePlay ? floorsOutside(t) : 0)) * PEOPLE_PER_FLOOR + peopleInHouses(t);
export function comfortablePeople(t: Town) {
  let people = 0;
  for (const b of t.state.blds) if (b.q >= BEST_QUALITY) people += b.floors * PEOPLE_PER_FLOOR;
  return people;
}

/** Kinds that make smoke. */
const SMOKY = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => BUILDINGS[kind].smoke !== undefined);
/** Tiles between a home and a building of two tiles, on the longest side. Beside a larger one it comes out a tile short on two
 * sides. Older towns have built their homes by it, and keep it. */
const oldGap = (a: Bld, b: Bld) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) - 1;

const hasThirdFood = (home: Bld) =>
  foodsOf(home) + (home.oil || home.sauce ? OIL_FOR_FOODS : 0) >= HANDSOME_WANTS.foods;
const hasNewCloth = ({ cloth = 0 }: Bld) => cloth >= CLOTH_MONTHS - HANDSOME_WANTS.clothMonths;
export function hasNeed(t: Town, home: Bld, need: Need): boolean {
  switch (need) {
    case 'water':
      return home.at.water !== undefined;
    case 'fountain':
      return isFountain(t.bld(home.at.water)?.kind);
    case 'shrine':
      return home.at.shrine !== undefined;
    case 'baths': {
      // The fire can go out days before people are shared out again. Cold water makes nobody Comfortable in between.
      const baths = t.bld(home.at.baths);
      return home.at.baths !== undefined && !(baths && isCold(t, baths));
    }
    case 'food':
      return home.got.food > 0;
    case 'bread':
      if (t.rules.meals) return eatsBread(home);
      return t.isTest ? home.got.food > 0 : home.got.bread > 0;
    case 'variety':
      return eatsVaried(home);
    case 'cloth':
      return (home.cloth ?? 0) > 0;
    case 'goods':
      return home.got.goods > 0;
    case 'repair':
      return home.got.yard > 0;
    case 'watch':
      return home.got.watch > 0;
    case 'pleasant':
      return isPleasant(t, home);
    case 'fine':
      return beautyOf(t, home) >= BEAUTY.fine;
    case 'thirdFood':
      // Oil takes the place of one of them, or a jar of fish sauce. So whoever has three foods today never needs any.
      return hasThirdFood(home) || (t.readers.has(home.id) && hasNewCloth(home));
    case 'newCloth':
      return hasNewCloth(home) || (t.readers.has(home.id) && hasThirdFood(home));
    case 'moreWater':
      return hasSecondRoom(t, home);
    case 'quiet': {
      const theatre = theatreOf(t);
      if (theatre && showDay(t, theatre) && hearsTheatre(home, theatre)) return false;
      return t.peace.has(home.id) || !doorsOf(t, home).some((door) => t.busy[door]);
    }
    case 'air':
      return !smokerAt(t, home);
  }
}
/** What makes the air bad at this home. */
export function smokerAt(t: Town, home: Bld): Bld | undefined {
  return t.listOf('smoke', SMOKY).find((b) => {
    if (b.kind !== 'quarry')
      return (t.state.freePlay?.evenSmoke ? wallGap : oldGap)(b, home) <= BUILDINGS[b.kind].smoke!;
    const isNear = dustGap(b.x, b.y, home) <= BUILDINGS.quarry.smoke!;
    return isNear && !b.site && !b.paused && !!quarryBank(t, b)?.left;
  });
}

/** What each quality needs in this town, on top of the needs before it. */
export function needsOf(t: Town) {
  const needs = t.state.freePlay?.pleasant ? NEEDS_WITH_BEAUTY : t.rules.meals ? NEEDS_WITH_MEALS : NEEDS;
  return (t.rules.handsome && WITH_HANDSOME.get(needs)) || needs;
}

/** Everything that a home of this quality needs and this home does not have. What helps first stands first. */
export function missingNeeds(t: Town, home: Bld, quality: number): Need[] {
  const needs = needsOf(t);
  const missing: Need[] = [];
  for (let q = 1; q <= quality && q < needs.length; q++)
    for (const need of needs[q]) if (!hasNeed(t, home, need)) missing.push(need);
  // The shop keeps its cloth until all is there that has to be built. So before that, cloth is not the reason.
  const waits = missing.includes('cloth') && missing.some((need) => !COMES_ALONG.includes(need));
  return waits ? [...missing.filter((need) => need !== 'cloth'), 'cloth'] : missing;
}

/** The best quality for which this home has everything. */
export function deservedQuality(t: Town, home: Bld) {
  const needs = needsOf(t);
  let quality = 0;
  while (quality < needs.length - 1 && needs[quality + 1].every((need) => hasNeed(t, home, need))) quality++;
  return quality;
}

/** One tick of a home where people live. */
export function stepHome(t: Town, home: Bld, tickOfMonth: number) {
  if (home.change) home.change--;
  if (tickOfMonth === SCHEDULE.useUp) {
    for (const service of ROUND_SERVICES)
      if (service !== 'food' || !t.rules.meals) home.got[service] = Math.max(0, home.got[service] - 1);
    if (t.rules.meals) {
      if (!eat(home, takesBread(t, home), livesFinely(t, home), mealWatch.get(t)?.missed))
        missedMeal(t, home);
      home.cloth = Math.max(0, (home.cloth ?? 0) - Number(!clothRests(t, home)));
      if (home.oil) home.oil--;
      if (home.sauce) home.sauce--;
      if (home.wine) home.wine--;
      if (home.beer) home.beer--;
    } else home.got.bread = Math.max(0, home.got.bread - 1);
  }
  if (tickOfMonth === SCHEDULE.judge + ((home.id * 7) % SCHEDULE.judgeSpread)) judge(t, home);
}

/** After an offering to Venus cloth lasts twice as long: every second month nothing wears out. */
function clothRests(t: Town, home: Bld) {
  if (!home.cloth || !(t.month() % 2) || !favourRuns(t, 'venus')) return false;
  markUsed(t, 'venus');
  return true;
}
/** Once a month: better, worse, or one more floor. */
function judge(t: Town, home: Bld) {
  if (!t.isTest && !hasEnoughToStay(t, home)) return;
  const deserved = deservedQuality(t, home);
  if (deserved < home.q) {
    home.calm = 0;
    // A good memory gives the street time to put a service right. Hunger never waits.
    // Wine or beer at the counter does the same as an afternoon at the theatre, and all together do no more.
    // The race day has a time of its own, and counts beside that.
    const extra =
      Number((t.rules.theatre && remembersShow(t, home)) || !!home.wine || !!home.beer) +
      Number(remembersRace(t, home));
    const usual = home.hungry > 0 ? HUNGER.decline : BAD_MONTHS + levelRules(t).patience + extra;
    if (++home.bad < usual) return;
    // Somebody swore to stay one month more.
    if (!home.hungry && home.bad < usual + OFFERING.patience && favourRuns(t, 'jupiter')) {
      markUsed(t, 'jupiter');
      return;
    }
    home.q--;
    home.bad = 0;
    // The next loss needs hungry months of its own.
    home.hungry = 0;
    home.floors = Math.min(home.floors, MAX_FLOORS[home.q]);
    t.news.push({ what: 'down', id: home.id });
    return;
  }
  home.bad = 0;
  // While the tax is heavy they keep what they have, and wait with more.
  if (deserved > home.q && savesOnAll(t, home)) return;
  if (deserved > home.q) {
    home.q++;
    home.calm = 0;
    if (home.q === HANDSOME) nameFamily(t, home);
    improve(t, home, 'up');
    return;
  }
  if (!t.isTest) settle(t, home);
  if (wantsFloor(t, home, deserved) && foodLasts(t, countFloors(t) + 1)) {
    home.floors++;
    improve(t, home, 'floor');
  }
}
/** It neither loses nor gains a level, and water, places and coins allow one more floor. Only the food is still a question. */
const wantsFloor = (t: Town, home: Bld, deserved = deservedQuality(t, home)) =>
  deserved === home.q && couldGrow(t, home) && !savesOnRooms(t, home);
/** A family that had its name here before keeps it. No two houses of a town have the same one. */
export function nameFamily(t: Town, home: Bld) {
  if (home.family !== undefined) return;
  const { homeless = [], pin } = t.state.freePlay ?? {};
  const taken = new Set([...t.state.blds, ...ruinsOf(t), ...homeless].map((b) => b.family));
  // Keep the name until the annals have said goodbye, even if a new family moves to this plot.
  taken.add(pin?.family);
  const patron = t.state.freePlay?.patron;
  if (patron && 'family' in patron) taken.add(patron.family);
  // The next family at the same door must not sign last year’s petition.
  taken.add(t.state.freePlay?.twoStreets?.waiting?.family);
  // Changing the pin does not let a newcomer answer for the family that gave the bench.
  const gift = t.state.freePlay?.bench;
  if (gift && !gift.ending) taken.add(gift.family);
  for (const name of t.familiesInUndo()) taken.add(name);
  const first = tileHash(home.x, home.y) % FAMILY_NAMES_ALL.length;
  for (let i = 0; i < MOST_FAMILIES; i++) {
    // First every name once, then the branches.
    const round = Math.floor(i / FAMILY_NAMES_ALL.length) * FAMILY_NAMES_ALL.length;
    const n = round + ((first + i) % FAMILY_NAMES_ALL.length);
    if (taken.has(n)) continue;
    home.family = n;
    return;
  }
}
const couldGrow = (t: Town, home: Bld) => home.floors < MAX_FLOORS[home.q] && !fullPlace(t, home);

/** The home is ready for one more floor, but the town has too little food for it. */
export const waitsForFood = (t: Town, home: Bld) =>
  home.live && wantsFloor(t, home) && !foodLasts(t, countFloors(t) + 1);
/** How many wait. The food is the same question for all of them, so it is asked once. */
export const homesWithoutFood = (t: Town): number =>
  foodLasts(t, countFloors(t) + 1)
    ? 0
    : t.listOf('plot', ['plot']).filter((home) => home.live && wantsFloor(t, home)).length;

function improve(t: Town, home: Bld, what: 'up' | 'floor') {
  if (!t.isTest) home.change = CHANGE_TICKS;
  t.news.push({ what, id: home.id });
}

/** Counts hungry months. A Bare family without food for too long leaves: then this is false. */
function hasEnoughToStay(t: Town, home: Bld) {
  if (home.got.food > 0) {
    home.hungry = Math.min(home.hungry, 0);
    return true;
  }
  home.hungry++;
  if (home.q > 0 || home.hungry < HUNGER.leave) return true;
  const year = t.state.freePlay?.trust;
  if (year?.warning?.home === home.id) delete year.warning;
  emptyHome(home);
  t.news.push({ what: 'down', id: home.id });
  return false;
}

/** The family takes its belongings. The vacant plot keeps its door and its place on the rounds. */
export function emptyHome(home: Bld) {
  Object.assign(home, { live: false, floors: 0, bad: 0, calm: 0, hungry: 0, change: 0 });
  Object.assign(home.got, { food: 0, bread: 0, goods: 0, yard: 0, watch: 0 });
  // What they had goes with them.
  for (const thing of [
    'meals',
    'pantry',
    'greens',
    'oldVegetables',
    'cloth',
    'family',
    'invited',
    'joyUntil',
    'raceUntil',
    'oil',
    'sauce',
    'wine',
    'beer',
  ] as const)
    delete home[thing];
}

/** One more good month. The temple makes the homes near it settle sooner. */
function settle(t: Town, home: Bld) {
  if (!home.q || home.calm >= SETTLE_MONTHS) return;
  home.calm++;
  if (home.calm >= TEMPLE_SETTLES.months && isNearTemple(t, home)) home.calm = SETTLE_MONTHS;
  if (home.calm >= SETTLE_MONTHS) t.news.push({ what: 'settled', id: home.id });
}
export const isSettled = (home: Bld) => home.live && home.calm >= SETTLE_MONTHS;

function isNearTemple(t: Town, home: Bld) {
  if (templeStage(t) < templeStageCalled('platform')) return false;
  const temple = t.state.blds.find((b) => b.kind === 'temple')!;
  const near = stepsAround(t, doorsOf(t, home), TEMPLE_SETTLES.reach);
  return doorsOf(t, temple).some((door) => near.has(door));
}
