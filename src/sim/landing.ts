// The fishers: two boats of each landing row to the nearest fish ground from March to October, and come back with a full
// net or with nothing. In winter they lie on the bank.

import { FISHING, YIELDS } from '../data/land';
import { BEST_NET, WIDE_WATER } from '../data/shore';
import { TERRAIN } from '../data/terrain';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { shareWorked } from './effort';
import { noteLostCatch } from './favours';
import { add, countMade } from './goods';
import { neighbours, xyOf } from './ground';
import { lostBelow } from './ironworks';
import { lightOnNet } from './lighthouse';
import { send, setOff } from './people';
import { seasonOf } from './seasons';
import { boatsOf } from './ships';
import {
  catchPart,
  countsFish,
  groundOfWeir,
  isThin,
  monthPart,
  stockAt,
  type Taker,
  takeFrom,
  yearFrom,
} from './shore';
import { roomFor } from './stores';
import { windNow } from './storm';
import type { Town } from './town';
import type { Bld, Walker } from './types';
import { isSeaShut } from './war/sea';
import { waterAt } from './waters';
import { canSail, type Place, waterKey, watersAt, wayAlong, waysOverWater } from './ways';

const [FIRST, LAST] = FISHING.months;
const SEASON = LAST - FIRST + 1;
export const isFishingTime = (month: number) => month >= FIRST && month <= LAST;

// ---------- fish grounds ----------
export interface FishGround {
  tiles: number[];
  /** From each tile of deep water to the nearest fish, as far as a boat goes. */
  ways: ReturnType<typeof waysOverWater>;
}
/** A new set of piers changes the ways to the fish. */
const known = new WeakMap<ReturnType<typeof waterKey>, FishGround[]>();

/** Fish tiles that touch each other are one ground. */
export function fishGrounds(t: Town): FishGround[] {
  let grounds = known.get(waterKey(t));
  if (grounds) return grounds;
  grounds = [];
  const seen = new Set<number>();
  t.map.terrain.forEach((kind, first) => {
    if (kind !== TERRAIN.fish || seen.has(first)) return;
    seen.add(first);
    const tiles = [first];
    for (const tile of tiles)
      for (const next of neighbours(t, tile)) {
        if (seen.has(next) || t.map.terrain[next] !== TERRAIN.fish) continue;
        seen.add(next);
        tiles.push(next);
      }
    grounds!.push({ tiles, ways: waysOverWater(t, tiles, FISHING.farSteps) });
  });
  known.set(waterKey(t), grounds);
  return grounds;
}

export interface Fishery {
  ground: FishGround;
  steps: number;
  /** Where the boats lie in the water. */
  berth: number;
}
/** The nearest fish ground of a landing here. Undefined if no boat gets there and back. */
export function fisheryAt(t: Town, place: Place): Fishery | undefined {
  let best: Fishery | undefined;
  for (const berth of watersAt(t, place))
    for (const ground of fishGrounds(t)) {
      const steps = ground.ways.get(berth)?.steps;
      if (steps !== undefined && steps < (best?.steps ?? Number.POSITIVE_INFINITY))
        best = { ground, steps, berth };
    }
  return best;
}

/** Landings whose boats go over this water to the fish. */
const isShut = (t: Town, { tiles }: FishGround) =>
  isSeaShut(t) && WIDE_WATER.includes(waterAt(t.map, tiles[0])!);
/** Would a landing here catch nothing now, because of the boats before the coast? */
export function netsStayHome(t: Town, tile: number): boolean {
  if (!isSeaShut(t)) return false;
  const [x, y] = xyOf(t, tile);
  const fishery = fisheryAt(t, { id: t.state.next, kind: 'landing', x, y });
  return !!fishery && isShut(t, fishery.ground);
}
export const landingsBehind = (t: Town, water: number[]) =>
  t.listOf('landing', ['landing']).filter((b) => {
    const f = fisheryAt(t, b);
    return f && wayAlong(f.ground.ways, f.berth).some((tile) => water.includes(tile));
  });
/** Only landings that would reach no fish any more. Another way or another ground still feeds the town. */
export function landingsCutOff(t: Town, water: number[]) {
  const behind = landingsBehind(t, water);
  if (!behind.length) return behind;
  const blocked = new Set(water);
  const ways = fishGrounds(t).map(({ tiles }) => waysOverWater(t, tiles, FISHING.farSteps, blocked));
  return behind.filter((b) => !watersAt(t, b).some((berth) => ways.some((way) => way.has(berth))));
}

