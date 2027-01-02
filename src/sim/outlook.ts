// Free play: the next months in one quick look, a year for the coins and two years for the food. It goes on with the buildings, the people and the orders of now,
// month by month, with the real rules of the year, of trade and of the limits. It is a sum and not a copy of the town, so
// the panels may ask for it at any time.

import { BREW } from '../data/beer';
import { FUEL, MARKET_DAY } from '../data/bigTown';
import { BRICKS } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import { CONTRACT } from '../data/contracts';
import {
  BREAD_KEPT,
  BUSY_KILNS,
  CART_UNITS,
  FARM,
  FIRED,
  FIRING,
  FIRING_NEEDS,
  GOOD_DEFS,
  isBlock,
  LOAD,
  POTTERY_MONTHS,
  SMALLEST_TRIP,
} from '../data/goods';
import { CARRIAGE } from '../data/hulls';
import { FISHING, YIELDS } from '../data/land';
import { MADE } from '../data/making';
import { BRINE, OYSTERS, SALTED } from '../data/shore';
import { ORDERS } from '../data/townOrder';
import {
  exportRoom,
  exportSpace,
  FOOD_KEPT_MONTHS,
  grainSellerOf,
  IN_A_BOX,
  JARS,
  OX_CART,
  PARTNER_DEFS,
  partnersOf,
} from '../data/trade';
import { PLANTS } from '../data/vines';
import { MONTH } from '../data/year';
import { roadToll } from './arch';
import { ticksLeft, ticksUntil } from './arrivals';
import { burnsWood } from './baths';
import { today } from './calendar';
import { renewedOrder, winterFor } from './contracts';
import { houseTakes, mealsOfHouses } from './elite';
import { harvestAhead, isHarvest } from './farms';
import { hasFields } from './fieldLand';
import { cutsIn, fieldsAhead, helpersByMonth } from './fieldWork';
import { floodBill, floodDue } from './flood';
import { giftOf, isHuntMonth, powerOf, templeOfGod } from './gods';
import { goldAhead } from './gold';
import { isKiln, onTheWay, spoilsOf, unitsOfFood } from './goods';
import { goodAtRest } from './greatWorks';
import { doorsOf } from './ground';
import { isPress, plantOf, pressAhead } from './groves';
import { clothAMonth, jarsAMonth, seasoningAMonth, townFloors } from './hawkers';
import { countFloors } from './homes';
import { oreOf, paceOf, woodFor } from './ironworks';
import { sharedYields } from './land';
import { fisheryAt } from './landing';
import { loansAhead } from './lenders';
import { goodOfYard } from './marble';
import { grainPrice, markets } from './marketDay';
import { type Appetite, appetiteOf, FOODS, OTHER_FOOD, potOf } from './meals';
import { usualIncome } from './money';
import { favourNow } from './offerings';
import { isAffordable, paymentsAhead } from './payments';
import { openPlaces, usualPartner, withinReach } from './places';
import { duesAt, isPost, visitOf, WATER_POSTS } from './posts';
import { marketOf, priceNow, priceOfNext, shelfAfter, shelfNow, waitsForPrice } from './prices';
import { stoneAhead } from './quarry';
import { countBought, keptBack, takeBought, unitsOf } from './resale';
import { isSeasonal, seasonAhead } from './seasons';
import { byWait, coinsForFood, leastOf, maySendSecond, stillBehind } from './secondCart';
import { countsFish, hutOf, isFullBed, monthPart } from './shore';
import { askMore, runAhead } from './silver';
import { countWorkers, filledJobs, isLent, planStaff, trouble } from './staff';
import { has, hasOrders, isOpenStore, keepersOf, mostKept, orderOf, spaceIn } from './stores';
import type { Town } from './town';
import { endOf, promisedForOrder, takenOrder } from './townOrder';
import {
  canPay,
  exportsLeft,
  goodsToTrade,
  keptAtHome,
  leftThisYear,
  loadsWith,
  mostExports,
  onQuays,
  priceOf,
  tradeOrder,
} from './trade';
import { coinsForLoad, plainNamed, priceNamed } from './traders';
import { shiftAhead, shiftPay } from './trust';
import type { Bld, BoughtLoads, Good, Partner, Stock, TownOrder } from './types';
import { keepsAtBridge } from './war/quarrel';
import { isShut } from './war/wallLine';
import { templeStage, templeStageCalled } from './works';

const YEAR = 12;

/** Units of each good in stores, on quays and on carts. */
type Stocks = Record<Good, number>;
export interface Outlook {
  /** What partners pay in these months, less what they take. */
  coins: number;
  /** What is paid on days of its own, by the great works and since a war, less what those cost. A day for which the chest is too empty is not there. */
  days: number;
  /** Coins in the chest at the end of each month, if nobody builds anything. */
  purse: number[];
  /** Units of food that are left at the end of each month, the present one first, and units that somebody missed in it. */
  food: number[];
  missing: number[];
  /** Homes with bread on the table find no beans, pork or fish in this month. */
  isPlain: boolean[];
  trips: ExpectedTrip[];
  /** Units that go over the quay, in or out. */
  byQuay: number;
}
/** An order of the year, or one that somebody thinks about. */
type Wish = Pick<TownOrder, 'partner' | 'good' | 'units' | 'sent' | 'due'>;
/** Goods that go to a partner, or come from him. */
export interface ExpectedTrip {
  partner: Partner;
  good: Good;
  units: number;
  /** For the order of the year, outside the limits. */
  forOrder?: true;
  /** On his second cart, also when he comes by boat. */
  isSecond?: true;
  /** Months from now in which the cart or the barge comes: 0 = in this month. When it is through is in arrivals.ts. */
  after: number;
}

