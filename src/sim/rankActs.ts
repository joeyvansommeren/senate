// After the first Decent home the corner speaks of the next rank: one act that the player can do today. On the first of a month
// it chooses the act for the step that is nearest, and it stays with it until it is done. So a new request comes at most
// once a month. Hunger, an empty chest and a building without a street never wait for that: see nextStep() in freePlay.ts.
import { BUILDINGS } from '../data/buildings';
import { COINS_TO_SPARE, FOOD_OFFERS } from '../data/freePlay';
import { LOAD } from '../data/goods';
import { BEST_QUALITY, MEALS } from '../data/homes';
import { YIELDS } from '../data/land';
import { COMFORTABLE_HOMES } from '../data/rank';
import { STREET_COST } from '../data/rules';
import { BUILDABLE } from '../data/terrain';
import { FREE_KEEPER, FREE_STAGE } from '../data/text/freePlay';
import { RANK_ACT_SAYS, RANK_ACT_WORDS } from '../data/text/rankActs';
import { STAGES } from '../data/text/ui';
import { isAlongArches, newTowerReaches } from './aqueduct';
import { isCold } from './baths';
import { checkDesign } from './beautyBuildings';
import { pieceAt } from './beautyLayout';
import { proposeGarden } from './beautyPlans';
import { cartReaches, KEEPER_OF } from './cartReach';
import { coinsOf } from './coins';
import { served } from './councilWorks';
import { streetStep } from './crossingLine';
import { doorInReach, floorsServed, loadOf, streetsWithin } from './errands';
import { hasFields, isField } from './fieldLand';
import { beansPay, yieldOfFarm } from './fieldWork';
import { fillShop, keeperNear, keeperOf } from './fillShop';
import { floorsOfFields } from './food';
import {
  type Free,
  fedByLand,
  hasGrain,
  keeperFirst,
  landOf,
  lostPlots,
  mayBegin,
  offersOf,
  priceOfTiles,
  roomToSow,
  toSell,
} from './freePlay';
import { stockOf } from './goods';
import {
  canPave,
  doorsAt,
  doorsOf,
  inside,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesBetween,
  tilesIn,
  towerReaches,
  waterUsed,
  xyOf,
} from './ground';
import { homesOf } from './hawkers';
import { countFloors, hasNeed, missingNeeds, needsOf } from './homes';
import { yieldsNow } from './land';
import { netsStayHome } from './landing';
import { makeRoom } from './makeRoom';
import { sellsFood, sellsGoods } from './market';
import { FOODS } from './meals';
import { chestOf } from './money';
import { endOfStreet } from './nearPlaces';
import { ovensEnough, PLENTY_OF_BREAD } from './ovens';
import { type Remedy, remedyFor, sendersPast } from './quiet';
import { nextRank, nextRankDef, type RankStep } from './rank';
import { homesOn } from './rounds';
import { enclosedStreets, spotFor, streetMayGo } from './spots';
import { has, isOpenStore } from './stores';
import { DONE, doWork, isCutOff, type Look, moreOf, morePeople, stage } from './story/advice';
import { kindsOf } from './story/facts';
import { isTight, soldAway } from './tightFood';
import type { Town } from './town';
import { hasOrder, openRows, tradeRows } from './trade';
import type { Bld, Good, GuideStep, Kind, Need } from './types';
import { stagesOf, waterSupply } from './works';
import { yearShort } from './yearPay';

/** What a home can miss and a player can bring, in the order in which it is asked. Cloth takes a year, so it goes before what
 * only costs coins. */
const NEEDS_IN_TURN = [
  'water',
  'food',
  'fountain',
  'shrine',
  'goods',
  'bread',
  'cloth',
  'baths',
  'watch',
  'variety',
  'quiet',
  'pleasant',
] as const satisfies Need[];
type NeedAct = (typeof NEEDS_IN_TURN)[number];
export type RankAct = NeedAct | 'settle' | 'land' | 'plots' | 'sell' | 'less' | 'make' | 'wayOut' | 'time';
export const RANK_ACTS: RankAct[] = [
  ...NEEDS_IN_TURN,
  'settle',
  'land',
  'plots',
  'sell',
  'less',
  'make',
  'wayOut',
  'time',
];
export const isAct = (act: string): act is RankAct => (RANK_ACTS as string[]).includes(act);

/** An act as advice, with what only a panel needs. */
export interface ActLook extends Look {
  good?: Good;
  offers?: GuideStep['offers'];
  /** The stages of the old channel have a name of their own for the guide. */
  id?: string;
  /** What a stage costs. */
  coins?: number;
  /** The place is counted, so the marker stands there and nowhere else. */
  isExact?: boolean;
  /** A site search failed. The panel can try a smaller street. */
  noRoom?: boolean;
}
const DECENT = 2;
/** So many plots at once are half a street. */
export const PLOTS_AT_ONCE = 6;
/** So many homes with one lack are worth a building for all of them. */
const MANY = 3;
/** With so many coins one home is worth it too. */
export const PLENTY = 600;
/** Coins that a sound town earns in a year. */
const GOOD_YEAR = 200;
/** After so many months without success he speaks of something else. */
const PATIENCE = 6;
/** New homes stand so many tiles from the best homes at most, and a side street has so many tiles. */
const CLOSE = 26;
const SIDE_STREET = 8;
/** Steps from the best home to a watch post. */
const SHORT_WALK = 10;
/** He buys grain when fewer loads than this lie in the stores: a little, and more when the town grows. */
const GRAIN_ORDERS = [8, 12, 16];
/** Months of food in all stores together. With less than this a closer granary would be empty too. */
const LITTLE = 3;
/** Tiles from a shop to the granary or the store that fills it well. */
const NEAR_KEEPER = 14;

const livesIn = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
const placeOf = (t: Town, b: Bld) => tileAt(t, b.x, b.y);
const wait = (task: string): ActLook => ({ task, tool: null });
/** Something in it can be done today. */
export const canDo = ({
  done,
  tool,
  place,
  good,
  offers,
}: Pick<ActLook, 'done' | 'tool' | 'place' | 'good' | 'offers'>) =>
  !done && (!!tool || place !== undefined || !!good || !!offers?.length);

// ---------- which homes ----------
/** Baths are large, so they choose the street: the homes that can walk to those that stand, or to the place where they could. */
function nearBaths(t: Town): Bld[] {
  const homes = livesIn(t);
  const baths = kindsOf(t, 'baths');
  const doors = baths.flatMap((b) => doorsOf(t, b));
  if (!doors.length && homes.length >= COMFORTABLE_HOMES) {
    const tile = placeThatServes(t, 'baths', homes, COMFORTABLE_HOMES);
    if (tile !== undefined) doors.push(...doorsAt(t, ...xyOf(t, tile), BUILDINGS.baths.size));
    else {
      const best = known(
        t,
        'baths with a street',
        () => findWithStreet(t, 'baths', homes, COMFORTABLE_HOMES),
        ({ tile }) => isStillFree(t, 'baths', tile),
      );
      // The street that is there already, and from which the new one goes.
      if (best) doors.push(...neighbours(t, best.street[0]).filter((next) => t.state.roads[next]));
    }
  }
  if (!doors.length) return homes;
  const ways = streetsWithin(t, baths, BUILDINGS.baths.reach!, doors);
  const near = homes.filter((home) => doorsOf(t, home).some((door) => ways.has(door)));
  return near.length >= COMFORTABLE_HOMES ? near : homes;
}
/** The homes that become Comfortable first: that which misses least, and its neighbours. Nobody builds a kiln away, and few
 * streets become quiet, so homes beside them come last. */
