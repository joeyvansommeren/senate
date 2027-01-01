// Everybody who walks: hawkers on their round, carts, families that arrive, and people with an errand.

import { BUILDINGS } from '../data/buildings';
import { GOD_HOUSES } from '../data/gods';
import { ALL_GOODS } from '../data/goods';
import { GREAT_ARCH } from '../data/greatWorks';
import { FOOD_FOR_NEWCOMERS, FOOD_IN_BAGS } from '../data/homes';
import { isPostKind } from '../data/posts';
import {
  ERRAND_STAY,
  ERRANDS_AT_LEAST,
  ERRANDS_AT_MOST,
  FEAST_STAY,
  FLOORS_PER_ERRAND,
  HAWKER_FLOORS,
} from '../data/rules';
import { FEAST_MONTH, WORKS } from '../data/works';
import { MONTH, SCHEDULE, TILE_TICKS } from '../data/year';
import { passesArch, wayBelowArch } from './arch';
import { today } from './calendar';
import { cartArrives } from './carts';
import { crossingsOf } from './crossingLine';
import {
  cartStepTicks,
  crossingPasses,
  crossingTicks,
  isOnRaft,
  reachedBank,
  streetStillOpen,
} from './crossingTraffic';
import { familyArrives } from './elite';
import { watchAt } from './fire';
import { countUsed, foodMonths } from './goods';
import { masterArrives } from './greatWorks';
import { doorsOf, pathBetween, stepCost } from './ground';
import { sellAtDoor } from './hawkers';
import { countFloors } from './homes';
import { arrivesFromLand, goesOnOverLand, leavesStreet } from './land';
import { approach, onSale } from './market';
import { FOODS } from './meals';
import { mealWatch } from './mealWatch';
import { pedlarArrives } from './pedlar';
import { giveBack } from './places';
import { forgetPromises } from './promises';
import { stayForShow } from './shows';
import { has } from './stores';
import { helpMerchant, merchantArrives } from './story/merchant';
import { strangerArrives } from './stranger';
import { theatreOf } from './theatre';
import type { Town } from './town';
import { helpTrader, traderArrives } from './traders';
import { monthsToWait } from './trust';
import type { Bld, Good, Job, Kind, Service, Stock, Walker } from './types';
import { whoWaitsForSnake } from './visits';
import { familyMovedIn } from './war/bands';
import { waitsAtBar } from './war/wallLine';
import { templeStage } from './works';