/** Units a year at so many steps, if there is fish enough. */
export function fishAt(steps: number) {
  const { nearSteps, farSteps, far } = FISHING;
  const full = YIELDS.landing!.units;
  const beyond = Math.max(0, steps - nearSteps) / (farSteps - nearSteps);
  return Math.round(full - (full - far) * beyond);
}

/** What each landing takes from its ground in a year: the nearest one first, then the oldest, until the ground is empty.
 * Only landings that fish count, and "me", also if it is not there yet or stands still. "isPlan" counts building sites. */
export function shareFish(
  t: Town,
  me?: Place,
  isPlan = false,
): Map<number, { units: number; ground: FishGround }> {
  if (countsFish(t)) return shareCounted(t, me, isPlan);
  const landings: Place[] = t
    .listOf('landing', ['landing'])
    .filter((b) => b.id !== me?.id && !b.paused && (b.site ? isPlan : b.staffed));
  if (me?.kind === 'landing') landings.push(me);
  const all = landings.flatMap(({ id, ...place }) => {
    const fishery = fisheryAt(t, { id, ...place });
    return fishery ? [{ id, ...fishery }] : [];
  });
  all.sort((a, b) => a.steps - b.steps || a.id - b.id);
  const left = new Map<FishGround, number>();
  return new Map(
    all.map(({ id, steps, ground }) => {
      const there = left.get(ground) ?? FISHING.ground;
      const units = Math.min(there, Math.round(fishAt(steps) * fleetOf(t, { id })));
      left.set(ground, there - units);
      const lost = lostBelow(t, ground.tiles);
      const catchBelow = lost ? Math.round(units * (1 - lost)) : units;
      return [id, { units: catchBelow, ground }];
    }),
  );
}

/** The same where the fish are counted: the next twelve months, with every landing and weir that takes from the ground. */
function shareCounted(t: Town, me: Place | undefined, isPlan: boolean) {
  const works = t
    .listOf('fishers', ['landing', 'weir'])
    .filter(
      (b) => b.id !== me?.id && !b.paused && (b.site ? isPlan : b.staffed || !isFishingTime(today(t).month)),
    );
  const places: Place[] = me?.kind === 'landing' ? [...works, me] : works;
  const grounds = new Map<FishGround, Taker[]>();
  for (const place of places) {
    const leaves = !t.bld(place.id)?.takes;
    const isWeir = place.kind === 'weir';
    const fishery = isWeir ? undefined : fisheryAt(t, place);
    const ground = isWeir ? groundOfWeir(t, place) : fishery?.ground;
    if (!ground) continue;
    const below = 1 - lostBelow(t, ground.tiles);
    const taker: Taker = isWeir
      ? { id: place.id, most: YIELDS.weir!.units, leaves, part: weirPart, months: 3 }
      : {
          id: place.id,
          most: fishAt(fishery!.steps) * fleetOf(t, place) * below,
          leaves,
          part: (month) => monthPart(t, ground, month),
          months: SEASON,
        };
    grounds.set(ground, [...(grounds.get(ground) ?? []), taker]);
  }
  const all = new Map<number, { units: number; ground: FishGround }>();
  for (const [ground, takers] of grounds)
    for (const [id, units] of yearFrom(t, ground.tiles[0], takers))
      all.set(id, { units: Math.round(units), ground });
  return all;
}
const weirPart = (month: number) => (month >= 9 && month <= 11 ? 1 : 0);

// ---------- boats ----------
/** One boat more from the yard makes ten trips more. */
const fleetOf = (t: Town, b: Pick<Bld, 'id'>) => boatsOf(t, b) / FISHING.boats;
const tripsOf = (t: Town, b: Bld) => FISHING.trips * fleetOf(t, b);
const boatsOut = (t: Town, b: Bld) =>
  t.state.walkers.filter((w) => w.job === 'boat' && w.bld === b.id).length;
/** Boats that lie on the bank now, for the picture. */
export const boatsAshore = (t: Town, b: Bld) => (b.site ? 0 : Math.max(0, FISHING.boats - boatsOut(t, b)));

