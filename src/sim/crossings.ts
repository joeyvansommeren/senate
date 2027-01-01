// The questions for a street drag. A choice is checked again when it is bought.

import {
  bridgeTicks,
  buildingTicks,
  CROSSINGS,
  type CrossingKind,
  crossingCost,
  crossingLevels,
  crossingStops,
  ferryTicks,
  isPierMonth,
  STONE_SPANS,
  TIMBER_LASTS,
  wearsOut,
} from '../data/crossings';
import { LOAD } from '../data/goods';
import { STREET_COST } from '../data/rules';
import { DEEP } from '../data/terrain';
import { CROSSING_WORDS as words } from '../data/text/crossings';
import { MONTH } from '../data/year';
import { goesUnder, waterLandOn } from './aqueduct';
import { pieceAt } from './beautyLayout';
import { today } from './calendar';
import {
  type CrossingLine,
  crossingAt,
  crossingLine,
  isBank,
  streetHeight,
  stride,
  walkingLength,
} from './crossingLine';
import { dug } from './ditchLine';
import { canPave, doorsOf, neighbours } from './ground';
import { landingsBehind, landingsCutOff } from './landing';
import { portOf } from './posts';
import { closedWater, launchWater } from './shoreSide';
import { availableAt, isOpenStore } from './stores';
import { Distances, netOf } from './streetNet';
import type { Town } from './town';
import type { Bld } from './types';
import { quaysCutOff, wayToEdge } from './water';

export { bays, crossingAt, crossingLine } from './crossingLine';
export { buildCrossing, closeCrossing, damageCrossing, mendCrossing, removeCrossing } from './crossingSites';
export { crossingDetour, crossingSentence, crossingTraffic } from './crossingTraffic';

export interface CrossingOffer {
  kind: CrossingKind;
  width: number;
  cost: number;
  /** The same with the new street on both banks. */
  total: number;
  /** Loads, including quarters of a load. */
  wood: number;
  /** Loads of stone, the work in the river and the wait for low water with a full crew. */
  stone?: number;
  piers?: number;
  arches?: number;
  waitTicks?: number;
  /** Months until a bay of a timber deck gives way. */
  lasts?: number;
  hands: number;
  months: number;
  ticks: number;
  stops: 'boats' | 'ships' | 'none';
  steps: number;
  carts: number;
  capacity: number;
  line: CrossingLine | null;
  /** Quays and landings that no boat reaches any more. */
  quays: number[];
  landings: number[];
  /** Tiles of streets and buildings beside a ramp that is too high for them. */
  closes: number[];
  warnings: string[];
  why: string;
}

const kinds = Object.keys(CROSSINGS) as CrossingKind[];
function lineProblem(t: Town, from: number, to: number, step: number, width: number) {
  if (!step) return words.straight;
  if (!isBank(t.map, from) || !isBank(t.map, to)) return words.banks;
  if (width > CROSSINGS.ferry.max) return words.wide(CROSSINGS.ferry.max);
  if (width < 1) return words.water;
  for (let tile = from + step; tile !== to; tile += step) {
    if (!DEEP.includes(t.map.terrain[tile])) return words.water;
    if (crossingAt(t, tile) || closedWater(t).has(tile)) return words.taken;
    if (t.rules.coast && launchWater(t).has(tile)) return words.taken;
  }
  return '';
}

/** Streets on this bank and beside it. */
const streetsAt = (t: Town, bank: number) =>
  [bank, ...neighbours(t, bank)].filter(
    (tile) =>
      t.state.roads[tile] &&
      !crossingAt(t, tile)?.water &&
      Math.abs(t.map.height[bank] - streetHeight(t, tile)) <= 1,
  );

/** From which streets does a cart reach the ends of the work? The ends are laid with it, and so is "paved". A tile in the
 * drag that cannot be paved leaves a gap, and what lies behind it does not help. */
function streetsToWork(t: Town, { ends }: CrossingLine, paved: number[]) {
  const level = new Map(ends.map((end) => [end.tile, end.level]));
  const heightAt = (tile: number) => level.get(tile) ?? streetHeight(t, tile);
  const isStep = (a: number, b: number) => Math.abs(heightAt(a) - heightAt(b)) <= 1;
  const joined = new Set(level.keys());
  const streets = new Set([...joined].filter((tile) => t.state.roads[tile]));
  const open = new Set(paved);
  for (;;) {
    // The set grows while we walk.
    for (const tile of joined)
      for (const next of neighbours(t, tile)) {
        if (!isStep(tile, next) || crossingAt(t, next)?.water) continue;
        if (t.state.roads[next]) streets.add(next);
        else if (open.has(next)) joined.add(next);
      }
    const reach = new Distances(netOf(t), [...streets], true);
    // An old street may lead on to another piece of the new one.
    const more = paved.filter(
      (tile) =>
        !joined.has(tile) &&
        neighbours(t, tile).some(
          (next) => t.state.roads[next] && reach.stepsTo(next) >= 0 && isStep(tile, next),
        ),
    );
    if (!more.length) return reach;
    for (const tile of more) joined.add(tile);
  }
}

