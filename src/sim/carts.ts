// Carts between buildings. The maker brings his goods to the nearest store with room. Kilns, shops and works
// fetch what they need. A cart leaves empty, loads what is there, and comes back with it.

import { BREW } from '../data/beer';
import { FUEL } from '../data/bigTown';
import { BRICKS } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import {
  BLOCKS,
  CART_UNITS,
  cartUnits,
  FIRING_NEEDS,
  FOOD_SHOP,
  LOAD,
  ROOM,
  SMALLEST_TRIP,
} from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { BRINGS, FETCHES } from '../data/making';
import { isPostKind } from '../data/posts';
import { SAUCE_WAITS } from '../data/shore';
import { SCHEDULE } from '../data/year';
import { burnsWood } from './baths';
import { supplyElite } from './eliteTable';
import { layCartWays } from './errands';
import { moveOld } from './fresh';
import { add, countUsed, foodMonths, isKiln } from './goods';
import { doorsOf, dryPlaces, tilesBetween } from './ground';
import { isPress } from './groveLand';
import { isPicking } from './groves';
import {
  beerWanted,
  clothWanted,
  foodWanted,
  homesWithNothing,
  hungryFloors,
  oilWanted,
  plateFloors,
  sauceWanted,
  wineWanted,
} from './hawkers';
import { isMixing } from './loaf';
import { onSale, sellsFood, sellsGoods } from './market';
import { mealWatch } from './mealWatch';
import { supplyHouse } from './patronTable';
import { send, sendRound, setOff, walkersOf } from './people';
import { nearest, placesFor, storeWithRoom, type Trip } from './places';
import { knowLoad, setOutFor } from './porters';
import { isPost } from './posts';
import { forgetPromises } from './promises';
import { lastBlockSent } from './quarry';
import { stepQuay } from './quay';
import { mintLacks } from './silver';
import { shareWorkers, trouble } from './staff';
import { followOrders } from './storeCarts';
import { availableAt, has, hasOrders, isOpenStore, roomFor, roomToReturn, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, Good, Stock, Walker } from './types';
import { isResting } from './war/book';
import { knowsWare } from './wares';
import { growsAtWork, lackedByWorks, lackingGoods } from './works';

export const cartsOut = (t: Town, b: Bld, good: Good) =>
  walkersOf(t, b.id).filter((w) => w.job === 'cart' && w.carry === good);
/** One cart for each good at a time. */
export const isOut = (t: Town, b: Bld, good: Good) => cartsOut(t, b, good).length > 0;

/** Looks what this building should bring or fetch now. */
export function stepCarts(t: Town, b: Bld) {
  if (b.kind === 'patron') return supplyHouse(t, b);
  if (b.kind === 'elite') return supplyElite(t, b);
  if (b.work) {
    // The carts come before the hands do.
    if (!b.paused && !isResting(t, b)) for (const [good, units] of lackingGoods(b)) fetch(t, b, good, units);
    // What the hunters of Diana brought goes to a granary, while her builders are at work too.
    if (b.kind === 'diana' && !b.paused && has(b, 'pork')) bring(t, b, 'pork', 1);
    if (!growsAtWork(b) || !b.work.done) return;
  }
  if (b.kind === 'quarry') {
    for (const good of BLOCKS) {
      if (b.paused || !has(b, good)) continue;
      // A returned or salvaged block can be smaller than a whole load.
      bring(t, b, good, Math.min(LOAD, has(b, good)), LOAD);
      lastBlockSent(t, b);
    }
    return;
  }
  if (isPress(b)) {
    // Between the seasons nobody works there, and the jars go to the store all the same.
    const good = BRINGS[b.kind]!;
    // While they still pick, the cart waits for a load that is worth the way: else it is gone for weeks with two jars.
    if (!b.paused && has(b, good)) bring(t, b, good, isPicking(t, b) ? SMALLEST_TRIP : 1);
    return;
  }
  if (b.kind === 'mint') {
    // The hands come only when the silver and the wood are there.
    if (!b.paused) for (const [good, units] of mintLacks(t, b)) fetch(t, b, good, units);
    return;
  }
  if (!b.staffed) return;
  if (burnsWood(t, b) && !dryPlaces(t).has(b.id)) fetch(t, b, 'wood', spaceIn(t, b, 'wood'));
  if (hasOrders(t, b)) followOrders(t, b);
  if (isPost(b)) stepQuay(t, b);
  const brings = BRINGS[b.kind];
  if (brings) bring(t, b, brings);
  for (const good of FETCHES[b.kind] ?? []) fetch(t, b, good, wants(t, b, good));
  if (b.kind === 'bakery' && isMixing(t)) fetch(t, b, 'barley', wants(t, b, 'barley'));
  if ((!sellsFood(b) && !sellsGoods(b)) || trouble(t, b) || !b.beats.length) return;
  if (sellsFood(b)) stockFoodShop(t, b);
  if (sellsFood(b) && t.rules.vines) fetch(t, b, 'wine', wants(t, b, 'wine'));
  if (sellsFood(b) && t.rules.beer) fetch(t, b, 'beer', wants(t, b, 'beer'));
  if (sellsGoods(b)) {
    fetch(t, b, 'pottery', wants(t, b, 'pottery'));
    if (t.rules.meals) fetch(t, b, 'cloth', wants(t, b, 'cloth'));
    if (t.rules.vines) fetch(t, b, 'oil', wants(t, b, 'oil'));
    if (knowsWare(t, 'sauce')) fetch(t, b, 'sauce', wants(t, b, 'sauce'));
  }
  // A home that has nothing does not wait for the next month.
  if (homesWithNothing(t, b)) sendRound(t, b, t.month());
}

