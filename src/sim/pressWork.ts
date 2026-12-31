// The work of a press. The town goes through turnPress() and workPress() with its real people, and the look ahead goes through the
// same two with people who always come. So a card, a panel and the forecast of the coins never tell of another harvest than the one
// that comes.
import { BUILDINGS } from '../data/buildings';
import { SMALLEST_TRIP } from '../data/goods';
import { GROVE, PLANTS } from '../data/vines';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { isWatered } from './fieldLand';
import { groveAt, inRows, isHill, plantOf, plantsOf } from './groveLand';
import { monthsFrom } from './seasons';
import { has, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, Grove, Plant, Pressing } from './types';

const PART_OF_MONTH = SCHEDULE.fieldEvery / MONTH;

// ---------- one plant ----------
/** What this tile gives, as a part of the best ground. Water makes leaves, and no grapes. */
export const plantGround = (t: Town, tile: number) =>
  isHill(t, tile) && !isWatered(t, tile) ? GROVE.soil.hill : GROVE.soil.other;
/** The part of a full harvest of a plant that is so old when its season begins. */
export function bearing(plant: Plant, age: number) {
  const { half, full } = PLANTS[plant];
  return age >= full ? 1 : age >= half ? 0.5 : 0;
}
/** The month in which the season of this month began, or the next one will. "at" counts as town.month() does. */
export function seasonAt(plant: Plant, at: number, month: number) {
  const { picks } = PLANTS[plant];
  return picks.includes(month) ? at - monthsFrom(picks[0], month) : at + monthsFrom(month, picks[0]);
}

// ---------- the work ----------
export const newPressing = (): Pressing => ({ tended: 0, work: 0, bits: 0, jars: 0 });
export interface Rooted {
  tile: number;
  life: Pick<Grove, 'since' | 'picked'>;
}
/** A press at work: the real one, or one that somebody only thinks of. */
export interface PressRun {
  plant: Plant;
  press: Pressing;
  /** In the order in which they are picked. */
  plants: Rooted[];
  ground: (tile: number) => number;
}
/** Plants that wait for a hand in this season. */
export const hanging = ({ plant, plants }: Pick<PressRun, 'plant' | 'plants'>, season: number) =>
  plants.filter(({ life }) => life.picked !== season && bearing(plant, season - life.since) > 0);
/** No room for what one more plant can give. */
const isFull = ({ plant, press }: PressRun, space: number) => space - press.jars < PLANTS[plant].units;
/** People that it wants: one for the care, all of them for the harvest. */
export function handsFor(run: PressRun, month: number, season: number, space: number): number {
  const { cares, picks, press } = PLANTS[run.plant];
  if (!run.plants.length) return 0;
  if (picks.includes(month))
    return hanging(run, season).length && !isFull(run, space) ? BUILDINGS[press].jobs : 0;
  return cares.includes(month) ? GROVE.tends : 0;
}
/** On the first day of a month. Gives the units of the jars that open. */
export function turnPress({ plant, press }: Pick<PressRun, 'plant' | 'press'>, month: number): number {
  // The season is over: what hangs there is for the birds.
  if (monthsFrom(PLANTS[plant].picks.at(-1)!, month) === 1) Object.assign(press, { tended: 0, work: 0 });
  if (month !== GROVE.opens || !press.jars) return 0;
  const open = press.jars;
  press.jars = 0;
  return open;
}
/** So many people did their part of some days. Grapes go into jars. Gives the plants that they picked, and the units of oil. */
export function workPress(run: PressRun, month: number, season: number, share: number, space: number) {
  const { plant, press } = run;
  const { cares, care, picks, units, reap, good, press: kind } = PLANTS[plant];
  let [oil, picked] = [0, 0];
  if (cares.includes(month)) press.tended = Math.min(care, press.tended + share * PART_OF_MONTH);
  if (picks.includes(month)) {
    press.work += BUILDINGS[kind].jobs * share * PART_OF_MONTH;
    const kept = GROVE.wild + (1 - GROVE.wild) * Math.min(1, press.tended / care);
    const ripe = hanging(run, season);
    for (const { tile, life } of ripe) {
      // With a full yard the rest stays on the branches.
      if (press.work < reap || isFull(run, space - oil)) break;
      press.work -= reap;
      const gives = 1000 * units * bearing(plant, season - life.since) * run.ground(tile) * kept;
      const made = Math.round(gives) + press.bits;
      const whole = Math.floor(made / 1000);
      press.bits = made - 1000 * whole;
      life.picked = season;
      picked++;
      if (good === 'wine') press.jars += whole;
      else oil += whole;
    }
    if (picked === ripe.length) press.work = 0;
  }
  press.work = Math.round(press.work * 1000) / 1000;
  press.tended = Math.round(press.tended * 1000) / 1000;
  return { oil, picked };
}

