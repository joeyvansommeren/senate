// Is a saved town whole? Everything that the rules look up without a question must be there: each field, and each
// building, round and tile that something else points at. So a town that opens cannot stop the game later.

import { allOf } from '../data/allOf';
import { BENCH_RETURN } from '../data/annals';
import { FUEL, LARGE_BUILDINGS } from '../data/bigTown';
import { BUILDINGS, FIRST_STAFF_ORDER } from '../data/buildings';
import { isDistrictName, nameKey } from '../data/districts';
import { EPISODES } from '../data/episodes';
import { MOST_FAMILIES } from '../data/families';
import { FIELDS } from '../data/fields';
import { FIRE as FIRE_RULES } from '../data/fire';
import { isOblong, sidesOf } from '../data/footprint';
import { isGod, isTemple } from '../data/gods';
import { GOLD } from '../data/gold';
import { ALL_GOODS, GOODS, isBlock, LATER_GOODS, LOAD, placesOfGood, ROOM } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { BEST_QUALITY, HANDSOME } from '../data/homes';
import { WATER } from '../data/irrigation';
import { FISHING } from '../data/land';
import { LEVELS } from '../data/levels';
import { MODES, type ModeRules } from '../data/modes';
import { isPostKind } from '../data/posts';
import { RANKS, RESTORE_MONTHS } from '../data/rank';
import { scenarioHas, scenarioOf } from '../data/scenarios';
import { annualHands, BANKS, PAVING, QUARRY } from '../data/stone';
import { PAVABLE, TERRAIN } from '../data/terrain';
import { ORDERS, REASONS } from '../data/townOrder';
import { PARTNER_DEFS, partnersOf, STONE_TRADE } from '../data/trade';
import { isWarKind } from '../data/war/pieces';
import { MOST_MONTHS_BACK } from '../data/war/rules';
import { SHARES_WORK, type StageDef } from '../data/works';
import { MONTH } from '../data/year';
import { areAnnals, familyInBoth } from './annals';
import { areLinesWhole } from './aqueduct';
import { wholeBeauty } from './beautySites';
import { withoutFirstBooks } from './books';
import { mapOfTown, validClearings, validCuts } from './clearing';
import { isCoinRecord } from './coins';
import { errandOf } from './errands';
import { freeCards } from './freePlay';
import { wholeIron } from './ironworks';
import { areNames } from './names';
import { isAct } from './rankActs';
import { isBookWhole } from './scenario';
import { isMooring } from './shoreSide';
import { bankAt, rockAt } from './stoneLand';
import { rulesOf, Town } from './town';
import { mostLoads } from './trade';
import type {
  Bld,
  District,
  Errand,
  FreePlay,
  Goal,
  Good,
  Job,
  MapDef,
  Notice,
  Partner,
  PavingWay,
  Policy,
  State,
  Stock,
  StoreOrder,
  Story,
  TownOrder,
  TradeOrder,
  TradeStop,
  TradeTrip,
  Walker,
} from './types';
import { wholeShop } from './war/wholeWar';
import { wholeBarley } from './wholeBarley';
import { wholeBricks } from './wholeBricks';
import { wholeCoin } from './wholeCoin';
import { wholeContracts } from './wholeContracts';
import { isCouncilWhole } from './wholeCouncil';
import { areCrossingsWhole } from './wholeCrossings';
import { areFavours } from './wholeFavours';
import { wholeFields } from './wholeFields';
import { wholeFire } from './wholeFire';
import { wholeTemple } from './wholeGods';
import { areBids, isGreatWhole, wholeGames, wholeRaceMemory, wholeRaces } from './wholeGreat';
import { wholeGroves } from './wholeGroves';
import { wholeIrrigation } from './wholeIrrigation';
import { wholeMoney } from './wholeMoney';
import { wholeNews } from './wholeNews';
import { isYardPlace, wholePit } from './wholePit';
import { wholeShoreWork, wholeSlip } from './wholeShips';
import { wholeStage, wholeTheatre } from './wholeTheatre';
import { isTradeWhole } from './wholeTrade';
import { wholeTrust } from './wholeTrust';
import { wholeTwoStreets } from './wholeTwoStreets';
import { growsAtWork, stagesOf } from './works';

// ---------- fields ----------
type Fields = Record<string, unknown>;
const isFields = (now: unknown): now is Fields =>
  typeof now === 'object' && now !== null && !Array.isArray(now);

