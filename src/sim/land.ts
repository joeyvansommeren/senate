// What the land gives in free play. This is the door to it for the rest of the rules, the picture and the panels: herds,
// trees, fields and boats have files of their own.

import { BUILDINGS } from '../data/buildings';
import { FARM, FORESTER, LOAD } from '../data/goods';
import { WATER } from '../data/irrigation';
import { FISHING, HERDS, MEADOW_TO_SPARE, YIELDS } from '../data/land';
import { isShoreKind, SHORE_MONTHS } from '../data/shore';
import { TERRAIN } from '../data/terrain';
import { GOOD_NAMES, LAND, MONTH_NAMES, SHORE_WORDS } from '../data/text';
import { GOLD_WORDS } from '../data/text/gold';
import { IRON_WORDS } from '../data/text/iron';
import { STONE } from '../data/text/stone';
import { SCHEDULE } from '../data/year';
import { today } from './calendar';
import { walkingLength } from './crossingLine';
import { drainMonth } from './ditches';
import { shareWorked } from './effort';
import { farmerArrives, fieldWait, yieldOfFarm } from './fieldWork';
import { isBelowGold, isBrown } from './gold';
import { noRoom, type Wait } from './goods';
import { doorsAt, doorsOf, tilesIn } from './ground';
import { isPress, pressWait } from './groves';
import { herderArrives, planLand, sendHerder, shareLand } from './herds';
import { isBelowIron, stepIron } from './ironworks';
import { atTrough } from './irrigation';
import {
  boatArrives,
  fillGrounds,
  fisheryAt,
  fishOfYear,
  isFishingTime,
  shareFish,
  stepLanding,
} from './landing';
import { lightOnNet } from './lighthouse';
import { oxArrives, reachOf } from './pit';
import { hasPits } from './pitLand';
import { nearest, storeWithRoom } from './places';
import { loadsWith, quarryAt, quarryBank, quarryWait, rocksIn, yearsOf } from './quarry';
import { harvestMonths, isHerd, isSeasonal, landPart, partLeft, stepSeason, workedPart } from './seasons';
import { shoreWait, stepShore } from './shore';
import { siteTicks } from './sites';
import { winterHelpers } from './staff';
import { has, hasOrders, isOpenStore, keepersOf, orderOf } from './stores';
import type { Town } from './town';
import {
  giveTimeBack,
  growTrees,
  isWithin,
  stepForester,
  treelessFor,
  treesOf,
  woodAYear,
  woodmanArrives,
} from './trees';
import type { Bld, Job, Kind, LandShare, PlaceYield, Walker } from './types';
import { wayToEdge } from './water';
import { isWayOpen, type Place } from './ways';

export { fullHerd, herdOf, shareLand } from './herds';
export { boatsAshore, isFishingTime } from './landing';
export { isOak, treeAge } from './trees';

// ---------- time ----------
const PART_OF_MONTH = SCHEDULE.fieldEvery / (2 * SCHEDULE.halfMonth);

export function stepLand(t: Town, tickOfMonth: number) {
  if (!t.state.freePlay) return;
  if (tickOfMonth === SCHEDULE.taxes) {
    if (growTrees(t) || t.state.freePlay.irrigation?.troughs.length) shareLand(t);
    fillGrounds(t);
    stepShore(t);
    stepIron(t);
  }
  if (!tickOfMonth && t.rules.water && t.state.freePlay.irrigation) drainMonth(t);
  for (const b of t.listOf('landing', ['landing'])) if (!b.site) stepLanding(t, b);
  // Everything else on the land goes on only some times a month.
  if (tickOfMonth % SCHEDULE.fieldEvery !== SCHEDULE.fieldAt) return;
  const timesPassed = Math.floor(tickOfMonth / SCHEDULE.fieldEvery);
  for (const b of t.listOf('land', ['forester', 'beans', 'pigs', 'sheep', 'weir', 'shorehut', 'pans'])) {
    if (b.site) continue;
    const share = shareWorked(t, b, SCHEDULE.fieldEvery);
    if (b.kind === 'forester') stepForester(t, b, PART_OF_MONTH * share);
    if (isSeasonal(b)) stepSeason(t, b, PART_OF_MONTH, share);
    if (isHerd(b) && timesPassed === (b.id * 3) % 6) sendHerder(t, b);
  }
}

