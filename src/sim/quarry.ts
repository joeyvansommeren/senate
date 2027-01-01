import { BUILDINGS } from '../data/buildings';
import { LOAD, ROOM } from '../data/goods';
import type { Rock } from '../data/stone';
import { annualHands, BANKS, PAVING, QUARRY } from '../data/stone';
import { MARBLE, STONE } from '../data/text/stone';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { walkingLength } from './crossingLine';
import { layCartWays } from './errands';
import { add, countMade, type Wait } from './goods';
import { doorsAt, doorsOf, isJoined, placeProblem } from './ground';
import { hasNeed } from './homes';
import { goodOfRock, goodOfYard } from './marble';
import { isFull, pitAhead, pitBank, pitWork, stepPit } from './pit';
import { hasPits } from './pitLand';
import { nearest, placesFor } from './places';
import { winterHelpers } from './staff';
import { bankAt, rockAt } from './stoneLand';
import { has, mostKept, orderOf, sharedSpace, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, Good } from './types';

/** A scar belongs to this town. The shared map stays as it was. */
export function stoneAt(t: Town, tile: number) {
  const rock = t.rules.stone && rockAt(t.map, tile);
  if (!rock) return;
  const { loads, perYear } = BANKS[rock];
  const cut = t.state.freePlay?.cut?.[tile] ?? 0;
  return {
    tile,
    rock,
    loads,
    perYear,
    left: loads - cut,
    face: !cut ? 'whole' : cut < loads ? 'cut' : 'bare',
  };
}

export function quarryBank(t: Town, site: Pick<Bld, 'x' | 'y'>) {
  if (hasPits(t)) return pitBank(t, site);
  const bank = bankAt(t.map, site.x, site.y);
  const stone = bank && stoneAt(t, bank.tile);
  if (!stone) return;
  const { rock, left, perYear } = stone;
  return { ...stone, rocks: [{ rock, left, perYear, yards: 1 }] };
}
type QuarryBank = NonNullable<ReturnType<typeof quarryBank>>;
/** Years until everything here is cut, with so many helpers each winter. Each rock takes its own time, and yards at one field
 * share it. */
export const yearsOf = ({ rocks }: QuarryBank, helpers: number) =>
  rocks.reduce((sum, { left, perYear, yards }) => sum + left / (loadsWith(perYear, helpers) * yards), 0);
/** What lies here, by its rock, first the one that they cut now. */
export function rocksIn({ rock: now, rocks }: QuarryBank): { rock: Rock; left: number }[] {
  const all = new Map<Rock, number>([[now, 0]]);
  for (const { rock, left } of rocks) all.set(rock, (all.get(rock) ?? 0) + left);
  return [...all].filter(([rock, left]) => left || rock === now).map(([rock, left]) => ({ rock, left }));
}
/** Like other cart ways, this is the usual road. A full store can send a particular load further. */
export function quarryRoad(t: Town, doors: number[], good: Good = 'stone') {
  const stores = placesFor(t, good).filter((b) => !b.site && !b.paused && mostKept(t, b, good) >= LOAD);
  return nearest(t, doors, stores);
}

/** Tiles between a yard at this place and a home. */
export function dustGap(x: number, y: number, home: Pick<Bld, 'x' | 'y'>) {
  const [yard, house] = [BUILDINGS.quarry.size - 1, BUILDINGS.plot.size - 1];
  return Math.max(home.x - x - yard, home.y - y - yard, x - home.x - house, y - home.y - house);
}
/** Homes with people that would get its dust, and breathe well now. */
const homesInDust = (t: Town, x: number, y: number) =>
  t
    .listOf('plot', ['plot'])
    .filter((home) => home.live && dustGap(x, y, home) <= BUILDINGS.quarry.smoke! && hasNeed(t, home, 'air'))
    .map(({ id }) => id);

/** The names of the homes passed and those that lose quiet for the first time are different questions. */
export function quarryAt(t: Town, x: number, y: number) {
  const bank = quarryBank(t, { x, y });
  if (!bank) return;
  const doors = doorsAt(t, x, y, BUILDINGS.quarry.size);
  const good = goodOfRock(t, bank.rock);
  const road = quarryRoad(t, doors, good);
  const passed = new Set<number>();
  for (const tile of road?.way ?? []) {
    if (t.state.roads[tile] === PAVING.level) continue;
    for (const id of t.homesAt.get(tile) ?? []) if (t.bld(id)?.live) passed.add(id);
  }
  // With one quarry more the free hands of the winter are shared.
  const helpers = winterHelpers(t, t.listOf('quarry', ['quarry']).length + 1);
  const yearly = loadsWith(bank.perYear, helpers);
  const losesQuiet = [...passed].filter((id) => doorsOf(t, t.bld(id)!).every((tile) => !t.busy[tile]));
  return {
    ...bank,
    good,
    problem: placeProblem(t, 'quarry', x, y),
    gate: isJoined(t, [t.map.gate], doors, true),
    store: road?.place.id,
    steps: road && walkingLength(t, road.way),
    way: road?.way ?? [],
    passed: [...passed],
    losesQuiet,
    losesAir: homesInDust(t, x, y),
    yearly,
    years: yearsOf(bank, helpers),
  };
}