export function nearlyComfortable(t: Town): Bld[] {
  const homes = nearBaths(t);
  const cost = new Map(
    homes.map((home) => [
      home,
      missingNeeds(t, home, BEST_QUALITY).reduce(
        (sum, need) => sum + (need === 'air' ? 10 : need === 'quiet' ? 4 : 1),
        0,
      ),
    ]),
  );
  let first = homes[0];
  if (!first) return [];
  for (const home of homes) {
    const difference = cost.get(home)! - cost.get(first)!;
    if (difference < 0 || (!difference && home.id < first.id)) first = home;
  }
  // Sorting compares the same home many times. Its distance from the chosen door stays the same.
  for (const home of homes)
    cost.set(home, Math.hypot(home.x - first.x, home.y - first.y) + 3 * cost.get(home)!);
  return [...homes].sort((a, b) => cost.get(a)! - cost.get(b)! || a.id - b.id).slice(0, COMFORTABLE_HOMES);
}
/** The door that somebody asks about now. Then the acts below speak of that one door. */
let asked: Bld | undefined;
/** Those who miss this need for a rank that asks for it. */
function without({ t }: Free, need: NeedAct): Bld[] {
  if (asked) return hasNeed(t, asked, need) ? [] : [asked];
  const all = new Set<Bld>();
  const level = needsOf(t).findIndex((list) => list.includes(need));
  if (level < 0 || level > BEST_QUALITY) return [];
  const homes = livesIn(t);
  const poor = homes.filter((home) => home.q < DECENT);
  const missing = (home: Bld) => !hasNeed(t, home, need);
  let nearest: Bld[] | undefined;
  for (const { what } of openSteps(t)) {
    if (what === 'homes' || what === 'comfort') {
      nearest ??= nearlyComfortable(t);
      for (const home of nearest) if (missing(home)) all.add(home);
      continue;
    }
    if (what !== 'table' && level > DECENT) continue;
    const asked = what === 'table' ? homes : poor;
    const list = asked.filter(missing);
    if (list.length >= Math.min(MANY, asked.length)) for (const home of list) all.add(home);
  }
  // New families are never forgotten, whatever the rank asks for.
  if (level <= DECENT) {
    const list = poor.filter(missing);
    if (list.length >= MANY) for (const home of list) all.add(home);
  }
  return [...all];
}

// ---------- where ----------
/** Tiles around a home on which its building may stand: as far as people walk to it, or as a round goes. */
const AROUND = 9;
const aroundOf = (kind: Kind) => Math.min(16, Math.max(AROUND, BUILDINGS[kind].reach ?? 0));
/** So many homes are asked where they would like it, spread over all that miss it. If none has room, the next ones. */
const ASKED = 5;
interface Answer {
  revision: number;
  streets?: Int32Array;
  value: unknown;
}
const answers = new WeakMap<Town, { month: number; list: Map<string, Answer> }>();
function answersOf(t: Town) {
  const month = t.month();
  let book = answers.get(t);
  if (book?.month !== month) {
    book = { month, list: new Map() };
    answers.set(t, book);
  }
  return book.list;
}
/** Such a search takes a moment. The panel keeps the answer for a month, as long as it is still true: "isTrue" is a quick
 * look at the place itself. */
function known<T>(t: Town, what: string, find: () => T, isTrue: (value: NonNullable<T>) => boolean): T {
  const list = answersOf(t);
  const { revision } = t;
  const now = list.get(what);
  if (now) {
    if (now.revision === revision) return now.value as T;
    // A site may still be free after a cut, but its door, walk or proposed street can be wrong.
    // followStreets replaces inOrder even when only a bridge changes.
    if (
      now.value !== undefined &&
      now.streets &&
      now.streets === t.net?.inOrder &&
      isTrue(now.value as NonNullable<T>)
    ) {
      now.revision = revision;
      return now.value as T;
    }
  }
  const value = find();
  list.set(what, { revision, streets: t.net?.inOrder, value });
  return value;
}
/** Somebody asked this in this month already. */
const isKnown = (t: Town, what: string) => answersOf(t).has(what);
/** Nothing that the panel knows helps the rules, and nothing that they find stays. */
let areRules = false;
function asRules(t: Town, work: () => void) {
  const panel = answers.get(t);
  answers.delete(t);
  areRules = true;
  try {
    work();
  } finally {
    areRules = false;
    if (panel) answers.set(t, panel);
    else answers.delete(t);
  }
}
/** This building can still stand here, or only a street or some coins are missing. */
const isStillFree = (t: Town, kind: Kind, tile: number) =>
  [undefined, 'money', 'street'].includes(placeProblem(t, kind, ...xyOf(t, tile)));
/** The place that serves most of these homes. The nearest free place is not enough: the way there can be long. */
export const placeThatServes = (
  t: Town,
  kind: Kind,
  homes: Bld[],
  least: number,
  anyRoad = false,
): number | undefined =>
  known(
    t,
    [kind, least, anyRoad, ...homes.map(({ id }) => id)].join(),
    () => findPlace(t, kind, homes, least, anyRoad),
    (tile) => isStillFree(t, kind, tile),
  );
function findPlace(t: Town, kind: Kind, homes: Bld[], least: number, anyRoad: boolean): number | undefined {
  const { size, reach } = BUILDINGS[kind];
  const isFilled = anyRoad ? () => true : cartReaches(t, kind);
  // The ways from each home are the same for all places.
  const ways = reach ? homes.map((home) => stepsAround(t, doorsOf(t, home), reach)) : [];
  const countAt = (tile: number, doors: number[]) => {
    if (!reach) return served(t, kind, tile, homes).length;
    let count = 0;
    for (const way of ways)
      for (const door of doors)
        if (way.has(door)) {
          count++;
          break;
        }
    return count;
  };
  const far = aroundOf(kind);
  // Its own carts would wake a quiet street, so it goes where carts pass already.
  const hasCarts = !!BUILDINGS[kind].fetch || kind === 'baths';
  const wakes = (doors: number[]) => hasCarts && !doors.some((door) => t.busy[door]);
  const seen = new Uint8Array(t.map.size ** 2);
  const step = Math.max(1, Math.ceil(homes.length / ASKED));
  for (let turn = 0; turn < step; turn++) {
    let best: { tile: number; worth: number } | undefined;
    for (const home of homes.filter((_, i) => i % step === turn))
      for (let y = home.y - far; y <= home.y + far; y++)
        for (let x = home.x - far; x <= home.x + far; x++) {
          if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) continue;
          const tile = tileAt(t, x, y);
          if (seen[tile] || t.buildingAt[tile] || t.state.roads[tile]) continue;
          seen[tile] = 1;
          const problem = placeProblem(t, kind, x, y);
          if (problem && problem !== 'money') continue;
          const doors = doorsAt(t, x, y, size);
          if (!doors.length) continue;
          const count = countAt(tile, doors);
          if (count < least) continue;
          const worth = count - (wakes(doors) ? 2 : 0) - Math.hypot(home.x - x, home.y - y) / 100;
          if ((!best || worth > best.worth) && isFilled(doors)) best = { tile, worth };
        }
    if (best) return best.tile;
  }
  return undefined;
}
/** Where a new family has most of what it needs at once: water, a food round and a shrine. No smoke, and no carts. */
const placeForPlot = (t: Town) =>
  known(
    t,
    'plot',
    () => findPlotPlace(t),
    (tile) => isStillFree(t, 'plot', tile),
  );