// ---------- people who leave the street ----------
const LAND_JOBS: Job[] = ['herder', 'woodman', 'ox', 'boat', 'farmer'];
export const leavesStreet = (w: Walker) => LAND_JOBS.includes(w.job);

/** True if the walk is over. */
export function arrivesFromLand(t: Town, w: Walker): boolean {
  if (w.job === 'woodman') return woodmanArrives(t, w);
  if (w.job === 'ox') return oxArrives(t, w);
  if (w.job === 'farmer') return farmerArrives(w);
  return w.job === 'boat' ? boatArrives(t, w) : herderArrives(w);
}
/** After a change of the layout: is his way still open? Something may stand on it now. */
export function goesOnOverLand(t: Town, w: Walker): boolean {
  if (isWayOpen(t, w.path, w.job === 'boat')) return true;
  if (w.job === 'woodman') giveTimeBack(t, w);
  return false;
}

// ---------- what a place would give ----------
interface Estimate {
  units: number;
  /** The tiles that this comes from: trees, meadow or fish. */
  tiles: number[];
}
/** Many small parts do not add up to exactly the whole in a computer. */
const NEARLY = 1e-6;

/** What each building that shares land would give in a full year with all its workers. "more" is a building that is not
 * there yet, "taken" is land that would be built over. */
function estimates(
  t: Town,
  more?: Place,
  taken?: ReadonlySet<number>,
  isStreet = false,
): Map<number, Estimate> {
  const all = new Map<number, Estimate>();
  const pigs = new Set<number>();
  for (const kind of ['pigs', 'sheep'] as const)
    for (const [id, tiles] of herdLand(t, kind, more, taken, isStreet)) {
      all.set(id, {
        units: Math.floor(
          YIELDS[kind]!.units * landPart(kind, tiles.length, atTrough(t, t.bld(id) ?? more!)) + NEARLY,
        ),
        tiles,
      });
      if (kind === 'pigs') for (const tile of tiles) pigs.add(tile);
    }
  for (const [id, { units, ground }] of shareFish(t, more, true)) {
    const landing = t.bld(id) ?? more;
    const light = landing?.kind === 'landing' ? lightOnNet(t, landing) : 1;
    all.set(id, { units: Math.floor(units * light), tiles: ground.tiles });
  }
  if (!t.rules.treesFall) return all;
  // Two foresters in one wood get half of the trees each.
  const huts: Place[] = t.state.blds.filter((b) => b.kind === 'forester');
  if (more?.kind === 'forester') huts.push(more);
  const woods = huts.map((hut) => ({
    hut,
    trees: treesAround(t, hut, isStreet ? undefined : taken).filter((tile) => !pigs.has(tile)),
  }));
  const foresters = new Map<number, number>();
  for (const { trees } of woods)
    for (const tile of trees) foresters.set(tile, (foresters.get(tile) ?? 0) + 1);
  for (const { hut, trees } of woods) {
    const own = trees.reduce((sum, tile) => sum + 1 / foresters.get(tile)!, 0);
    all.set(hut.id, { units: woodAYear(own, YIELDS.forester!.units), tiles: trees });
  }
  return all;
}

/** An annual estimate for places that share the same trees, meadows or fish. */
export function sharedYields(t: Town) {
  const yields = new Map<number, number>();
  for (const [id, { units }] of estimates(t)) yields.set(id, units);
  return yields;
}

/** Units a year with all hands, and for a farmhouse what the town can bring in. */
export function yieldsNow(t: Town): Map<number, number> {
  const yields = sharedYields(t);
  for (const { id } of t.listOf('farmhouses', ['farmhouse']))
    yields.set(
      id,
      Object.values(yieldOfFarm(t, id)).reduce((sum, units) => sum + units, 0),
    );
  return yields;
}