/** Has "now" every field of the example, with the same kind of value? What is in a list is looked at apart. */
function isLike(now: unknown, example: unknown): boolean {
  if (typeof example === 'number') return Number.isFinite(now);
  if (Array.isArray(example)) return Array.isArray(now);
  if (isFields(example))
    return isFields(now) && Object.keys(example).every((key) => isLike(now[key], example[key]));
  return typeof now === typeof example;
}
/** For fields that are empty for a part of the game. */
const isLikeOrEmpty = (now: unknown, example: unknown) => !now || isLike(now, example);
const areAll = <T>(list: T[], isGood: (one: T) => boolean) => Array.isArray(list) && list.every(isGood);
const areNumbers = (list: number[]) => areAll(list, Number.isFinite);
const areTexts = (list: string[]) => areAll(list, (one) => typeof one === 'string');
/** Numbers with names, for example the goods in a building. */
const isCount = (stock: unknown) => isFields(stock) && Object.values(stock).every(Number.isFinite);
/** For fields that only some have. */
const isMaybe = <T>(now: T | undefined, isGoodNow: (now: T) => boolean) =>
  now === undefined || isGoodNow(now);
const isGood = (good: Good) => ALL_GOODS.includes(good);
const isStock = (stock: Stock) =>
  isCount(stock) && Object.entries(stock).every(([good, units]) => isGood(good as Good) && units >= 0);
/** Orders with a good for a name, each of a known kind. */
const areOrders = (orders: Partial<Record<Good, { kind: string; loads: number }>>, kinds: string[]) =>
  isFields(orders) &&
  Object.entries(orders).every(
    ([good, order]) => isGood(good as Good) && isLike(order, LOADS) && kinds.includes(order!.kind),
  );
const isWholeNumber = (now: number, from: number, to: number) =>
  Number.isInteger(now) && now >= from && now <= to;

const FIRE = { ticksLeft: 0 };
const CROP = { grown: 0, cut: 0, hands: 0 };
const WORK = { done: 0, running: false, ticksLeft: 0 };
const BEAT = { id: 0, tiles: [], broken: false };
const WALKER = { id: 0, job: '', path: [], i: 0, t: 0, wait: 0, bld: 0 };
const NOTICE = { key: '', kind: '', text: '', tick: 0 };
const DEBT = { coins: 0, due: 0 };
const ORDER = { units: 0, sent: 0, due: 0 };
const LOADS = { kind: '', loads: 0 };
const SEASON = { since: 0, worked: 0, given: 0 };
const TRIP = { partner: '', year: 0, stops: [], load: {} };
const STOP = { place: 0, good: '', units: 0, way: '' };
const TOWN_ORDER = { partner: '', good: '', units: 0, sent: 0, due: 0, state: '' };
const ORDERED = { good: '', units: 0 };
const RESULT = { months: 0, people: 0, coins: 0, food: 0 };

// The words that a field may have. Some of them become a part of the page, so another word is never let in.
const JOBS = allOf<Job>({
  ...{ round: true, cart: true, resident: true, mover: true, merchant: true, hand: true },
  ...{ herder: true, woodman: true, ox: true, farmer: true, boat: true, barge: true },
  ...{ stranger: true, master: true, pedlar: true },
});
const STORE_ORDERS = allOf<StoreOrder['kind']>({ takes: true, fetches: true, refuses: true, clears: true });
const TRADE_ORDERS = allOf<TradeOrder['kind']>({ none: true, sell: true, buy: true });
const NOTICE_KINDS = allOf<Notice['kind']>({ important: true, deed: true, hint: true, news: true });
const GOAL_STATES = allOf<Goal['state']>({ open: true, done: true, lost: true });
const TOWN_ORDERS = allOf<TownOrder['state']>({
  ...{ asked: true, taken: true, refused: true, done: true, late: true },
});
const HARVESTS = allOf<Policy['harvest']>({ help: true, work: true });
const PAVING_WAYS = allOf<PavingWay>({ gate: true, homes: true });
const STONE_PLACES = placesOfGood('stone');
const ERRANDS = allOf<Errand>({ water: true, shrine: true, baths: true });

