// Goods: how many there are, who makes them, and how long the food lasts. Where they lie is in stores.ts and places.ts.
// Every unit that comes into the town is counted as made and every unit that leaves it as used. So the goods in
// buildings and on the way are always "made" minus "used". A test holds us to that.

import { BUILDINGS } from '../data/buildings';
import { EPISODES } from '../data/episodes';
import { POWER } from '../data/gods';
import {
  BUSY_KILNS,
  FARM,
  FIRED,
  FIRING,
  FIRING_NEEDS,
  FIRST_FIRING,
  FISH_SPOILS,
  GOOD_DEFS,
  HOT_MONTHS,
  LOAD,
  SPOILS,
} from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { MADE } from '../data/making';
import { BRINE, SALTED } from '../data/shore';
import { TROUBLE, WAITING } from '../data/text';
import { GREAT_WORDS } from '../data/text/greatWorks';
import { PATRON_WORDS } from '../data/text/patron';
import { WAR_WORDS } from '../data/text/war';
import { MONTH, SCHEDULE } from '../data/year';
import { heatBaths, isCold } from './baths';
import { brewWait, stepBrew } from './brewer';
import { brickWait, stepBricks } from './bricks';
import { today } from './calendar';
import { stepCarts } from './carts';
import { stepMint } from './coin';
import { turnBought } from './counts';
import { countEffort, DAILY_WORK, isCutOff, unitIsMade, unitsNow } from './effort';
import { mealsOfHouses } from './elite';
import { isBusySeason } from './farms';
import { ageVegetables } from './fresh';
import { gift, godShare, mostGift } from './gods';
import { goldWait, stepGold } from './gold';
import { campJobs, greatWait } from './greatWorks';
import { doorsOf, isJoined } from './ground';
import { hasBreadEnough, plateFloors } from './hawkers';
import { countFloors } from './homes';
import { ironWait, stepIronworks } from './ironworks';
import { landWaiting } from './land';
import { flourOf, stepLoaf } from './loaf';
import { sellsFood } from './market';
import { marketDay } from './marketDay';
import { FOODS } from './meals';
import { patronOf } from './patronHouse';
import { placesFor, storeWithRoom } from './places';
import { cutStone } from './quarry';
import { countsFish } from './shore';
import { mintLacks, stepRun } from './silver';
import { slipWait } from './slip';
import { trouble } from './staff';
import { availableAt, has, refuserOf, spaceIn } from './stores';
import { newFlow, type Town } from './town';
import { winterKiln, workShift } from './trust';
import type { Bld, Good, Kind, Walker } from './types';
import { savedByClay } from './visits';
import { isShop, shopWait } from './war/armoury';
import { isResting } from './war/book';
import { knowsWare } from './wares';
import { buildersOf, growsAtWork, lackingGoods, runningStage, templeStage, templeStageCalled } from './works';

// ---------- counting ----------
export function add(b: Bld, good: Good, units: number) {
  b.stock[good] = has(b, good) + units;
}
const count = (t: Town, good: Good, what: 'made' | 'used', units: number) => {
  t.state.flows[good] ??= newFlow();
  const list = t.state.flows[good][what];
  list[list.length - 1] += units;
};
/** Goods that come into the town: made here, or bought. */
export const countMade = (t: Town, good: Good, units: number) => count(t, good, 'made', units);
/** Goods that are gone: eaten, burned, built in, sold or spoiled. */
export const countUsed = (t: Town, good: Good, units: number) => count(t, good, 'used', units);

export const stockOf = (t: Town, good: Good) => t.state.blds.reduce((sum, b) => sum + has(b, good), 0);

/** Units of ours that this walker carries. What a merchant still wants to sell is not ours yet. */
function carriedBy(w: Walker, good: Good) {
  if (w.trip) return w.trip.load[good] ?? 0;
  const isHis = w.job === 'merchant' && !!GOOD_DEFS[good].family;
  return w.carry === good && !isHis ? (w.units ?? 0) : 0;
}
/** Goods on carts and backs. */
export const onTheWay = (t: Town, good: Good) =>
  t.state.walkers.reduce((sum, w) => sum + carriedBy(w, good), 0);

const FOOD_PLACES: Kind[] = ['granary', 'family', 'food', 'marketHall'];
/** Units of this food in stores, shops and carts. */
export const unitsOfFood = (t: Town, good: Good) =>
  t.listOf('food places', FOOD_PLACES).reduce((sum, b) => sum + has(b, good), onTheWay(t, good));