/** The land of each herd and the trees of each forester. The look ahead asks for them all the time, so the answer stays
 * until a tree falls, a month ends or the layout changes. */
interface LandNow {
  key: string;
  herds: Map<'pigs' | 'sheep', Map<number, number[]>>;
  woods: Map<number, number[]>;
}
const known = new WeakMap<Town, LandNow>();
function landNow(t: Town): LandNow {
  const key = [t.revision, t.month(), Object.keys(t.state.freePlay?.felled ?? {}).length].join();
  let now = known.get(t);
  if (now?.key !== key) {
    now = { key, herds: new Map(), woods: new Map() };
    known.set(t, now);
  }
  return now;
}
function herdLand(
  t: Town,
  kind: 'pigs' | 'sheep',
  more?: Place,
  taken?: ReadonlySet<number>,
  isStreet = false,
) {
  if (more || taken) return planLand(t, kind, more, taken, isStreet);
  const { herds } = landNow(t);
  if (!herds.has(kind)) herds.set(kind, planLand(t, kind));
  return herds.get(kind)!;
}
function treesAround(t: Town, hut: Place, taken?: ReadonlySet<number>) {
  if (taken) return treesOf(t, hut, taken).trees;
  const { woods } = landNow(t);
  if (!woods.has(hut.id)) woods.set(hut.id, treesOf(t, hut).trees);
  return woods.get(hut.id)!;
}

const tilesInBoth = (a: number[], b: number[]) => {
  const other = new Set(b);
  return a.filter((tile) => other.has(tile)).length;
};

/** Who gives less when a building or a street comes on these tiles: herds that lose meadow or their way to it. */
export function losersOf(t: Town, tiles: number[], isStreet = false): LandShare[] {
  if (!t.state.freePlay) return [];
  return compare(estimates(t), estimates(t, undefined, new Set(tiles), isStreet));
}
/** Would a building or a garden on these tiles cost a herd more than a small part of its year? Asked for many places, so it
 * looks at the ground first. */
export const takesMeadow = (t: Town, tiles: number[]) =>
  tiles.some((tile) => t.map.terrain[tile] === TERRAIN.meadow) &&
  losersOf(t, tiles).some(({ id, loses }) => loses > YIELDS[t.bld(id)!.kind]!.units * MEADOW_TO_SPARE);
function compare(before: Map<number, Estimate>, after: Map<number, Estimate>): LandShare[] {
  return [...before].flatMap(([id, old]) => {
    const now = after.get(id)!;
    const tiles = old.tiles.length - tilesInBoth(old.tiles, now.tiles);
    const loses = Math.max(0, old.units - now.units);
    return loses ? [{ id, tiles, loses }] : [];
  });
}

/** What this building would give at this place in a year, who shares the land with it, and what they lose. Null for a
 * building that takes nothing from the land. */