export function isWhole(state: State, map: MapDef): boolean {
  if (!map.modes.includes(state?.mode) || !validClearings(state, map) || !validCuts(state, map)) return false;
  map = mapOfTown(map, state);
  const { story: freshStory, freePlay: freshFreePlay, ...fresh } = new Town(map, state.mode).state;
  if (!isLike(state, fresh) || state.map !== map.key) return false;
  const { roads, flows, blds, beats, walkers, story, freePlay, tick, policy } = state;
  const isTile = isTileOf(map);
  const isYear = (list: number[]) => areNumbers(list) && list.length === 12;
  return (
    isWholeNumber(tick, 0, Number.MAX_SAFE_INTEGER) &&
    HARVESTS.includes(policy.harvest) &&
    isCoinRecord(state.coins) &&
    roads.length === map.size * map.size &&
    areNumbers(roads) &&
    Object.keys(flows).every((key) => isGood(key as Good)) &&
    LATER_GOODS.every((good) =>
      isMaybe(flows[good], (row) => !!row && isYear(row.made) && isYear(row.used)),
    ) &&
    GOODS.every((good) => isYear(flows[good].made) && isYear(flows[good].used)) &&
    // The buildings of a new town have every field that all buildings have.
    areAll(
      blds,
      (b) => isLike(b, { ...fresh.blds[0], stock: {} }) && isBuilding(b, map, MODES[state.mode], tick),
    ) &&
    areAll(beats, (beat) => isLike(beat, BEAT) && beat.tiles.length > 0 && areAll(beat.tiles, isTile)) &&
    areAll(
      walkers,
      (w) => isLike(w, WALKER) && isWalker(w) && areAll(w.path, isTile) && isTile(w.path[w.i]),
    ) &&
    areLinesWhole(state, map) &&
    wholeFire(state, map, { isStock, areOrders: (orders) => areOrders(orders, STORE_ORDERS) }) &&
    areCrossingsWhole(state, map) &&
    wholeIrrigation(state, map, isYear) &&
    wholeFields(state, map) &&
    wholeBarley(state, isYear) &&
    wholeBricks(state, isYear) &&
    wholeGroves(state, map) &&
    isConnected(state, map) &&
    (freshStory ? isStory(story, freshStory, isTile) : !story) &&
    (freshFreePlay
      ? isFreePlay(freePlay, freshFreePlay, map) &&
        isTradeWhole(state, map, rulesOf(state)) &&
        wholeBeauty(state, map) &&
        wholeBench(state, map) &&
        wholeTwoStreets(state) &&
        wholeContracts(state, map) &&
        wholeMoney(state, map) &&
        wholeIron(state) &&
        areBids(state.freePlay?.bids, state.tick) &&
        wholeNews(state, map) &&
        wholeTrust(state)
      : !freePlay) &&
    walkers.every((walker) => isInRightMode(walker, !!freePlay)) &&
    wholeTheatre(state, map) &&
    wholeStone(state, map) &&
    wholePit(state, map) &&
    wholeCoin(state)
  );
}
const isTileOf = (map: MapDef) => (tile: number) => isWholeNumber(tile, 0, map.size * map.size - 1);

