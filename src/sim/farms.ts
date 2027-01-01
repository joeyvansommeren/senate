// Fields: they grow from March to June and are cut in June and July. What still stands on 1 August is lost.
import { FARM, LOAD, SACK } from '../data/goods';
import { TEMPLE_HARVEST } from '../data/works';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { walkingLength } from './crossingLine';
import { isDrySpring } from './drought';
import { shareWorked } from './effort';
import { hasFields } from './fieldLand';
import { cutsIn, grainCut, isCutting } from './fieldWork';
import { riverNow } from './flood';
import { add, countMade, foodMonths } from './goods';
import { doorsOf, pathBetween } from './ground';
import { send } from './people';
import { storeWithRoom, type Trip, usualPartner } from './places';
import { bookOf, setLetterAside } from './scenario';
import { showDay } from './shows';
import { planStaff, type StaffPlan } from './staff';
import { has, roomFor } from './stores';
import { Town } from './town';
import type { Bld, Crop, Forecast, Policy, State } from './types';
import { templeStage, templeStageCalled } from './works';

const between = (month: number, [first, last]: number[]) => month >= first && month <= last;
export const farmNeedsWorkers = (month: number) => between(month, FARM.works);
export const isHarvest = (month: number) => between(month, FARM.cutIn);

/** Many small parts of a field do not add up to exactly 1 in a computer. */
const NEARLY_ALL = 0.9999;
const upTo1 = (part: number) => (part >= NEARLY_ALL ? 1 : part);
export const unitsCut = ({ grown, cut }: Crop) => Math.round(FARM.harvest * grown * cut);
/** There is still something to cut. */
export const wantsHands = (farm: Bld) => !!farm.crop && farm.crop.grown > 0 && farm.crop.cut < 1;

/** The wheat is ripe and the workshops go on: everybody who does not cut wheat helps at the kilns. */
export const isBusySeason = (t: Town) =>
  t.state.policy.harvest === 'work' &&
  t.state.blds.some((b) =>
    b.kind === 'farm'
      ? isHarvest(today(t).month) && b.staffed && wantsHands(b)
      : b.kind === 'farmhouse' && b.staffed && isCutting(t, b),
  );

export function stepFarms(t: Town, tickOfMonth: number) {
  if (t.isTest) return;
  const isFieldTime = tickOfMonth % SCHEDULE.fieldEvery === SCHEDULE.fieldAt;
  const isWalkTime = tickOfMonth % SCHEDULE.handEvery === SCHEDULE.fieldAt;
  if (!isFieldTime && !isWalkTime) return;
  const { month } = today(t);
  /** One plan is enough for all farms, until a field is ready or done: only then do hands go somewhere else. */
  let plan: StaffPlan | undefined;
  for (const farm of t.state.blds) {
    if (!farm.crop || farm.site) continue;
    const wanted = wantsHands(farm);
    if (isFieldTime) {
      // Each year begins with an empty field, also after a harvest that nobody cut.
      if (month === FARM.grows[0] && tickOfMonth === SCHEDULE.fieldAt)
        Object.assign(farm.crop, { grown: 0, cut: 0 });
      workField(t, farm, farm.crop, month);
      sendSacks(t, farm, isHarvest(month));
    }
    if (wantsHands(farm) !== wanted) plan = undefined;
    if (!isWalkTime || !farm.crop.hands || (t.rules.theatre && showDay(t))) continue;
    plan ??= planStaff(t);
    sendHand(t, farm, plan);
  }
}

function workField(t: Town, farm: Bld, crop: Crop, month: number) {
  const share = shareWorked(t, farm, SCHEDULE.fieldEvery);
  if (!share) return;
  const before = unitsCut(crop);
  const partOfMonth = (share * SCHEDULE.fieldEvery) / (2 * SCHEDULE.halfMonth);
  if (between(month, FARM.grows)) crop.grown = upTo1(crop.grown + partOfMonth / FARM.staffedMonths);
  if (isHarvest(month)) {
    const months = FARM.cutIn[1] - FARM.cutIn[0] + 1;
    const byHands = (1 - FARM.alone) * (crop.hands / FARM.extraHands) * handsBring(t, farm);
    crop.cut = upTo1(crop.cut + (partOfMonth / months) * (FARM.alone + byHands));
  }
  const units = unitsCut(crop) - before;
  if (!units) return;
  add(farm, FARM.good, units);
  countMade(t, FARM.good, units);
}

