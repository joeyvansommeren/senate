// The two Novembers at Pisae. The streets stay open. Only grain still waiting for a cart gets wet.
import { LOAD } from '../data/goods';
import { HIGH_WATER } from '../data/highWater';
import type { GuideDef, ScenarioDef } from '../data/scenarios/form';
import { WATER_LINE, WATER_GUIDE as words } from '../data/text/weather';
import { FLOOD, WEATHER_AT } from '../data/weather';
import { TEMPLE_SETTLES } from '../data/works';
import { MONTH } from '../data/year';
import { lowTiles } from './flood';
import { add, countUsed } from './goods';
import { doorsOf, isJoined, tileAt, tilesOf } from './ground';
import { withinReach } from './places';
import { comingTo } from './promises';
import { countWorkers, filledJobs } from './staff';
import { availableAt, isOpenStore, loadsInStores, orderOf } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { tradeOrder } from './trade';
import type { Bld, FreePlay, GuideStep } from './types';

/** The date fixes the two rises. A lost receipt must never send a second bill. */
export function restoreWinters(tick: number, receipt: FreePlay['flood']): FreePlay['flood'] {
  const last = [HIGH_WATER.second, HIGH_WATER.first].find((month) => tick >= month * MONTH + WEATHER_AT);
  if (last === undefined) return {};
  if (tick < (last + FLOOD.goes) * MONTH + WEATHER_AT) return { last };
  const paid = receipt?.last === last ? (receipt.paid ?? 0) : 0;
  return { last, paid: Number.isSafeInteger(paid) && paid >= 0 ? paid : 0 };
}

const low = (t: Town, b: Bld) => tilesOf(t, b).some((tile) => lowTiles(t).has(tile));
const below = (t: Town) => t.listOf('plot', ['plot']).filter((b) => b.live && low(t, b));
const road = (t: Town, b: Bld) => isJoined(t, [t.map.gate], doorsOf(t, b), true);
export const isDryStore = (t: Town, b: Bld) =>
  b.kind === 'granary' && !low(t, b) && isOpenStore(b) && road(t, b);
const dry = (t: Town) => t.listOf('granary', ['granary']).filter((b) => isDryStore(t, b));
const hasBoat = (t: Town) => t.state.freePlay!.scenario!.answers.includes('boat/stay');

/** What the panel can promise before each rise, and what the river actually takes. */
export function grainAtRisk(t: Town, b: Bld, rise: number) {
  if (b.kind !== 'granary' || !low(t, b)) return 0;
  const loose = availableAt(t, b, 'grain');
  return rise === HIGH_WATER.first ? Math.min(LOAD, loose) : loose;
}

export const highWaterAt = (rise: number) => (rise + FLOOD.comes) * MONTH;

function lifting(t: Town, doors: number) {
  const boat = hasBoat(t) ? HIGH_WATER.byBoat : 0;
  const hands = Math.max(0, countWorkers(t) - filledJobs(t));
  return Math.max(0, (doors - boat) * HIGH_WATER.handsPerHome - hands);
}

export const WATER_MEASURES = {
  dryGranaries: ({ t }: { t: Town }) => dry(t).length,
  dryGrain: ({ t }: { t: Town }) => loadsInStores(t, dry(t), 'grain'),
  lowDoors: ({ t }: { t: Town }) => below(t).length,
  handsShort: ({ t }: { t: Town }) => lifting(t, below(t).length),
  floodsPast: ({ t }: { t: Town }) => {
    const { last, paid } = t.state.freePlay!.flood ?? {};
    return Number(last === HIGH_WATER.second) + Number(paid !== undefined);
  },
};

/** Give each home the fastest possible settling time. A Bare home must first become Plain. */
function tooLate(t: Town, def: ScenarioDef) {
  const left = def.months - t.month();
  if (left > TEMPLE_SETTLES.months) return false;
  const needed = def.goals.find((g) => g.main && g.measure === 'settledHomes')?.of;
  const possible = t
    .listOf('plot', ['plot'])
    .filter((b) => b.live && b.q >= 1 && b.calm + left >= TEMPLE_SETTLES.months);
  return needed && possible.length < needed;
}