/** Chance, but always the same in the same town. From 0 up to 1. */
function chance(t: Town) {
  t.state.seed = (t.state.seed + 0x6d2b79f5) | 0;
  let x = t.state.seed;
  x = Math.imul(x ^ (x >>> 15), 1 | x);
  x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
const pickOne = <T>(t: Town, list: T[]) => list[Math.floor(chance(t) * list.length)];

const byHome = new WeakMap<Walker[], { count: number; from: Map<number, Walker[]> }>();
const NOBODY: Walker[] = [];
/** Everybody of this building who is out. Each shop asks this for each of its goods, many times a month, and in a large town
 * hundreds walk. The list of walkers only grows at its end, or is a new one, so what was counted stays true. Traders are not in
 * it: they go on to another building, and nobody asks for them here. */
export function walkersOf(t: Town, bld: number): readonly Walker[] {
  const { walkers } = t.state;
  let book = byHome.get(walkers);
  if (!book || book.count > walkers.length) {
    book = { count: 0, from: new Map() };
    byHome.set(walkers, book);
  }
  for (; book.count < walkers.length; book.count++) {
    const w = walkers[book.count];
    if (w.trip || w.job === 'merchant') continue;
    const list = book.from.get(w.bld);
    if (list) list.push(w);
    else book.from.set(w.bld, [w]);
  }
  return book.from.get(bld) ?? NOBODY;
}
const isOnTheWay = (t: Town, job: Job, bld: number) => walkersOf(t, bld).some((w) => w.job === job);

export function send(t: Town, job: Job, bld: number, path: number[], more: Partial<Walker> = {}): Walker {
  const walker: Walker = { id: t.state.next++, job, bld, path, i: 0, t: 0, wait: 0, ...more };
  t.state.walkers.push(walker);
  forgetPromises(t);
  return walker;
}

/** Puts a walker at the start of another way. */
export function setOff(w: Walker, path: number[], wait: number) {
  w.path = path;
  w.i = 0;
  w.t = 0;
  w.wait = wait;
}

/** After a change of the layout: people whose street, round or building is gone leave the map. Their goods go back
 * to a store with room. The merchant looks for another way. With "lost" only that one building is gone. */
export function sendHomeLostWalkers(t: Town, lost?: number) {
  t.state.walkers = t.state.walkers.filter(
    (w) => (!w.trip && lost !== undefined && w.bld !== lost && w.place !== lost) || findsWay(t, w),
  );
}
/** False if he cannot go on, and leaves the map. */
function findsWay(t: Town, w: Walker): boolean {
  if (w.show !== undefined) {
    if (!theatreOf(t) || !t.bld(w.bld)) return false;
    // A broken road home cannot undo an arrival. Check it when the audience gets up.
    if (w.left && w.wait) return true;
  }
  if (w.trip) return helpTrader(t, w);
  const isAfloat = isOnRaft(t, w);
  const hasWay = isAfloat || (leavesStreet(w) ? goesOnOverLand(t, w) : streetStillOpen(t, w));
  if (w.job === 'merchant')
    return (hasWay && (w.place === undefined || !!t.bld(w.place))) || helpMerchant(t, w);
  const goesOn =
    !!t.bld(w.bld) && hasWay && (w.beat === undefined || t.state.beats.some(({ id }) => id === w.beat));
  const story = t.state.freePlay?.scenario ?? t.state.freePlay?.saga?.book;
  if (!goesOn && w.invited && story) story.coming++;
  if (!goesOn) loseCart(t, w);
  else if (t.rules.promises && w.job === 'cart' && !isAfloat && w.place !== undefined && !t.bld(w.place))
    turnBack(t, w);
  return goesOn;
}

/** Its goods go back to a store with room. First it lets go of its own promise, else that room would seem taken. */
function loseCart(t: Town, w: Walker) {
  const { carry, units } = w;
  const owner = t.bld(w.bld);
  if (!carry) return;
  Object.assign(w, { units: 0, wanted: 0, place: undefined });
  forgetPromises(t);
  if (units) countUsed(t, carry, giveBack(t, carry, units, undefined, owner ? [owner] : [], w));
}
/** Nobody works there any more, so its carts are gone from the street. What they have goes back to a store, also over its order, and only when
 * all stores are full it lies on the bench for which it was fetched. */
export function recallCarts(t: Town, b: Bld) {
  const stores = t.listOf('store', ['store']).filter((one) => !one.site);
  const carts = t.state.walkers.filter((w) => w.job === 'cart' && w.bld === b.id && w.carry);
  if (!carts.length) return;
  t.state.walkers = t.state.walkers.filter((w) => !carts.includes(w));
  forgetPromises(t);
  for (const { carry, units = 0 } of carts) {
    const left = units && giveBack(t, carry!, units, undefined, stores);
    if (!left) continue;
    if (b.work) b.work.got[carry!] = (b.work.got[carry!] ?? 0) + left;
    countUsed(t, carry!, left);
  }
}
/** The player takes back a stage: what was built in and what is still on its way goes to the stores. Of a stage that began on a tick "since"
 * long ago, what was built in is lost, as when he takes the work down. */
export function recallBuilders(t: Town, site: Bld, builtIn: Stock, since: number) {
  const isForShop = (good: Good) =>
    (site.kind === 'marketHall' && onSale(site, good)) || (isPostKind(site.kind) && !builtIn[good]);
  t.state.walkers = t.state.walkers.filter((w) => {
    if (w.bld !== site.id || w.job !== 'cart' || !w.carry || isForShop(w.carry)) return true;
    loseCart(t, w);
    return false;
  });
  forgetPromises(t);
  if (t.isLate(since)) return;
  for (const good of ALL_GOODS) {
    const units = builtIn[good];
    if (units) countUsed(t, good, giveBack(t, good, units, site) - units);
  }
}

/** The place that it was going to is gone. */
function turnBack(t: Town, w: Walker) {
  w.place = undefined;
  w.wanted = undefined;
  setOff(w, w.path.slice(0, w.i + 1).reverse(), 0);
  forgetPromises(t);
}

// ---------- who leaves ----------
/** Brings a family from the gate to an empty plot. */
export function inviteFamily(t: Town, home: Bld, tickOfMonth: number) {
  const last = t.rules.theatre && theatreOf(t)?.theatre?.last;
  const every =
    last && t.state.tick - last.tick < 6 * MONTH ? SCHEDULE.familyEvery / 2 : SCHEDULE.familyEvery;
  if (tickOfMonth % every !== home.id % every || isOnTheWay(t, 'mover', home.id)) return;
  if (monthsToWait(t, home.id)) return;
  // People hear about hunger.
  if (!t.isTest && foodMonths(t) < FOOD_FOR_NEWCOMERS) return;
  sendFamily(t, home);
}
/** A family walks from the gate to this empty plot. */
export function sendFamily(t: Town, home: Bld) {
  if (isOnTheWay(t, 'mover', home.id)) return;
  const way = wayBelowArch(t, doorsOf(t, home)) ?? pathBetween(t, [t.map.gate], doorsOf(t, home));
  if (!way) return;
  const mover = send(t, 'mover', home.id, way);
  const book = t.state.freePlay?.scenario ?? t.state.freePlay?.saga?.book;
  if (book?.coming && book.state === 'open') {
    mover.invited = true;
    book.coming--;
  }
}

/** The hawker, watchman or builder starts at his own door. With two rounds he takes them in turn. */
export function sendRound(t: Town, b: Bld, month: number) {
  if (b.kind === 'marketHall') {
    const carry = shownBy(b);
    if (!carry) return;
    for (const id of b.beats) {
      if (t.state.walkers.some((w) => w.bld === b.id && w.beat === id)) continue;
      const beat = t.state.beats.find((o) => o.id === id)!;
      const out = approach(t, b, beat);
      if (!out) continue;
      const at = beat.tiles.indexOf(out.at(-1)!);
      const walk = [
        ...out,
        ...beat.tiles.slice(at + 1),
        ...beat.tiles.slice(0, at + 1),
        ...out.slice(0, -1).reverse(),
      ];
      visitHomes(t, send(t, 'round', b.id, walk, { beat: id, left: HAWKER_FLOORS, carry }));
    }
    return;
  }
  if (isOnTheWay(t, 'round', b.id)) return;
  const beat = t.state.beats.find((o) => o.id === b.beats[month % b.beats.length]);
  if (!beat) return;
  const doors = doorsOf(t, b);
  const at = beat.tiles.findIndex((tile) => doors.includes(tile));
  if (at < 0) return;
  const more: Partial<Walker> = { beat: beat.id, left: HAWKER_FLOORS };
  if (!t.isTest && carriesGoods(b.kind)) {
    // The goods stay in the shop until a home takes them. "carry" is only what the picture shows.
    more.carry = shownBy(b);
    if (!more.carry) return;
  }
  const walk = [...beat.tiles.slice(at), ...beat.tiles.slice(0, at), beat.tiles[at]];
  visitHomes(t, send(t, 'round', b.id, walk, more));
}

/** What the picture shows first. The order is as old as the saves, and a food that came later stands behind them: a shop that
 * has any food must send its seller. */
const SHOWN_FIRST: Good[] = [
  'bread',
  'grain',
  'pottery',
  'beans',
  'pork',
  'fish',
  'cloth',
  'vegetables',
  'barley',
  'wine',
  'oil',
  'beer',
  'sauce',
];
const shownBy = (shop: Bld) =>
  SHOWN_FIRST.find((good) => has(shop, good)) ?? FOODS.find((good) => has(shop, good));
const carriesGoods = (kind: Kind) => kind === 'food' || kind === 'goods' || kind === 'marketHall';

/** Test maps only: a cart goes to the store or the gate and comes back. All other carts are in carts.ts. */
export function sendCart(t: Town, b: Bld) {
  if (!t.isTest) return;
  const way = t.carts.get(b.id);
  if (!way || way.length < 2 || isOnTheWay(t, 'cart', b.id)) return;
  send(t, 'cart', b.id, [...way, ...way.slice(0, -1).reverse()]);
}

/** One person for some floors. They are a sample: which home uses which place is already known. */
export function sendErrand(t: Town) {
  const homes = t.state.blds.filter(
    (b) => b.kind === 'plot' && b.live && (b.at.water || b.at.shrine || b.at.baths),
  );
  if (!homes.length) return;
  const most = Math.min(ERRANDS_AT_MOST, ERRANDS_AT_LEAST + countFloors(t) / FLOORS_PER_ERRAND);
  if (t.state.walkers.filter((w) => w.job === 'resident' && w.show === undefined).length >= most) return;
  const home = pickOne(t, homes);
  // Water is listed twice, because people fetch it more often.
  const places = [home.at.water, home.at.water, home.at.shrine, home.at.baths].filter(
    (id): id is number => id !== undefined,
  );
  const place = pickOne(t, places);
  const way = pathBetween(t, doorsOf(t, home), doorsOf(t, t.bld(place)!));
  if (way) send(t, 'resident', home.id, way, { place });
}

/** The first of August is the feast day of the open temple. */
export function sendFeast(t: Town) {
  if (templeStage(t) < WORKS.temple.length || today(t).month !== FEAST_MONTH) return;
  holdFeast(t, t.state.blds.find((b) => b.kind === 'temple')!);
}
/** From each home somebody walks to the temple, stays a while, and goes back. It costs nothing. With "part" only every
 * so-many-th home is asked: the others go to another feast in these days. */
export function holdFeast(t: Town, temple: Bld, part = { of: 1, at: 0 }) {
  const homes = t.state.blds
    .filter((b) => b.kind === 'plot' && b.live)
    .filter((_, i) => i % part.of === part.at);
  sendGuests(t, temple, homes);
  t.news.push({ what: 'feast', id: temple.id });
}
/** Somebody from each of these homes walks there, stays for a while and goes home. */
export function sendGuests(t: Town, place: Bld, homes: Bld[]) {
  homes.slice(0, ERRANDS_AT_MOST).forEach((home, i) => {
    const way = pathBetween(t, doorsOf(t, home), doorsOf(t, place));
    // Not all at once: a door opens, and then the next one.
    if (way) send(t, 'resident', home.id, way, { place: place.id, wait: (i * 7) % 90, stays: FEAST_STAY });
  });
}

// ---------- one tick ----------
export function stepWalkers(t: Town) {
  let gone = false;
  const boarding = crossingsOf(t).length ? crossingPasses(t) : undefined;
  const walkers = t.state.walkers;
  const stops = whoWaitsForSnake(t);
  for (const w of walkers) {
    if (stops?.(w)) continue;
    // A delivery to a great work can take the ferry crew and send the rest of the queue home.
    if (t.state.walkers !== walkers && !t.state.walkers.includes(w)) continue;
    gone = stepWalker(t, w, boarding) || gone;
  }
  if (gone) t.state.walkers = t.state.walkers.filter((w) => w.i < w.path.length);
}

/** True if the walk is over. */
function stepWalker(t: Town, w: Walker, boarding?: Set<number>): boolean {
  if (w.wait > 0) {
    w.wait--;
    if (!w.wait && w.show !== undefined && w.left && !streetStillOpen(t, w)) {
      w.i = w.path.length;
      return true;
    }
    return false;
  }
  if (w.i >= w.path.length - 1) return arrive(t, w);
  const here = w.path[w.i];
  const next = w.path[w.i + 1];
  if (waitsAtBar(t, next)) return false;
  const ticks = boarding
    ? crossingTicks(t, w, boarding)
    : w.job === 'cart' || w.job === 'merchant'
      ? cartStepTicks(t, here, next)
      : TILE_TICKS * stepCost(t, here, next);
  if (ticks === Infinity || ++w.t < ticks) return false;
  w.t = 0;
  w.i++;
  if (boarding && reachedBank(t, w) && !findsWay(t, w)) {
    // The ferry closed behind him, or what he was going to is gone.
    t.state.walkers = t.state.walkers.filter((other) => other !== w);
    return false;
  }
  if (w.job === 'round') visitHomes(t, w);
  if (w.job === 'cart' && w.path[w.i] === t.map.gate) sellAtGate(t, w);
  return false;
}

/** Test maps only. In the story the merchant pays, and nobody else. */
function sellAtGate(t: Town, cart: Walker) {
  if (!t.isTest) return;
  const b = t.bld(cart.bld);
  const income = b && BUILDINGS[b.kind].income;
  if (!income) return;
  t.state.money += income;
  t.news.push({ what: 'coin', id: cart.bld });
}

function arrive(t: Town, w: Walker): boolean {
  if (w.show !== undefined && w.place !== undefined) {
    stayForShow(t, w);
    return false;
  }
  const goesOn =
    (w.trip && !traderArrives(t, w)) ||
    (w.job === 'merchant' && !w.trip && !merchantArrives(t, w)) ||
    (w.job === 'stranger' && !strangerArrives(t, w)) ||
    (w.job === 'pedlar' && !pedlarArrives(t, w)) ||
    (leavesStreet(w) && !arrivesFromLand(t, w)) ||
    ((w.job === 'cart' || w.job === 'hand') && w.carry && !cartArrives(t, w));
  if (goesOn) return false;
  if (w.job === 'master') masterArrives(t, w);
  if (w.job === 'resident' && w.place) {
    w.path = [...w.path].reverse();
    w.i = 0;
    w.wait = w.stays ?? ERRAND_STAY;
    w.left = 1;
    if (
      w.stays !== undefined &&
      t.listOf('feasts beside Ceres', [...GOD_HOUSES, 'circus', 'greatCircus', 'peaceAltar']).length
    )
      w.feastAt = w.place;
    w.place = undefined;
    if (w.path.length > 1) return false;
  }
  if (w.job === 'mover' && !w.leaves) {
    const home = t.bld(w.bld);
    if (home?.kind === 'elite') familyArrives(t, home);
    else if (home && !home.live) {
      home.live = true;
      familyMovedIn(t, home);
      if (w.invited) home.invited = true;
      home.floors = 1;
      if (!t.isTest) home.hungry = -FOOD_IN_BAGS;
      if (passesArch(t, w.path)) {
        Object.assign(home, { q: GREAT_ARCH.quality, floors: GREAT_ARCH.floors, hungry: -GREAT_ARCH.bags });
        // They wait for the shop and the well as long as their bags last.
        home.bad = -GREAT_ARCH.bags;
        home.got.goods = GREAT_ARCH.plates;
      }
      t.news.push({ what: 'move', id: home.id });
    }
  }
  w.i = w.path.length;
  return true;
}

/** The homes with a door on this tile get what the walker brings, if they do not have it yet. */
function visitHomes(t: Town, w: Walker) {
  const from = t.bld(w.bld)!;
  if (from.kind === 'marketHall' && !t.state.beats.find((o) => o.id === w.beat)?.tiles.includes(w.path[w.i]))
    return;
  const service = from.kind as Service;
  const months = BUILDINGS[service].visitMonths!;
  if (service === 'watch' && t.rules.fire) watchAt(t, w.path[w.i]);
  const sells = carriesGoods(service);
  for (const id of t.homesAt.get(w.path[w.i]) ?? []) {
    const home = t.bld(id)!;
    if (!home.live) continue;
    if (sells && !t.isTest) {
      mealWatch.get(t)?.visited(home, from, w.left!);
      if (w.left! >= home.floors && sellAtDoor(t, from, home)) w.left! -= home.floors;
      continue;
    }
    if (home.got[service] >= months) continue;
    if (sells) {
      if (w.left! < home.floors) continue;
      w.left! -= home.floors;
    }
    home.got[service] = months;
  }
}