/** All of it. The homes ask this often, so it looks at each walker only once. */
export function foodUnits(t: Town): number {
  let units = 0;
  for (const w of t.state.walkers)
    if (w.trip || (w.carry && GOOD_DEFS[w.carry].family))
      for (const good of FOODS) units += carriedBy(w, good);
  for (const b of t.listOf('food places', FOOD_PLACES)) for (const good of FOODS) units += has(b, good);
  return units;
}
/** Months until that food is eaten. 99 if nobody eats, or if goods never run out. */
export function foodMonths(t: Town): number {
  const floors = countFloors(t) + mealsOfHouses(t);
  return t.isTest || !floors ? 99 : Math.min(99, foodUnits(t) / floors);
}

/** Units in the last 12 months. */
export function flow(t: Town, good: Good) {
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const flow = t.state.flows[good];
  // A load that was set aside can come back a year later. Then more came back in these months than was used.
  return flow ? { made: sum(flow.made), used: Math.max(0, sum(flow.used)) } : { made: 0, used: 0 };
}

// ---------- making ----------
export const isKiln = (b: Bld) => b.kind === 'kiln' || b.kind === 'family';

const WORKPLACES = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => kind !== 'plot');
const cartDue = (tick: number, b: Bld) => (tick + b.id * 7) % SCHEDULE.cartEvery === 0;
const schedules = new WeakMap<Bld[], Bld[][]>();
// Most places only send a cart. Keep the original order between carts and workshops. A rebuild
// or a fire replaces the workplace list. Staffing, pauses and construction are read on the day.
function workplaces(t: Town) {
  const all = t.listOf('workplaces', WORKPLACES);
  let days = schedules.get(all);
  if (!days) {
    days = [];
    schedules.set(all, days);
  }
  const day = t.state.tick % SCHEDULE.cartEvery;
  days[day] ??= all.filter((b) => DAILY_WORK.has(b.kind) || cartDue(day, b));
  return days[day];
}

export function stepGoods(t: Town, tickOfMonth: number) {
  if (t.isTest) return;
  if (!tickOfMonth && t.rules.water) ageVegetables(t);
  if (tickOfMonth === SCHEDULE.taxes) {
    beginMonth(t);
    spoilFood(t);
  }
  if (tickOfMonth % SCHEDULE.fieldEvery === SCHEDULE.fieldAt) stepLoaf(t);
  if (t.rules.bigTown) marketDay(t, tickOfMonth);
  const tick = tickOfMonth || MONTH;
  countEffort(t);
  const extra = winterKiln(t, true);
  for (const b of workplaces(t)) {
    if (b.site) continue;
    if (b.kind === 'goldWasher') {
      if (b.helpers && !b.paused) stepGold(t, b);
      continue;
    }
    if (b.staffed && !isCutOff(t, b)) {
      if (b.kind === 'baths' || b.kind === 'largeBaths') heatBaths(t, b);
      else if (b.kind === 'quarry') cutStone(t, b);
      else if (b.kind === 'mint') {
        stepMint(t, b);
        stepRun(t, b);
      } else if (isKiln(b)) stepKiln(t, b, b === extra);
      else if (b.kind === 'brewhouse') stepBrew(t, b);
      else if (b.kind === 'brickyard') stepBricks(t, b);
      else if (b.kind === 'ironworks') stepIronworks(t, b, tick);
      else makeGoods(t, b, tick);
    }
    if (cartDue(t.state.tick, b)) stepCarts(t, b);
  }
}

function beginMonth(t: Town) {
  turnBought(t);
  for (const flow of Object.values(t.state.flows))
    for (const list of Object.values(flow)) {
      list.shift();
      list.push(0);
    }
}

/** Units that go bad in this place at the start of a month. */
export const spoilsAt = (t: Town, b: Bld, good: Good) =>
  Math.floor(availableAt(t, b, good) * (spoilsOf(t, lastMonth(t))[good] ?? 0));
const WITH_FISH = { ...SPOILS, fish: FISH_SPOILS };
const lastMonth = (t: Town) => ((today(t).month + 10) % 12) + 1;
/** The part of each food that lay here in this month, 1 to 12, and is bad at the end of it. */
export const spoilsOf = (t: Town, month: number) =>
  countsFish(t) && HOT_MONTHS.includes(month) ? WITH_FISH : SPOILS;
/** Fish that salt keeps this month, of so many that would spoil. It takes the salt that no yard has asked for. */
function salted(t: Town, good: Good, lost: number) {
  let kept = 0;
  if (good !== 'fish' || !knowsWare(t, 'salt')) return kept;
  for (const b of placesFor(t, 'salt')) {
    const units = Math.min(Math.floor(availableAt(t, b, 'salt')), Math.ceil((lost - kept) / SALTED));
    if (units <= 0) continue;
    add(b, 'salt', -units);
    countUsed(t, 'salt', units);
    kept = Math.min(lost, kept + units * SALTED);
  }
  return kept;
}