/** So much one workshop makes in a month, if it gets what it needs. */
interface Workshop {
  good: Good;
  perMonth: number;
  /** Units for one unit. */
  needs: Stock;
  /** It rests in all other months. */
  months?: number[];
  /** Months from now between which it works like this: a favour ends, and then the same house works as usual. */
  begins?: number;
  ends?: number;
  /** It rests when the town has enough. */
  stopsWhenEnough?: boolean;
  /** So much of this it makes in a month of the harvest: nothing when its potters are in the fields. */
  inHarvest?: number;
}
/** They all work now, or only wait for their season. Who cuts the wheat now comes back in August. */
const isInUse = (t: Town, b: Bld) => !b.site && !b.paused && (b.staffed || isLent(t, b) || !trouble(t, b));
/** Is there a harvest in this month? Farmhouses have theirs when their crops are ripe. */
const inFields = (t: Town, month: number) => (hasFields(t) ? cutsIn(t, month) : isHarvest(month));
/** The kilns whose potters go to the fields in the next harvest: the newest first, as many as the farms still need. */
function lenders(t: Town): Set<number> {
  if (t.state.policy.harvest === 'work') return new Set();
  if (inFields(t, today(t).month)) return new Set(planStaff(t).lent.map(({ id }) => id));
  const farms = farmsOf(t).filter((farm) => isInUse(t, farm)).length;
  let lacking =
    farms * FARM.extraHands + Math.max(...helpersByMonth(t)) - Math.max(0, countWorkers(t) - filledJobs(t));
  const list = new Set<number>();
  for (const kiln of t.state.blds.filter((b) => isKiln(b) && isInUse(t, b)).reverse()) {
    if (lacking <= 0) break;
    list.add(kiln.id);
    lacking -= BUILDINGS[kiln.kind].jobs;
  }
  return list;
}

/** Units that the land and the pits give in each of the next months. The first one is the rest of this month. */
function gifts(t: Town, count: number): { good: Good; months: number[] }[] {
  let yields: Map<number, number> | undefined;
  const { month: first, part } = today(t);
  const spread = (units: number, isIn: (month: number) => boolean, inYear: number) =>
    Array.from({ length: count }, (_, i) =>
      isIn(((first - 1 + i) % YEAR) + 1) ? (units / inYear) * (i ? 1 : 1 - part) : 0,
    );
  return t.state.blds.flatMap((b) => {
    if (b.kind === 'quarry' && b.staffed && !b.paused && usualPartner(t, b))
      return { good: goodOfYard(t, b), months: stoneAhead(t, b, count) };
    if (b.kind === 'farmhouse') return isInUse(t, b) && usualPartner(t, b) ? fieldsAhead(t, b, count) : [];
    if (isPress(b))
      return isInUse(t, b) && usualPartner(t, b)
        ? withGift(t, b, PLANTS[plantOf(b)].good, pressAhead(t, b, count).goes)
        : [];
    // The hunters come home on the first of the month, so those of this month are in the yard already.
    if (b.kind === 'diana') {
      if (templeOfGod(t, 'diana') !== b) return [];
      const units = openPlaces(t, doorsOf(t, b), 'pork').length ? powerOf(t, 'diana') : 0;
      return { good: 'pork', months: spread(units, isHuntMonth, 1).map((some, i) => (i ? some : 0)) };
    }
    if (b.kind === 'oysterbed') {
      const isGiven = !b.site && isFullBed(b) && !!hutOf(t, b);
      const months = Array.from(
        { length: count },
        (_, i) => OYSTERS.gives[((first - 1 + i) % YEAR) + 1] ?? 0,
      );
      // Those of this month came on its first day.
      return isGiven ? { good: 'shellfish', months: months.map((units, i) => (i ? units : 0)) } : [];
    }
    const full = YIELDS[b.kind];
    if (!full || b.kind === 'farm' || !isInUse(t, b)) return [];
    // What no street brings to a store helps nobody.
    if (GOOD_DEFS[full.good].family && !usualPartner(t, b)) return [];
    if (isSeasonal(b)) return { good: full.good, months: seasonAhead(t, b, count) };
    // Farms and seasonal herds already used their own calendars. Only wood and fish
    // need the division of shared land here, once for this forecast.
    if (b.kind === 'forester' || b.kind === 'landing') yields ??= sharedYields(t);
    const units = yields?.get(b.id) ?? full.units;
    // Where the fish are counted each water has its own months.
    const ground = b.kind === 'landing' && countsFish(t) ? fisheryAt(t, b)?.ground : undefined;
    if (ground) {
      const [each, usual] = [spread(units, () => true, 1), FISHING.months[1] - FISHING.months[0] + 1];
      const months = each.map((all, i) => (all * monthPart(t, ground, ((first - 1 + i) % YEAR) + 1)) / usual);
      return { good: full.good, months };
    }
    const [from, to] = b.kind === 'landing' ? FISHING.months : [1, YEAR];
    return { good: full.good, months: spread(units, (m) => m >= from && m <= to, to - from + 1) };
  });
}
/** What Minerva adds to new wine and oil. Her part of what lies in the yard already was added when it was made. */
function withGift(t: Town, b: Bld, good: Good, months: number[]) {
  const more = giftOf(t, good) / 100;
  let old = has(b, good);
  return {
    good,
    months: months.map((units) => {
      const fresh = Math.max(0, units - old);
      old -= units - fresh;
      return units + fresh * more;
    }),
  };
}
/** Units of food a year from the land, in a year in which nothing goes wrong. */
export function foodOfLand(t: Town): number {
  const others = gifts(t, 2 * YEAR).filter(({ good }) => GOOD_DEFS[good].family);
  const fields = farmsOf(t).reduce(
    (sum, farm) => sum + FARM.cutIn.reduce((all, month) => all + harvestAhead(t, farm, month, false), 0),
    0,
  );
  return others.reduce((sum, { months }) => sum + months.slice(YEAR).reduce((a, b) => a + b, 0), fields);
}
/** Fields whose grain can reach a granary. */
const farmsOf = (t: Town) =>
  t.state.blds.filter((b) => b.kind === 'farm' && !b.site && !b.paused && usualPartner(t, b));