/** Both goods come by the same streets, including the ones laid with the crossing. Count no promised goods twice. */
export function bridgeStores(t: Town, line: CrossingLine, street: number[], wood: number, stone: number) {
  const reach = streetsToWork(t, line, newStreet(t, line, street));
  const stores = t
    .listOf('store', ['store'])
    .filter((store) => isOpenStore(store) && doorsOf(t, store).some((door) => reach.stepsTo(door) >= 0));
  const sources = (good: 'wood' | 'stone') =>
    stores.map((store) => ({ store, units: availableAt(t, store, good) }));
  const timber = sources('wood');
  const blocks = stone ? sources('stone') : [];
  const why = supplyProblem(t, 'wood', wood, timber) || supplyProblem(t, 'stone', stone, blocks);
  return { timber, blocks, why };
}

/** Empty if these stores have so many loads. */
function supplyProblem(t: Town, good: 'wood' | 'stone', loads: number, sources: { units: number }[]) {
  const short = loads - sources.reduce((sum, { units }) => sum + units, 0) / LOAD;
  if (short <= 0) return '';
  if (sources.some(({ units }) => units > 0)) return words[good](short);
  const stores = t.listOf('store', ['store']).filter(isOpenStore);
  if (good === 'wood')
    return stores.some((store) => availableAt(t, store, good) >= loads * LOAD) ? words.noWay : words.noWood;
  // The widest bridge needs more stone than one store can hold.
  const elsewhere = stores.reduce((sum, store) => sum + availableAt(t, store, good), 0);
  return elsewhere >= loads * LOAD ? words.noStoneWay : words.stone(short);
}
/** The land tiles of a drag that need paving. The ends are laid with the crossing. */
export const newStreet = (t: Town, { ends }: CrossingLine, street: number[]) =>
  [...new Set(street)].filter((tile) => canPave(t, tile) && !ends.some((end) => end.tile === tile));

/** The usual trips that would be shorter across these banks. Count one trip for each usual cart. */
function cartDemand(t: Town, from: number, to: number) {
  const ways = [from, to].map(
    (bank) => new Distances(netOf(t), t.state.roads[bank] ? [bank] : streetsAt(t, bank), true),
  );
  const lengths: number[] = [];
  for (const way of t.carts.values()) {
    const first = way[0],
      last = way.at(-1)!;
    const length = walkingLength(t, way);
    let saved = 0;
    for (const side of [0, 1]) {
      const here = ways[side].tilesTo(first),
        there = ways[1 - side].tilesTo(last);
      if (here < 0 || there < 0) continue;
      saved = Math.max(saved, length - here - there);
    }
    if (saved) lengths.push(saved);
  }
  return (steps: number) => lengths.filter((saved) => saved > steps).length;
}

const crosses = (water: number[], path?: number[] | null) => path?.some((tile) => water.includes(tile));
const usedByBoats = (t: Town, water: number[]) =>
  t.state.walkers.some((w) => (w.job === 'boat' || w.job === 'barge') && crosses(water, w.path)) ||
  t.listOf('quays and ports', ['port', 'quay']).some((q) => crosses(water, wayToEdge(t, q))) ||
  landingsBehind(t, water).length > 0;

/** A garden wall across the way over a ramp. Beside it a wall may stand. */
const hasWall = (t: Town, { ends }: CrossingLine, tile: number) =>
  neighbours(t, tile).some((next) => ends.some((end) => end.tile === next) && pieceAt(t, tile, next));

/** A ramp lies higher than the land. Is there a street or a building beside it that is too low then? */
function closedBy(t: Town, { ends }: CrossingLine) {
  const own = new Set(ends.map(({ tile }) => tile));
  return ends.flatMap(({ tile, level }) =>
    neighbours(t, tile).filter((next) => {
      if (own.has(next) || !(t.state.roads[next] || t.buildingAt[next])) return false;
      const now = t.state.roads[next] ? streetHeight(t, next) : t.map.height[next];
      return Math.abs(now - t.map.height[tile]) <= 1 && Math.abs(now - level) > 1;
    }),
  );
}

/** Which existing quays would lose their last way to open water? Does not change the town. */
export function threatenedQuays(t: Town, from: number, to: number, kind: CrossingKind): Bld[] {
  if (!t.rules.crossings || (kind === 'stone' && !t.rules.stone)) return [];
  const line = crossingLine(t.map, from, to, kind);
  return line && crossingStops(kind, line.water.length) === 'boats' ? quaysCutOff(t, line.water) : [];
}