function findPlotPlace(t: Town): number | undefined {
  const { size } = BUILDINGS.plot;
  const around = (kind: 'well' | 'fountain' | 'shrine') => {
    const open = kindsOf(t, kind).filter((b) => loadOf(t, b.id) + 2 <= floorsServed(t, b));
    return streetsWithin(t, open, BUILDINGS[kind].reach!);
  };
  const water = [around('well'), around('fountain')];
  const shrines = around('shrine');
  const baths = streetsWithin(t, kindsOf(t, 'baths'), BUILDINGS.baths.reach!);
  const fed = new Set(t.state.blds.filter(sellsFood).flatMap((b) => tilesOfBeats(t, b)));
  const smoky = t.state.blds.filter((b) => BUILDINGS[b.kind].smoke);
  const [center] = nearlyComfortable(t);
  const joined = stepsAround(t, [t.map.gate], Number.POSITIVE_INFINITY);
  let best: { tile: number; worth: number } | undefined;
  t.state.roads.forEach((road, street) => {
    if (!road || !joined.has(street)) return;
    const [sx, sy] = xyOf(t, street);
    for (let y = sy - size; y <= sy + 1; y++)
      for (let x = sx - size; x <= sx + 1; x++) {
        if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) continue;
        const doors = doorsAt(t, x, y, size);
        if (!doors.includes(street) || placeProblem(t, 'plot', x, y)) continue;
        const isSmoky = smoky.some((b) => Math.hypot(b.x - x, b.y - y) <= BUILDINGS[b.kind].smoke! + 2);
        const worth =
          (doors.some((door) => fed.has(door)) ? 4 : 0) +
          // Without water from the tower it never becomes Decent.
          (towerReaches(t, x, y) || newTowerReaches(t, x, y) ? 6 : 0) +
          (doors.some((door) => shrines.has(door)) ? 2 : 0) +
          (doors.some((door) => water[1].has(door)) ? 2 : 0) +
          (doors.some((door) => baths.has(door)) ? 4 : 0) -
          (isSmoky ? 3 : 0) -
          // Homes belong on a side street that no cart uses: a loud one never becomes Comfortable.
          (doors.some((door) => t.busy[door]) ? 5 : 0) -
          (water.some((ways) => doors.some((door) => ways.has(door))) ? 0 : 5) -
          (center ? Math.hypot(center.x - x, center.y - y) / 20 : 0);
        if (center && Math.hypot(center.x - x, center.y - y) > CLOSE) continue;
        if (!best || worth > best.worth) best = { tile: tileAt(t, x, y), worth };
      }
  });
  return best?.tile;
}
const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** A side street with room for new homes: a straight line on one level, near the best homes. */
export const sideStreet = (t: Town) =>
  known(
    t,
    'side street',
    () => findSideStreet(t),
    (line) => isStreetFree(t, line),
  );
/** Near the best homes, and only when all is full there anywhere else in the town. */
const findSideStreet = (t: Town) =>
  sideStreetWithin(t, CLOSE) ?? sideStreetWithin(t, Number.POSITIVE_INFINITY);
function sideStreetWithin(t: Town, close: number): number[] | undefined {
  const [center] = nearlyComfortable(t);
  if (!center) return undefined;
  const { size } = BUILDINGS.plot;
  const starts = stepsAround(t, [t.map.gate], Number.POSITIVE_INFINITY);
  const fits = (x: number, y: number) => {
    if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) return false;
    const problem = placeProblem(t, 'plot', x, y);
    return !problem || problem === 'street' || problem === 'money' || problem === 'water';
  };
  let best: { line: number[]; worth: number } | undefined;
  for (const start of starts.keys()) {
    if (!t.state.roads[start]) continue;
    const [x, y] = xyOf(t, start);
    const far = Math.hypot(center.x - x, center.y - y);
    if (far > close) continue;
    for (const [dx, dy] of WAYS) {
      const line: number[] = [];
      for (let i = 1; i <= SIDE_STREET; i++) {
        const [a, b] = [x + dx * i, y + dy * i];
        if (!inside(t, a, b)) break;
        const tile = tileAt(t, a, b);
        const last = line.at(-1) ?? start;
        // It may climb a step, as every street.
        if (t.state.roads[tile] || !streetMayGo(t, last, tile) || !streetStep(t, last, tile)) break;
        line.push(tile);
      }
      if (line.length < Math.max(size, SIDE_STREET / 2)) continue;
      // The corner of each square that touches the line, on its two sides.
      const room = line.filter((tile) => {
        const [a, b] = xyOf(t, tile);
        const beside = dx
          ? [
              [a, b - size],
              [a, b + 1],
            ]
          : [
              [a - size, b],
              [a + 1, b],
            ];
        // The door of a home is level with its street.
        return beside.some(
          ([left, top]) => fits(left, top) && t.map.height[tileAt(t, left, top)] === t.map.height[tile],
        );
      }).length;
      if (!room) continue;
      const worth = room - far / 2;
      if (!best || worth > best.worth) best = { line, worth };
    }
  }
  return best?.line;
}
/** For baths and a watch: a free place that a few tiles of new street join to the homes. The search begins on the streets that
 * many homes can walk to, and goes over free ground. */
function findWithStreet(
  t: Town,
  kind: Kind,
  homes: Bld[],
  least: number,
): { tile: number; street: number[] } | undefined {
  const { size, reach = SHORT_WALK } = BUILDINGS[kind];
  const steps = new Map<number, number[]>();
  // A loose piece of street joins nothing to the gate.
  const joined = stepsAround(t, [t.map.gate], Number.POSITIVE_INFINITY);
  for (const home of homes)
    for (const [tile, far] of stepsAround(t, doorsOf(t, home), reach))
      if (t.state.roads[tile] && joined.has(tile)) steps.set(tile, [...(steps.get(tile) ?? []), far]);
  // The walk of the last of so many homes. A new tile is one step more, and the nearest places come first.
  const from = new Map<number, number>();
  const rings: [tile: number, before: number][][] = Array.from({ length: reach + 1 }, () => []);
  for (const [tile, walks] of steps)
    if (walks.length >= least) rings[walks.sort((a, b) => a - b)[least - 1]].push([tile, tile]);
  for (const [far, ring] of rings.entries())
    for (const [tile, before] of ring) {
      if (from.has(tile)) continue;
      from.set(tile, before);
      if (!t.state.roads[tile]) {
        const street = [tile];
        while (!t.state.roads[from.get(street[0])!]) street.unshift(from.get(street[0])!);
        const place = squareBeside(t, kind, size, tile, new Set(street));
        if (place !== undefined) return { tile: place, street };
      }
      if (far + 1 >= reach) continue;
      for (const next of neighbours(t, tile))
        if (
          !from.has(next) &&
          !t.state.roads[next] &&
          streetMayGo(t, tile, next) &&
          streetStep(t, tile, next)
        )
          rings[far + 1].push([next, tile]);
    }
  return undefined;
}
/** The line of a street that he named is still open: nothing stands there, and nobody has sown it. */
const isStreetFree = (t: Town, line: number[]) =>
  line.every((tile) => !t.state.roads[tile] && canPave(t, tile) && !isField(t, tile));
export const placeWithStreet = (t: Town, kind: Kind, homes = nearlyComfortable(t), least = MANY) =>
  known(
    t,
    `street for ${kind} ${least} ${homes.map(({ id }) => id).join()}`,
    () => findWithStreet(t, kind, homes, least),
    ({ tile, street }) => isStillFree(t, kind, tile) && isStreetFree(t, street),
  );
/** A place without a street does not say that it has no water either. */
const hasTower = (t: Town, kind: Kind, x: number, y: number) =>
  !BUILDINGS[kind].water || towerReaches(t, x, y) || newTowerReaches(t, x, y);