/** Units of this food that find a place: as much as the orders allow, and the shelves of shops and workshops. */
function roomOf(t: Town, good: Good) {
  return t.state.blds.reduce((room, b) => {
    if (b.site || b.kind === 'plot' || b.kind === 'elite' || b.kind === 'farmhouse' || YIELDS[b.kind])
      return room;
    // Farms never deliver to the quay. Its shelves hold cargo for a barge.
    if (isPost(b) && t.state.freePlay?.visits) return room;
    if (!hasOrders(t, b)) return room + mostKept(t, b, good);
    if (!keepersOf(good).includes(b.kind) || !isOpenStore(b)) return room;
    const { kind, loads } = orderOf(b, good);
    return room + (kind === 'takes' || kind === 'fetches' ? loads * LOAD : 0);
  }, 0);
}

/** Units that partners may still bring: only to stores that a street joins to the gate, as far as the order and the room for
 * all goods together go. "inStore" tells what lies there at that moment. */
function buyingRoom(t: Town, inStore: (good: Good) => number) {
  const known = new Map<Good, { own: number; shelf: number; shared: number; others: Good[] }>();
  const placesOf = (good: Good) => {
    const places = openPlaces(t, [t.map.gate], good);
    const sharing = places.filter((b) => hasOrders(t, b));
    const sum = (list: Bld[], units: (b: Bld) => number) => list.reduce((all, b) => all + units(b), 0);
    return {
      own: sum(places, (b) => mostKept(t, b, good)),
      shelf: sum(places, (b) => (hasOrders(t, b) ? 0 : mostKept(t, b, good))),
      shared: sum(sharing, (b) => t.rules.sharedRoom[b.kind]!),
      others: t.rules.goods.filter((other) => sharing.some((b) => keepersOf(other).includes(b.kind))),
    };
  };
  return (good: Good) => {
    if (!known.has(good)) known.set(good, placesOf(good));
    const { own, shelf, shared, others } = known.get(good)!;
    const used = others.length ? others.reduce((all, other) => all + inStore(other), 0) : inStore(good);
    return Math.max(0, Math.min(own - inStore(good), shelf + shared - used));
  };
}

function workshops(t: Town): Workshop[] {
  const away = lenders(t);
  const quicker = t.state.policy.harvest === 'work' && (farmsOf(t).length || hasFields(t)) ? BUSY_KILNS : 1;
  return t.state.blds.flatMap((b): Workshop[] => {
    if (!isInUse(t, b)) return [];
    if (isKiln(b)) {
      const fired = FIRING.pottery * (1 + giftOf(t, FIRED) / 100);
      const perUnit = (units = 0) => units / fired;
      const needs = Object.fromEntries(
        Object.entries(FIRING_NEEDS).map(([good, units]) => [good, perUnit(units)]),
      );
      return [
        {
          good: FIRED,
          perMonth: fired / FIRING.months,
          needs,
          inHarvest: away.has(b.id) ? 0 : quicker,
        },
      ];
    }
    if (b.kind === 'brewhouse')
      return [
        {
          good: 'beer',
          perMonth: BREW.gives / BREW.takes,
          needs: Object.fromEntries(
            Object.entries(BREW.needs).map(([good, units]) => [good, units / BREW.gives]),
          ),
          months: BREW.months,
        },
      ];
    if (b.kind === 'brickyard')
      return [
        {
          good: 'brick',
          perMonth: BRICKS.gives / BRICKS.takes,
          needs: Object.fromEntries(
            Object.entries(BRICKS.needs).map(([good, units]) => [good, units / BRICKS.gives]),
          ),
          months: BRICKS.months,
        },
      ];
    const ore = b.kind === 'ironworks' ? oreOf(t, b) : undefined;
    if (ore) return [{ good: 'iron', perMonth: paceOf(t, ore), needs: { wood: woodFor(ore) } }];
    const made = MADE[b.kind];
    if (!made?.from) return [];
    const { from, also } = made;
    const work = (gift: number): Workshop => {
      const more = 1 + gift / 100;
      const needs = { [from]: 1 / more, ...(also && { [also]: 1 / BRINE / more }) };
      return { ...made, perMonth: made.perMonth * more, needs };
    };
    const gift = giftOf(t, made.good);
    // The roof of a temple gives for ever, and an offering for some months. Only bread comes from an offering.
    const favour = made.good === 'bread' && gift ? favourNow(t) : undefined;
    if (!favour) return [work(gift)];
    return [
      { ...work(gift), ends: favour.until - t.month() },
      { ...work(0), begins: favour.until - t.month() },
    ];
  });
}

/** What homes take in a month, besides food. */
const homesTake = (t: Town): Stock => ({
  ...(t.rules.bigTown && {
    wood: t
      .listOf('all baths', ['baths', 'largeBaths'])
      .reduce((sum, b) => sum + (b.staffed && burnsWood(t, b) ? FUEL[b.kind] : 0), 0),
  }),
  cloth: clothAMonth(t),
  ...(t.rules.vines && jarsAMonth(t)),
  ...(t.state.freePlay?.wares && seasoningAMonth(t)),
  [FIRED]:
    t.state.blds.reduce((sum, b) => sum + (b.got.goods > 0 ? b.floors / POTTERY_MONTHS : 0), 0) +
    houseTakes(t).pottery,
});

const fromPresses = (t: Town, good: Good) =>
  t.state.walkers.reduce((sum, w) => {
    const b = w.job === 'cart' && w.carry === good ? t.bld(w.bld) : undefined;
    return sum + (b && isPress(b) ? (w.units ?? 0) : 0);
  }, 0);
/** Coins that the sums hold already, and the tick on which the town has them, or pays them. Asked only when a day of payment comes before
 * them. */
