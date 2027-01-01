// Trips from one building to another: homes to wells, shrines and baths, and the usual ways of the carts.

import { BEAUTY } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { FOUNTAINS, isFountain } from '../data/fountains';
import { GOD_HOUSES, isTemple, templeHas } from '../data/gods';
import { BEST_QUALITY, HANDSOME, HANDSOME_WANTS, MAX_FLOORS } from '../data/homes';
import { DRY_MONTHS, DRY_WELL_FLOORS } from '../data/rules';
import { PAVING } from '../data/stone';
import { ALTAR } from '../data/works';
import { isCold } from './baths';
import { beautyOf, cartsChanged } from './beauty';
import { startOf, today } from './calendar';
import { drinks } from './fountains';
import { doorsOf, dryPlaces, pathBetween, stepsAround } from './ground';
import { isPress } from './groveLand';
import { markReaders } from './library';
import { markPeace } from './peace';
import { nearest, usualPartner } from './places';
import { floorsByHour, knowsHours, moreSteps } from './sundial';
import type { Town } from './town';
import type { Bld, Errand, Kind } from './types';
import { growsAtWork } from './works';

/** An empty plot already asks for room for one floor. */
const floorsToServe = (home: Bld) => Math.max(1, home.floors);

/** What people come to this kind of place for. */
export const errandOf = (kind: Kind | undefined): Errand | undefined => {
  if (kind === 'well' || isFountain(kind)) return 'water';
  if (isTemple(kind)) return 'shrine';
  if (kind === 'largeBaths') return 'baths';
  return kind === 'shrine' || kind === 'baths' ? kind : undefined;
};

/** From June to August the wells give less, if the town began in a dry time. */
export const isDry = (t: Town) => startOf(t).dry && DRY_MONTHS.includes(today(t).month);
/** How many floors of homes this place can serve now. */
export function floorsServed(t: Town, b: Bld): number {
  if (isTemple(b.kind)) return ALTAR.maxFloors;
  if (b.kind === 'well' && isDry(t)) return DRY_WELL_FLOORS;
  const own = BUILDINGS[b.kind].maxFloors ?? 0;
  return (b.kind === 'baths' || b.kind === 'largeBaths') && knowsHours(t) ? own + floorsByHour(b.kind) : own;
}
/** Can people go there now? */
export function isOpen(b: Bld) {
  if (b.site || b.paused) return false;
  if (isTemple(b.kind)) return templeHas(b, 'altar');
  if (!drinks(b)) return false;
  return !BUILDINGS[b.kind].jobs || b.staffed;
}

/** Floors of homes that use this place now. */
export function loadOf(t: Town, id: number): number {
  const errand = errandOf(t.bld(id)?.kind);
  if (!errand) return 0;
  return t.state.blds.reduce(
    (sum, h) => sum + (h.kind === 'plot' && h.at[errand] === id ? floorsToServe(h) : 0),
    extraLoad(t, t.bld(id)!),
  );
}

// ---------- the second room of a Handsome house ----------
/** Floors of water that this home wants beside its own. Everybody drinks before anybody has a second room. */
const extraFloors = (home: Bld) => home.floors * (HANDSOME_WANTS.water - 1);
/** The Handsome houses that get it from this fountain, the oldest first, and what is left then. */
function secondRooms(t: Town, fountain: Bld) {
  const homes = t.state.blds.filter((h) => h.kind === 'plot' && h.at.water === fountain.id);
  let left = floorsServed(t, fountain) - homes.reduce((sum, h) => sum + floorsToServe(h), 0);
  const given = new Set<number>();
  for (const home of homes) {
    if (home.q < HANDSOME || left < extraFloors(home)) continue;
    given.add(home.id);
    left -= extraFloors(home);
  }
  return { given, left };
}
export function hasSecondRoom(t: Town, home: Bld) {
  const fountain = t.bld(home.at.water);
  if (!fountain || !isFountain(fountain.kind)) return false;
  // The wall has water for every room: nobody has to wait for a neighbour.
  if (fountain.kind === 'fountainWall') return true;
  const { given, left } = secondRooms(t, fountain);
  return home.q >= HANDSOME ? given.has(home.id) : left >= extraFloors(home);
}
/** Floors of water that Handsome houses use for their second rooms. */
const extraLoad = (t: Town, place: Bld) =>
  place.kind === 'fountain' && t.state.blds.some((h) => h.q >= HANDSOME && h.at.water === place.id)
    ? [...secondRooms(t, place).given].reduce((sum, id) => sum + extraFloors(t.bld(id)!), 0)
    : 0;

/** The place that has no room for one more floor of this home. */
export function fullPlace(t: Town, home: Bld): Bld | undefined {
  const places = [home.at.water, home.at.shrine, home.at.baths].map((id) => t.bld(id));
  // One more floor of a Handsome house wants water for two.
  const more = (p: Bld) => (home.q >= HANDSOME && p.kind === 'fountain' ? HANDSOME_WANTS.water : 1);
  return places.find((p) => p && loadOf(t, p.id) + more(p) > floorsServed(t, p));
}