/** A free square of this size that touches the end of a street that is not there yet. */
function squareBeside(t: Town, kind: Kind, size: number, end: number, street: Set<number>) {
  const [ex, ey] = xyOf(t, end);
  for (let y = ey - size; y <= ey + 1; y++)
    for (let x = ex - size; x <= ex + 1; x++) {
      if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) continue;
      const problem = placeProblem(t, kind, x, y);
      if (problem && problem !== 'street' && problem !== 'money') continue;
      if (!hasTower(t, kind, x, y)) continue;
      if (Math.abs(t.map.height[tileAt(t, x, y)] - t.map.height[end]) > 0) continue;
      const tiles = tilesIn(t, x, y, size);
      if (tiles.some((tile) => street.has(tile))) continue;
      if (tiles.some((tile) => neighbours(t, tile).includes(end))) return tileAt(t, x, y);
    }
  return undefined;
}
/** Another row can follow the first plot. Keep the new turn close to a working granary,
 * measured along the cart route, including the street still to be drawn. */
function nearGranary(t: Town, street: number[]) {
  const starts = neighbours(t, street[0]).filter((tile) => t.state.roads[tile]);
  return kindsOf(t, 'granary').some(
    (b) => isOpenStore(b) && tilesBetween(t, starts, doorsOf(t, b), true) + street.length <= NEAR_KEEPER,
  );
}
function streetFor(t: Town, kind: Kind, homes?: Bld[], least?: number): ActLook {
  const best = placeWithStreet(t, kind, homes, least);
  if (!best || (kind === 'plot' && !nearGranary(t, best.street)))
    return { ...wait(RANK_ACT_WORDS.noRoom(kind)), noRoom: true };
  return {
    task: RANK_ACT_WORDS.streetFor(kind),
    tool: 'street',
    // The marker stands on the last tile of the street, and not where the baths go.
    place: best.street.at(-1),
    isExact: true,
    // Without coins for the building a street helps nobody.
    coins: best.street.length * STREET_COST + BUILDINGS[kind].cost,
    id: 'street-for',
  };
}
/** A street makes room for it. */
function roomFor(t: Town, kind: Kind, homes?: Bld[], least?: number): ActLook {
  if (kind !== 'plot') return streetFor(t, kind, homes, least);
  const line = sideStreet(t);
  if (!line) return { ...wait(RANK_ACT_WORDS.noRoom(kind)), noRoom: true };
  const task = RANK_ACT_WORDS.newStreet(line.length);
  const coins = line.length * STREET_COST;
  return { task, tool: 'street', place: line[0], isExact: true, id: 'side-street', coins };
}
/** With fewer free tiles than this for new streets the town is closed in, and land of this size is worth a street. */
const CLOSED = 60;
const NEW_LAND = 100;
/** The shortest street that leads through a field to open land, if fields close the town in. */
export const wayOut = (t: Town) =>
  known(
    t,
    'way out',
    () => findWayOut(t),
    (line) => line.every((tile) => !t.state.roads[tile] && canPave(t, tile)),
  );
function findWayOut(t: Town): number[] | undefined {
  const seen = enclosedStreets(t, CLOSED);
  if (!seen) return undefined;
  const before = new Map<number, number>();
  const small = new Set<number>();
  // The list grows while we walk, so the nearest land comes first.
  const list = [...seen];
  for (const tile of list) {
    if (before.has(tile) && !isField(t, tile) && !small.has(tile)) {
      const land = landFrom(t, tile);
      if (land.size >= NEW_LAND) {
        const line = [tile];
        while (before.has(line[0]) && !t.state.roads[before.get(line[0])!])
          line.unshift(before.get(line[0])!);
        return line;
      }
      for (const one of land) small.add(one);
    }
    for (const next of neighbours(t, tile)) {
      if (seen.has(next) || !canPave(t, next) || isAlongArches(t, tile, next) || !streetStep(t, tile, next))
        continue;
      seen.add(next);
      before.set(next, tile);
      list.push(next);
    }
  }
  return undefined;
}
/** The free land around this tile, as far as it matters. */
function landFrom(t: Town, start: number) {
  const land = new Set([start]);
  for (const tile of land) {
    if (land.size >= NEW_LAND) break;
    for (const next of neighbours(t, tile))
      if (streetMayGo(t, tile, next) && streetStep(t, tile, next)) land.add(next);
  }
  return land;
}
/** An act without a place cannot be done. The rules must know that too: else they keep it, and the card says "wait" for years. */
function withRoom(t: Town, look: ActLook): ActLook {
  const { tool, place, isExact, done } = look;
  if (done || isExact || !tool || tool === 'plot' || !(tool in BUILDINGS)) return look;
  const near = place ?? landOf(t, tool) ?? t.map.places.family ?? t.map.gate;
  return spotFor(t, tool as Kind, near) ? look : roomFor(t, tool as Kind);
}
/** One more of this building where it helps, or nothing if no place helps. */
function placeFor(f: Free, kind: Kind, homes: Bld[], task: string): ActLook {
  const least = Math.min(homes.length, f.money >= PLENTY ? 1 : MANY);
  const place = placeThatServes(f.t, kind, homes, least);
  const keeper = KEEPER_OF[kind];
  // A shop beyond the reach of its cart stays empty. Then the store comes first.
  if (place === undefined && keeper && placeThatServes(f.t, kind, homes, least, true) !== undefined)
    return (
      keeperNear(
        f.t,
        doorsOf(f.t, homes[0]),
        keeper,
        BUILDINGS[kind].fetch!,
        RANK_ACT_WORDS.keeperFirst(kind, keeper),
      ) ?? { ...wait(RANK_ACT_WORDS.noRoom(kind)), noRoom: true }
    );
  if (place === undefined)
    return kind === 'baths' || kind === 'watch' ? roomFor(f.t, kind) : roomFor(f.t, kind, homes, least);
  return { task, tool: kind, place, isExact: true };
}

// ---------- the acts ----------
type WalkedTo = 'well' | 'fountain' | 'shrine' | 'baths';
type Passing = 'food' | 'goods' | 'watch';
const tilesOfBeats = (t: Town, b: Bld) =>
  b.beats.flatMap((id) => t.state.beats.find((beat) => beat.id === id)?.tiles ?? []);
/** The buildings of this kind that this home can use now, or as soon as they work. */
function helpersOf(t: Town, home: Bld, kind: WalkedTo | Passing): Bld[] {
  if (kind === 'food' || kind === 'goods')
    return t.state.blds.filter(
      (b) => (kind === 'food' ? sellsFood : sellsGoods)(b) && homesOf(t, b).includes(home),
    );
  if (kind === 'watch') return kindsOf(t, 'watch').filter((b) => homesOn(t, tilesOfBeats(t, b)).has(home.id));
  const ways = stepsAround(t, doorsOf(t, home), BUILDINGS[kind].reach!);
  const isRoomFor = (b: Bld) =>
    home.at[ERRAND[kind]] === b.id || loadOf(t, b.id) + home.floors <= floorsServed(t, b);
  return kindsOf(t, kind).filter((b) => doorInReach(t, home, b, ways) && isRoomFor(b));
}
const ERRAND = { well: 'water', fountain: 'water', shrine: 'shrine', baths: 'baths' } as const;
/** First the homes that nobody serves get a building. If all are served, what is there must work. */
function serve(f: Free, homes: Bld[], kind: WalkedTo | Passing, task: string): ActLook {
  const { t } = f;
  const helpers = homes.map((home) => helpersOf(t, home, kind));
  const alone = homes.filter((_, i) => !helpers[i].length);
  if (alone.length) {
    const look = placeFor(f, kind, alone, task);
    if (canDo(look) || alone.length === homes.length) return look;
  }
  const all = [...new Set(helpers.flat())];
  const look = doWork(t, all);
  if (!look.done) return look;
  if (kind === 'baths' && all.some((b) => isCold(t, b))) {
    const { why, say: help, tool } = moreOf(f, 'wood');
    // Cold water is no reason for more homes.
    return { task: RANK_ACT_WORDS.cold(help), tool: why === 'people' ? null : tool };
  }
  return ((kind === 'food' || kind === 'goods') && fillOne(f, all)) || wait(RANK_ACT_WORDS.settles);
}
/** Keep the layout, never the answer about what the stores can pay. An edit can block any of the nine tiles. */
const gardenFor = (t: Town, homes: Bld[]) =>
  known(
    t,
    `garden ${homes.map(({ id }) => id).join()}`,
    () => findGarden(t, homes),
    () => false,
  );