interface Later {
  coins: number;
  at: () => number;
}
/** Finish the trips already on the road before planning the next ones. A trader pays at the gate.
 * The town pays on delivery, at the price agreed when the trader set out. */
function finishTrips(
  t: Town,
  stock: Stocks,
  outside: Stocks,
  forHomes: boolean,
  bought: BoughtLoads,
  later: Later[],
) {
  const countCargo = t.state.freePlay?.visits;
  let coins = 0;
  let spent = 0;
  // These goods are already counted on the road or at their source. Keep just the copy at the destination.
  const inTransit = (good: Good, units: number) => {
    stock[good] -= units;
    outside[good] -= units;
  };
  for (const w of t.state.walkers) {
    const { trip, carry } = w;
    if (!trip) {
      // onQuays includes the quay's own cart even before it loads. The granary still counts that food too.
      if (countCargo && w.job === 'cart' && carry && isPost(t.bld(w.bld))) {
        if (w.place === undefined && w.units) inTransit(carry, w.units);
        else if (!w.units && w.place !== undefined && w.wanted && GOOD_DEFS[carry].family)
          inTransit(carry, w.wanted);
      }
      continue;
    }
    /** What he pays when he leaves the map, and what is paid as soon as he has unloaded. */
    const had = coins;
    let [brought, asks] = [0, 0];
    coins += coinsForLoad(t, trip) * keepsAtBridge(t);
    /** What a load saves that our own ship carries. */
    const saved = trip.own === undefined ? 0 : CARRIAGE;
    for (const [good, units] of Object.entries(trip.load) as [Good, number][]) {
      coins += ((units - unitsOf(trip.resold?.[good] ?? [])) * saved) / LOAD;
      if (countCargo) inTransit(good, units);
    }
    for (const { good, units, way, place, price, winter, forOrder } of trip.stops) {
      const destination = t.bld(place);
      const quay = isPost(destination);
      const isByRoad = !destination || !WATER_POSTS.includes(destination.kind);
      const toll = duesAt(t, destination) + (isByRoad ? roadToll(t) : 0);
      if (way === 'out') {
        const resold = takeBought(bought, good, units, t.month());
        coins += ((units - unitsOf(resold)) * (toll + saved)) / LOAD;
        const less = keptBack(resold, forOrder ? 0 : priceNamed(t, trip, good) - plainNamed(t, trip, good));
        const pays = (units * (forOrder ? priceOf(t, good, 'sell') : priceNamed(t, trip, good))) / LOAD;
        coins += (pays - less) * keepsAtBridge(t);
        if (!countCargo) continue;
        // withinReach already leaves out promised goods. onQuays and unitsOfFood do not.
        if (quay) stock[good] -= units;
        else if (GOOD_DEFS[good].family) inTransit(good, units);
        continue;
      }
      const asked = price ?? priceOf(t, good, 'buy');
      const some = destination
        ? Math.min(units, canPay(t, good, asked, spent), spaceIn(t, destination, good))
        : 0;
      const brings = (some * (toll + saved)) / LOAD;
      coins += brings;
      brought += brings;
      countBought(bought, good, { month: t.month(), units: some, coins: brings });
      if (!destination || !(countCargo || winter !== undefined)) continue;
      spent += (some * asked) / LOAD;
      asks += (some * asked) / LOAD;
      // onQuays includes the whole promise. The ledger expects what we can pay for.
      // Homes wait for the food to be ours before they add another floor.
      if (quay) stock[good] -= units;
      if (!forHomes || !GOOD_DEFS[good].family) stock[good] += some;
    }
    const brings = trip.stops.find(({ way }) => way === 'in')?.good ?? trip.stops[0]?.good ?? 'grain';
    later.push(
      { coins: brought - asks, at: () => t.state.tick + ticksLeft(t, w, 'buy', brings) },
      { coins: coins - had - brought, at: () => t.state.tick + ticksLeft(t, w, 'sell', brings) },
    );
  }
  return coins - spent;
}

/** The shelves of the partners as the trips of a forecast move them. */
function shelvesAhead(t: Town) {
  const known = new Map<string, { units: number; month: number }>();
  const shelf = (partner: Partner, good: Good, way: 'sell' | 'buy', month: number) => {
    const key = `${way} ${partner} ${good}`;
    let now = known.get(key);
    if (!now) {
      now = { units: shelfNow(t, partner, good, way), month: t.month() };
      known.set(key, now);
    }
    while (now.month < month) now.units = shelfAfter(t, partner, good, way, now.units, ++now.month);
    return now;
  };
  return {
    price: (partner: Partner, good: Good, way: 'sell' | 'buy', month: number, isBought?: boolean) =>
      priceNow(
        t,
        partner,
        good,
        way,
        month,
        marketOf(t) ? shelf(partner, good, way, month).units : undefined,
        isBought,
      ),
    /** All in all, for the load that goes next. */
    next: (partner: Partner, good: Good, way: 'sell' | 'buy', month: number, bought: BoughtLoads) =>
      priceOfNext(
        t,
        partner,
        good,
        way,
        month,
        marketOf(t) ? shelf(partner, good, way, month).units : undefined,
        bought,
      ),
    move: (partner: Partner, good: Good, way: 'sell' | 'buy', month: number, units: number) => {
      if (marketOf(t)) shelf(partner, good, way, month).units += units;
    },
    units: (partner: Partner, good: Good, way: 'sell' | 'buy', month: number) =>
      shelf(partner, good, way, month).units,
  };
}

/** Looks at the next months. "floors" may be another number than now, to ask if the food would last for them. "order" may be
 * one that the town has not taken yet. */
export function yearAhead(
  t: Town,
  floors = countFloors(t),
  count = YEAR,
  order: Wish | undefined = takenOrder(t),
): Outlook {
  return forecast(t, floors, count, order, usualIncome(t));
}