const CREW = BUILDINGS.quarry.jobs;
/** So many loads more at each press of the button: enough for a bridge over four tiles. */
const MORE_LOADS = 4;
export const isQuarrySeason = (month: number) => QUARRY.winter.includes(month);
const handsNow = (b: Bld) => CREW + (b.helpers ?? 0);
export const yearOfWork = MONTH * annualHands(CREW);
/** Loads that a bank gives in a year with so many helpers each winter. */
export const loadsWith = (perYear: number, helpers: number) =>
  (perYear * annualHands(CREW, helpers)) / annualHands(CREW);

/** No wages for idle cutters. A last block may still leave the yard. */
export function quarryJobs(
  t: Town,
  b: Bld,
  hasRoad = (yard: Bld) => isJoined(t, [t.map.gate], doorsOf(t, yard), true),
) {
  const isIdle = hasPits(t) ? isFull(t, b) || pitWork(t, b) !== 'works' : spaceIn(t, b, 'stone') < LOAD;
  if (!quarryBank(t, b)?.left || isIdle || !hasRoad(b)) return 0;
  return CREW;
}

/** The stores have what he ordered, and still room: the store of this quarry, and an order for one more cart round. */
export function moreStone(t: Town, b: Bld) {
  const good = goodOfYard(t, b);
  const store = quarryRoad(t, doorsOf(t, b), good)?.place;
  if (!store) return;
  const order = orderOf(store, good);
  const room = Math.floor(sharedSpace(t, store) / LOAD);
  const loads = Math.min(order.loads + MORE_LOADS, Math.floor(has(store, good) / LOAD) + room);
  if (loads > order.loads) return { store, good, order: { kind: order.kind, loads } };
}

export function quarryWait(t: Town, b: Bld): Wait {
  const words = goodOfYard(t, b) === 'marble' ? MARBLE : STONE;
  if (!quarryBank(t, b)?.left) {
    const isShut = hasPits(t) && pitWork(t, b) === 'way';
    return { why: 'land', text: isShut ? STONE.noWay : words.empty };
  }
  if (!isJoined(t, [t.map.gate], doorsOf(t, b), true)) return { why: 'gate', text: STONE.cart };
  if (hasPits(t) && pitWork(t, b) === 'way') return { why: 'land', text: STONE.noWay };
  if (!t.carts.has(b.id)) return { why: 'room', text: words.none };
  if (hasPits(t) ? isFull(t, b) : has(b, 'stone') >= ROOM.quarry!.stone!)
    return { why: 'room', text: moreStone(t, b) ? words.store : STONE.full };
  return { why: 'works', text: '' };
}

/** Does a yard of the town still cut this? */
export const makesNow = (t: Town, good: Good) =>
  t.listOf('quarries', ['quarry']).some((b) => goodOfYard(t, b) === good && quarryWait(t, b).why !== 'land');

/** Integer hand-ticks keep a half-cut block through winter, a pause and a save. */
export function cutStone(t: Town, b: Bld) {
  if (hasPits(t)) return stepPit(t, b, handsNow(b));
  if (spaceIn(t, b, 'stone') < LOAD) return;
  const bank = quarryBank(t, b);
  if (!bank?.left) return;
  b.effort = (b.effort ?? 0) + handsNow(b) * bank.perYear;
  if (b.effort < yearOfWork) return;
  b.effort -= yearOfWork;
  const free = t.state.freePlay!;
  free.cut ??= {};
  free.cut[bank.tile] = bank.loads - bank.left + 1;
  if (bank.left === 1) free.bare = { ...free.bare, [bank.tile]: t.month() };
  add(b, 'stone', LOAD);
  countMade(t, 'stone', LOAD);
  t.revision++;
}

/** When the last ox cart sets out there is no regular traffic left. */
export function lastBlockSent(t: Town, b: Bld) {
  if (!has(b, 'stone') && !has(b, 'marble') && !quarryBank(t, b)?.left) layCartWays(t);
}

export function stoneAhead(t: Town, b: Bld, count: number) {
  const { month, part } = today(t);
  const helpers = winterHelpers(t);
  const handsIn = (i: number) => CREW + (isQuarrySeason(((month - 1 + i) % 12) + 1) ? helpers : 0);
  if (hasPits(t)) {
    const loadsIn = pitAhead(t, b, handsIn, (i) => MONTH * (i ? 1 : 1 - part));
    return Array.from({ length: count }, (_, i) => loadsIn(i) * LOAD);
  }
  const bank = quarryBank(t, b)!;
  let left = bank.left;
  let work = b.effort ?? 0;
  return Array.from({ length: count }, (_, i) => {
    work += handsIn(i) * MONTH * (i ? 1 : 1 - part) * bank.perYear;
    const loads = Math.min(left, Math.floor(work / yearOfWork));
    left -= loads;
    work -= loads * yearOfWork;
    return loads * LOAD;
  });
}