/** Orders take effect before the carts arrive, and the beds move before the December bill. */
export function waterAdvice(t: Town, def: ScenarioDef, step: GuideDef): Omit<GuideStep, 'done'> | undefined {
  if (tooLate(t, def)) return { id: 'late', say: words.late, task: t.canUndo ? words.undo : words.earlier };

  const stores = t.listOf('granary', ['granary']);
  const here = (b: Bld) => tileAt(t, b.x, b.y);
  const storeHelp = (b: Bld) => {
    const at = { id: 'store', say: words.closed, place: here(b) };
    if (b.site) return { ...at, say: words.building, task: words.wait };
    if (b.paused) return { ...at, task: words.start };
    if (!road(t, b)) return { ...at, tool: 'street' as const, task: words.street };
    if (!b.staffed) return { ...at, task: words.workers };
  };
  if (step.tool === 'granary') {
    const high = stores.find((b) => !low(t, b));
    return high && storeHelp(high);
  }
  const { dryGrain, floodsPast } = step.until.least ?? {};
  const august = HIGH_WATER.second - 1;
  const reserve = def.guide.find((g) => g.until.from === august);
  if (dryGrain) {
    const high = dry(t)[0];
    const order = orderOf(high, 'grain');
    const waiting = order.kind === 'fetches' && order.loads >= dryGrain;
    if (!waiting) return { id: 'grain', say: step.say, task: step.task, place: here(high) };
    // Fetches only moves grain already in town. Count the carts on the road before suggesting a purchase.
    const supply = withinReach(t, [t.map.gate], 'grain') + comingTo(t, high.id, 'grain');
    if (supply >= dryGrain * LOAD)
      return { id: 'grain', say: step.say, task: words.carts, place: here(high) };
  }
  if (reserve && (step === reserve || dryGrain)) {
    const buy = tradeOrder(t, 'pisae', 'grain');
    const selling = tradeOrder(t, 'cortona', 'grain').kind === 'sell';
    const ordered = buy.kind === 'buy' && buy.loads >= 14;
    return {
      id: 'reserve',
      say: reserve.say,
      task: selling ? words.sale : ordered ? words.reserve : reserve.task,
      good: 'grain',
    };
  }
  // A family can still be settling when the August letter comes. The river cannot wait for it.
  const moving = t.month() >= august && t.state.tick < highWaterAt(HIGH_WATER.second);
  if (!floodsPast && !moving) return;
  const second = moving || floodsPast === 2;
  const rise = second ? HIGH_WATER.second : HIGH_WATER.first;
  const house = t.state.blds.find((b) => b.kind === 'family');
  if (t.state.tick >= highWaterAt(rise)) {
    if (second && house?.paused)
      return { id: 'resume', say: words.bill, task: words.again, place: here(house) };
    return { id: 'repairs', say: words.bill, task: words.hold };
  }
  const bank = stores.find(
    (b) => grainAtRisk(t, b, rise) && (b.paused || orderOf(b, 'grain').kind !== 'clears'),
  );
  if (bank) {
    const move = floodsPast ? step : def.guide.find((g) => g.until.least?.floodsPast === 2);
    if (move) return storeHelp(bank) ?? { id: 'move', say: move.say, task: move.task, place: here(bank) };
  }
  if (!second) return { id: 'first', say: step.say, task: words.first };
  const short = WATER_MEASURES.handsShort({ t });
  if (!short) return floodsPast ? { id: 'ready-beds', say: words.ready, task: words.keep } : undefined;
  const say = words.beds(short);
  if (house?.staffed && !house.paused) return { id: 'beds', say, task: words.pause, place: here(house) };
  return { id: 'beds', say, task: words.workers };
}

/** The water reaches the doors on a regular look by the sign writer. The tick itself survives a save. */
export function moveBeds(t: Town) {
  const free = t.state.freePlay!;
  const last = free.flood?.last;
  if (last === undefined || t.state.tick !== highWaterAt(last)) return;
  const small = last === HIGH_WATER.first;
  // Undo must not put back the grain or settled families that sat out this rise.
  t.settleRemovals((b) => (b.kind === 'granary' || (!small && b.kind === 'plot' && b.live)) && low(t, b));
  let spoiled = 0;
  for (const b of t.listOf('granary', ['granary'])) {
    const lost = grainAtRisk(t, b, last);
    if (!lost) continue;
    add(b, 'grain', -lost);
    countUsed(t, 'grain', lost);
    spoiled += lost;
  }
  const doors = below(t);
  const wet = small ? 0 : Math.ceil(lifting(t, doors.length) / HIGH_WATER.handsPerHome);
  // Start with the oldest doors. A short crew leaves the last beds to dry.
  for (const home of doors.slice(doors.length - wet)) home.calm = 0;
  addNotice(t, free, 'important', 'beds', WATER_LINE.tide(small, spoiled, doors.length, wet, hasBoat(t)));
  t.revision++;
}