/** The forecast and the balance need the same taxes, wages and repairs. */
export function balanceAhead(t: Town) {
  const income = usualIncome(t);
  const year = forecast(t, countFloors(t), YEAR, takenOrder(t), income);
  const shift = (t.state.freePlay?.trust?.shift ?? 0) + shiftAhead(t);
  const loans = [...loansAhead(t, YEAR)].reduce((sum, coins) => sum + coins, 0);
  const gold = goldAhead(t, YEAR).reduce((sum, { coins }) => sum + coins, 0);
  return income + (year.coins + loans + year.days + gold - shiftPay(shift) * (1 + askMore(t))) / YEAR;
}

function forecast(
  t: Town,
  commonFloors: number,
  count: number,
  order: Wish | undefined,
  income: number,
  forHomes = false,
): Outlook {
  // The rich houses eat from the same stores.
  const floors = commonFloors + mealsOfHouses(t);
  // Of a food that this town does not know nothing lies anywhere.
  const stock = Object.fromEntries(FOODS.map((good) => [good, 0])) as Stocks;
  // This much lies in shops and on the way. Partners look only at the stores.
  const outside = {} as Stocks;
  const gate = [t.map.gate];
  for (const good of t.rules.goods) {
    const quay = onQuays(t, good);
    const near = withinReach(t, gate, good);
    stock[good] = quay + (GOOD_DEFS[good].family ? unitsOfFood(t, good) : near + onTheWay(t, good));
    outside[good] = stock[good] - near - quay;
  }
  // The trips of the forecast take from this copy.
  const bought = structuredClone(t.state.freePlay?.trade.bought ?? {});
  const later: Later[] = [];
  const coins = finishTrips(t, stock, outside, forHomes, bought, later);
  // Wine and oil come once a year. A cart from a press is no load that is always on its way: it brings them to the store.
  for (const good of JARS) if (outside[good]) outside[good] -= fromPresses(t, good);
  stock.vegetables ??= 0;
  stock.barley ??= 0;
  // Only this month's picking can still be on a shelf at the end of next month.
  let oldGreens =
    t.state.blds.reduce(
      (sum, b) => sum + (b.kind === 'plot' || b.kind === 'farmhouse' ? 0 : (b.oldVegetables ?? 0)),
      0,
    ) + t.state.walkers.reduce((sum, w) => sum + (w.oldVegetables ?? 0), 0);
  const food = () => FOODS.reduce((sum, good) => sum + stock[good], 0);
  const land = gifts(t, count + 1);
  const shops = workshops(t).map((shop) => ({
    ...shop,
    inputs: Object.entries(shop.needs) as [Good, number][],
  }));
  const takes = homesTake(t);
  const used = Object.entries(takes) as [Good, number][];
  const farms = farmsOf(t);
  const rooms = Object.fromEntries(FOODS.map((good) => [good, roomOf(t, good)])) as Stocks;
  /** New floors eat like those of today. */
  const eaters = townFloors(t);
  const breadPart = eaters.bread / Math.max(1, eaters.bread + eaters.grain);
  const kept = Object.fromEntries(
    t.rules.goods.map((good) => [good, GOOD_DEFS[good].family ? 0 : keptAtHome(t, good)]),
  ) as Stocks;

  const limits = {
    exports: exportsLeft(t),
    left: (partner: Partner, good: Good, way: 'sell' | 'buy') => leftThisYear(t, partner, way, good),
  };
  const shelves = shelvesAhead(t);
  /** Units that were traded since the limits began. */
  let traded: Record<string, number> = {};
  const riverDue = floodDue(t);
  const outlook: Outlook = {
    coins,
    days: 0,
    purse: [],
    food: [],
    missing: [],
    isPlain: [],
    trips: [],
    byQuay: 0,
  };
  const start = today(t);
  const isPassed = (comes: number) => t.state.tick % MONTH >= comes;
  const isDryStore = templeStage(t) >= templeStageCalled('roof');
  const appetite = appetiteOf({ bread: floors * breadPart, grain: floors * (1 - breadPart) });
  let purse = t.state.money - t.creditLimit + outlook.coins;
  // Earned wages survive a release. At a month boundary they fall due before the first cart.
  let owed = t.state.freePlay?.trust?.shift ?? 0;
  let remaining = shiftAhead(t);
  /** Thin silver makes these hours dearer too. */
  const asks = 1 + askMore(t);
  if (!start.part && owed) {
    purse -= shiftPay(owed) * asks;
    owed = 0;
  }
  let ordered = order ? order.units - order.sent - promisedForOrder(t, order) : 0;

  const struck = runAhead(t, count);
  const days = paymentsAhead(t, count).sort((a, b) => a.at - b.at);
  /** What is paid on a day of its own until this tick, as the chest is then. A sale counts when the trader pays, and that is when he
   * leaves. Every figure of the look ahead takes its days from here. */
  const payUntil = (tick: number) => {
    while (days.length && days[0].at < tick) {
      const { at, coins, isOwed } = days.shift()!;
      const notYet = () => later.reduce((sum, one) => sum + (one.coins && one.at() > at ? one.coins : 0), 0);
      if (!isOwed && coins < 0 && !isAffordable(t, coins, purse + t.creditLimit - notYet())) continue;
      purse += coins;
      outlook.days += coins;
    }
  };
  const gold = goldAhead(t, count);
  const loans = loansAhead(t, count).map((coins, i) => coins + struck[i] + gold[i].coins);
  const waited = goodAtRest(t);
  const roomToBuy = buyingRoom(t, (good) => Math.max(0, stock[good] - outside[good]));
  // The orders and their order of loading stay fixed for this forecast. Roads, prices and limits can change each month.
  const visits = partnersOf(t.map).map((partner) => ({
    partner,
    buy: goodsToTrade(t, partner, 'buy').reverse(),
    sell: goodsToTrade(t, partner, 'sell'),
  }));
  const behind = structuredClone(t.state.freePlay?.trade.behind ?? {});
  const visit = (orders: (typeof visits)[number], after: number) => {
    const { partner } = orders;
    const how = visitOf(t, partner, after);
    if (!how || (!after && how.by === 'land' && isShut(t))) return;
    /** Coins that a load leaves at the place where he stops, and those that our own ship saves. */
    const isBoat = how.by === 'water';
    const dues = duesAt(t, how.post) + (how.ship ? CARRIAGE : 0) + (isBoat ? 0 : roadToll(t));
    const now = t.month() + after;
    /** "isToStore": by road and past the post, as a block and the second cart go. */
    const countDues = (units: number, isToStore = false) => {
      if (isBoat && !isToStore) outlook.byQuay += units;
      const coins = (units * (isToStore ? roadToll(t) : dues)) / LOAD;
      outlook.coins += coins;
      purse += coins;
    };
    const monthsOfFood = () => food() / Math.max(1, floors);
    for (const way of ['buy', 'sell'] as const) {
      const [had, first] = [purse, outlook.trips.length];
      let free = how.room;
      /** All but what the player keeps: what homes and workshops need. */
      const needed = (good: Good) =>
        GOOD_DEFS[good].family
          ? Math.max(outside[good], floors * FOOD_KEPT_MONTHS - (food() - stock[good]))
          : outside[good] + kept[good] + (good === 'cloth' ? (takes.cloth ?? 0) * ORDERS.clothKept : 0);
      const isDue = !!order && t.month() + after < endOf(order);
      if (way === 'sell' && order?.partner === partner && isDue && ordered > 0) {
        const { good } = order;
        const units = Math.min(free, ordered, stock[good] - needed(good));
        if (units >= Math.min(SMALLEST_TRIP, ordered)) {
          const resold = takeBought(bought, good, units, now);
          const coins =
            ((units * priceOf(t, good, way)) / LOAD - keptBack(resold, 0)) * keepsAtBridge(t, now);
          free -= units;
          ordered -= units;
          stock[good] -= units;
          outlook.coins += coins;
          purse += coins;
          countDues(units - unitsOf(resold));
          outlook.trips.push({ partner, good, units, after, forOrder: true });
        }
      }
      const held = (good: Good) => (order?.good === good && isDue ? ordered : 0);
      // As a real visit: what is cheap comes first into the town, and what is dear goes first out of it.
      // An overdue first order that did not earn a renewal brings no second winter.
      const winter =
        way === 'buy' && (!order || isDue) && winterFor(t, partner, t.month() + after) !== undefined;
      // Each price is worked out once for this visit, also for the order in which the goods go.
      const prices = new Map(orders[way].map((good) => [good, shelves.price(partner, good, way, now)]));
      const next = new Map(orders[way].map((good) => [good, shelves.next(partner, good, way, now, bought)]));
      const inTurn =
        way === 'sell' && marketOf(t)
          ? [...orders.sell].sort((a, b) => next.get(b)! - next.get(a)! || Number(a > b) - Number(a < b))
          : orders[way];
      // One load of what a great work stands still for goes before all that is cheaper: see planBuying() in traders.ts.
      const isFirst = way === 'buy' && !!waited && orders.buy.includes(waited);
      const goods: { good: Good; fixed?: true; most?: number }[] = [
        ...(winter ? [{ good: 'grain' as const, fixed: true as const }] : []),
        ...(isFirst ? [{ good: waited, most: LOAD }] : []),
        ...inTurn.map((good) => ({ good })),
      ];
      let hasBlock = false;
      const lineOf = (good: Good) => tradeOrder(t, partner, good).loads * LOAD + outside[good];
      const leftOf = (good: Good) => limits.left(partner, good, way) - (traded[`${partner} ${good}`] ?? 0);
      const waits = (good: Good, asked: number) =>
        waitsForPrice(t, partner, good, way, asked, monthsOfFood());
      const marble = prices.get('marble');
      // A boat keeps a place for the one block that it can bring.
      const isBlockDue =
        way === 'buy' &&
        isBoat &&
        marble !== undefined &&
        !waits('marble', marble) &&
        Math.min(
          lineOf('marble') - stock.marble,
          leftOf('marble'),
          (purse * LOAD) / marble,
          roomToBuy('marble'),
        ) >= LOAD;
      const roomFor = (good: Good, fixed?: true) => {
        if (way === 'sell') return exportRoom(good, free);
        if (!isBlock(good)) return Math.max(0, free - (isBlockDue && !hasBlock && !fixed ? LOAD : 0));
        const isCarried = isBoat ? good === 'marble' : free >= OX_CART;
        return isCarried && !hasBlock ? Math.min(LOAD, free) : 0;
      };
      const came = new Set<Good>();
      /** It is here, or gone: in the stores, the chest and the books. */
      const book = (good: Good, units: number, asked: number, isToStore: boolean, isSecond = false) => {
        const key = `${partner} ${good}`;
        traded[key] = (traded[key] ?? 0) + units;
        // He names his prices before he promises anything.
        const resold = way === 'sell' ? takeBought(bought, good, units, now) : [];
        const less = resold.length
          ? keptBack(resold, asked - shelves.price(partner, good, way, now, true))
          : 0;
        shelves.move(partner, good, way, now, units);
        if (way === 'sell' && !JARS.includes(good)) limits.exports -= units;
        const sign = way === 'buy' ? 1 : -1;
        stock[good] += sign * units;
        const paid = (units * asked) / LOAD;
        const moved = way === 'buy' ? paid : (less - paid) * keepsAtBridge(t, now);
        outlook.coins -= moved;
        purse -= moved;
        countDues(units - unitsOf(resold), isToStore);
        const toll = isToStore ? roadToll(t) : dues;
        if (way === 'buy') countBought(bought, good, { month: now, units, coins: (units * toll) / LOAD });
        outlook.trips.push({ partner, good, units, after, ...(isSecond && { isSecond }) });
      };
      /** As secondLoad() in secondCart.ts. */
      const sendSecond = () => {
        const waiting = byWait(orders.buy, behind[partner] ?? {});
        if (!waiting.length || !maySendSecond(t, partner, now)) return;
        const lacks = (one: Partner, good: Good) =>
          tradeOrder(t, one, good).loads * LOAD + outside[good] - stock[good];
        const left = (one: Partner, good: Good) =>
          limits.left(one, good, 'buy') - (traded[`${one} ${good}`] ?? 0);
        const isWaiting = (one: Partner, good: Good) =>
          waitsForPrice(t, one, good, 'buy', shelves.price(one, good, 'buy', now), monthsOfFood());
        const isAhead = (one: Partner) => PARTNER_DEFS[one].comes > PARTNER_DEFS[partner].comes;
        const price = (one: Partner, good: Good, at: number) =>
          priceNow(t, one, good, 'buy', at, shelves.units(one, good, 'buy', now));
        const due = days.reduce(
          (sum, { at, coins }) => sum + (Math.floor(at / MONTH) - now === 1 ? Math.max(0, -coins) : 0),
          Math.max(0, -income - (loans[after] ?? 0)),
        );
        const day = { month: now, tick: PARTNER_DEFS[partner].comes };
        const keeps =
          due +
          coinsForFood(t, day, isAhead, {
            lacks,
            left,
            room: roomToBuy,
            price,
            waits: isWaiting,
          });
        for (const good of waiting) {
          if (isBlock(good) && (hasBlock || (isBoat && good === 'marble'))) continue;
          if (isWaiting(partner, good)) continue;
          const asked = prices.get(good)!;
          const pays = Math.floor((Math.max(0, purse - keeps) * LOAD) / asked);
          const units = Math.min(LOAD, lacks(partner, good), left(partner, good), roomToBuy(good), pays);
          if (units < leastOf(good)) continue;
          if (isBlock(good)) hasBlock = true;
          book(good, units, asked, true, true);
          delete behind[partner]![good];
          return;
        }
      };
      const noteLeft = () => {
        const isShort = (good: Good) => Math.min(lineOf(good) - stock[good], leftOf(good)) >= leastOf(good);
        behind[partner] = stillBehind(behind[partner] ?? {}, orders.buy, now, {
          ...{ isLoaded: (good) => came.has(good), isShort, isFull: came.size > 0, isBoat },
        });
      };
      for (const { good, fixed, most = Number.POSITIVE_INFINITY } of goods) {
        const isBox = IN_A_BOX.includes(good);
        const line = lineOf(good);
        const asked = fixed ? CONTRACT.price : prices.get(good)!;
        if (!fixed && waits(good, asked)) continue;
        const price = asked / LOAD;
        const foodKept = GOOD_DEFS[good].family
          ? Math.max(0, floors * FOOD_KEPT_MONTHS - (food() - stock[good]))
          : 0;
        const wish =
          way === 'buy'
            ? Math.min(fixed ? CONTRACT.perVisit : line - stock[good], purse / price, roomToBuy(good))
            : Math.min(
                stock[good] - held(good) - Math.max(line, kept[good], foodKept),
                JARS.includes(good) ? Infinity : limits.exports,
              );
        const units = Math.max(
          0,
          Math.min(isBox ? Infinity : roomFor(good, fixed), most, wish, leftOf(good)),
        );
        if (units < leastOf(good)) continue;
        if (!isBox) free -= isBoat && way === 'buy' ? units : exportSpace(good, units);
        if (way === 'buy' && isBlock(good)) hasBlock = true;
        came.add(good);
        book(good, units, asked, way === 'buy' && isBlock(good) && !isBoat);
      }
      // The coins come and go later than he does. A trip that nobody can follow brings none before a day of payment.
      const trip = outlook.trips[first];
      const note = () => {
        if (trip)
          later.push({ coins: purse - had, at: () => now * MONTH + ticksUntil(t, trip, way, outlook.trips) });
      };
      if (way === 'sell' || !t.rules.secondCart) {
        note();
        continue;
      }
      noteLeft();
      sendSecond();
      note();
    }
  };

  /** The part of the month that still comes. */
  let part = 1 - start.part;
  for (let i = 0; i <= count; i++) {
    const month = ((start.month - 1 + i) % YEAR) + 1;
    if (i && stock.vegetables) {
      stock.vegetables = Math.max(0, stock.vegetables - oldGreens);
      oldGreens = stock.vegetables;
    }
    // The last month ends on the same day as the first one began.
    if (i === count) part = start.part;
    if (i && month === 1) {
      traded = {};
      const year = start.year + (t.state.freePlay?.visits ? Math.floor((start.month - 1 + i) / YEAR) : 1);
      limits.exports = mostExports(t) * LOAD;
      limits.left = (partner, good, way) => loadsWith(t, partner, good, way, year) * LOAD;
    }
    if (i) purse += loans[i - 1];
    const repeat = month === ORDERS.asksIn ? renewedOrder(t, t.month() + i, ordered) : undefined;
    for (const orders of visits) {
      const { comes } = PARTNER_DEFS[orders.partner];
      const passed = isPassed(comes);
      payUntil((t.month() + i) * MONTH + comes);
      if (i === count ? passed : i || !passed) visit(orders, i);
      // The grain seller comes before March's order is written. His next visit is in April.
      if (repeat?.partner === orders.partner) {
        order = repeat;
        ordered = repeat.units;
      }
    }

    payUntil((t.month() + i) * MONTH + MARKET_DAY.tick);
    const localGrain = markets(t, month).length * CART_UNITS;
    if (localGrain && (i === count ? isPassed(MARKET_DAY.tick) : i || !isPassed(MARKET_DAY.tick))) {
      const seller = grainSellerOf(t.map);
      const price = grainPrice(
        t,
        t.month() + i,
        marketOf(t) && shelves.units(seller, 'grain', 'buy', t.month() + i),
      );
      const waits = waitsForPrice(t, seller, 'grain', 'buy', price * LOAD, food() / Math.max(1, floors));
      const line = tradeOrder(t, seller, 'grain').loads * LOAD + outside.grain;
      const units = Math.min(localGrain, line - stock.grain, roomToBuy('grain'), Math.floor(purse / price));
      if (!waits && units >= SMALLEST_TRIP) {
        stock.grain += units;
        countBought(bought, 'grain', { month: t.month() + i, units, coins: 0 });
        purse -= units * price;
        outlook.coins -= units * price;
      }
    }
    // What this month earns comes after it has ended.
    payUntil((t.month() + i + 1) * MONTH);
    purse += income * part;
    // The bill of the river is known since September.
    if (i < count && t.month() + i === riverDue) purse -= floodBill(t);
    if (owed || remaining) {
      const worked = Math.min(remaining, Math.round(part * MONTH));
      purse -= shiftPay(owed + worked) * asks;
      remaining -= worked;
      owed = 0;
    }
    const bring = (good: Good, units: number) => {
      // What finds no place in a store is no food.
      const room = GOOD_DEFS[good].family ? Math.max(0, rooms[good] - stock[good]) : Number.POSITIVE_INFINITY;
      stock[good] += Math.min(units, room);
    };
    // The first month of a gift is what is left of it already.
    for (const { good, months } of land) bring(good, months[i] * (i ? part : 1));
    for (const farm of farms)
      bring(FARM.good, harvestAhead(t, farm, month, i < YEAR && start.month + i <= YEAR) * part);
    const harvest = shops.length && inFields(t, month);
    for (const shop of shops) {
      const { good, perMonth: usual, inputs, stopsWhenEnough, inHarvest = 1, months } = shop;
      const { begins = 0, ends = Number.POSITIVE_INFINITY } = shop;
      if (i < begins || i >= ends || (months && !months.includes(month))) continue;
      const perMonth = usual * (harvest ? inHarvest : 1);
      const most = stopsWhenEnough ? Math.max(0, appetite.bread * BREAD_KEPT.months - stock[good]) : perMonth;
      let units = Math.min(perMonth * part, most);
      for (const [from, each] of inputs) units = Math.min(units, Math.max(0, stock[from]) / each);
      for (const [from, each] of inputs) stock[from] -= units * each;
      stock[good] += units;
    }
    for (const [good, units] of used) stock[good] = Math.max(0, stock[good] - units * part);
    const greens = stock.vegetables;
    const { missing, isPlain } = eat(stock, appetite, part);
    oldGreens = Math.max(0, oldGreens - (greens - stock.vegetables));
    outlook.missing.push(missing);
    outlook.isPlain.push(isPlain);
    if (!isDryStore)
      for (const [good, lost] of Object.entries(spoilsOf(t, month)) as [Good, number][]) {
        if (!t.rules.goods.includes(good)) continue;
        if (good !== 'fish' || !stock.salt) {
          stock[good] = Math.max(0, stock[good]) * (1 - lost * part);
          continue;
        }
        // Salt keeps fish and is gone then, by the handful as in the stores: see salted() in goods.ts.
        const bad = Math.max(0, stock.fish) * lost * part;
        const salt = Math.min(Math.floor(stock.salt), Math.ceil(bad / SALTED));
        stock.salt -= salt;
        stock.fish -= Math.max(0, bad - salt * SALTED);
      }
    outlook.food.push(food());
    outlook.purse.push(purse + t.creditLimit);
    part = 1;
  }
  return outlook;
}

