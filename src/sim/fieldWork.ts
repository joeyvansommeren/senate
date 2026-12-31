// The year on the fields of a farmhouse: they grow tile by tile, and its men cut them tile by tile. Ten people belong to the
// house. When a harvest is too much for them, the town helps.
import { BUILDINGS } from '../data/buildings';
import { CROPS, FIELD_CROPS, FIELD_STEPS, FIELDS } from '../data/fields';
import { SACK } from '../data/goods';
import { FIELD_WORDS } from '../data/text/fields';
import { MONTH, SCHEDULE } from '../data/year';
import { gardenJobs, workingGardeners } from './beautyCare';
import { today } from './calendar';
import { crossingsOf } from './crossingLine';
import { growthIn, isThirsty, monthsSinceDry, stepDrought } from './drought';
import { shareWorked } from './effort';
import { handsBring, handsBringUsually, sendHand } from './farms';
import { hasNeighbours } from './ferryRoads';
import { fieldAt, fieldsOf, hasFields, isWatered, isWet, unitsOf, walkToField } from './fieldLand';
import { mudOn } from './flood';
import { moveOld } from './fresh';
import { add, countMade, isKiln, noRoom, type Wait } from './goods';
import { doorsOf } from './ground';
import { waterNow } from './irrigation';
import { send, setOff } from './people';
import { storeWithRoom } from './places';
import { monthsFrom } from './seasons';
import { countWorkers, jobsOf, planStaff, type StaffPlan } from './staff';
import { has, roomFor } from './stores';
import type { Town } from './town';
import type { Bld, Field, FieldCrop, Good, Kind, Walker } from './types';
import { wayAlong } from './ways';

const PART_OF_MONTH = SCHEDULE.fieldEvery / (2 * SCHEDULE.halfMonth);
const OWN = BUILDINGS.farmhouse.jobs;
const RIPE = 1000;
const WINTER = 12;
/** Own people that a house with work wants in this month. */
const handsIn = (month: number) => (FIELDS.winter.months.includes(month) ? FIELDS.winter.hands : OWN);

/** Is there work with this crop in this month? */
export const works = (crop: FieldCrop, month: number) =>
  CROPS[crop].grows.includes(month) || CROPS[crop].reaps.includes(month);
const cropsOf = (t: Town, id: number) => {
  const tiles: Partial<Record<FieldCrop, number[]>> = {};
  for (const tile of fieldsOf(t, id)) {
    const { crop } = fieldAt(t, tile)!;
    const own = tiles[crop];
    if (own) own.push(tile);
    else tiles[crop] = [tile];
  }
  return tiles;
};
/** Does one of its crops need somebody in this month? */
export const isFarmBusy = (t: Town, b: Bld, month = today(t).month) =>
  hasWorkOn(t, b, month, waterNow(t).wet);
const hasWorkOn = (t: Town, b: Bld, month: number, wet: ReadonlySet<number>) =>
  fieldsOf(t, b.id).some((tile) => {
    const { crop } = fieldAt(t, tile)!;
    return works(crop, month) && !(CROPS[crop].isPicked && !wet.has(tile));
  });
/** Only then a house wants people, and pays them. A pump without its people is no reason to stay away: then the pump stops
 * for the house and the house for the pump, by turns. */
export function farmHands(t: Town, b: Bld, month = today(t).month) {
  return hasWorkOn(t, b, month, waterNow(t).offered) ? handsIn(month) : 0;
}
/** All that it does now lies beside pumps. So it comes after them when there are too few people. */
export const livesFromPumps = (t: Town, b: Bld) => !hasWorkOn(t, b, today(t).month, waterNow(t).steady);

// ---------- the year of a house ----------
export interface FarmMonth {
  /** 1 = January. */
  month: number;
  state: 'work' | 'helpers' | 'idle';
  /** Crops that need somebody. */
  crops: FieldCrop[];
  /** Those that are cut. */
  reaps: FieldCrop[];
  /** Own people, and those that come from the town. */
  hands: number;
  helpers: number;
  /** Tiles that stand when their last month is over. */
  lost: number;
}
export type CropCounts = Partial<Record<FieldCrop, number>>;

/** How a year goes when so many people of the town come in a month: "come" gets the month and what the house asks for.
 * "worth" is what one of them does, against one of its own people. */