// Only scenarios that ask for stone may keep it in a save.
function wholeStone({ mode, freePlay, blds, roads, flows, walkers, tick }: State, map: MapDef) {
  const on =
    mode === 'freePlay' &&
    MODES.freePlay.stone &&
    (!freePlay?.scenario || scenarioHas(freePlay.scenario.id, 'stone'));
  const { cut, ruins = [], trade } = freePlay ?? {};
  if (
    cut !== undefined &&
    (!on ||
      !isCount(cut) ||
      !Object.entries(cut).every(([key, loads]) => {
        const tile = Number(key);
        const rock = rockAt(map, tile);
        return String(tile) === key && rock && isWholeNumber(loads, 1, BANKS[rock].loads);
      }))
  )
    return false;
  if (
    !roads.every(
      (road, tile) =>
        isWholeNumber(road, 0, 3) ||
        (on &&
          road === PAVING.level &&
          map.terrain[tile] !== TERRAIN.ford &&
          // A marsh that a ditch has dried is good ground.
          (PAVABLE.includes(map.terrain[tile]) || freePlay?.drained?.[tile] === WATER.drain)),
    )
  )
    return false;
  // Only an empty bank has a month in which it became bare. An older save may miss it.
  if (
    freePlay?.bare !== undefined &&
    (!isCount(freePlay.bare) ||
      !Object.entries(freePlay.bare).every(([key, month]) => {
        const rock = rockAt(map, Number(key));
        return (
          rock &&
          cut?.[Number(key)] === BANKS[rock].loads &&
          isWholeNumber(month, 0, Math.floor(tick / MONTH))
        );
      }))
  )
    return false;
  const storeRoom = MODES.freePlay.sharedRoom.store!;
  for (const b of blds) {
    if (b.kind === 'quarry') {
      const bank = freePlay?.pit ? isYardPlace(map, b) : bankAt(map, b.x, b.y);
      if (
        !on ||
        !bank ||
        !isWholeNumber(b.effort ?? 0, 0, MONTH * annualHands(BUILDINGS.quarry.jobs) - 1) ||
        !isWholeNumber(b.stock.stone ?? 0, 0, ROOM.quarry!.stone!) ||
        Object.keys(b.stock).some((good) => !isBlock(good as Good))
      )
        return false;
      const side = BUILDINGS.quarry.size;
      for (let y = b.y; y < b.y + side; y++)
        for (let x = b.x; x < b.x + side; x++) if (roads[y * map.size + x]) return false;
      if (
        blds.some(
          (other) =>
            other !== b &&
            other.x < b.x + side &&
            other.y < b.y + side &&
            other.x + sidesOf(other)[0] > b.x &&
            other.y + sidesOf(other)[1] > b.y,
        )
      )
        return false;
    }
    if (
      b.helpers !== undefined &&
      !(b.kind === 'goldWasher'
        ? isWholeNumber(b.helpers, 1, GOLD.hands)
        : (b.kind === 'quarry' || b.kind === 'farmhouse') &&
          b.staffed &&
          isWholeNumber(b.helpers, 1, b.kind === 'quarry' ? QUARRY.helpers : FIELDS.helpers))
    )
      return false;
    if (b.meals?.includes('stone') || b.pantry?.stone !== undefined) return false;
    if (
      b.work?.stone !== undefined &&
      (!on ||
        b.kind !== 'aqueduct' ||
        b.work.stone !== true ||
        b.work.done < 2 ||
        (b.work.done === 2 && !b.work.running))
    )
      return false;
    // The stone of a great work is counted with its other goods: see isGreatWhole().
    if (b.kind !== 'theatre' && !isGreat(b.kind) && !isPostKind(b.kind) && b.work?.got.stone !== undefined) {
      if (!b.work.stone || b.work.done + Number(b.work.running) !== 3) return false;
      const need = stagesOf({ rules: MODES.freePlay }, b)[2].goods.stone;
      if (!need || !isWholeNumber(b.work.got.stone, b.work.running ? 0 : need, need)) return false;
    }
    if (
      b.stock.stone !== undefined &&
      (!on || !STONE_PLACES.includes(b.kind) || !isWholeNumber(b.stock.stone, 0, storeRoom))
    )
      return false;
    if (
      b.orders?.stone !== undefined &&
      (!on || b.kind !== 'store' || !isWholeNumber(b.orders.stone.loads, 0, storeRoom / LOAD))
    )
      return false;
  }
  for (const w of walkers) {
    if (
      w.carry === 'stone' &&
      (!on ||
        (w.job !== 'cart' && w.job !== 'merchant') ||
        // A trader shows all his goods as one heap. His stops and his load are looked at below.
        (!w.trip && !isWholeNumber(w.units ?? 0, 0, LOAD)) ||
        !isWholeNumber(w.wanted ?? 0, 0, LOAD))
    )
      return false;
    const trip = w.trip;
    if (!trip) continue;
    const brings = trip.stops.filter((stop) => stop.good === 'stone' && stop.way === 'in');
    if (
      brings.length > 1 ||
      brings.some(
        ({ units }) =>
          !on ||
          w.job !== 'merchant' ||
          units !== LOAD ||
          !MODES.freePlay.partners[trip.partner]?.sells.stone,
      )
    )
      return false;
    const stone = trip.stops.filter((stop) => stop.good === 'stone' && stop.way !== 'in');
    if (trip.ordered?.good === 'stone') return false;
    if (trip.load.stone === undefined && !stone.length) continue;
    // A cart can cross New Year. Its cargo still has to fit, even after the books close.
    if (
      !on ||
      w.job !== 'merchant' ||
      !STONE_TRADE.partners.includes(trip.partner) ||
      Object.keys(trip.load).some((good) => good !== 'stone') ||
      trip.stops.some((stop) => stop.way === 'out' && stop.good !== 'stone') ||
      !isWholeNumber(trip.load.stone ?? 0, 0, LOAD) ||
      (stone.length &&
        (trip.load.stone ||
          stone.length !== 1 ||
          stone[0].way !== 'out' ||
          stone[0].forOrder ||
          stone[0].units !== LOAD))
    )
      return false;
  }
  return (
    on ||
    (!flows.stone &&
      !ruins.some((r) => r.lost.stone !== undefined || r.orders?.stone !== undefined) &&
      !Object.values(trade?.orders ?? {}).some(({ stone }) => stone !== undefined) &&
      !Object.values(trade?.done ?? {}).some(
        ({ sold, bought }) => sold.stone !== undefined || bought.stone !== undefined,
      ))
  );
}