/** How many units of this good this building wants now. Its cart asks this when it leaves, and again when it loads:
 * in between a great work may have begun that waits for the same good. */
export function wants(t: Town, b: Bld, good: Good) {
  // The stalls pour drinks while the builders still fetch wood and plates for the upper floors.
  const pours = t.state.freePlay?.visits && sellsFood(b) && (good === 'wine' || good === 'beer');
  if (b.work && !sellsGoods(b) && !pours)
    return lackingGoods(b).find(([lacking]) => lacking === good)?.[1] ?? 0;
  if (b.kind === 'mint') return mintLacks(t, b).find(([lacking]) => lacking === good)?.[1] ?? 0;
  if (isKiln(b)) return Math.max(0, kilnWants(t, b, good));
  if (b.kind === 'brickyard') return Math.max(0, kilnWants(t, b, good, BRICKS.needs));
  if (good === 'wine' && sellsFood(b)) return Math.max(0, jarsFor(t, b, good, wineWanted(t, b)));
  if (good === 'beer' && sellsFood(b)) return Math.max(0, jarsFor(t, b, good, beerWanted(t, b)));
  if (good === 'sauce' && sellsGoods(b)) return Math.max(0, jarsFor(t, b, good, sauceWanted(t, b)));
  if (good === 'oil' && sellsGoods(b)) return Math.max(0, jarsFor(t, b, good, oilWanted(t, b)));
  if (!sellsGoods(b) || (good !== 'pottery' && good !== 'cloth')) return spaceIn(t, b, good);
  return Math.max(0, good === 'cloth' ? clothFor(t, b) : platesFor(t, b));
}
/** Wine or oil for the homes on the round that have none, or almost none. */
const jarsFor = (t: Town, b: Bld, good: Good, wanted: number) =>
  Math.min(spaceIn(t, b, good), wanted - has(b, good));
/** Cloth for the homes on the round that need some now. */
const clothFor = (t: Town, b: Bld) => Math.min(spaceIn(t, b, 'cloth'), clothWanted(t, b) - has(b, 'cloth'));

/** Plates for the homes on the round. While the temple waits for plates, a shop first sells what it has. */
export function platesFor(t: Town, b: Bld) {
  const there = has(b, 'pottery');
  if (there && lackedByWorks(t, 'pottery')) return 0;
  return Math.min(spaceIn(t, b, 'pottery'), plateFloors(t, b) - there);
}

/** A kiln fills its shelves. But while a great work waits for the same good, it takes only what its next fire needs,
 * and nothing while the last fire still burns. */
function kilnWants(t: Town, b: Bld, good: Good, needs = FIRING_NEEDS) {
  if (!lackedByWorks(t, good)) return spaceIn(t, b, good);
  return b.fire ? 0 : (needs[good] ?? 0) - has(b, good);
}

/** Brings so much of this good to the nearest store that has room. What finds no room there goes with the next cart. */
export function bring(t: Town, b: Bld, good: Good, atLeast = SMALLEST_TRIP, most = CART_UNITS) {
  const units = Math.min(availableAt(t, b, good), most, cartUnits(good));
  if (units < atLeast || isOut(t, b, good)) return;
  const trip = storeWithRoom(t, doorsOf(t, b), good, atLeast, b);
  if (!trip) return;
  const load = Math.min(units, roomFor(t, trip.place, good));
  add(b, good, -load);
  sendCart(t, b, trip, good, load);
}

/** Brings these units away in as few carts as there are places with room, also if the last ones have room for a handful. */
export function bringAway(t: Town, b: Bld, good: Good, units: number) {
  if (!units) return;
  bring(t, b, good, Math.min(SMALLEST_TRIP, units), units);
  bring(t, b, good, 1, units);
}