// ---------- the look ahead ----------
export interface PressAhead {
  /** Months until the first plant is picked, and the units of that season. Undefined if none comes in this time. */
  first?: number;
  units: number;
  /** Months until the first jar can go to a store. */
  opens?: number;
  /** For each month, from the rest of this one: units that a cart takes away, and months of work that are paid. */
  goes: number[];
  paid: number[];
}
/** A press that somebody holds: a new house on these tiles is ready after so many ticks. What does not stand there yet is planted
 * today. */
export interface NewPress {
  plant: Plant;
  tiles: number[];
  site: number;
}
/** After so many months each plant has borne. */
const LONG = 72;
/** The next harvest, to its end and to its first jar. */
export const nextHarvest = (t: Town, of: Bld | NewPress) => pressAhead(t, of, LONG, true);

/** The next months of a press, tick for tick as the town counts them, if its people come and its carts find room. */
export function pressAhead(t: Town, of: Bld | NewPress, months: number, isOnce = false): PressAhead {
  const b = 'kind' in of ? of : undefined;
  const plant = 'kind' in of ? plantOf(of) : of.plant;
  const tiles = 'kind' in of ? plantsOf(t, of.id) : inRows(t, [...of.tiles]);
  const { month: first } = today(t);
  const now = t.month();
  const run: PressRun = {
    plant,
    press: { ...(b?.press ?? newPressing()) },
    plants: tiles.map((tile) => {
      const { since, picked } = groveAt(t, tile) ?? { since: now };
      return { tile, life: { since, picked } };
    }),
    ground: (tile) => plantGround(t, tile),
  };
  const { good, picks } = PLANTS[plant];
  const { shareEvery, shareAt, fieldEvery, fieldAt } = SCHEDULE;
  // The yard is empty when the next harvest comes.
  const space = b ? spaceIn(t, b, good) + has(b, good) : Number.POSITIVE_INFINITY;
  let yard = b ? has(b, good) : 0;
  const ahead: PressAhead = { units: 0, goes: Array(months).fill(0), paid: Array(months).fill(0) };
  const start = t.state.tick;
  const zero = Math.floor(start / MONTH);
  const opening = start + of.site;
  let hands = b?.staffed ? handsFor(run, first, seasonAt(plant, now, first), space) : 0;
  let effort = b?.effort ?? 0;
  let season: number | undefined;
  /** The next tick after this one that is so far after each turn. */
  const next = (tick: number, every: number, at: number) =>
    tick + every - ((((tick - at) % every) + every) % every);
  let last = start;
  for (;;) {
    let tick = Math.min(next(last, shareEvery, shareAt), next(last, fieldEvery, fieldAt));
    if (opening > last) tick = Math.min(tick, opening);
    const i = Math.floor(tick / MONTH) - zero;
    // The days before this one, which may lie in the month before.
    for (let day = last + 1; hands && day < tick; ) {
      const end = Math.min(tick, (Math.floor(day / MONTH) + 1) * MONTH);
      const at = Math.floor(day / MONTH) - zero;
      if (at < months) ahead.paid[at] += (hands * (end - day)) / MONTH;
      effort += end - day;
      day = end;
    }
    if (i >= months) break;
    const isOver = season !== undefined && now + i >= season + picks.length;
    if (isOnce && isOver && ahead.opens !== undefined) break;
    const month = ((first - 1 + i) % 12) + 1;
    const its = seasonAt(plant, now + i, month);
    const isOpen = tick >= opening;
    if (isOpen && (tick === opening || (tick - shareAt) % shareEvery === 0))
      hands = handsFor(run, month, its, space);
    if (hands) {
      effort++;
      ahead.paid[i] += hands / MONTH;
    }
    if (isOpen && (tick - fieldAt) % fieldEvery === 0) {
      if (tick % MONTH === fieldAt) {
        // What was left when the picking ended goes with the last cart.
        const open = turnPress(run, month);
        yard += open;
        if (open) ahead.opens ??= i;
      }
      const share = Math.min(1, effort / fieldEvery);
      effort = 0;
      if (share) {
        const before = run.press.jars;
        const { oil, picked } = workPress(run, month, its, share, space);
        yard += oil;
        if (oil) ahead.opens ??= i;
        if (picked && season === undefined) [season, ahead.first] = [its, i];
        if (season === its) ahead.units += oil + run.press.jars - before;
      }
      // While they pick, a cart waits until it is worth the way.
      const isPicking = picks.includes(month) && hanging(run, its).length > 0;
      const some = isPicking ? yard - (yard % SMALLEST_TRIP) : yard;
      ahead.goes[i] += some;
      yard -= some;
    }
    last = tick;
  }
  return ahead;
}