function isBuilding(b: Bld, map: MapDef, rules: ModeRules, tick: number) {
  const { kind, x, y, q, floors, stock, beats, fire, crop, work, orders, season, land, meals, pantry } = b;
  if (!Object.hasOwn(BUILDINGS, kind)) return false;
  if (b.front !== undefined && !(isOblong(kind) && isWholeNumber(b.front, 1, 3))) return false;
  const [wide, deep] = sidesOf(b);
  if (!isWholeNumber(x, 0, map.size - wide) || !isWholeNumber(y, 0, map.size - deep)) return false;
  if (!isWholeNumber(q, 0, rules.meals ? HANDSOME : BEST_QUALITY) || floors < 0) return false;
  if (b.invited !== undefined && (b.invited !== true || kind !== 'plot' || !b.live)) return false;
  if (!isMaybe(b.roomy, (is) => is === true && isMooring(kind))) return false;
  if (!isMaybe(b.family, (n) => isWholeNumber(n, 0, MOST_FAMILIES - 1))) return false;
  if (!isStock(stock) || !areNumbers(beats) || !isLikeOrEmpty(fire, FIRE)) return false;
  if (
    !isMaybe(orders, (all) => areOrders(all, STORE_ORDERS)) ||
    !isMaybe(season, (now) => isLike(now, SEASON))
  )
    return false;
  if (
    !isMaybe(land, (tiles) => areAll(tiles, isTileOf(map))) ||
    !isMaybe(meals, (list) => areAll(list, isGood))
  )
    return false;
  if (!isMaybe(pantry, isStock) || !isMaybe(b.cloth, Number.isFinite) || !isMaybe(b.effort, Number.isFinite))
    return false;
  if (LARGE_BUILDINGS.includes(kind) && !rules.bigTown) return false;
  if (b.line !== undefined && kind !== 'aqueduct') return false;
  if (
    !isMaybe(
      b.heatedUntil,
      (until) => kind in FUEL && rules.bigTown && isWholeNumber(until, 0, tick + MONTH + 1),
    )
  )
    return false;
  if (!wholeTemple(b, tick) || !wholeRaces(b, tick) || !wholeRaceMemory(b, tick)) return false;
  if (!wholeGames(b, tick, partnersOf(map))) return false;
  if (!wholeShop(b) || !wholeSlip(b)) return false;
  if (isWarKind(kind)) return rules.war && !crop;
  if (kind === 'slip') return rules.ships && isLike(work, WORK) && isStock(work!.got);
  if (kind === 'farm') return isLike(crop, CROP);
  if (work && !areHandsWhole(b, stagesOf({ rules }, b), rules, tick)) return false;
  if (isPostKind(kind) && !rules.posts) return false;
  if (!wholeShoreWork(b, rules)) return false;
  const large = kind === 'aqueduct' || growsAtWork(b);
  if (kind === 'theatre')
    return !crop && isLike(work, WORK) && isStock(work!.got) && wholeStage(b, map, tick);
  if (isGod(kind) && !rules.gods) return false;
  if (isGreat(kind)) return rules.greatWorks && !crop && isLike(work, WORK) && isGreatWhole(b, tick);
  if (!large && kind !== 'conduit' && !isTemple(kind)) return !crop && !work;
  if (!isLike(work, WORK) || !isStock(work!.got)) return false;
  if (kind === 'aqueduct' && !Array.isArray(b.line)) return false;
  // A finished work has no stage that could run.
  const stages = stagesOf({ rules }, b);
  if (!isWholeNumber(work!.done, 0, stages.length - (work!.running ? 1 : 0))) return false;
  return !large || (!crop && isLargeWork(b, stages));
}
/** Twice the hands, and the months of the last carts. */
function areHandsWhole({ kind, paused, work }: Bld, stages: StageDef[], rules: ModeRules, tick: number) {
  const { done, running, double, second, came } = work!;
  if (double === undefined && second === undefined && came === undefined) return true;
  if (!rules.manyHands && (double !== undefined || second !== undefined)) return false;
  const goods = (running && stages[done]?.goods) || {};
  return (
    isMaybe(double, (now) => now === true && SHARES_WORK.includes(kind) && done < stages.length) &&
    isMaybe(second, (now) => now === true && double === true && running && !paused) &&
    isMaybe(
      came,
      (now) =>
        isFields(now) &&
        Object.entries(now).every(
          ([good, month]) => good in goods && isWholeNumber(month, 0, Math.floor(tick / MONTH)),
        ),
    )
  );
}
/** The clock, the goods and the answers of an aqueduct or a hall. */
function isLargeWork({ kind, site, work }: Bld, stages: StageDef[]) {
  const { done, running, ticksLeft, got, answer, crew } = work!;
  const asked = stages.slice(0, done + (running ? 1 : 0)).find((stage) => stage.asks);
  if (asked ? !asked.asks!.includes(answer!) : answer !== undefined) return false;
  if (crew !== undefined && (crew !== true || !running || !growsAtWork({ kind }))) return false;
  const { goods, months } = stages[Math.min(done, stages.length - 1)];
  if (!running) return ticksLeft === 0;
  return (
    !site &&
    isWholeNumber(ticksLeft, 1, months * MONTH) &&
    Object.entries(got).every(([good, units]) => isWholeNumber(units, 0, goods[good as Good] ?? 0))
  );
}