/** Mice and damp. Under the roof of Ceres nothing spoils, and neither does what a cart comes for. */
function spoilFood(t: Town) {
  if (templeStage(t) >= templeStageCalled('roof')) return;
  for (const good of FOODS) {
    if (!spoilsOf(t, lastMonth(t))[good]) continue;
    for (const b of placesFor(t, good)) {
      const all = spoilsAt(t, b, good);
      const wet = all - savedByClay(t, b, all);
      const lost = wet - (wet ? salted(t, good, wet) : 0);
      if (!lost) continue;
      add(b, good, -lost);
      countUsed(t, good, lost);
    }
  }
}

function makeGoods(t: Town, b: Bld, tick: number) {
  const made = MADE[b.kind];
  // In free play a woodman brings the wood: see trees.ts.
  if (!made || (b.kind === 'forester' && t.rules.treesFall)) return;
  const { good, perMonth } = made;
  const from = b.kind === 'bakery' ? flourOf(t, b) : made.from;
  const units = unitsNow(t, b, tick, perMonth);
  // Without a new handful of salt the vats stay shut, and no fish is wasted.
  if (made.also && !b.brine && !has(b, made.also)) return;
  if (!units || spaceIn(t, b, good) < units + mostGift(t, good, units) || (from && has(b, from) < units))
    return;
  // Also when the bakery rests: the question is slow, so it is asked once for each unit.
  unitIsMade(t, b);
  if (made.stopsWhenEnough && hasBreadEnough(t)) return;
  if (from) {
    add(b, from, -units);
    countUsed(t, from, units);
  }
  if (made.also) {
    if (!b.brine) {
      add(b, made.also, -1);
      countUsed(t, made.also, 1);
      b.brine = BRINE;
    }
    b.brine -= units;
  }
  const all = units + gift(t, good, units);
  add(b, good, all);
  countMade(t, good, all);
}

/** The most that one firing gives now. The kiln waits until all of it finds room. */
export const firedUnits = (t: Town) =>
  FIRING.pottery + (godShare(t, 'vulcan') ? Math.ceil((FIRING.pottery * POWER.vulcan) / 100) : 0);
const FUEL = Object.entries(FIRING_NEEDS) as [Good, number][];
const canFire = (t: Town, b: Bld) =>
  FUEL.every(([good, units]) => has(b, good) >= units) && spaceIn(t, b, FIRED) >= firedUnits(t);

/** A firing without hands waits. It is not lost. */
function stepKiln(t: Town, b: Bld, extra: boolean) {
  if (b.fire) {
    b.fire.ticksLeft -= isBusySeason(t) ? BUSY_KILNS : 1;
    if (extra && b.fire.ticksLeft > 0) b.fire.ticksLeft -= workShift(t);
    if (b.fire.ticksLeft <= 0) openKiln(t, b);
    return;
  }
  if (!canFire(t, b)) return;
  for (const [good, units] of FUEL) {
    add(b, good, -units);
    countUsed(t, good, units);
  }
  b.fire = { ticksLeft: FIRING.months * MONTH };
}

function openKiln(t: Town, b: Bld) {
  delete b.fire;
  const { story } = t.state;
  // A later episode goes on in a town that has fired for years.
  const isFirst = !!story && EPISODES[story.episode].cracks && !story.cracked;
  const fired = Math.round(FIRING.pottery * (isFirst ? FIRST_FIRING : 1));
  const units = fired + gift(t, FIRED, fired, spaceIn(t, b, FIRED) - fired);
  add(b, FIRED, units);
  countMade(t, FIRED, units);
  if (!story || !isFirst) return;
  story.cracked = true;
  t.news.push({ what: 'crack', id: b.id });
}

// ---------- why something waits ----------
/** Why these goods find no place, and why these do not come. */
export function noRoom(t: Town, good: Good) {
  const refuser = refuserOf(t, good);
  return refuser ? WAITING.refuses(refuser.kind, good) : WAITING.full(good);
}
export function noGoods(t: Town, good: Good) {
  const refuser = refuserOf(t, good);
  return refuser && !has(refuser, good) ? WAITING.refuses(refuser.kind, good) : WAITING.goods(good);
}

/** What stands in the way of the work. trouble: see trouble() in staff.ts. gate: no street leads to the
 * gate. goods: something does not come. land: the wood, the meadow or the water gives nothing. room: what is made finds
 * no place. enough: the town needs no more of it. rest: it is not the time of the year. */