/** A far granary costs time, and without a way to one the hands are of no use. The walls of Ceres give courage. */
export const handsBring = (t: Town, farm: Bld) =>
  bringOver(t, storeWithRoom(t, doorsOf(t, farm), FARM.good, 1, undefined, false) ?? usualPartner(t, farm));
/** The same in a usual year, when the granary is not full. */
export const handsBringUsually = (t: Town, farm: Bld) => bringOver(t, usualPartner(t, farm));

function bringOver(t: Town, trip: Trip | undefined) {
  if (!trip) return 0;
  const steps = walkingLength(t, trip.way);
  const lost = Math.max(0, steps - FARM.nearSteps) * FARM.farStepLoss;
  const temple = templeStage(t) >= templeStageCalled('walls') ? TEMPLE_HARVEST : 1;
  return Math.max(0, 1 - lost) * temple;
}

/** The hands never come on the first day, so a little of each field stays uncut. */
const BROUGHT_IN = 0.9;
/** Units from this field in a usual year. */
function usualHarvest(t: Town, farm: Bld) {
  const byHands = t.state.policy.harvest === 'help' ? (1 - FARM.alone) * handsBringUsually(t, farm) : 0;
  return FARM.harvest * BROUGHT_IN * Math.min(1, FARM.alone + byHands);
}
/** Units that this field gives in this month, in the present year or in a later one. A farm that came late has a small
 * field, and what is cut is no longer ahead. */
export function harvestAhead(t: Town, farm: Bld, month: number, isThisYear: boolean): number {
  if (!isHarvest(month)) return 0;
  const [first, last] = FARM.cutIn;
  const usual = usualHarvest(t, farm);
  if (!isThisYear) return usual / (last - first + 1);
  const { month: now, part } = today(t);
  const { grown, cut } = farm.crop!;
  const [sown, ripe] = FARM.grows;
  const toGrow = Math.max(0, ripe + 1 - Math.max(sown, now + part));
  const monthsLeft = last + 1 - Math.max(first, now + part);
  // Until it is sown the field still shows what was cut last year.
  if (now < sown || (now === sown && t.state.tick % MONTH < SCHEDULE.fieldAt)) return usual / monthsLeft;
  const field = Math.min(1, grown + toGrow / FARM.staffedMonths);
  return (usual * field * (1 - cut)) / monthsLeft;
}

// ---------- people on the way ----------
/** Hands carry the grain to the granary, as long as there is some. */
function sendSacks(t: Town, farm: Bld, isCutting: boolean) {
  const grain = has(farm, FARM.good);
  if (!grain || (isCutting && grain < SACK)) return;
  const trip = storeWithRoom(t, doorsOf(t, farm), FARM.good, 1, undefined, false);
  if (!trip) return;
  // Several hands may be on their way to the last room in the granary.
  const units = Math.min(grain, SACK, t.rules.promises ? roomFor(t, trip.place, FARM.good) : SACK);
  add(farm, FARM.good, -units);
  send(t, 'hand', farm.id, trip.way, { place: trip.place.id, carry: FARM.good, units });
}

/** Now and then somebody walks to the field, from a workshop that lends its workers or from a home. */
export function sendHand(t: Town, farm: Bld, { lent, freeHands }: StaffPlan) {
  const homes = freeHands ? t.state.blds.filter((b) => b.kind === 'plot' && b.live) : [];
  // In turns, so that both the workshops and the streets empty a little.
  const turn = Math.floor(t.state.tick / SCHEDULE.handEvery) + farm.id;
  const from = lent.length && (turn % 2 || !homes.length) ? lent : homes;
  // Not each home has a street to a farmhouse. An old farm asks only the one whose turn it is.
  const others = farm.kind === 'farmhouse' ? from.length : Math.min(1, from.length);
  for (let i = 0; i < others; i++) {
    const source = from[(turn + i) % from.length];
    const way = pathBetween(t, doorsOf(t, source), doorsOf(t, farm));
    if (!way) continue;
    send(t, 'hand', source.id, way, { place: farm.id });
    return;
  }
}