export function yieldAt(t: Town, kind: Kind, x: number, y: number): PlaceYield | null {
  if (kind === 'quarry') {
    const site = quarryAt(t, x, y);
    if (!site) return null;
    const store = site.store === undefined ? undefined : { id: site.store, steps: site.steps! };
    return {
      good: site.good,
      units: Math.min(site.left, Math.round(site.yearly)) * LOAD,
      // Sheep lose the land under the yard, and in some years the field of rock.
      shares: losersOf(t, [
        ...tilesIn(t, x, y, BUILDINGS.quarry.size),
        ...(hasPits(t) ? reachOf(t, { x, y }).fields.flatMap(({ open }) => [...open]) : []),
      ]),
      store,
    };
  }
  const full = YIELDS[kind];
  if (!full) return null;
  const { size } = BUILDINGS[kind];
  const store = nearestKeeper(t, kind, x, y);
  if (kind === 'farm') return { ...full, units: Math.round(grainAt(store?.steps)), shares: [], store };
  if (!t.state.freePlay) return { ...full, shares: [], store };
  const me: Place = { id: t.state.next, kind, x, y };
  const taken = new Set(tilesIn(t, x, y, size));
  const before = estimates(t);
  const after = estimates(t, me, taken);
  const own = after.get(me.id);
  const lost = compare(before, after);
  const shares = [...before].flatMap(([id, { tiles }]): LandShare[] => {
    const loser = lost.find((one) => one.id === id);
    // All fish of a ground swim for everybody. A forester shares his trees with the other huts around.
    const shared = own ? tilesInBoth(tiles, own.tiles) : 0;
    const oaks = kind === 'forester' && t.bld(id)!.kind === 'pigs' ? oaksInReach(t, me, tiles) : 0;
    if (!loser && !shared && !oaks) return [];
    return [{ id, tiles: Math.max(loser?.tiles ?? 0, shared, oaks), loses: loser?.loses ?? 0 }];
  });
  // Beans and clay need nothing but their own place. A landing without fish near it gets nothing.
  const needsLand = kind === 'pigs' || kind === 'sheep' || kind === 'landing' || kind === 'forester';
  const units = own?.units ?? (needsLand ? 0 : full.units);
  const first = isSeasonal(me) ? Math.floor(units * partLeft(t, me.kind, siteTicks(t, kind))) : units;
  return { ...full, units, ...(first < units && { first }), shares, store };
}
/** Oaks of these pigs that he would cut if they were not theirs. */
const oaksInReach = (t: Town, hut: Place, oaks: number[]) =>
  oaks.filter((tile) => isWithin(t, hut, tile, FORESTER.within)).length;

/** A full field, if hands help at the harvest. A far granary costs a part of what they bring: see farms.ts. */
function grainAt(steps: number | undefined) {
  const late = steps === undefined ? 1 : Math.max(0, steps - FARM.nearSteps) * FARM.farStepLoss;
  return Math.round(FARM.harvest * (FARM.alone + (1 - FARM.alone) * Math.max(0, 1 - late)));
}

/** The place where the carts of this building would go: open, and not one that refuses the good. The first kind of keeper
 * goes before the next one. That it is full today says nothing about a year. */
function nearestKeeper(t: Town, kind: Kind, x: number, y: number): PlaceYield['store'] {
  const { good } = YIELDS[kind]!;
  const doors = doorsAt(t, x, y, BUILDINGS[kind].size);
  const wants = (b: Bld) => {
    if (!isOpenStore(b)) return false;
    const order = orderOf(b, good);
    return !hasOrders(t, b) || ((order.kind === 'takes' || order.kind === 'fetches') && order.loads > 0);
  };
  for (const keeper of keepersOf(good)) {
    const trip = nearest(t, doors, t.listOf(keeper, [keeper]).filter(wants), undefined, kind !== 'farm');
    if (trip) return { id: trip.place.id, steps: walkingLength(t, trip.way) };
  }
  return undefined;
}

// ---------- where it may stand ----------
/** This place would be of no use at all, because the land or the water that it needs is not there. */
export function landProblem(
  t: Town,
  kind: Kind,
  x: number,
  y: number,
): 'oaks' | 'meadow' | 'fish' | 'noExit' | undefined {
  const me: Place = { id: t.state.next, kind, x, y };
  if (kind === 'landing') return fisheryAt(t, me) ? undefined : 'fish';
  if (kind === 'quay') return wayToEdge(t, me) ? undefined : 'noExit';
  if (kind !== 'pigs' && kind !== 'sheep') return undefined;
  if (planLand(t, kind, me, new Set(tilesIn(t, x, y, BUILDINGS[kind].size))).get(me.id)!.length)
    return undefined;
  return kind === 'pigs' ? 'oaks' : 'meadow';
}