export type Why = 'works' | 'trouble' | 'gate' | 'goods' | 'land' | 'room' | 'enough' | 'rest';
export interface Wait {
  why: Why;
  /** In words. Empty if it works. */
  text: string;
}
const WORKS: Wait = { why: 'works', text: '' };
const wait = (why: Why, text: string): Wait => (text ? { why, text } : WORKS);

/** The first reason why this building does nothing now, in words. Empty if it works. */
export const waiting = (t: Town, b: Bld): string => waitOf(t, b).text;
export function waitOf(t: Town, b: Bld): Wait {
  // Nobody walks to an oyster bed over a street: see shore.ts.
  if (b.kind === 'plot' || b.kind === 'oysterbed' || b.site) return WORKS;
  if (isGreat(b.kind)) return greatWait(t, b) ?? WORKS;
  const problem = trouble(t, b);
  if (problem || t.isTest) return wait('trouble', problem);
  if (isResting(t, b)) return wait('rest', WAR_WORDS.rests);
  // A street beside it is not enough: "waits for wood" would send the player the wrong way.
  if (!isJoined(t, [t.map.gate], doorsOf(t, b))) return wait('gate', TROUBLE.gate);
  if (runningStage(b)) {
    const lacking = lackingGoods(b);
    if (lacking.length) return wait('goods', WAITING.stage(lacking));
    return growsAtWork(b) && !b.work!.crew ? wait('trouble', TROUBLE.workers(buildersOf(b))) : WORKS;
  }
  if (isKiln(b)) {
    if (b.fire) return WORKS;
    if (spaceIn(t, b, FIRED) < firedUnits(t)) return wait('room', noRoom(t, FIRED));
    const lacking = FUEL.find(([good, units]) => has(b, good) < units);
    return lacking ? wait('goods', noGoods(t, lacking[0])) : WORKS;
  }
  // A rich house says itself what it asks for: see eliteCause.ts.
  if (b.kind === 'elite') return WORKS;
  if (b.kind === 'patron') {
    if ((patronOf(t)?.suppliedUntil ?? 0) > t.month()) return WORKS;
    const wine = has(b, 'wine') < LOAD;
    const oil = has(b, 'oil') < LOAD;
    if (wine && oil) return wait('goods', PATRON_WORDS.waiting);
    if (wine || oil) return wait('goods', wine ? PATRON_WORDS.wine : PATRON_WORDS.oil);
    return WORKS;
  }
  if (b.kind === 'mint') {
    const [lacking] = mintLacks(t, b);
    return lacking ? wait('goods', noGoods(t, lacking[0])) : WORKS;
  }
  if (b.kind === 'brewhouse') return brewWait(t, b) ?? WORKS;
  if (b.kind === 'brickyard') return brickWait(t, b) ?? WORKS;
  if (b.kind === 'camp') return campJobs(t, b) ? WORKS : wait('rest', GREAT_WORDS.idle);
  if (b.kind === 'goldWasher') return goldWait(t, b) ?? WORKS;
  if (isShop(b)) return shopWait(t, b) ?? WORKS;
  if (b.kind === 'slip') return slipWait(t, b) ?? WORKS;
  if (b.kind === 'ironworks') return ironWait(t, b) ?? WORKS;
  const land = landWaiting(t, b);
  if (land) return land;
  const made = MADE[b.kind];
  if (made) {
    if (!spaceIn(t, b, made.good)) return wait('room', noRoom(t, made.good));
    if (made.stopsWhenEnough && hasBreadEnough(t)) return wait('enough', WAITING.bread);
    const lacks = [made.from, b.brine ? undefined : made.also].find((one) => one && !has(b, one));
    return lacks ? wait('goods', noGoods(t, lacks)) : WORKS;
  }
  if (isCold(t, b)) return wait('goods', noGoods(t, 'wood'));
  if (sellsFood(b))
    return FOODS.some((good) => has(b, good))
      ? WORKS
      : wait('goods', t.rules.meals ? WAITING.anyFood : WAITING.food);
  if (b.kind === 'goods') {
    if (has(b, FIRED)) return WORKS;
    return t.rules.meals && !plateFloors(t, b)
      ? wait('enough', WAITING.noHome)
      : wait('goods', noGoods(t, FIRED));
  }
  if (b.kind === 'farm') {
    if (has(b, FARM.good) && !storeWithRoom(t, doorsOf(t, b), FARM.good, 1))
      return wait('room', noRoom(t, FARM.good));
    const { month } = today(t);
    return month < FARM.grows[0] || month > FARM.cutIn[1] ? wait('rest', WAITING.field) : WORKS;
  }
  return WORKS;
}