/** A small garden has no fixed price. Allow this much before asking for one. */
export const GARDEN_PRICE = 150;
export const placeForGarden = (t: Town, homes: Bld[]) => gardenFor(t, homes)?.place;
function findGarden(t: Town, homes: Bld[]) {
  const isFree = (tile: number) =>
    !t.buildingAt[tile] &&
    !t.state.roads[tile] &&
    !pieceAt(t, tile) &&
    BUILDABLE.includes(t.map.terrain[tile]);
  for (const { x: hx, y: hy } of homes)
    for (let y = hy - SEES; y <= hy + SEES; y++)
      for (let x = hx - SEES; x <= hx + SEES; x++) {
        if (!inside(t, x, y) || !inside(t, x + SMALL - 1, y + SMALL - 1)) continue;
        if (!tilesIn(t, x, y, SMALL).every(isFree)) continue;
        const [from, to] = [tileAt(t, x, y), tileAt(t, x + SMALL - 1, y + SMALL - 1)];
        // Where it does not fit it changes nothing. That coins or pots are missing is another question.
        const plan = proposeGarden(t, from, to, 'formal');
        if (plan.changes.length) return { place: from, pieces: plan.pieces, roads: plan.roads };
      }
  return undefined;
}
/** The side of a small garden, and how far from a home it lies at most. */
const SMALL = 3;
const SEES = 5;
/** A shop with an empty basket: what would fill it. */
function fillOne({ t }: Free, shops: Bld[]): ActLook | undefined {
  for (const shop of shops) {
    if (kindsOf(t, keeperOf(shop)).some((b) => b.site)) continue;
    const sold = sellsFood(shop) ? FOODS : (['pottery'] as const);
    const look = sold.every((good) => has(shop, good) < 1) && fillShop(t, shop);
    if (look) return look;
  }
  return undefined;
}

/** The tower has too little water for one more of these, so the next stage of the old channel goes first. */
export function waterFirst(f: Free, kind: 'fountain' | 'baths'): ActLook | undefined {
  const { t } = f;
  const [conduit] = kindsOf(t, 'conduit');
  if (!conduit || waterSupply(t) - waterUsed(t) >= BUILDINGS[kind].water!) return undefined;
  const stages = stagesOf(t, conduit);
  const next = stages[conduit.work!.done];
  if (!next) return undefined;
  // While the builders work the stage says itself what it waits for.
  if (conduit.work!.running) return { ...stage(f, 'conduit', stages.length, '', ''), id: 'conduit' };
  const task = FREE_STAGE(STAGES[next.id].name.toLowerCase());
  // The price goes with it, also when the chest is too low: else nobody holds the coins back.
  const act = { tool: null, id: 'conduit', coins: next.coins, place: placeOf(t, conduit) };
  if (f.money < next.coins) return { ...act, task };
  const look = stage(f, 'conduit', stages.length, task, task);
  // A street to it, or a building site: that says itself what to do.
  if (look.tool || look.task !== task) return { ...look, id: 'conduit' };
  return { ...look, ...act };
}

type Offers = ReturnType<typeof offersOf>;
/** What this land still offers, with a good place for each. A search takes a moment. So the rules, which only have to know if
 * there is anything, stop at the first good one. The panel looks for one more each time that it is painted, and keeps what
 * it has found while that place is free. */
export function goodOffers(t: Town, offers: Parameters<typeof offersOf>[1]): Offers {
  const good: Offers = [];
  let searches = 0;
  for (const offer of offers) {
    if (good.length && (areRules || searches)) {
      if (areRules) break;
      if (!isKnown(t, nameOf(offer))) continue;
    }
    const [found] =
      known(
        t,
        nameOf(offer),
        () => {
          searches++;
          const now = offersOf(t, [offer]);
          return now.length ? now : undefined;
        },
        ([{ tool, place }]) =>
          isStillFree(t, tool as Kind, place) && !(tool === 'landing' && netsStayHome(t, place)),
      ) ?? [];
    if (found) good.push(found);
  }
  return good;
}
const nameOf = ({ tool, at }: { tool: string; at: string }) => `offer ${tool} ${at}`;
const landOffers = (t: Town) => goodOffers(t, FOOD_OFFERS[t.map.key] ?? []);
/** The land around a farmhouse comes before a second house. */
function sowFirst(t: Town): ActLook | undefined {
  const house = roomToSow(t);
  return (
    house && {
      task: RANK_ACT_WORDS.sow,
      tool: 'field',
      place: tileAt(t, house.x, house.y),
      coins: priceOfTiles(t, house),
    }
  );
}
/** So much of it lies in the stores that he says: buy less. Then he never says in the same year: buy more. Of a second food they eat less, so
 * half of the grain lasts as long. */
const liesHigh = (t: Town, good: Good) =>
  stockOf(t, good) >= (good === 'grain' ? GRAIN_ORDERS[0] : GRAIN_ORDERS[0] / 2) * LOAD;
/** A trader brings food at once, and each year again for coins. So he is asked for a little grain, then the land, and then he
 * brings more. */
function moreGrain(t: Town): ActLook {
  const rows = openRows(t).filter(({ good, way }) => way === 'buy' && FOODS.includes(good));
  const grain = rows.find(({ good }) => good === 'grain');
  const now = grain?.order.kind === 'buy' ? grain.order.loads : 0;
  const buy = (loads: number): ActLook => ({ task: RANK_ACT_WORDS.grain(loads), tool: null, good: 'grain' });
  if (grain && now < GRAIN_ORDERS[0]) return buy(GRAIN_ORDERS[0]);
  const sow = sowFirst(t);
  if (sow) return sow;
  const offers = landOffers(t);
  if (offers.length) return { task: RANK_ACT_WORDS.tasks.land, tool: null, offers };
  const next = GRAIN_ORDERS.find((loads) => loads > now);
  if (grain && next) return buy(next);
  const other = rows.find(({ good, order }) => order.kind !== 'buy' && !liesHigh(t, good));
  return other
    ? { task: RANK_ACT_WORDS.buy(other.good), tool: null, good: other.good }
    : wait(RANK_ACT_WORDS.settles);
}

/** Units of beans, pork and fish that come in a year. */
function otherFood(t: Town) {
  const yields = yieldsNow(t);
  const made = t.state.blds
    .filter(({ kind }) => ['beans', 'pigs', 'landing'].includes(kind))
    .reduce((sum, b) => sum + (yields.get(b.id) ?? YIELDS[b.kind]!.units), 0);
  const { beans, greens } = kindsOf(t, 'farmhouse').reduce(
    (sum, { id }) => {
      const all = yieldOfFarm(t, id);
      return { beans: sum.beans + (all.beans ?? 0), greens: sum.greens + (all.vegetables ?? 0) };
    },
    { beans: 0, greens: 0 },
  );
  const bought = tradeRows(t)
    .filter(
      ({ good, way, order }) =>
        way === 'buy' && order.kind === 'buy' && ['beans', 'pork', 'fish'].includes(good),
    )
    .reduce((sum, { most, order }) => sum + Math.min(most, order.loads * 20), 0);
  return made + beans + greens + bought;
}
/** One of three meals. A floor eats a unit a month. */
const enoughOther = (t: Town) => otherFood(t) >= (countFloors(t) * 12) / MEALS.kept;