function isWalker({ job, invited, carry, units, wanted, left, stays, feastAt, place, beat, trip }: Walker) {
  return (
    JOBS.includes(job) &&
    (invited === undefined || (job === 'mover' && invited === true)) &&
    isMaybe(carry, isGood) &&
    isMaybe(trip, isTrip) &&
    [units, wanted, left, stays, feastAt, place, beat].every(
      (now) => now === undefined || Number.isFinite(now),
    )
  );
}

// ---------- free play ----------
function wholeBench({ freePlay, tick, next }: State, map: MapDef) {
  const gift = freePlay?.bench;
  if (gift === undefined) return true;
  if (!isFields(gift) || freePlay?.scenario) return false;
  const { family, offered, placed, ending } = gift;
  const now = Math.floor(tick / MONTH);
  if (!isWholeNumber(family, 0, MOST_FAMILIES - 1) || !isWholeNumber(offered, 0, now)) return false;
  if (familyInBoth(freePlay?.annals, offered) !== family) return false;
  if (placed === undefined) return ending === undefined || ending === 'left';
  if (!isFields(placed)) return false;
  const { id, tile, month, by } = placed;
  const piece = freePlay?.pieces?.find((one) => one.id === id);
  return (
    isWholeNumber(id, 1, next - 1) &&
    isTileOf(map)(tile) &&
    isWholeNumber(month, offered, now) &&
    ['door', 'well', 'street'].includes(by) &&
    (!piece || (piece.kind === 'bench' && piece.tile === tile)) &&
    (ending === undefined ||
      (now >= month + BENCH_RETURN && ['left', 'tents', 'gone', 'kept'].includes(ending)))
  );
}

/** In free play each merchant and each barge has a trip. In the episodes nobody has one. */
const isInRightMode = ({ job, trip }: Walker, isFree: boolean) =>
  !!trip === (isFree && (job === 'merchant' || job === 'barge')) && (job !== 'barge' || isFree);
const isTrip = (trip: TradeTrip) =>
  isLike(trip, TRIP) &&
  isMaybe(trip.month, (m) => isWholeNumber(m, 1, 12)) &&
  Object.hasOwn(PARTNER_DEFS, trip.partner) &&
  isStock(trip.load) &&
  isMaybe(trip.from, areNumbers) &&
  isMaybe(trip.own, Number.isInteger) &&
  isMaybe(trip.pays, isStock) &&
  isMaybe(trip.plain, isStock) &&
  isMaybe(trip.ordered, (ordered) => isOrderedOnCart(ordered, trip)) &&
  areAll(trip.stops, isStop);
const isOrderedOnCart = (ordered: NonNullable<TradeTrip['ordered']>, { load }: TradeTrip) =>
  isLike(ordered, ORDERED) && ordered.units >= 0 && ordered.units <= (load[ordered.good] ?? 0);
const isStop = (stop: TradeStop) =>
  isLike(stop, STOP) &&
  isMaybe(stop.forOrder, (forOrder) => forOrder === true && stop.way === 'out') &&
  isGood(stop.good) &&
  stop.units >= 0 &&
  isMaybe(stop.price, (coins) => Number.isFinite(coins) && coins > 0) &&
  (stop.way === 'in' || stop.way === 'out');

const isCornerWhole = ({ act, month, plots, kept }: NonNullable<FreePlay['corner']>) =>
  isAct(act) &&
  isWholeNumber(month, 0, 1e9) &&
  [plots, kept].every((one) => isMaybe(one, (n) => isWholeNumber(n, 0, 1e6)));

