// Why a rich house misses something: one sentence, and the one place or tool that helps. The panel shows only the first one.

import { ELITE, ELITE_LEVELS, type EliteNeed, type EliteWare, HOUSE_FOOD } from '../data/elite';
import { isTemple } from '../data/gods';
import { ELITE_WORDS, WARE_UNITS } from '../data/text/elite';
import { MONTH } from '../data/year';
import { publicWater } from './beautyCare';
import { clientsOf, ELITE_GIVERS, type houseGoal, liveLevel, smokeNear, waterOfHouses } from './elite';
import { kindsEaten, wareInReach } from './eliteTable';
import { foodMonths, waiting } from './goods';
import { doorsOf, stepsAround, towerReaches } from './ground';
import { openPlaces, placesFor } from './places';
import { comingTo } from './promises';
import { trouble } from './staff';
import { has, isOpenStore, unitsInStores } from './stores';
import { moreSteps } from './sundial';
import { savesOnRooms } from './taxes';
import { theatreOf } from './theatre';
import type { Town } from './town';
import type { Bld, FoodFamily, Good, Kind } from './types';
import { stagesOf, waterSupply } from './works';

export interface HouseCause {
  need: EliteNeed;
  /** Without its full stop. */
  text: string;
  /** Tools that help, the best one first. The panel takes the first one that the town has. */
  tools?: (Kind | 'street')[];
  /** The id of the building where the reason lies. */
  show?: number;
  /** The plan that shows it. */
  lens?: 'busy' | 'beauty';
  /** The page of the book on which it can be changed. */
  page?: 'money';
  /** Somebody is on his way: the player only waits. */
  isFine?: boolean;
}
const words = ELITE_WORDS.cause;
/** It lies in the town, and no cart can go there from this house. */
const noRoad = (what: string, from: Bld): Omit<HouseCause, 'need'> => ({
  text: words.noRoad(what, from.kind),
  tools: ['street'],
  show: from.id,
});
/** The open places that hold some of it: those to which a cart can go from this house, and the others. */
function storesOf(t: Town, b: Bld, good: Good) {
  const near = openPlaces(t, doorsOf(t, b), good);
  const all = placesFor(t, good).filter((o) => isOpenStore(o) && has(o, good) >= 1);
  return { near: all.filter((o) => near.includes(o)), far: all.filter((o) => !near.includes(o)) };
}

/** One that is near enough and does not work goes before a new one. */
function nearGiver(t: Town, b: Bld, need: 'water' | 'shrine' | 'baths'): Omit<HouseCause, 'need'> {
  const kinds = ELITE_GIVERS[need];
  const near = stepsAround(
    t,
    doorsOf(t, b),
    ELITE.near + (need === 'baths' ? moreSteps(t, { kind: 'baths' }) : 0),
  );
  const place = t.state.blds.find(
    (o) => kinds.includes(o.kind) && (!o.work || o.work.done > 0) && doorsOf(t, o).some((d) => near.has(d)),
  );
  const why = place && (trouble(t, place) || waiting(t, place));
  if (why) return { text: words.otherOwner(place.kind, why), show: place.id };
  return { text: words[need], tools: kinds };
}

const MAKERS: Record<EliteWare, Kind> = {
  pottery: 'kiln',
  cloth: 'weaver',
  wine: 'winePress',
  oil: 'olivePress',
};
function ware(t: Town, b: Bld, good: EliteWare, level: number): Omit<HouseCause, 'need'> {
  // He fetches nothing for rooms that nobody builds now: see mayStore() in eliteTable.ts.
  if (liveLevel(b) && level > liveLevel(b) && savesOnRooms(t, b))
    return { text: words.saves, page: 'money', isFine: true };
  const lying = wareInReach(t, b, good);
  // What he has on his cart does not lie in the store any more.
  if (liveLevel(b) && (lying > ELITE.keepsBack || comingTo(t, b.id, good)))
    return { text: words.wareComes(good), isFine: true };
  const { far } = storesOf(t, b, good);
  if (far.length && lying <= ELITE.keepsBack && lying + unitsInStores(t, far, good) > ELITE.keepsBack)
    return noRoad(WARE_UNITS[good], far[0]);
  return { text: words.ware(lying, good), ...maker(t, MAKERS[good]) };
}
/** A workshop that stands still is the first thing to look at. */
function maker(t: Town, kind: Kind): Pick<HouseCause, 'show' | 'tools'> {
  const idle = t.state.blds.find((o) => o.kind === kind && !o.site && (trouble(t, o) || waiting(t, o)));
  return idle ? { show: idle.id } : { tools: [kind] };
}