function playYear(counts: CropCounts, come: (month: number, wanted: number) => number, worth = 1) {
  const own = FIELD_CROPS.filter((crop) => counts[crop]);
  /** Months of work that still stand. */
  const left = new Map(own.map((crop) => [crop, counts[crop]! * CROPS[crop].reap]));
  const months = Array.from({ length: 12 }, (_, i): FarmMonth => {
    const month = i + 1;
    const crops = own.filter((crop) => works(crop, month));
    const reaps = own
      .filter((crop) => CROPS[crop].reaps.includes(month) && left.get(crop)! > 0)
      .sort((a, b) => CROPS[a].reaps.at(-1)! - CROPS[b].reaps.at(-1)!);
    const hands = crops.length ? handsIn(month) : 0;
    const monthsLeft = (crop: FieldCrop) =>
      CROPS[crop].isPicked ? 1 : CROPS[crop].reaps.at(-1)! - month + 1;
    const need = reaps.reduce((sum, crop) => sum + left.get(crop)! / monthsLeft(crop), 0);
    const helpers = come(month, helpFor(need));
    let work = hands + helpers * worth;
    let lost = 0;
    for (const crop of reaps) {
      if (CROPS[crop].isPicked) {
        work -= left.get(crop)!;
        continue;
      }
      const done = Math.min(Math.max(0, work), left.get(crop)!);
      work -= done;
      left.set(crop, left.get(crop)! - done);
      if (monthsLeft(crop) === 1) lost += Math.round(left.get(crop)! / CROPS[crop].reap);
    }
    const state = helpers ? 'helpers' : hands ? 'work' : 'idle';
    return { month, state, crops, reaps, hands, helpers, lost };
  });
  /** The part of its tiles that is cut in time. */
  const cutOf = (crop: FieldCrop) =>
    CROPS[crop].isPicked ? 1 : 1 - left.get(crop)! / (counts[crop]! * CROPS[crop].reap);
  return { months, cutOf };
}
/** A usual year with so many tiles of each crop, and all the helpers that it asks for. What must be cut first is cut first. */
export const yearOf = (counts: CropCounts, isHelped = true): FarmMonth[] =>
  playYear(counts, (_, wanted) => (isHelped ? wanted : 0)).months;
/** People of the town for so many months of work in one month. */
const helpFor = (need: number) => Math.max(0, Math.min(FIELDS.helpers, Math.ceil(need - OWN - 1e-6)));

/** Tiles of each crop on which something can grow. Beds that no water reaches want nobody. */
export function countsOf(t: Town, id: number): CropCounts {
  const counts: CropCounts = {};
  for (const [crop, tiles] of Object.entries(cropsOf(t, id)) as [FieldCrop, number[]][]) {
    const alive = CROPS[crop].isPicked ? tiles.filter((tile) => isWatered(t, tile)) : tiles;
    if (alive.length) counts[crop] = alive.length;
  }
  return counts;
}
const isHelped = (t: Town) => t.state.policy.harvest === 'help';
export const farmYear = (t: Town, id: number) => yearOf(countsOf(t, id), isHelped(t));
/** The year of this house if all its free hands took this crop. */
export function yearWith(t: Town, id: number, crop: FieldCrop) {
  const counts = countsOf(t, id);
  const room = FIELDS.most - fieldsOf(t, id).length;
  return yearOf({ ...counts, [crop]: (counts[crop] ?? 0) + room }, isHelped(t));
}

/** Each look ahead asks this for each month. It changes only with the fields, the water and the wish of the player. */
const years = new WeakMap<Town, { key: string; all: FarmMonth[][] }>();
function allYears(t: Town): FarmMonth[][] {
  const key = [t.revision, waterNow(t).turning, t.state.policy.harvest].join('|');
  const last = years.get(t);
  if (last?.key === key) return last.all;
  const all = t.listOf('farmhouses', ['farmhouse']).map(({ id }) => farmYear(t, id));
  years.set(t, { key, all });
  return all;
}
/** People of the town that all farmhouses together want, from January. */
export const helpersByMonth = (t: Town) => {
  const all = allYears(t);
  return Array.from({ length: 12 }, (_, i) => all.reduce((sum, year) => sum + year[i].helpers, 0));
};
/** Is anything cut in this month that can ask for the town? */
export const cutsIn = (t: Town, month: number) =>
  allYears(t).some((year) => year[month - 1].reaps.some((crop) => !CROPS[crop].isPicked));

/** Beans fill the winter, but no bakery takes them. A town with one farmhouse is short of grain, and where fish or pork is on
 * the table beans only push it off the shelf. */