/** A part of a month at the table, with the rules of the homes: see meals.ts. Gives the units that were missing. */
function eat(stock: Stocks, { bread, other, any }: Appetite, part: number) {
  const take = (goods: Good[], wanted: number) => {
    let left = wanted;
    for (const good of [...goods].sort((a, b) => stock[b] - stock[a])) {
      const units = Math.min(left, Math.max(0, stock[good]));
      stock[good] -= units;
      left -= units;
    }
    return left;
  };
  const pot = potOf({ bread, other, any }, (good) => stock[good]);
  const noOther = take(OTHER_FOOD, other * part);
  const noBread = take(['bread'], bread * part);
  const noPot = pot.reduce(
    (sum, [good, share]) => sum + take([good], share * any * part),
    pot.length ? 0 : any * part,
  );
  // Less than a tenth of a meal is only rounding.
  return { missing: take(FOODS, noOther + noBread + noPot), isPlain: noOther > (other * part) / 10 };
}

/** Months until somebody goes hungry, at most "count". The food of the last month lies on carts and in shops of other
 * streets, so the first homes miss a meal when the town still has some. */
export function monthsAhead(t: Town, floors: number, count: number): number {
  const key = [t.state.tick, t.revision, floors, count].join();
  const last = known.get(t);
  if (last?.key === key) return last.months;
  const { food, missing } = forecast(t, floors, count, takenOrder(t), usualIncome(t), true);
  const eaters = floors + mealsOfHouses(t);
  const i = food.findIndex((units, month) => missing[month] > 0.5 || units < eaters);
  const months = i < 0 ? count : Math.min(i, count);
  known.set(t, { key, months });
  return months;
}
/** Months until the chest is empty, if the town goes on like this. Undefined if that is more than a year away. */
export function coinsLast(t: Town): number | undefined {
  if (t.state.money < 0) return 0;
  const months = yearAhead(t).purse.findIndex((coins) => coins < 0);
  return months < 0 ? undefined : months;
}
/** Many homes ask the same in one tick. An answer never lives longer than that, so that a saved town goes on the same. */
const known = new WeakMap<Town, { key: string; months: number }>();