/** The nearest open place with so many units of this good that nobody else was promised. */
function sourceOf(t: Town, b: Bld, good: Good, atLeast = 1): Trip | undefined {
  const places = placesFor(t, good).filter(
    (o) => o !== b && isOpenStore(o) && availableAt(t, o, good) >= atLeast,
  );
  return places.length ? nearest(t, doorsOf(t, b), places, BUILDINGS[b.kind].fetch) : undefined;
}

/** A food shop or a great work far from the store sends a second cart before the first one is back. */
const mostCarts = (b: Bld) => (b.kind === 'food' || b.work ? 2 : 1);

/** An empty cart hopes for all that it was sent for. On the way back it has what it found. */
const comingWith = (cart: Walker) =>
  cart.place === undefined ? (cart.units ?? 0) : Math.min(CART_UNITS, cart.wanted ?? 0);

export function fetch(t: Town, b: Bld, good: Good, lacking: number) {
  // Most shelves are full most of the time.
  if (lacking <= 0) return;
  const out = cartsOut(t, b, good);
  if (out.length >= mostCarts(b)) return;
  // The tables go before the vats.
  if (b.kind === 'sauceyard' && good === 'fish' && foodMonths(t) < SAUCE_WAITS) return;
  const wanted = lacking - out.reduce((sum, cart) => sum + comingWith(cart), 0);
  if (wanted <= 0) return;
  // A cart does not leave for a handful, unless the work stands still without it.
  const trip =
    sourceOf(t, b, good, Math.min(SMALLEST_TRIP, wanted)) ??
    (standsStill(t, b, good) ? sourceOf(t, b, good) : undefined);
  if (!trip) return;
  // A cart is promised only what it can carry and what is there, so that the rest is free for others.
  const promised = Math.min(cartUnits(good), wanted, availableAt(t, trip.place, good));
  sendCart(t, b, trip, good, 0, t.rules.promises ? promised : wanted);
}

/** A handful can light the next fire or complete a load for the family's table. */
function standsStill(t: Town, b: Bld, good: Good) {
  const there = has(b, good);
  if (b.kind === 'patron') return there < LOAD;
  // One plate can be the whole pack.
  if (b.kind === 'elite') return true;
  if (isKiln(b)) return !b.fire && there < (FIRING_NEEDS[good] ?? 0);
  if (b.kind === 'brickyard') return !b.fire && there < (BRICKS.needs[good] ?? 0);
  if (!there) return true;
  if (!t.state.freePlay?.visits) return false;
  if (b.kind === 'brewhouse') return !b.fire && there < (BREW.needs[good] ?? 0);
  return good === 'wood' && burnsWood(t, b) && there < FUEL[b.kind];
}

/** Units of this good that lie in the shop, or that its carts can fetch or bring already. */
function inReach(t: Town, b: Bld, good: Good) {
  const doors = doorsOf(t, b);
  const { fetch: most = Number.POSITIVE_INFINITY } = BUILDINGS[b.kind];
  const isNear = (place: Bld) => {
    const tiles = tilesBetween(t, doors, doorsOf(t, place), true);
    return tiles < Number.POSITIVE_INFINITY && tiles <= most;
  };
  const coming = cartsOut(t, b, good).reduce((sum, cart) => sum + comingWith(cart), 0);
  return placesFor(t, good).reduce((sum, place) => {
    const units = isOpenStore(place) ? availableAt(t, place, good) : 0;
    return units && isNear(place) ? sum + units : sum;
  }, has(b, good) + coming);
}

/** Bread goes first, as far as homes on the round take it. Then grain. */
function stockFoodShop(t: Town, b: Bld) {
  if (t.rules.meals) {
    // The shelves ask about each food several times. The count holds only until the first cart leaves.
    const nearby: Stock = {};
    const stock = (good: Good) => (nearby[good] ??= onSale(b, good) ? inReach(t, b, good) : 0);
    for (const [good, units] of foodWanted(t, b, stock))
      if (onSale(b, good)) fetch(t, b, good, Math.min(ROOM[b.kind]![good]!, units) - has(b, good));
    return;
  }
  const floors = hungryFloors(t, b);
  // Grain on the way counts, else a shop would order bread for everybody while its cart is out.
  const grain = has(b, 'grain') > 0 || isOut(t, b, 'grain') || !!sourceOf(t, b, 'grain');
  const bread = has(b, 'bread') > 0 || isOut(t, b, 'bread') || !!sourceOf(t, b, 'bread');
  // Without any grain everybody eats bread.
  const breadEaters = grain ? floors.bread : floors.bread + floors.grain;
  const breadTarget = Math.min(ROOM.food!.bread!, breadEaters * FOOD_SHOP.breadMonths);
  if (has(b, 'bread') < breadTarget) fetch(t, b, 'bread', breadTarget - has(b, 'bread'));

  const grainEaters = bread ? floors.grain : floors.bread + floors.grain;
  const onlyBread = !grainEaters && floors.bread > 0;
  const grainTarget = onlyBread ? 0 : Math.max(FOOD_SHOP.grainAtLeast, grainEaters * FOOD_SHOP.grainMonths);
  fetch(t, b, 'grain', Math.min(ROOM.food!.grain!, grainTarget) - has(b, 'grain'));
}