/** Decides who walks to which place. */
export function shareErrands(t: Town) {
  const homes = t.listOf('plot', ['plot']);
  const last = new Map(homes.map((h) => [h.id, h.at]));
  // A new neighbour does not take the second room of a house that has one.
  const kept = new Map(
    homes.some((h) => h.q >= HANDSOME)
      ? t.listOf('fountains', FOUNTAINS).map((b) => [b.id, extraLoad(t, b)])
      : [],
  );
  for (const h of homes) h.at = {};
  const dry = t.rules.bigTown ? dryPlaces(t) : undefined;
  share(t, last, 'water', ['fountainWall', 'fountain', 'well'], dry, kept);
  const altars = new Set(t.listOf('temples of the gods', GOD_HOUSES).map(({ kind }) => kind));
  share(t, last, 'shrine', ['shrine', 'temple', ...altars]);
  share(t, last, 'baths', t.rules.bigTown ? ['largeBaths', 'baths'] : ['baths'], dry);
}

/** A home that can walk to a place. */
interface Pair {
  home: Bld;
  place: Bld;
  steps: number;
  /** 1 if it went there until now. */
  isLast: number;
}

// Door locations and walking distances last until the town rebuilds its lists or loses a building.
// Capacity, staffing, last visits and the order of service are still decided afresh each time.
const walks = new WeakMap<Bld[], Map<Bld, { reach: number; homes: Map<Bld, number> }>>();

/** The homes within reach of a place, each with the steps from its nearest door. It looks only at the streets around the
 * place, and not at every home of the town. */
export function homesWithin(t: Town, place: Bld, reach: number): ReadonlyMap<Bld, number> {
  const plots = t.listOf('plot', ['plot']);
  let places = walks.get(plots);
  if (!places) {
    places = new Map();
    walks.set(plots, places);
  }
  const last = places.get(place);
  if (last?.reach === reach) return last.homes;
  const homes = new Map<Bld, number>();
  for (const [tile, steps] of stepsAround(t, doorsOf(t, place), reach))
    for (const id of t.homesAt.get(tile) ?? []) {
      const home = t.bld(id)!;
      // The nearest tiles come first, so the first door is the nearest one.
      if (!homes.has(home)) homes.set(home, steps);
    }
  places.set(place, { reach, homes });
  return homes;
}

/** A search for a new plot may start at several buildings. Only the named ones reach farther. */
export function streetsWithin(
  t: Town,
  places: Bld[],
  reach: number,
  doors = places.flatMap((b) => doorsOf(t, b)),
) {
  const ways = stepsAround(t, doors, reach);
  for (const b of places) {
    if (!moreSteps(t, b)) continue;
    for (const [tile, steps] of stepsAround(t, doorsOf(t, b), reach + moreSteps(t, b)))
      if (steps < (ways.get(tile) ?? Number.POSITIVE_INFINITY)) ways.set(tile, steps);
  }
  return ways;
}

/** The guide checks a whole street at once. Only a named walk can reach beyond its usual end. */
export function doorInReach(t: Town, home: Bld, place: Bld, near: Map<number, number>) {
  if (doorsOf(t, place).some((door) => near.has(door))) return true;
  return (
    moreSteps(t, place) > 0 &&
    homesWithin(t, place, BUILDINGS[place.kind].reach! + moreSteps(t, place)).has(home)
  );
}

/** Homes keep the place they already use. New homes take the nearest place with room. */
function share(
  t: Town,
  last: Map<number, Bld['at']>,
  errand: Errand,
  kinds: Kind[],
  dry?: ReadonlySet<number>,
  kept = new Map<number, number>(),
) {
  const room = new Map<number, number>();
  // When the wells get low, the newest home loses its water first.
  const oldestFirst = errand === 'water' && isDry(t);
  for (const kind of kinds) {
    const reach = isTemple(kind) ? ALTAR.reach : BUILDINGS[kind].reach!;
    const pairs: Pair[] = [];
    for (const place of t.state.blds) {
      if (place.kind !== kind || !isOpen(place) || dry?.has(place.id) || isCold(t, place)) continue;
      room.set(place.id, floorsServed(t, place) - (kept.get(place.id) ?? 0));
      for (const [home, steps] of homesWithin(t, place, reach + moreSteps(t, place)))
        pairs.push({ home, place, steps, isLast: Number(last.get(home.id)![errand] === place.id) });
    }
    pairs.sort(
      (a, b) =>
        b.isLast - a.isLast ||
        (oldestFirst ? 0 : a.steps - b.steps) ||
        a.home.id - b.home.id ||
        a.steps - b.steps,
    );
    for (const { home, place } of pairs) {
      const left = room.get(place.id)!;
      if (home.at[errand] !== undefined || left < floorsToServe(home)) continue;
      home.at[errand] = place.id;
      room.set(place.id, left - floorsToServe(home));
    }
    // The episodes play as they always did, with their wells and their empty plots.
    if (t.state.freePlay) makeRoom(pairs, room, errand);
    if (!t.isTest) moveToRoom(t, pairs, room, errand);
    if (isFountain(kind) && t.rules.handsome) moveToSecondRoom(t, pairs, room);
  }
}