const FOOD_MAKERS: Partial<Record<FoodFamily, Kind>> = {
  grain: 'farmhouse',
  beans: 'farmhouse',
  pork: 'pigs',
  fish: 'landing',
  shellfish: 'shorehut',
};
function food(t: Town, b: Bld): Omit<HouseCause, 'need'> {
  const months = Math.floor(foodMonths(t));
  const tools: Kind[] = ['farmhouse', 'landing', 'pigs'];
  if (months < ELITE.foodFirst) return { text: words.streetFirst(months), tools };
  const stores = Object.values(HOUSE_FOOD)
    .flat()
    .map((good) => storesOf(t, b, good));
  const [near] = stores.flatMap((one) => one.near);
  if (near) return { text: words.foodComes, show: near.id, isFine: true };
  const [far] = stores.flatMap((one) => one.far);
  return far ? noRoad(words.food, far) : { text: words.noFood, tools };
}
function kinds(t: Town, b: Bld, level: number): Omit<HouseCause, 'need'> {
  // He brings nothing at all while the street has too little.
  if (foodMonths(t) < ELITE.foodFirst) return food(t, b);
  const text = words.kinds(kindsEaten(t, b), ELITE_LEVELS[level].kinds);
  const lacking = (Object.keys(HOUSE_FOOD) as FoodFamily[]).filter(
    (kind) => (b.house!.ate[kind] ?? -Infinity) <= t.month() - ELITE.kindMonths,
  );
  // What lies behind a gap in the street is the first thing to mend.
  const storesOfKind = (kind: FoodFamily) => HOUSE_FOOD[kind]!.map((good) => storesOf(t, b, good));
  const isNear = (kind: FoodFamily) =>
    storesOfKind(kind).some(({ near }) => near.length) ||
    HOUSE_FOOD[kind]!.some((good) => comingTo(t, b.id, good));
  const [far] = lacking
    .filter((kind) => !isNear(kind))
    .flatMap((kind) => storesOfKind(kind).flatMap((one) => one.far));
  if (far) return noRoad(words.food, far);
  // What nobody grows yet is the thing to begin.
  const tools = lacking.filter((kind) => !isNear(kind)).map((kind) => FOOD_MAKERS[kind]!);
  if (!tools.length) return { text, isFine: true };
  return { text, tools: [...new Set(tools)].reverse() };
}

function show(t: Town): Omit<HouseCause, 'need'> {
  const theatre = theatreOf(t);
  if (!theatre) return { text: words.noTheatre, tools: ['theatre'] };
  if ((theatre.work?.done ?? 0) < 2) return { text: words.noBenches, show: theatre.id };
  const seen = (theatre.theatre?.past ?? []).some(
    ({ tick }) => t.state.tick - tick < ELITE.showMonths * MONTH,
  );
  return { text: seen ? words.farTheatre : words.noShow, show: theatre.id };
}

/** The old channel first, for it costs least. Then a new one. Who cannot build that yet looks at his baths: they drink most. */
function pipe(t: Town, b: Bld): Omit<HouseCause, 'need'> {
  const left = Math.max(0, waterSupply(t) - publicWater(t) - waterOfHouses(t));
  const conduit = t.state.blds.find((o) => o.kind === 'conduit');
  if (conduit && conduit.work!.done < stagesOf(t, conduit).length)
    return { text: words.oldChannel(left), show: conduit.id };
  if (!towerReaches(t, b.x, b.y)) return { text: words.noReach, tools: ['aqueduct'] };
  const baths = t.state.blds.find((o) => o.kind === 'baths' || o.kind === 'largeBaths');
  return { text: words.pipe(left), tools: ['aqueduct'], show: baths?.id };
}

export function houseCause(t: Town, b: Bld, need: EliteNeed, level: number): HouseCause {
  const because = (): Omit<HouseCause, 'need'> => {
    switch (need) {
      case 'gate':
        return { text: doorsOf(t, b).length ? words.gate : words.door, tools: ['street'] };
      case 'water':
      case 'shrine':
      case 'baths':
        return nearGiver(t, b, need);
      case 'pleasant':
      case 'fine':
      case 'splendid':
        // The panel knows what the place has, and what would help: see homeWants() in surroundings.ts.
        return { text: '', lens: 'beauty' };
      case 'quiet':
        return { text: words.quiet, lens: 'busy' };
      case 'air': {
        const from = smokeNear(t, b);
        return from ? { text: words.air(from.kind), show: from.id } : { text: '' };
      }
      case 'clients':
        return { text: words.clients(clientsOf(t, b)), tools: ['plot'] };
      case 'tax':
        return { text: words.tax, page: 'money' };
      case 'pipe':
        return pipe(t, b);
      case 'show':
        return show(t);
      case 'temple': {
        // The one that is nearest to its roof.
        const [temple] = t.state.blds
          .filter((o) => isTemple(o.kind))
          .sort((a, c) => (c.work?.done ?? 0) - (a.work?.done ?? 0));
        return temple ? { text: words.noRoof, show: temple.id } : { text: words.noTemple, tools: ['temple'] };
      }
      case 'food':
        return food(t, b);
      case 'kinds':
        return kinds(t, b, level);
      default:
        return ware(t, b, need, level);
    }
  };
  return { need, ...because() };
}

/** The first thing that the player can do something about. What is on its way already comes last. */
export function firstCause(t: Town, b: Bld, { level, missing }: ReturnType<typeof houseGoal>) {
  const causes = missing.map((need) => houseCause(t, b, need, level));
  return causes.find((cause) => !cause.isFine) ?? causes[0];
}