/** Work starts on the next tick. Only the piers need low water, even across two summers. */
export function waitForPiers(t: Town, piers: number) {
  let month = today(t).month;
  let left = piers * MONTH;
  let wait = 0;
  let ticks = MONTH - 1 - (t.state.tick % MONTH);
  while (left > 0) {
    if (isPierMonth(month)) left -= ticks;
    else wait += ticks;
    month = (month % 12) + 1;
    ticks = MONTH;
  }
  return wait;
}

/** What can stand between these banks. "street" is what the same drag would pave on land. */
export function crossingOffers(t: Town, from: number, to: number, street: number[] = []): CrossingOffer[] {
  if (!t.rules.crossings) return [];
  const step = stride(t.map, from, to);
  const width = step ? (to - from) / step - 1 : 0;
  const why = lineProblem(t, from, to, step, width);
  const allowed = kinds.filter(
    (kind) =>
      (kind !== 'stone' || t.rules.stone) && width >= CROSSINGS[kind].min && width <= CROSSINGS[kind].max,
  );
  if (!allowed.length) allowed.push(width > 0 ? 'ferry' : 'planks');
  const want = !why && t.carts.size ? cartDemand(t, from, to) : () => 0;
  const offers = allowed.map((kind): CrossingOffer => {
    const { hands, wood: loads } = CROSSINGS[kind];
    const stops = crossingStops(kind, width);
    const stone = kind === 'stone' ? CROSSINGS.stone.stone * width : 0;
    const line = why ? null : crossingLine(t.map, from, to, kind);
    const cost = crossingCost(kind, width),
      wood = loads * width;
    const steps = kind === 'ferry' ? width * 2 + 1 : width + 1;
    const ticks = buildingTicks(kind, width);
    const capacity =
      kind === 'planks'
        ? 0
        : (kind === 'stone' ? 2 : 1) *
          Math.floor(MONTH / (kind === 'ferry' ? ferryTicks(width) : bridgeTicks(width)));
    const carts = want(steps);
    const lost = line && stops === 'boats' ? quaysCutOff(t, line.water) : [];
    const landings = line && stops === 'boats' ? landingsCutOff(t, line.water) : [];
    const warnings: string[] = [];
    if (lost.length) warnings.push(words.quay);
    // A mast does not pass under timber. Barges still do.
    else if (line && stops === 'ships' && portOf(t) && quaysCutOff(t, line.water, 'mast').length)
      warnings.push(words.mast);
    if (landings.length) warnings.push(words.landing);
    const closes = line ? closedBy(t, line) : [];
    if (closes.length) warnings.push(words.cuts);
    if (carts > capacity) warnings.push(words.small(carts, capacity));
    const total = cost + (line ? newStreet(t, line, street).length : 0) * STREET_COST;
    let reason = why;
    if (!reason) {
      const blocked = line?.ends.find(
        ({ tile }) =>
          t.buildingAt[tile] ||
          dug(t, tile) ||
          pieceAt(t, tile) ||
          crossingAt(t, tile) ||
          hasWall(t, line, tile),
      );
      const wet = line && waterLandOn(t, [...line.water, ...line.ends.map(({ tile }) => tile)]);
      if (wet) reason = words[wet];
      else if (line && !goesUnder(t, newStreet(t, line, street))) reason = words.arches;
      else if (!line || blocked) {
        const rise = Math.max(
          t.map.height[from],
          t.map.height[to],
          t.map.height[from + step] + crossingLevels(kind, width),
        );
        reason =
          blocked && crossingAt(t, blocked.tile)
            ? words.taken
            : words.ramp(Math.max(1, rise - Math.min(t.map.height[from], t.map.height[to])));
      } else if (t.state.money - total < t.creditLimit)
        reason = words.money(t.creditLimit + total - t.state.money);
      else if (wood) reason = bridgeStores(t, line, street, wood, stone).why;
    }
    return {
      kind,
      width,
      cost,
      total,
      wood,
      ...(t.rules.stone && wearsOut(kind) && { lasts: TIMBER_LASTS }),
      ...(stone && { stone, ...STONE_SPANS[width], waitTicks: waitForPiers(t, STONE_SPANS[width].piers) }),
      hands,
      months: ticks / MONTH,
      ticks,
      stops,
      steps,
      carts,
      capacity,
      line,
      quays: lost.map((b) => b.id),
      landings: landings.map((b) => b.id),
      closes,
      warnings,
      why: reason,
    };
  });
  const water = offers.find((o) => o.line)?.line?.water;
  if (water && width >= 3 && width <= 8 && usedByBoats(t, water))
    [offers[0], offers[1]] = [offers[1], offers[0]];
  return offers.sort((a, b) => Number(a.carts > a.capacity) - Number(b.carts > b.capacity));
}