// ---------- words ----------
/** Why this building waits. Undefined if it takes nothing from the land. */
export function landWaiting(t: Town, b: Bld): Wait | undefined {
  if (!t.state.freePlay) return undefined;
  if (b.kind === 'quarry') return quarryWait(t, b);
  if (b.kind === 'farmhouse') return fieldWait(t, b);
  if (isPress(b)) return pressWait(t, b);
  if (b.kind !== 'forester' && b.kind !== 'landing' && !isSeasonal(b)) return undefined;
  const { good } = YIELDS[b.kind]!;
  const isBlocked = has(b, good) >= SMALL_PILE && !storeWithRoom(t, doorsOf(t, b), good, 1);
  if (isBlocked) return { why: 'room', text: noRoom(t, good) };
  if (b.kind === 'landing' && !isFishingTime(today(t).month) && fisheryAt(t, b))
    return { why: 'rest', text: LAND.winter };
  const shore = shoreWait(t, b);
  if (shore) return shore;
  const text = landLacks(t, b);
  return { why: text ? 'land' : 'works', text };
}
function landLacks(t: Town, b: Bld): string {
  if (b.kind === 'forester') return woodWaits(t, b);
  if (b.kind === 'landing') {
    if (!fisheryAt(t, b)) return LAND.noFish;
    return shareFish(t, b).get(b.id)?.units ? '' : LAND.fishedOut;
  }
  if (isHerd(b) && !b.land?.length) return b.kind === 'pigs' ? LAND.noOaks : LAND.noMeadow;
  return '';
}
/** A few units that wait for the next cart are no trouble. */
const SMALL_PILE = 20;

function woodWaits(t: Town, hut: Bld) {
  // While he is out with his axe, all is well.
  if (t.state.walkers.some((w) => w.job === 'woodman' && w.bld === hut.id)) return '';
  const treeless = treelessFor(t, hut);
  if (treeless === null) return '';
  if (treeless === 'none') return LAND.noTrees;
  if (treeless === 'pigs') return LAND.treesOfPigs;
  const { month, year } = today(t);
  const later = month - 1 + treeless;
  return LAND.youngTrees((later % 12) + 1, year + Math.floor(later / 12));
}

/** How the year of this building goes, in one sentence. Empty for all others. */
export function landYear(t: Town, b: Bld): string {
  if (!t.state.freePlay || b.site) return '';
  if (b.kind === 'landing') {
    const fishery = isBrown(t) && fisheryAt(t, b);
    if (fishery && isBelowGold(t, fishery.ground.tiles)) return GOLD_WORDS.brown;
  }
  if (b.kind === 'landing' && isBelowIron(t, fisheryAt(t, b)?.ground.tiles ?? [])) return IRON_WORDS.redFish;
  if (b.kind === 'quarry') {
    const bank = quarryBank(t, b);
    if (!bank?.left) return '';
    const helpers = winterHelpers(t);
    return STONE.year(rocksIn(bank), loadsWith(bank.perYear, helpers), yearsOf(bank, helpers));
  }
  if (b.kind === 'landing') {
    return LAND.fishing(fishOfYear(t, b), FISHING.months[0], FISHING.months[1]);
  }
  if (!isSeasonal(b)) return '';
  if (isShoreKind(b.kind)) return shoreYear(t, b);
  const { good, units } = YIELDS[b.kind]!;
  const tiles = b.land?.length ?? 0;
  const aYear = Math.floor(units * landPart(b.kind, tiles, atTrough(t, b)) + NEARLY);
  const months = harvestMonths(b.kind);
  const missed =
    workedPart(t, b) >= 0.95 * landPart(b.kind, tiles, atTrough(t, b))
      ? 'none'
      : b.season?.late
        ? 'late'
        : 'hands';
  if (b.kind === 'beans') return LAND.field(good, aYear, months, missed);
  return LAND.herd(b.kind, tiles, atTrough(t, b) ? WATER.meadow : HERDS[b.kind].tiles, aYear, months, missed);
}
/** A weir, a hut or pans: what a year gives as the water is now. */
function shoreYear(t: Town, b: Bld): string {
  const { good, units } = YIELDS[b.kind]!;
  const months = SHORE_MONTHS[b.kind]!;
  const name = GOOD_NAMES[good].toLowerCase();
  const all = b.kind === 'weir' ? (shareFish(t).get(b.id)?.units ?? units) : units;
  return SHORE_WORDS.year(all, name, MONTH_NAMES[months[0] - 1], MONTH_NAMES[months.at(-1)! - 1]);
}