/** A cart with units 0 is empty and goes to fetch "carry". */
export function sendCart(t: Town, b: Bld, { place, way }: Trip, good: Good, units: number, wanted?: number) {
  const cart = send(t, 'cart', b.id, way, { place: place.id, carry: good, units });
  if (good === 'vegetables' && units) moveOld(b, units, cart);
  if (wanted) cart.wanted = wanted;
  if (wanted && t.rules.promises && sellsFood(b)) mealWatch.get(t)?.reserved(cart, place, wanted);
  setOutFor(t, cart, wanted ?? units);
}

// ---------- at the other end ----------
/** A cart or a farm hand with a sack is at the end of the way. True if the trip is over. */
export function cartArrives(t: Town, w: Walker): boolean {
  const good = w.carry!;
  const owner = t.bld(w.bld)!;
  knowLoad(t, w);
  forgetPromises(t);
  if (w.place !== undefined) {
    const place = t.bld(w.place);
    if (place && w.units) {
      const units = Math.min(w.units, spaceIn(t, place, good));
      // A refused load stays on the cart. Even a zero entry can be invalid on the receiving shelf.
      if (units) {
        if (good === 'vegetables') moveOld(w, units, place);
        add(place, good, units);
        w.units -= units;
      }
    } else if (place) {
      const most = t.rules.promises ? cartUnits(good) : Math.min(CART_UNITS, wants(t, owner, good));
      w.units = Math.min(most, has(place, good), w.wanted ?? CART_UNITS);
      if (good === 'vegetables') moveOld(place, w.units, w);
      add(place, good, -w.units);
    }
    w.place = undefined;
    setOff(w, [...w.path].reverse(), SCHEDULE.loading);
    return false;
  }
  const units = w.units ?? 0;
  // A hall sells some goods, and the pork of Diana's hunters found no room.
  const isOwn = owner.kind === 'marketHall' ? onSale(owner, good) : owner.kind === 'diana' && good === 'pork';
  // An inn and a port take what their builders wait for, and the rest is for a trader. At a great work the builders may have got the
  // same wood from its trees, and then the cart brings its load back to a store.
  if (units && (isPostKind(owner.kind) || isGreat(owner.kind))) {
    const built = Math.min(units, lackingGoods(owner).find(([lacking]) => lacking === good)?.[1] ?? 0);
    if (!built) return unloadAtHome(t, w, owner, good);
    buildIn(t, owner, good, built);
    w.units = units - built;
    return w.units ? unloadAtHome(t, w, owner, good) : true;
  }
  if (units && owner.work && !isOwn) {
    w.units = 0; // A change of crew may close a ferry and return passing carts.
    buildIn(t, owner, good, units);
  } else if (units && t.rules.promises) return unloadAtHome(t, w, owner, good);
  else if (units) add(owner, good, units);
  w.units = 0;
  return true;
}

/** What arrives at a great work is built in. */
function buildIn(t: Town, owner: Bld, good: Good, units: number) {
  const work = owner.work!;
  work.got[good] = (work.got[good] ?? 0) + units;
  countUsed(t, good, units);
  // The episodes play as they always did, so there the panel knows all but this.
  if (t.state.freePlay) work.came = { ...work.came, [good]: t.month() };
  // That was the last of it: the hands come at once, else the guide would miss them for a moment.
  // A great work takes its loads one by one, so each of them can be the one that it waits for.
  if (lackingGoods(owner).length && !isGreat(owner.kind)) return;
  layCartWays(t);
  shareWorkers(t);
}

/** A cart that could not bring its goods away may find its old room taken. Then it goes to another store, or waits. */
function unloadAtHome(t: Town, w: Walker, owner: Bld, good: Good): boolean {
  const units = w.units!;
  // Its own promise must not take the room away from itself.
  w.units = 0;
  const some = Math.min(units, roomToReturn(t, owner, good));
  if (good === 'vegetables') moveOld(w, some, owner);
  // Nothing of a block of stone stays in an inn or a port, not even an empty shelf. A great work has no shelf at all.
  if (some || !(isPostKind(owner.kind) || isGreat(owner.kind))) add(owner, good, some);
  w.units = units - some;
  forgetPromises(t);
  if (!w.units) return true;
  const trip = storeWithRoom(t, doorsOf(t, owner), good, w.units, owner);
  if (trip) {
    // A save omits the old, undefined destination. Append the new one in the same order either way.
    delete w.place;
    w.place = trip.place.id;
    setOff(w, trip.way, 0);
  } else setOff(w, [w.path[w.i]], SCHEDULE.cartEvery);
  return false;
}