export const beansPay = (t: Town) =>
  t.listOf('farmhouses', ['farmhouse']).filter((b) => !b.site).length > 1 &&
  !t.listOf('fish and pork', ['landing', 'pigs']).length;
/** Whoever sows this now pays people for a season that gives no harvest any more. Out of season it only waits. */
export function isTooLate(t: Town, crop: FieldCrop) {
  const { month, part } = today(t);
  const { grows, care } = CROPS[crop];
  if (!works(crop, month)) return false;
  const at = grows.indexOf(month);
  return at < 0 || (grows.length - at - part) / care < FIELDS.enough;
}
/** The first harvest is in, and the people of that house sit on the wall. Until when, and what fills most of that time? */
export function idleAfterHarvest(t: Town): IdleFarm | undefined {
  const { month } = today(t);
  for (const { id } of t.listOf('farmhouses', ['farmhouse'])) {
    if (!fieldsOf(t, id).some((tile) => fieldAt(t, tile)!.cut)) continue;
    const counts = countsOf(t, id);
    // The calendar alone tells when there is work. No need to simulate the harvest or its helpers.
    const crops = FIELD_CROPS.filter((crop) => counts[crop]);
    const idle = (at: number) => !crops.some((crop) => works(crop, at));
    if (!idle(month)) continue;
    const isIdle = Array.from({ length: 12 }, (_, i) => idle(i + 1));
    const wait = Array.from({ length: 12 }, (_, i) => i).find((i) => !isIdle[(month - 1 + i) % 12])!;
    const [best] = FIELD_CROPS.filter(
      (crop) =>
        // Barley has its own lesson: a dry spring.
        !counts[crop] &&
        !CROPS[crop].isPicked &&
        crop !== 'barley' &&
        !isTooLate(t, crop) &&
        (crop !== 'beans' || beansPay(t)),
    )
      .map((crop) => ({ crop, months: isIdle.filter((idle, i) => idle && works(crop, i + 1)).length }))
      .sort((a, b) => b.months - a.months);
    if (best?.months) return { farm: id, until: ((month - 1 + wait) % 12) + 1, ...best };
  }
  return undefined;
}
export interface IdleFarm {
  farm: number;
  /** The month in which there is work again. */
  until: number;
  /** Of the crops that are good for this town the one that fills most of the empty months, and how many of them. */
  crop: FieldCrop;
  months: number;
}

// ---------- the harvest ----------
/** Ripe, and in the months in which it is cut. */
const canCut = (field: Field, month: number) => {
  const { reaps, isPicked } = CROPS[field.crop];
  return !field.cut && reaps.includes(month) && (isPicked ? field.grown >= RIPE : field.grown > 0);
};
/** The tiles that are cut next, those first whose last month comes first. */
function toCut(t: Town, id: number, month: number) {
  return fieldsOf(t, id)
    .filter((tile) => canCut(fieldAt(t, tile)!, month))
    .sort((a, b) => lastMonth(t, a) - lastMonth(t, b));
}
const lastMonth = (t: Town, tile: number) => CROPS[fieldAt(t, tile)!.crop].reaps.at(-1)!;

/** So many people of the town this house could use now. */
export function helpersWanted(t: Town, b: Bld): number {
  if (b.kind !== 'farmhouse' || !isHelped(t)) return 0;
  const { month, part } = today(t);
  const need = toCut(t, b.id, month).reduce((sum, tile) => {
    const { reap, isPicked } = CROPS[fieldAt(t, tile)!.crop];
    // In the last days nobody calls the whole town for three tiles.
    return isPicked ? sum : sum + reap / Math.max(0.25, lastMonth(t, tile) + 1 - month - part);
  }, 0);
  return helpFor(need);
}
/** Its grain is ripe, and there is more of it than its own people can cut. */
export const isCutting = (t: Town, b: Bld) =>
  toCut(t, b.id, today(t).month).filter((tile) => !CROPS[fieldAt(t, tile)!.crop].isPicked).length > OWN;