/** Every tick: is it time for the next boat? Each landing has its own moment. */
export function stepLanding(t: Town, b: Bld) {
  const { month } = today(t);
  if (!isFishingTime(month)) return;
  const tick = (month - FIRST) * MONTH + (t.state.tick % MONTH) - (10 + ((b.id * 13) % 50));
  if (tick < 0) return;
  /** Ticks between two boats that leave. */
  const every = Math.round((SEASON * MONTH) / tripsOf(t, b));
  if (tick % every || windNow(t)) return;
  // The fishers were there for most of the time since the last boat.
  const isReady = shareWorked(t, b, Math.min(every, tick)) >= 0.5 && b.staffed;
  const net = countsFish(t) ? BEST_NET : FISHING.net;
  if (!isReady || boatsOut(t, b) >= boatsOf(t, b) || roomFor(t, b, 'fish') < net * lightOnNet(t, b)) return;
  const fishery = fisheryAt(t, b);
  if (!fishery || (countsFish(t) && !b.takes && isThin(t, fishery.ground.tiles[0]))) return;
  const { ground, berth } = fishery;
  // Strange boats lie out there, and nobody rows past them for a net.
  if (isShut(t, ground)) {
    noteLostCatch(t);
    return;
  }
  // The ways lead away from the fish, so this one is turned round.
  const path = wayAlong(ground.ways, berth).reverse();
  // Not always to the same place: a tile further in, if there is one.
  const end = path[path.length - 1];
  const further = neighbours(t, end).filter(
    (tile) => ground.tiles.includes(tile) && !path.includes(tile) && canSail(t, tile),
  );
  const pick = (tick / every) % (further.length + 1);
  if (pick) path.push(further[pick - 1]);
  send(t, 'boat', b.id, path);
}

/** At the nets, or home again. True if the boat is home. */
export function boatArrives(t: Town, w: Walker): boolean {
  const b = t.bld(w.bld)!;
  if (w.left === 1) {
    if (w.units) add(b, 'fish', w.units);
    w.units = 0;
    return true;
  }
  const season = seasonOf(t, b, FIRST);
  const before = season.given;
  const own = haul(t, b);
  // Counted over the year, so that no part of a fish is lost.
  const more = lightOnNet(t, b) - 1;
  const units = own + Math.floor(season.given * more) - Math.floor(before * more);
  if (units) {
    countMade(t, 'fish', units);
    Object.assign(w, { carry: 'fish', units });
  }
  w.left = 1;
  setOff(w, [...w.path].reverse(), FISHING.stay);
  return false;
}

/** Fish that was caught in this ground since March. */
const fishedIn = (t: Town, { tiles }: FishGround) => t.state.freePlay?.fished?.[tiles[0]] ?? 0;
/** On 1 March every ground is full again. */
export function fillGrounds(t: Town) {
  if (t.state.freePlay && today(t).month === FIRST) t.state.freePlay.fished = {};
}

/** Units that this landing brings home in a year as things are now. */
export const fishOfYear = (t: Town, b: Bld) =>
  Math.floor((shareFish(t, b).get(b.id)?.units ?? 0) * lightOnNet(t, b));

/** What is in the net. A net is full or empty, so that far or shared fish means more empty boats. Only the last trip of
 * the year brings a rest. No net holds more than FISHING.net, and no ground gives more than FISHING.ground. */
function haul(t: Town, b: Bld): number {
  const season = seasonOf(t, b, FIRST);
  const all = tripsOf(t, b);
  if (countsFish(t)) return haulCounted(t, b, all);
  season.worked += SEASON / all;
  const mine = shareFish(t, b).get(b.id);
  if (!mine) return 0;
  const trips = Math.min(all, Math.round((season.worked * all) / SEASON));
  const due = (mine.units * trips) / all;
  const nets = Math.min(mine.units, Math.ceil(due / FISHING.net - NEARLY) * FISHING.net);
  const there = FISHING.ground - fishedIn(t, mine.ground);
  const caught = Math.max(0, Math.min(nets - season.given, FISHING.net, there));
  if (!caught) return 0;
  season.given += caught;
  const { freePlay } = t.state;
  if (freePlay)
    freePlay.fished = { ...freePlay.fished, [mine.ground.tiles[0]]: fishedIn(t, mine.ground) + caught };
  return caught;
}
/** What the net brings where the fish are counted: the month, the way there and what is left all say something. What is less than a whole
 * fish waits for the next net. */
function haulCounted(t: Town, b: Bld, trips: number): number {
  const fishery = fisheryAt(t, b);
  if (!fishery) return 0;
  const { ground, steps } = fishery;
  const [tile] = ground.tiles;
  const season = seasonOf(t, b, FIRST);
  const below = 1 - lostBelow(t, ground.tiles);
  const year = fishAt(steps) * fleetOf(t, b) * below;
  // In months of an average year, so that the book of the season stays one of months.
  season.worked += (SEASON / trips) * monthPart(t, ground) * catchPart(t, tile);
  const due = Math.floor((year * season.worked) / SEASON + NEARLY) - season.given;
  const caught = Math.max(0, Math.min(due, BEST_NET, Math.floor(stockAt(t, tile))));
  season.given += caught;
  if (caught) takeFrom(t, tile, caught);
  return caught;
}
/** Many small parts do not add up to exactly the whole in a computer. */
const NEARLY = 1e-6;