/** Trying out a street takes a copy of the town. */
const remedyNow = (t: Town, homes: Bld[]) =>
  known(
    t,
    `quiet ${homes.map(({ id }) => id).join()}`,
    () => findRemedy(t, homes),
    ({ id, remedy }) =>
      !!t.bld(id) &&
      (remedy.what === 'street'
        ? remedy.tiles.every((tile) => !t.state.roads[tile] && canPave(t, tile))
        : isStillFree(t, remedy.kind, remedy.tile)),
  );
function findRemedy(t: Town, homes: Bld[]): { id: number; remedy: Remedy } | undefined {
  const ids = new Set(homes.map(({ id }) => id));
  for (const sender of sendersPast(t)) {
    if (!sender.homes.some((id) => ids.has(id))) continue;
    const remedy = remedyFor(t, sender.id);
    if (remedy) return { id: sender.id, remedy };
  }
  return undefined;
}

const ACTS: Record<Exclude<RankAct, 'plots'>, (f: Free) => ActLook> = {
  settle: (f) => {
    const { t } = f;
    // The place is counted here too: a well beside the wrong door gives nobody water.
    const dry = kindsOf(t, 'plot').filter((b) => !b.live && b.at.water === undefined && !isCutOff(t, b));
    const isComing = [...kindsOf(t, 'well'), ...kindsOf(t, 'fountain')].some((b) => b.site);
    if (dry.length && !isComing) {
      const place = placeThatServes(t, 'well', dry, 1);
      if (place !== undefined)
        return { task: RANK_ACT_WORDS.tasks.water, tool: 'well', place, isExact: true };
    }
    const look = morePeople(f, '', lostPlots(t));
    return look.tool === 'plot' || look.tool === 'well' ? DONE : look;
  },
  water: (f) => {
    const homes = without(f, 'water');
    return homes.length ? serve(f, homes, 'well', RANK_ACT_WORDS.tasks.water) : DONE;
  },
  food: (f) => {
    const homes = without(f, 'food');
    if (!homes.length) return DONE;
    if (!kindsOf(f.t, 'granary').length)
      return { task: RANK_ACT_WORDS.granary, tool: 'granary', place: placeOf(f.t, homes[0]) };
    return serve(f, homes, 'food', RANK_ACT_WORDS.tasks.food);
  },
  fountain: (f) => {
    const homes = without(f, 'fountain');
    if (!homes.length) return DONE;
    return waterFirst(f, 'fountain') ?? serve(f, homes, 'fountain', RANK_ACT_WORDS.tasks.fountain);
  },
  shrine: (f) => {
    const homes = without(f, 'shrine');
    return homes.length ? serve(f, homes, 'shrine', RANK_ACT_WORDS.tasks.shrine) : DONE;
  },
  goods: (f) => {
    const homes = without(f, 'goods');
    if (!homes.length) return DONE;
    const look = serve(f, homes, 'goods', RANK_ACT_WORDS.tasks.goods);
    if (look.task !== RANK_ACT_WORDS.settles || stockOf(f.t, 'pottery') >= 20) return look;
    const { say, tool, place } = moreOf(f, 'pottery');
    return { task: say, tool, place };
  },
  bread: (f) => {
    const { t } = f;
    const homes = without(f, 'bread');
    if (!homes.length) return DONE;
    const [granary] = kindsOf(t, 'granary');
    if (!granary) return { task: RANK_ACT_WORDS.granary, tool: 'granary', place: placeOf(t, homes[0]) };
    if (!hasGrain(f)) return moreGrain(t);
    const bakeries = kindsOf(t, 'bakery');
    const look = bakeries.length ? doWork(t, bakeries) : { done: true };
    if (!look.done) return look;
    // It waits for a cart while grain lies in the stores: more grain would only cost coins.
    if (bakeries.some((b) => !has(b, 'grain')))
      return stockOf(t, 'grain') < GRAIN_ORDERS[0] * LOAD ? moreGrain(t) : wait(RANK_ACT_WORDS.settles);
    // Bread lies in the stores, or the ovens wait for somebody who wants it: then it does not reach the door.
    // With coins to spare a quarter far from the ovens gets one of its own, beside the granary that its homes live from.
    const spare = f.money >= PLENTY ? PLENTY_OF_BREAD : undefined;
    if (ovensEnough(t, 0, spare) || stockOf(t, 'bread') > countFloors(t))
      return serve(f, homes, 'food', RANK_ACT_WORDS.tasks.food);
    const far = (b: Bld) => Math.hypot(b.x - homes[0].x, b.y - homes[0].y);
    const near = spare ? [...kindsOf(t, 'granary')].sort((a, b) => far(a) - far(b))[0] : granary;
    return { task: RANK_ACT_WORDS.tasks.bread, tool: 'bakery', place: placeOf(t, near) };
  },
  cloth: (f) => {
    const { t } = f;
    // It lies in the stores, and it comes by itself to a home that lacks nothing else.
    if (!without(f, 'cloth').length || stockOf(t, 'cloth') > 0) return DONE;
    const selling = hasOrder(t, 'wool', 'sell');
    if (selling) return { task: RANK_ACT_WORDS.keepWool, tool: null, good: 'wool' };
    if (!kindsOf(t, 'sheep').length) {
      const [offer] = offersOf(t, [{ tool: 'sheep', at: 'homeMeadow' }]);
      return { task: RANK_ACT_WORDS.tasks.cloth, tool: 'sheep', place: offer?.place };
    }
    const keeper = keeperFirst(t, ['sheep']);
    if (keeper) return keeper;
    const [store] = kindsOf(t, 'store');
    if (!kindsOf(t, 'weaver').length)
      return { task: RANK_ACT_WORDS.weaver, tool: 'weaver', place: placeOf(t, store) };
    const look = doWork(t, [...kindsOf(t, 'sheep'), ...kindsOf(t, 'weaver')]);
    return look.done ? wait(RANK_ACT_WORDS.weaves) : look;
  },
  variety: (f) => {
    const { t } = f;
    const homes = without(f, 'variety');
    if (!homes.length) return DONE;
    if (!kindsOf(t, 'granary').length)
      return { task: FREE_KEEPER('granary', 'beans'), tool: 'granary', place: placeOf(t, homes[0]) };
    if (enoughOther(t)) return serve(f, homes, 'food', RANK_ACT_WORDS.tasks.food);
    const house = roomToSow(t);
    const beans: ActLook | undefined = house && {
      task: RANK_ACT_WORDS.beans,
      tool: 'field',
      place: tileAt(t, house.x, house.y),
      coins: priceOfTiles(t, house),
    };
    // They keep four people at work all winter. That is worth it where many eat, and nobody catches fish or keeps pigs.
    if (beans && beansPay(t)) return beans;
    const offers = goodOffers(
      t,
      (FOOD_OFFERS[t.map.key] ?? []).filter(({ tool }) => tool !== 'farm'),
    );
    const task = hasFields(t) ? RANK_ACT_WORDS.herds : RANK_ACT_WORDS.tasks.variety;
    if (offers.length) return { task, tool: null, offers };
    if (beans) return beans;
    const row = openRows(t).find(
      ({ good, way, order }) =>
        way === 'buy' &&
        order.kind !== 'buy' &&
        ['beans', 'pork', 'fish'].includes(good) &&
        !liesHigh(t, good),
    );
    return row
      ? { task: RANK_ACT_WORDS.buy(row.good), tool: null, good: row.good }
      : wait(RANK_ACT_WORDS.settles);
  },
  pleasant: (f) => {
    const { t } = f;
    const homes = without(f, 'pleasant');
    if (!homes.length) return DONE;
    const garden = gardenFor(t, homes);
    if (!garden) return wait(RANK_ACT_WORDS.noGarden);
    if (!areRules) {
      const check = checkDesign(t, garden);
      if (typeof check === 'string') return wait(check);
      if (check.shortage) return wait(check.shortage);
    }
    return { task: RANK_ACT_WORDS.tasks.pleasant, tool: 'garden', place: garden.place, isExact: true };
  },
  baths: (f) => {
    const homes = without(f, 'baths');
    if (!homes.length) return DONE;
    return waterFirst(f, 'baths') ?? serve(f, homes, 'baths', RANK_ACT_WORDS.tasks.baths);
  },
  watch: (f) => {
    const homes = needsWatch(f.t) ? livesIn(f.t) : without(f, 'watch');
    return homes.length ? serve(f, homes, 'watch', RANK_ACT_WORDS.tasks.watch) : DONE;
  },
  quiet: (f) => {
    const { t } = f;
    const homes = without(f, 'quiet');
    if (!homes.length) return DONE;
    const best = remedyNow(t, homes);
    if (!best) return wait(RANK_ACT_WORDS.carts);
    const { id, remedy } = best;
    const b = t.bld(id)!;
    return remedy.what === 'street'
      ? { task: RANK_ACT_WORDS.sideStreet(b.kind), tool: 'street', place: remedy.tiles[0] }
      : { task: RANK_ACT_WORDS.keeper(remedy.kind, b.kind), tool: remedy.kind, place: remedy.tile };
  },
  land: ({ t }) => {
    const keeper = keeperFirst(t);
    if (keeper) return keeper;
    // The first steps asked for most of the food. What still comes from a trader costs coins each year.
    const isFed = fedByLand(t) >= countFloors(t);
    // That counts free land as sown. So he looks at the harvest itself before he is silent about it.
    const sow = isFed && floorsOfFields(t) >= countFloors(t) ? undefined : sowFirst(t);
    if (sow) return sow;
    if (isFed) return DONE;
    const offers = landOffers(t);
    return offers.length
      ? { task: RANK_ACT_WORDS.tasks.land, tool: null, offers }
      : wait(RANK_ACT_WORDS.settles);
  },
  sell: ({ t }) => {
    const all = tradeRows(t);
    const isOn = (good: Good) => all.some((row) => row.good === good && row.order.kind !== 'none');
    // What lies there and nobody needs goes first, and then what is made here.
    const lies = all.find(
      ({ good, way, isShut, stock, kept }) =>
        !isShut &&
        way === 'sell' &&
        !['grain', 'wool'].includes(good) &&
        stock - kept >= LOAD &&
        !isOn(good) &&
        !(isTight(t) && FOODS.includes(good)),
    );
    const good = lies?.good ?? toSell(t).find((one) => !isOn(one));
    return good ? { task: RANK_ACT_WORDS.sell(good), tool: null, good } : DONE;
  },
  // The order of a hungry year stays until somebody changes it.
  less: ({ t }) => {
    const [little] = GRAIN_ORDERS;
    const row = tradeRows(t).find(
      ({ good, order }) =>
        order.kind === 'buy' &&
        FOODS.includes(good) &&
        (good !== 'grain' || order.loads > little) &&
        liesHigh(t, good),
    );
    if (!row) return DONE;
    const { good } = row;
    return { task: RANK_ACT_WORDS.less(good, good === 'grain' ? little : 0), tool: null, good };
  },
  make: (f) => {
    const { t } = f;
    const { why, say, tool, place } = moreOf(f, 'pottery');
    const { clay, wood } = t.map.places;
    const near = tool === 'claypit' ? clay : tool === 'forester' ? wood : undefined;
    // Two pits may hold all the clay that there is.
    const isFull = near !== undefined && !spotFor(t, tool as Kind, near);
    return why === 'slow' || isFull ? wait(RANK_ACT_WORDS.settles) : { task: say, tool, place };
  },
  // Only good months take time. For the rest the numbers on the card are enough.
  wayOut: ({ t }) => {
    const line = wayOut(t);
    if (!line) return DONE;
    const coins = line.length * STREET_COST;
    return {
      task: RANK_ACT_WORDS.wayOut,
      tool: 'street',
      place: line.at(-1),
      isExact: true,
      id: 'way-out',
      coins,
    };
  },
  time: ({ t }) => (openSteps(t).some(({ what }) => what === 'comfort') ? wait(RANK_ACT_WORDS.time) : DONE),
};
export const lookOf = (f: Free, act: RankAct): ActLook => {
  if (act !== 'plots') return withRoom(f.t, ACTS[act](f));
  const plots = kindsOf(f.t, 'plot').length;
  const wanted = f.book.corner?.act === 'plots' ? f.book.corner.plots! : plots + PLOTS_AT_ONCE;
  if (plots >= wanted) return DONE;
  // First those who came last time need their water and their bread.
  // Where a full street has no place for their well, waiting helps nobody.
  const isNew = livesIn(f.t).filter((home) => !home.q).length >= PLOTS_AT_ONCE;
  if (isNew && !lookOf(f, 'water').noRoom) return wait(RANK_ACT_WORDS.settles);
  const place = placeForPlot(f.t);
  if (place !== undefined)
    return { task: RANK_ACT_WORDS.plots(wanted - plots), tool: 'plot', place, isExact: true };
  return roomFor(f.t, 'plot');
};