/** Called some times a month. */
export function stepFields(t: Town, tickOfMonth: number) {
  if (!hasFields(t) || tickOfMonth % SCHEDULE.fieldEvery !== SCHEDULE.fieldAt) return;
  const { month } = today(t);
  const isFirst = tickOfMonth === SCHEDULE.fieldAt;
  let plan: StaffPlan | undefined;
  if (isFirst) {
    stepDrought(t);
    countWaiting(t);
    for (const field of Object.values(t.state.freePlay!.fields!)) turnSeason(field, month);
  }
  for (const b of t.listOf('farmhouses', ['farmhouse'])) {
    if (b.site) continue;
    const share = shareWorked(t, b, SCHEDULE.fieldEvery);
    const tiles = fieldsOf(t, b.id);
    if (share) {
      for (const tile of tiles) grow(t, tile, month, share * PART_OF_MONTH);
      cut(t, b, month, share);
      sendFarmers(t, b, month, Math.floor(tickOfMonth / SCHEDULE.fieldEvery));
    }
    sendGoods(t, b);
    if (!b.helpers || tickOfMonth % SCHEDULE.handEvery !== SCHEDULE.fieldAt) continue;
    plan ??= planStaff(t);
    sendHand(t, b, plan);
  }
}
/** A garden without its gardener for a second month goes before the helpers of a harvest: see planHarvest(). */
function countWaiting(t: Town) {
  const book = t.state.freePlay!;
  if (workingGardeners(t) < gardenJobs(t)) book.gardensWait = (book.gardensWait ?? 0) + 1;
  else delete book.gardensWait;
}
/** On the first day of a month. What still stands after its last month is lost, and then the ground is sown again. A crop
 * that nobody works stands until the winter, and no house that comes later cuts the field of last year. */
function turnSeason(field: Field, month: number) {
  const { grows, reaps, isPicked } = CROPS[field.crop];
  const isOver = field.farm ? monthsFrom(reaps.at(-1)!, month) === 1 : month === WINTER;
  if (month === grows[0]) {
    Object.assign(field, { grown: 0, made: 0 });
    delete field.cut;
  } else if (field.grown && isOver && !(field.farm && works(field.crop, month)) && !isPicked)
    // What was cut keeps its units, for the forecast. What is lost gives none.
    Object.assign(field, { cut: true, ...(!field.cut && { made: 0 }) });
}
/** A field that Undo brings back lay there without anybody since this tick. The months went on for it, so a ripe one is not
 * kept for a second harvest. */
export function passMonths(t: Town, field: Field, since: number) {
  const turns = (tick: number) => Math.floor((tick - SCHEDULE.fieldAt) / MONTH);
  const { month } = today(t);
  const now = t.month();
  for (let at = turns(since) + 1; at <= turns(t.state.tick); at++)
    turnSeason(field, ((((month - 1 - (now - at)) % 12) + 12) % 12) + 1);
  return field;
}
function grow(t: Town, tile: number, month: number, part: number) {
  const field = fieldAt(t, tile)!;
  const { grows, care, isPicked } = CROPS[field.crop];
  if (field.cut || field.grown >= RIPE || !grows.includes(month) || (isPicked && !isWet(t, tile))) return;
  const more = Math.min(RIPE - field.grown, Math.ceil((RIPE * part) / care));
  field.grown += more;
  const wet = isWet(t, tile);
  field.made += Math.round(
    more * unitsOf(t, field.crop, tile, wet) * growthIn(t, field.crop, tile, month, wet),
  );
}
function cut(t: Town, b: Bld, month: number, share: number) {
  const ripe = toCut(t, b.id, month);
  if (!ripe.length) {
    delete b.reaped;
    return;
  }
  const men = OWN * share + (b.helpers ?? 0) * handsBring(t, b);
  let work = (b.reaped ?? 0) + men * PART_OF_MONTH;
  for (const tile of ripe) {
    const field = fieldAt(t, tile)!;
    const { reap, good, isPicked } = CROPS[field.crop];
    if (work < reap) break;
    work -= reap;
    // Keep the growing crop within the usual bounds of a save. The extra sacks come in at harvest.
    bringIn(t, b, good, Math.round(field.made * mudOn(t, tile)));
    if (isPicked) Object.assign(field, { grown: 0, made: 0 });
    else field.cut = true;
  }
  b.reaped = Math.round(work * 1000) / 1000;
}
/** Thousandths of a unit wait at the house until they are a whole one. */
function bringIn(t: Town, b: Bld, good: Good, made: number) {
  const bits = (b.bits?.[good] ?? 0) + made;
  const units = Math.floor(bits / 1000);
  b.bits = { ...b.bits, [good]: bits - 1000 * units };
  if (!units) return;
  add(b, good, units);
  countMade(t, good, units);
}