// ---------- the forecast ----------
const DECEMBER = 12;
/** What each setting of the harvest switch would give, if the player builds nothing more. */
export type Forecasts = Record<Policy['harvest'], Forecast>;
const NOTHING: Forecast = { grain: 0, months: 0, pisae: 0 };
/** A look into the future takes a moment, so the last answer of each town is kept. */
const known = new WeakMap<Town, { key: string; value: Forecasts }>();

const isCut = (t: Town, month: number) => (hasFields(t) ? cutsIn(t, month) : isHarvest(month));
/** Another key means that the last answer is old. In June and July it is new each time that the fields are cut. */
function keyOf(t: Town) {
  const { harvest, buyBelow, keepPottery } = t.state.policy;
  const { fieldEvery, fieldAt } = SCHEDULE;
  const cuts = isCut(t, today(t).month) ? Math.floor(((t.state.tick % MONTH) - fieldAt) / fieldEvery) : 0;
  // An answer changes what the town has and what it owes.
  const story = bookOf(t);
  const answers = story && [story.answers, Object.keys(story.told)];
  return [t.month(), cuts, t.revision, harvest, buyBelow, keepPottery, answers].join();
}
export const isForecastNew = (t: Town) => t.isTest || known.get(t)?.key === keyOf(t);
/** The last forecast, also if the town has changed since. Undefined before the first one. */
export const lastForecast = (t: Town) => (t.isTest ? undefined : known.get(t)?.value);

/** The forecast of this moment, at once. A page that draws takes the small steps of forecasting() instead. */
export function forecast(t: Town): Forecasts {
  if (t.isTest) return { help: { ...NOTHING }, work: { ...NOTHING } };
  if (!isForecastNew(t)) for (const _ of forecasting(t));
  return known.get(t)!.value;
}

/** Works the forecast out in small steps, and then keeps it. The town may go on in between: the answer is for the
 * moment in which it began. */
export function* forecasting(t: Town): Generator<void, void> {
  const key = keyOf(t);
  const { month } = today(t);
  // Between the harvest and December the switch changes nothing any more.
  const isOver =
    month < DECEMBER &&
    (hasFields(t)
      ? !Array.from({ length: DECEMBER - month }, (_, i) => month + i).some((one) => cutsIn(t, one))
      : month > FARM.cutIn[1]);
  const [first, second] = [copyWith(t, 'help'), isOver ? undefined : copyWith(t, 'work')];
  const help = yield* lookAhead(first);
  const work = second ? yield* lookAhead(second) : help;
  known.set(t, { key, value: { help, work } });
}

function copyWith(t: Town, harvest: Policy['harvest']) {
  const copy = new Town(t.map, JSON.parse(JSON.stringify(t.state)) as State);
  copy.state.policy.harvest = harvest;
  // Nobody knows the weather of next year.
  if (!isDrySpring(t)) delete copy.state.freePlay?.drought;
  if (!riverNow(t)) delete copy.state.freePlay?.flood;
  return copy;
}

/** So many ticks in one small step. In a town of 20,000 people a tick can take a millisecond, and the page draws between
 * two steps. */
const SMALL_STEP = 5;

/** Lets a copy of the town live until 1 December. */
function* lookAhead(copy: Town): Generator<void, Forecast> {
  const { story, freePlay } = copy.state;
  const order = story?.order && { ...story.order };
  const before = story?.delivered ?? 0;
  let sentInTime = 0;
  let isFirst = true;
  let month = copy.month();
  while (isFirst || today(copy).month !== DECEMBER) {
    isFirst = false;
    while (copy.month() === month) {
      // The copy does not stop to read cards.
      if (story) story.card = -1;
      if (freePlay) freePlay.card = -1;
      setLetterAside(copy);
      const { tick } = copy.state;
      copy.step();
      // A town that waits for the next episode of its saga stands still, and nobody knows more today.
      if (copy.state.tick === tick) break;
      if (copy.state.tick % SMALL_STEP === 0) yield;
    }
    if (copy.month() === month) break;
    month = copy.month();
    if (order && month <= order.due) sentInTime = (story?.delivered ?? before) - before;
  }
  const grain = grainCut(copy) + copy.state.blds.reduce((sum, b) => sum + (b.crop ? unitsCut(b.crop) : 0), 0);
  return {
    grain: grain / LOAD,
    months: foodMonths(copy),
    pisae: order ? Math.min(order.units, order.sent + sentInTime) / LOAD : 0,
  };
}