/** These are no larger than a house, so one house that goes makes room for them. */
const SMALL_HELP: Partial<Record<Need, Kind>> = {
  water: 'well',
  food: 'food',
  fountain: 'fountain',
  shrine: 'shrine',
  goods: 'goods',
  watch: 'watch',
};
/** What brings this one home the first thing that it misses and that can be done today. One list of causes for every rank: the acts above
 * look at the shop, its store, its crew and its road before they ask for one more. */
export function helpHome(f: Free, home: Bld, quality: number, kept: number): GuideStep | undefined {
  const { t } = f;
  for (const need of missingNeeds(t, home, quality)) {
    // A quieter street takes a trial of the whole town for each door. The good street and the corner ask for it themselves.
    if (need === 'quiet' || !(NEEDS_IN_TURN as readonly Need[]).includes(need)) continue;
    asked = home;
    let look: ActLook;
    try {
      look = withRoom(t, ACTS[need as NeedAct](f));
    } finally {
      asked = undefined;
    }
    const small = SMALL_HELP[need];
    if (look.noRoom && small && f.money >= BUILDINGS[small].cost + kept) return makeRoom(t, small, home);
    if (!canDo(look)) continue;
    const { task, tool, good, isExact } = look;
    // The price of land is in its offers, and that of a garden is a guess.
    const offers = look.offers?.filter((offer) => mayBegin(f, offer));
    if (look.offers && !offers?.length) continue;
    if (tool === 'garden' && f.money < GARDEN_PRICE + kept) continue;
    const kind = tool && tool in BUILDINGS ? (tool as Kind) : undefined;
    const price = look.coins ?? (kind ? BUILDINGS[kind].cost : 0);
    if (price && f.money < price + Math.max(kept, kind ? yearShort(t, kind) : 0)) continue;
    const spot = kind && !isExact && look.place !== undefined ? spotFor(t, kind, look.place) : undefined;
    const end = spot?.street ? endOfStreet(t, kind!, spot.tile) : undefined;
    return {
      id: end === undefined ? (look.id ?? `rank-${need}`) : 'street-for',
      say: '',
      task: end === undefined ? task! : RANK_ACT_WORDS.streetFor(kind!),
      done: false,
      ...(tool && { tool: end === undefined ? tool : ('street' as const) }),
      place: end ?? spot?.tile ?? look.place ?? placeOf(t, home),
      ...(good && { good }),
      ...(offers && { offers }),
    };
  }
  return undefined;
}