function isFreePlay(now: FreePlay | null, fresh: FreePlay, map: MapDef) {
  const always = withoutFirstBooks(fresh);
  if (!now || !isLike(now, always)) return false;
  const isTile = isTileOf(map);
  const { trade, staffOrder, felled, fished = {}, card, seen, deeds, queue, wall } = now;
  const { rank, rankSeen, goodMonths, scenario, order } = now;
  if (!isMaybe(scenario, isBookWhole)) return false;
  const rules = rulesOf({ mode: 'freePlay', freePlay: now });
  const story = scenario ?? now.saga?.book;
  const cards = story ? scenarioOf(story.id).cards : freeCards(new Town(map, 'freePlay'));
  return (
    isMaybe(now.districts, (list) => wholeDistricts(list, isTile)) &&
    isMaybe(order, (one) => isTownOrder(one, map, rules)) &&
    isMaybe(now.council, (council) => isCouncilWhole(council, isTile, MODES.freePlay.theatre && !scenario)) &&
    isMaybe(now.favours, (book) => !scenario && areFavours(book)) &&
    isMaybe(now.names, (names) => !scenario && areNames(names)) &&
    isMaybe(now.level, (level) => typeof level === 'string' && Object.hasOwn(LEVELS, level)) &&
    isMaybe(now.levelRules, (own) => own === true && !!now.level && now.level !== 'roman' && !scenario) &&
    isMaybe(
      now.pin,
      (pin) =>
        isFields(pin) && isWholeNumber(pin.family, 0, MOST_FAMILIES - 1) && isWholeNumber(pin.q, 0, HANDSOME),
    ) &&
    isMaybe(
      now.restore,
      (restore) =>
        !scenario &&
        rank === RANKS.length &&
        isFields(restore) &&
        typeof restore.asked === 'boolean' &&
        isWholeNumber(restore.months, 0, RESTORE_MONTHS - 1),
    ) &&
    // Exactly the partners of this map: a trader of another one finds no page in the book.
    [trade.orders, trade.done].every(
      (book) => Object.keys(book).sort().join() === [...partnersOf(map)].sort().join(),
    ) &&
    partnersOf(map).every(
      (partner) =>
        areOrders(trade.orders[partner], TRADE_ORDERS) &&
        isStock(trade.done[partner].sold) &&
        isStock(trade.done[partner].bought),
    ) &&
    isMaybe(now.pay.guestTicks, (ticks) => Number.isFinite(ticks) && ticks > 0) &&
    staffOrder.length === FIRST_STAFF_ORDER.length &&
    FIRST_STAFF_ORDER.every((group) => staffOrder.includes(group)) &&
    isWholeNumber(card, -1, cards.length - 1) &&
    [felled, fished].every(
      (list) => isCount(list) && Object.keys(list).every((tile) => isTile(Number(tile))),
    ) &&
    Object.values(fished).every((units) => units >= 0 && units <= FISHING.ground) &&
    [rank, rankSeen].every((one) => isMaybe(one, (now) => isWholeNumber(now, 0, RANKS.length))) &&
    isMaybe(now.fuel, (fuel) => fuel === true) &&
    isMaybe(now.evenSmoke, (even) => even === true) &&
    isMaybe(now.visits, (visits) => visits === true && !!now.news) &&
    isMaybe(now.corner, isCornerWhole) &&
    isMaybe(now.start, (start) => isWholeNumber(start, 0, 2 ** 32 - 1)) &&
    isMaybe(goodMonths, (now) => isWholeNumber(now, 0, 12)) &&
    isMaybe(now.fireFrom, (month) => isWholeNumber(month, FIRE_RULES.safeMonths, 1e9)) &&
    [seen, deeds].every(areTexts) &&
    isMaybe(
      now.opened,
      (dates) =>
        isFields(dates) &&
        Object.entries(dates).every(
          ([key, year]) => ['baths', 'channel', 'temple'].includes(key) && Number.isSafeInteger(year),
        ),
    ) &&
    isMaybe(now.annals, areAnnals) &&
    [queue, wall].every((list) => areAll(list, (notice) => isNotice(notice, isTile)))
  );
}

/** The same tile cannot belong to two districts. */
function wholeDistricts(list: District[], isTile: (tile: number) => boolean) {
  const names = new Set<string>();
  const taken = new Set<number>();
  return areAll(list, (district) => {
    if (!isDistrictName(district?.name) || names.has(nameKey(district.name))) return false;
    names.add(nameKey(district.name));
    return (
      district.tiles?.length > 0 &&
      areAll(district.tiles, (tile) => {
        if (!isTile(tile) || taken.has(tile)) return false;
        taken.add(tile);
        return true;
      })
    );
  });
}

/** The partners are those of this town: an older one has nobody who buys beans. */
const isSoldTo = ({ partner, good }: { partner: Partner; good: Good }, map: MapDef, rules: ModeRules) =>
  partnersOf(map).includes(partner) &&
  isGood(good) &&
  !!REASONS[good] &&
  mostLoads({ rules }, partner, good, 'sell') > 0;