// ---------- people on the way ----------
/** Men carry sacks to the granary, as long as there is something: one for each good at a time. */
function sendGoods(t: Town, b: Bld) {
  for (const good of ['grain', 'barley', 'beans', 'vegetables'] as const) {
    const there = has(b, good);
    const trip = there && storeWithRoom(t, doorsOf(t, b), good, 1, undefined, false);
    if (!trip) continue;
    const units = Math.min(there, SACK, t.rules.promises ? roomFor(t, trip.place, good) : SACK);
    if (units <= 0) continue;
    const man = send(t, 'hand', b.id, trip.way, { place: trip.place.id, carry: good, units });
    if (good === 'vegetables') moveOld(b, units, man);
    add(b, good, -units);
  }
}
/** Tiles where somebody works now: in the harvest those that are cut next, else one after the other. */
export function workedTiles(t: Town, id: number, turn = 0): number[] {
  const { month } = today(t);
  const ripe = toCut(t, id, month);
  if (ripe.length) return ripe.slice(0, FIELDS.walkers);
  const growing = fieldsOf(t, id).filter((tile) => CROPS[fieldAt(t, tile)!.crop].grows.includes(month));
  return Array.from({ length: Math.min(FIELDS.walkers, growing.length) }, (_, i) => {
    const step = Math.max(1, Math.floor(growing.length / FIELDS.walkers));
    return growing[(turn + i * step) % growing.length];
  });
}
/** Their walk is only for the eye. The work goes on by the clock, whether a man has arrived or not. */
function sendFarmers(t: Town, b: Bld, month: number, turn: number) {
  const out = t.state.walkers.filter((w) => w.job === 'farmer' && w.bld === b.id);
  if (out.length >= FIELDS.walkers || !isFarmBusy(t, b, month)) return;
  const ways = walkToField(t, b.id);
  const goal = workedTiles(t, b.id, turn + b.id).find((tile) => !out.some((w) => w.place === tile));
  if (goal === undefined || !ways?.has(goal)) return;
  send(t, 'farmer', b.id, wayAlong(ways, goal), { place: goal });
}
/** True if he is home again. */
export function farmerArrives(w: Walker): boolean {
  if (w.left === 1) return true;
  w.left = 1;
  setOff(w, [...w.path].reverse(), FIELDS.stays);
  return false;
}

// ---------- for the panels, the picture and the look ahead ----------
/** Why this house waits. Undefined while it has work. */
export function fieldWait(t: Town, b: Bld): Wait | undefined {
  if (!fieldsOf(t, b.id).length) return { why: 'land', text: FIELD_WORDS.empty };
  for (const good of ['grain', 'barley', 'beans', 'vegetables'] as const)
    if (has(b, good) && !storeWithRoom(t, doorsOf(t, b), good, 1))
      return { why: 'room', text: noRoom(t, good) };
  if (isFarmBusy(t, b)) return undefined;
  const { month } = today(t);
  const isDry = fieldsOf(t, b.id).some((tile) => works(fieldAt(t, tile)!.crop, month));
  return isDry ? { why: 'land', text: FIELD_WORDS.dry } : { why: 'rest', text: FIELD_WORDS.idle };
}

export interface FieldLook {
  crop: FieldCrop;
  /** 0 = just sown, 5 = ripe. */
  step: number;
  isCut: boolean;
  isWet: boolean;
  /** It suffers from a dry spring now. */
  isThirsty: boolean;
  variant: 0 | 1;
}
export function fieldLook(t: Town, tile: number): FieldLook | undefined {
  const field = fieldAt(t, tile);
  if (!field) return undefined;
  const step = Math.min(FIELD_STEPS - 1, Math.floor((field.grown / RIPE) * (FIELD_STEPS - 0.1)));
  const variant = (((tile * 7919) >> 3) & 1) as 0 | 1;
  return {
    crop: field.crop,
    step,
    isCut: !!field.cut,
    isWet: isWet(t, tile),
    isThirsty: !field.cut && isThirsty(t, field.crop, tile),
    variant,
  };
}