/** So many doors he looks at. */
const DOORS = 8;
/** Something has no free place. The house that makes room for it, or something else that one of the poorer homes misses. */
export function roomOrHelp(f: Free, what: string): GuideStep | null {
  const { t } = f;
  const need = (Object.keys(SMALL_HELP) as Need[]).find((one) => one === what || SMALL_HELP[one] === what);
  const kept = chestOf(t);
  const home = need && f.homes.find((one) => !hasNeed(t, one, need));
  const kind = need && SMALL_HELP[need];
  if (kind && home && f.money >= BUILDINGS[kind].cost + kept) {
    // Free ground that serves fewer doors costs nobody his home, also when it serves a single one.
    const place = placeThatServes(t, kind, without(f, need as NeedAct), 1);
    if (place === undefined) return makeRoom(t, kind, home);
    if (f.money >= BUILDINGS[kind].cost + yearShort(t, kind))
      return {
        id: `rank-${need}`,
        say: RANK_ACT_SAYS[nextRankDef(t)?.id ?? 'vicus'],
        task: RANK_ACT_WORDS.tasks[need as keyof typeof RANK_ACT_WORDS.tasks],
        tool: kind,
        place,
        done: false,
      };
  }
  for (const one of f.homes.filter(({ q }) => q < DECENT).slice(0, DOORS)) {
    const help = helpHome(f, one, DECENT, kept);
    if (help) return { ...help, say: RANK_ACT_SAYS[nextRankDef(t)?.id ?? 'vicus'] };
  }
  return null;
}

/** When even a side street will not fit, a short turn can still open a plot near the best homes.
 * Only offer this on the panel, once the ordinary search has spent half a year looking for another task. */
export function lookForGuide(f: Free, act: RankAct): ActLook {
  const look = lookOf(f, act);
  if (
    !look.noRoom ||
    !f.book.corner ||
    f.t.month() - f.book.corner.month < PATIENCE ||
    nextRankDef(f.t)?.deed !== 'table' ||
    !lookOf(f, 'plots').noRoom
  )
    return look;
  return streetFor(f.t, 'plot');
}

/** Homes are hungry, and the usual advice is to wait. What the player can do: food, or a granary closer to their shop. */
export function hungerHelp(f: Free): ActLook | undefined {
  const { t } = f;
  if (foodInStores(t) < countFloors(t) * LITTLE) return moreFood(f);
  const hungry = livesIn(t).filter((home) => !hasNeed(t, home, 'food'));
  return hungry.length ? [serve(f, hungry, 'food', RANK_ACT_WORDS.tasks.food)].find(canDo) : undefined;
}
/** The town has too little: first it keeps what it sells, then land or a larger order. */
export function moreFood(f: Free): ActLook | undefined {
  const { t } = f;
  const sold = soldAway(t);
  if (sold) return { task: RANK_ACT_WORDS.keepFood(sold), tool: null, good: sold };
  // Only land that the chest can pay, with something left for the wages until the harvest. Else the partner brings more grain.
  const isPaid = ({ coins = 0 }: ActLook) => !coins || f.money - coins >= chestOf(t) / 4;
  const looks = [moreGrain(t), ACTS.land(f)].map((look) => ({
    ...look,
    ...(look.offers && { offers: look.offers.filter((offer) => mayBegin(f, offer)) }),
  }));
  // Beans from a trader cost their coins each year again. While food for some months lies there the chest has to be full for that.
  const isCheap = ({ good }: ActLook) =>
    !good || good === 'grain' || f.money >= chestOf(t) || foodInStores(t) < countFloors(t) * LITTLE;
  return looks.find((look) => canDo(look) && isPaid(look) && isCheap(look)) ?? largerOrder(t);
}
/** The next step of the grain that a partner brings. Undefined if it is the largest one already. */
export function largerOrder(t: Town): ActLook | undefined {
  const grain = openRows(t).find(({ good, way }) => good === 'grain' && way === 'buy');
  const now = grain?.order.kind === 'buy' ? grain.order.loads : 0;
  const next = GRAIN_ORDERS.find((loads) => loads > now);
  return grain && next ? { task: RANK_ACT_WORDS.grain(next), tool: null, good: 'grain' } : undefined;
}
const foodInStores = (t: Town) => FOODS.reduce((sum, good) => sum + stockOf(t, good), 0);

// ---------- the choice ----------
/** The steps that are open, the nearest one first. */
export const openSteps = (t: Town): RankStep[] =>
  (nextRank(t)?.steps ?? [])
    .filter(({ isDone }) => !isDone)
    .sort((a, b) => b.now / b.wants - a.now / a.wants);

const BASICS: RankAct[] = ['settle', 'water', 'food', 'fountain', 'shrine', 'goods', 'bread'];
const MORE_PEOPLE: RankAct[] = [...BASICS, 'land', 'plots'];
const FOR: Record<RankStep['what'], RankAct[]> = {
  people: MORE_PEOPLE,
  food: ['land', ...MORE_PEOPLE],
  trade: ['sell', 'make', 'land'],
  table: ['settle', 'food', 'bread', 'variety', ...MORE_PEOPLE],
  // New homes stand at quiet doors. So they help where the carts of a street cannot go another way.
  homes: [...NEEDS_IN_TURN, 'settle', 'plots'],
  comfort: [...NEEDS_IN_TURN, 'settle', 'plots', 'time'],
};
/** What brings coins, or saves them. */
const EARNERS: RankAct[] = ['less', 'sell', 'land', 'make'];
/** Little in the chest, and a year that brought little more. Then the next building only makes it worse. */
function isPoor({ t, money }: Free) {
  if (money >= COINS_TO_SPARE) return false;
  const year = coinsOf(t).filter(([kind]) => kind !== 'building' && kind !== 'works');
  return year.reduce((sum, [, coins]) => sum + coins, 0) < GOOD_YEAR;
}
/** A roof has warned once, and nobody walks past the roofs yet. */
const needsWatch = (t: Town) => !!t.state.freePlay!.fire && !kindsOf(t, 'watch').length;
/** What he tries in this order: first for the nearest step. A poor town hears only of what earns or saves. */
function candidates(f: Free): RankAct[] {
  if (isPoor(f)) return EARNERS;
  // A way out of the fields comes last: only when nothing else has room.
  const acts = [...openSteps(f.t).flatMap(({ what }) => FOR[what]), 'wayOut' as const];
  return [...new Set(needsWatch(f.t) ? ['watch' as const, ...acts] : acts)];
}
/** Several looks in each month. The first one keeps the act that stands there, if it is still good. Each later one tries one
 * act, because a search for a place takes a moment, until something can be done today. So the choice takes some days. */
export function stepCorner(f: Free, look: number) {
  const { t, book } = f;
  if (!nextRankDef(t)) {
    book.corner = undefined;
    return;
  }
  const month = t.month();
  book.corner ??= { act: 'time', month: Math.max(0, month - 1) };
  const now = book.corner;
  if (now.month === month || now.kept === month) return;
  // The rules search anew each time. What the town remembers must not depend on who looked at the panel before.
  asRules(t, () => {
    if (!look) {
      const act = now.act as RankAct;
      // What he only waits for, or cannot do for half a year, makes room for something else.
      const isStuck = month - now.month >= PATIENCE;
      const mustEarn = isPoor(f) && !EARNERS.includes(act);
      const mustWatch = needsWatch(t) && act !== 'watch' && !isPoor(f);
      if (!isStuck && !mustEarn && !mustWatch && canDo(lookOf(f, act))) now.kept = month;
      return;
    }
    const act = candidates(f)[look - 1];
    if (!act) return;
    const fresh = { ...f, book: { ...book, corner: undefined } };
    if (act === now.act && month - now.month >= PATIENCE) return;
    if (!canDo(lookOf(fresh, act))) return;
    const plots = act === 'plots' ? { plots: kindsOf(t, 'plot').length + PLOTS_AT_ONCE } : {};
    book.corner = { act, month, ...plots };
  });
}