/** Its words go to the page, so an unknown partner, good or state is never let in. */
const isTownOrder = (order: TownOrder, map: MapDef, rules: ModeRules) =>
  isLike(order, TOWN_ORDER) &&
  isSoldTo(order, map, rules) &&
  TOWN_ORDERS.includes(order.state) &&
  // Older carts took part of a roll of cloth. Forgiving the last few units could leave both figures fractional.
  order.units >= 1 &&
  order.units <= ORDERS.most * LOAD &&
  order.sent >= 0 &&
  order.sent <= order.units &&
  (order.good === 'cloth' || (Number.isInteger(order.units) && Number.isInteger(order.sent))) &&
  // The last cart of a late order can still bring all of it.
  (order.state === 'done'
    ? order.sent === order.units
    : order.sent < order.units || order.state === 'late') &&
  isWholeNumber(order.due, 0, Number.MAX_SAFE_INTEGER) &&
  isMaybe(order.more, (months) => isWholeNumber(months, 1, MOST_MONTHS_BACK) && order.state !== 'asked') &&
  isMaybe(order.less, (coins) => Number.isFinite(coins) && coins >= 0 && order.sent > 0) &&
  isMaybe(order.letDown, (isIt) => isIt === true && order.state === 'late') &&
  isMaybe(order.smaller, (small) => small === true && order.state !== 'asked' && order.state !== 'refused') &&
  isMaybe(order.thanks, (thanks) => isFields(thanks) && isSoldTo(thanks, map, rules));

// ---------- who points at whom ----------
/** Buildings, rounds and people take their ids from one counter, so each id is there once. Only the pedlar has a number of his own,
 * below zero: see pedlar.ts. */
function isConnected({ blds, beats, walkers, next, freePlay, tick }: State, map: MapDef) {
  const { crossings = [], pieces = [], ruins = [], war } = freePlay ?? {};
  const walls = war?.walls ?? [];
  const ids = [...blds, ...beats, ...walkers, ...crossings, ...walls, ...pieces, ...ruins].map(
    ({ id }) => id,
  );
  const pedlars = walkers.filter(({ job, id }) => job === 'pedlar' && id < 0).map(({ id }) => id);
  const isId = (id: number) =>
    isWholeNumber(id, 1, next - 1) ||
    (pedlars.includes(id) && isWholeNumber(-id, 1, Math.floor(tick / MONTH)));
  if (new Set(ids).size !== ids.length || !ids.every(isId)) return false;
  const byId = new Map(blds.map((b) => [b.id, b]));
  const rounds = new Set(beats.map(({ id }) => id));
  return (
    map.fixed.every((f) => blds.some((b) => b.kind === f.kind && b.x === f.x && b.y === f.y)) &&
    blds.every(
      (b) =>
        b.beats.every((id) => rounds.has(id)) &&
        (b.src === undefined || byId.has(b.src)) &&
        ERRANDS.every(
          (errand) => b.at[errand] === undefined || errandOf(byId.get(b.at[errand])?.kind) === errand,
        ),
    ) &&
    walkers.every((w) => hasOwner(w, byId.get(w.bld)) && (w.beat === undefined || rounds.has(w.beat)))
  );
}
/** The merchant belongs to nobody. Where somebody goes to ("place") may be gone: then he turns back. */
function hasOwner({ job, left }: Walker, owner?: Bld) {
  if (job === 'merchant') return true;
  if (job === 'barge') return true;
  return !!owner && (job !== 'round' || (!!BUILDINGS[owner.kind].rounds && left !== undefined));
}

// ---------- the story ----------
function isStory(now: Story | null, fresh: Story | null, isTile: (tile: number) => boolean) {
  if (!now || !fresh) return false;
  const { debt: _debt, order: _order, result: _result, ...always } = fresh;
  return (
    isLike(now, always) &&
    now.episode in EPISODES &&
    isWholeNumber(now.card, -1, EPISODES[now.episode].cards.length - 1) &&
    isLikeOrEmpty(now.debt, DEBT) &&
    isLikeOrEmpty(now.order, ORDER) &&
    isLikeOrEmpty(now.result, RESULT) &&
    Object.values(now.goals).every((state) => GOAL_STATES.includes(state)) &&
    [now.seen, now.deeds, now.tools].every(areTexts) &&
    [now.queue, now.wall].every((list) => areAll(list, (notice) => isNotice(notice, isTile))) &&
    isMaybe(now.paving, ({ way, tiles }) => PAVING_WAYS.includes(way) && areAll(tiles, isTile))
  );
}

const isNotice = (notice: Notice, isTile: (tile: number) => boolean) =>
  isLike(notice, NOTICE) &&
  NOTICE_KINDS.includes(notice.kind) &&
  (notice.place === undefined || isTile(notice.place));