/** Times that a tile gives in a year. The first month of a bed only grows. */
export const timesAYear = (crop: FieldCrop) => (CROPS[crop].isPicked ? CROPS[crop].reaps.length - 1 : 1);
export interface CropHarvest {
  crop: FieldCrop;
  good: Good;
  /** Units a year when all of it is cut. */
  full: number;
  /** Units a year that this town really brings in. Rather a little less than too much. */
  brings: number;
  /** In the year of a dry spring: units that the fields bring this time. */
  dry?: number;
  /** Why that is far below "full": too few free people, no street to the homes, a long way to the granary, beds without water, or
   * more than anybody can cut in its months. */
  lacks?: 'hands' | 'street' | 'way' | 'water' | 'time';
}
/** People who could help in the fields in this month: the free ones, and those of the kilns and the foresters. */
function spareIn(t: Town, month: number) {
  if (!isHelped(t)) return 0;
  let spare = countWorkers(t);
  for (const b of t.state.blds) {
    if (b.site || b.paused || isKiln(b) || b.kind === 'forester' || b.kind === 'quarry') continue;
    if (b.kind === 'farmhouse') spare -= countsBusy(t, b, month) ? handsIn(month) : 0;
    else spare -= SEASONAL.includes(b.kind) ? BUILDINGS[b.kind].jobs : jobsOf(t, b);
  }
  return Math.max(0, spare);
}
/** They rest in winter, and work in every month of a harvest. */
const SEASONAL: Kind[] = ['landing', 'pump'];
const countsBusy = (t: Town, b: Bld, month: number) =>
  (Object.keys(countsOf(t, b.id)) as FieldCrop[]).some((crop) => works(crop, month));
/** A helper comes some days late, and leaves some days early. */
const HELPERS_WORTH = 0.9;
/** Below this part of a full harvest the player should hear why. */
const FAR_BELOW = 0.9;

/** What each farmhouse brings in a usual year, with the people that this town has. The first ones get their helpers first, as
 * in planHarvest(). */
export function harvestsOf(t: Town): Map<number, CropHarvest[]> {
  const key = [t.revision, t.month(), countWorkers(t), t.state.policy.harvest, waterNow(t).turning].join('|');
  const last = harvests.get(t);
  if (last?.key === key) return last.all;
  const spare = Array.from({ length: 12 }, (_, i) => spareIn(t, i + 1));
  const isAnybodyFree = spare.some((people) => people > 0);
  const running = new Set(crossingsOf(t).flatMap((c) => (c.staffed ? [c.id] : [])));
  const all = new Map<number, CropHarvest[]>();
  for (const b of t.listOf('farmhouses', ['farmhouse'])) {
    const counts = countsOf(t, b.id);
    const worth = HELPERS_WORTH * handsBringUsually(t, b);
    const canCome = hasNeighbours(t, b, running);
    const real = playYear(
      counts,
      (month, wanted) => {
        const some = canCome ? Math.min(wanted, spare[month - 1]) : 0;
        spare[month - 1] -= some;
        return some;
      },
      worth,
    );
    const helped = playYear(counts, (_, wanted) => wanted, worth);
    const ideal = playYear(counts, (_, wanted) => wanted);
    all.set(
      b.id,
      (Object.entries(cropsOf(t, b.id)) as [FieldCrop, number[]][]).map(([crop, tiles]): CropHarvest => {
        const { good, isPicked } = CROPS[crop];
        const times = timesAYear(crop);
        const full = times * tiles.reduce((sum, tile) => sum + unitsOf(t, crop, tile), 0);
        const alive = isPicked ? tiles.filter((tile) => isWatered(t, tile)) : tiles;
        const part = alive.length ? real.cutOf(crop) : 0;
        const brings = part * times * alive.reduce((sum, tile) => sum + unitsOf(t, crop, tile), 0);
        const lacks =
          brings >= FAR_BELOW * full
            ? undefined
            : alive.length < tiles.length
              ? 'water'
              : ideal.cutOf(crop) < FAR_BELOW
                ? 'time'
                : helped.cutOf(crop) < FAR_BELOW
                  ? 'way'
                  : canCome || !isAnybodyFree
                    ? 'hands'
                    : 'street';
        return { crop, good, full, brings, ...(lacks && { lacks }) };
      }),
    );
  }
  harvests.set(t, { key, all });
  return all;
}
const harvests = new WeakMap<Town, { key: string; all: Map<number, CropHarvest[]> }>();
export function harvestOf(t: Town, id: number): CropHarvest[] {
  const usual = harvestsOf(t).get(id) ?? [];
  // From April until the last ear is cut: what this year really brings.
  if (monthsSinceDry(t) >= AFTER_DRY) return usual;
  const { month } = today(t);
  return usual.map((one) => {
    const { crop, full, brings } = one;
    if (!CROPS[crop].dry || !works(crop, month) || !full) return one;
    const tiles = fieldsOf(t, id).filter((tile) => fieldAt(t, tile)!.crop === crop);
    const season = tiles.reduce((sum, tile) => sum + seasonOn(t, crop, tile), 0);
    return season < 0.97 * full ? { ...one, dry: (season * brings) / full } : one;
  });
}
/** Millet is the last one that suffered, and it is cut until the end of September. */
const AFTER_DRY = 6;
/** Units of grain that were cut since the last field was sown. */
export function grainCut(t: Town) {
  const now = today(t).month;
  return Object.entries(t.state.freePlay?.fields ?? {}).reduce((sum, [tile, field]) => {
    const { good, reaps } = CROPS[field.crop];
    if (!field.cut || good !== 'grain') return sum;
    const harvest = t.month() - monthsFrom(reaps[0], now);
    return sum + Math.round(field.made * mudOn(t, Number(tile), harvest)) / 1000;
  }, 0);
}
/** Units of a usual year from the fields of a house, as they lie now, and as far as this town can bring them in. */
export function yieldOfFarm(t: Town, id: number): Partial<Record<Good, number>> {
  const all: Partial<Record<Good, number>> = {};
  for (const { good, brings } of harvestOf(t, id)) all[good] = (all[good] ?? 0) + brings;
  return all;
}
/** Units that this tile gives in the season that goes on now: what grew already, and what can grow until it is cut, with the
 * weather that is known today. */