/** Every place that this home can walk to is full. But some neighbours there can walk to another one that has room, and nothing
 * tells them that somebody stands at the door for nothing. So they go there, and only if that makes room enough. */
function makeRoom(pairs: Pair[], room: Map<number, number>, errand: Errand) {
  if (![...room.values()].some((left) => left > 0)) return;
  for (const { home, place } of pairs) {
    if (home.at[errand] !== undefined) continue;
    const left = new Map(room);
    const moves = new Map<Bld, number>();
    for (const { home: other, place: next } of pairs) {
      if (left.get(place.id)! >= floorsToServe(home)) break;
      const floors = floorsToServe(other);
      if (other.at[errand] !== place.id || next === place || moves.has(other) || left.get(next.id)! < floors)
        continue;
      moves.set(other, next.id);
      left.set(next.id, left.get(next.id)! - floors);
      left.set(place.id, left.get(place.id)! + floors);
    }
    if (left.get(place.id)! < floorsToServe(home)) continue;
    moves.set(home, place.id);
    left.set(place.id, left.get(place.id)! - floorsToServe(home));
    for (const [one, id] of moves) one.at[errand] = id;
    for (const [id, units] of left) room.set(id, units);
  }
}

/** A home that could grow, but uses a full place, goes to another one of the same kind that has room. */
function moveToRoom(t: Town, pairs: Pair[], room: Map<number, number>, errand: Errand) {
  for (const { home, place } of pairs) {
    const now = home.at[errand];
    if (now === undefined || now === place.id || room.get(now) !== 0) continue;
    // An empty plot has no floors yet and asks for one. Counted as nothing, whole rows of plots moved to and fro.
    const floors = t.state.freePlay ? floorsToServe(home) : home.floors;
    if (home.floors >= MAX_FLOORS[home.q] || room.get(place.id)! <= floors) continue;
    room.set(now, floors);
    room.set(place.id, room.get(place.id)! - floors);
    home.at[errand] = place.id;
  }
}

/** A home in Fine surroundings that has no second room goes to another fountain within reach that has room for both. */
function moveToSecondRoom(t: Town, pairs: { home: Bld; place: Bld }[], room: Map<number, number>) {
  for (const { home, place } of pairs) {
    const now = home.at.water;
    if (home.q < BEST_QUALITY || now === undefined || now === place.id) continue;
    const both = home.floors + extraFloors(home);
    if (room.get(place.id)! < both || beautyOf(t, home) < BEAUTY.fine || hasSecondRoom(t, home)) continue;
    room.set(now, room.get(now)! + home.floors);
    room.set(place.id, room.get(place.id)! - both);
    home.at.water = place.id;
  }
}

/** After a fire the ways that still stand use the same test as a new street. */
export function markCartWay(t: Town, way: number[]) {
  for (const tile of way) if (t.state.roads[tile] !== PAVING.level) t.busy[tile] = 1;
}

/** A stage of a great work takes a few loads, and then its carts are gone: no usual way, so the street stays quiet. Else two
 * loads for an aqueduct cost ten good homes their level at once. A hall that sells has its own carts. The episodes keep the
 * ways that they always had. */
export const hasUsualWay = (t: Town, b: Bld) =>
  !t.state.freePlay || !b.work || (growsAtWork(b) && b.work.done > 0);

/** A hall has one receiving yard but two usual suppliers. Both streets carry carts, and this is the one of its food. */
export function markHallFood(t: Town) {
  for (const hall of t.listOf('marketHall', ['marketHall'])) {
    if (hall.site || !hasUsualWay(t, hall)) continue;
    const food = nearest(
      t,
      doorsOf(t, hall),
      t.listOf('granary,family', ['granary', 'family']).filter((o) => !o.site),
      BUILDINGS.marketHall.fetch,
    );
    if (food) markCartWay(t, food.way);
  }
}

/** The usual ways of all carts. Their streets are busy. This follows only from the layout, so that a loaded town gets the same
 * ways. A hall gets its own ways with its first stage. */
export function layCartWays(t: Town) {
  t.busy.fill(0);
  t.carts.clear();
  t.partners.clear();
  const use = (id: number, way: number[] | null | undefined) => {
    if (!way) return;
    t.carts.set(id, way);
    markCartWay(t, way);
  };
  for (const b of t.state.blds) {
    const goesToGate = b.kind === 'store' || (t.isTest && b.kind === 'kiln');
    if (goesToGate) use(b.id, pathBetween(t, doorsOf(t, b), [t.map.gate], true));
    if (goesToGate || b.site) continue;
    // A press sends four carts a year. They wake nobody, as the carts of a great work do not.
    if (isPress(b)) continue;
    if (!hasUsualWay(t, b)) continue;
    const partner = usualPartner(t, b);
    if (BUILDINGS[b.kind].fetch) b.src = partner?.place.id;
    use(b.id, partner?.way);
  }
  markHallFood(t);
  markPeace(t);
  markReaders(t);
  cartsChanged(t);
}