function seasonOn(t: Town, crop: FieldCrop, tile: number, wet?: boolean) {
  const { grows, care } = CROPS[crop];
  const { month: now, part } = today(t);
  const { grown, made } = fieldAt(t, tile)!;
  let left = 1 - grown / RIPE;
  let more = 0;
  // The months of the season that are still ahead, this one first.
  for (const month of grows.includes(now) ? grows.slice(grows.indexOf(now)) : []) {
    const some = Math.min(left, (month === now ? 1 - part : 1) / care);
    more += some * growthIn(t, crop, tile, month, wet);
    left -= some;
  }
  return made / 1000 + more * unitsOf(t, crop, tile);
}
/** Units that water would still save here, if it came today in a dry spring. */
export const saves = (t: Town, crop: FieldCrop, tile: number) =>
  fieldAt(t, tile)!.cut ? 0 : seasonOn(t, crop, tile, true) - seasonOn(t, crop, tile, false);
/** Units that each good brings in the next months. The first one is the rest of this month. */
export function fieldsAhead(t: Town, b: Bld, count: number): { good: Good; months: number[] }[] {
  const { month: now, part } = today(t);
  const harvest = harvestOf(t, b.id);
  return (Object.entries(cropsOf(t, b.id)) as [FieldCrop, number[]][]).map(([crop, own]) => {
    const { good, grows, reaps, isPicked } = CROPS[crop];
    const { full, brings } = harvest.find((one) => one.crop === crop)!;
    const usual = full / timesAYear(crop);
    const kept = full ? brings / full : 0;
    const harvestMonth = t.month() + (reaps.includes(now) ? 0 : monthsFrom(now, reaps[0]));
    const present = own.reduce(
      (sum, tile) =>
        sum + (fieldAt(t, tile)!.cut ? 0 : seasonOn(t, crop, tile) * mudOn(t, tile, harvestMonth)),
      0,
    );
    const reapsLeft = reaps.reduce((sum, m) => sum + (m === now ? 1 - part : m > now ? 1 : 0), 0);
    let isNext = false;
    const months = Array.from({ length: count }, (_, i) => {
      const month = ((now - 1 + i) % 12) + 1;
      if (i && month === grows[0]) isNext = true;
      if (!reaps.includes(month)) return 0;
      const share = i ? 1 : 1 - part;
      const extra =
        (isPicked || isNext) && t.state.freePlay?.flood?.last !== undefined
          ? own.reduce((sum, tile) => sum + unitsOf(t, crop, tile) * (mudOn(t, tile, t.month() + i) - 1), 0)
          : 0;
      if (isPicked) return month === reaps[0] ? 0 : (usual + extra) * kept * share;
      return isNext
        ? ((usual + extra) * kept * share) / reaps.length
        : (present * kept * share) / Math.max(share, reapsLeft);
    });
    return { good, months };
  });
}
