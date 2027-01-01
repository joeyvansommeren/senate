// The years of the vines and the olive trees: they are planted, they grow old, people tend them and pick them, and the press
// makes wine or oil. The door for the panels stands here too: look at a stroke, plant it, and ask what a press does.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { LEVELS } from '../data/levels';
import { WAGE } from '../data/rules';
import { TROUBLE } from '../data/text';
import { GROVE_WORDS } from '../data/text/vines';
import { GROVE, PLANTS, PRESSES } from '../data/vines';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { plantsAlone } from './ditchCrops';
import { shareWorked } from './effort';
import { hasCartRoad, hasCartRoadNow } from './ferryRoads';
import { fieldAt, hasFields, isBuiltOver, isField, soilOf } from './fieldLand';
import { gift } from './gods';
import { add, countMade, noRoom, stockOf, type Wait } from './goods';
import { doorsOf, neighbours, tilesIn } from './ground';
import {
  farFromPress,
  groveAt,
  groveBook,
  hasPressNear,
  isHill,
  isNearPress,
  isPress,
  plantOf,
  plantsOf,
  pressFor,
  roomOfPress,
  waysToPlants,
  wayToPlant,
} from './groveLand';
import { chestOf } from './money';
import { send } from './people';
import { storeWithRoom } from './places';
import {
  bearing,
  handsFor,
  hanging,
  newPressing,
  nextHarvest,
  type PressRun,
  plantGround,
  seasonAt,
  turnPress,
  workPress,
} from './pressWork';
import { siteTicks } from './sites';
import { has, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, FieldCrop, Plant, Pressing } from './types';
import { wayAlong } from './ways';

export { groveAt, groveBook, isHill, isPress, plantOf, plantsOf, roomOfPress } from './groveLand';
export { bearing, nextHarvest, plantGround, pressAhead } from './pressWork';

/** Only a town with farmhouses has presses. */
export const hasVines = (t: Town) => t.rules.vines && hasFields(t);

// ---------- one plant ----------
/** Months since it was planted. */
export const ageOf = (t: Town, tile: number) => t.month() - groveAt(t, tile)!.since;
const seasonOf = (t: Town, plant: Plant) => seasonAt(plant, t.month(), today(t).month);
/** What it bears in the season that goes on now, or in the next one. */
const bearsNow = (t: Town, tile: number) => {
  const { plant, since } = groveAt(t, tile)!;
  return bearing(plant, seasonOf(t, plant) - since);
};
/** Months until its first harvest begins. 0 if it bears already. */
export function monthsToFirst(t: Town, plant: Plant, since: number) {
  let season = seasonOf(t, plant);
  if (bearing(plant, season - since)) return Math.max(0, season - t.month());
  while (!bearing(plant, season - since)) season += 12;
  return season - t.month();
}

// ---------- one press ----------
/** The press as pressWork.ts wants it. Its plants are those of the town, so what is picked there is picked here. */
const runOf = (t: Town, b: Bld, press: Pressing): PressRun => ({
  plant: plantOf(b),
  press,
  plants: plantsOf(t, b.id).map((tile) => ({ tile, life: groveAt(t, tile)! })),
  ground: (tile) => plantGround(t, tile),
});
/** People that it wants in this month: one for the care, all of them for the harvest. Nobody works where no cart can come. */
export function pressHands(t: Town, b: Bld, month = today(t).month): number {
  const plant = plantOf(b);
  if (!plantsOf(t, b.id).length || !hasCartRoad(t, b)) return 0;
  // The town asks this often. Only for the harvest it has to look at each plant.
  if (!PLANTS[plant].picks.includes(month)) return PLANTS[plant].cares.includes(month) ? GROVE.tends : 0;
  return handsFor(
    runOf(t, b, b.press ?? newPressing()),
    month,
    seasonOf(t, plant),
    spaceIn(t, b, PLANTS[plant].good),
  );
}
/** Its people are bringing in the harvest, and there will be more. */
export const isPicking = (t: Town, b: Bld) =>
  !!b.staffed && PLANTS[plantOf(b)].picks.includes(today(t).month) && pressHands(t, b) > 1;
/** A usual year of a press, from January: how many people it wants in each month. */
export function pressYear(t: Town, b: Bld): number[] {
  const { cares, picks } = PLANTS[plantOf(b)];
  const tiles = plantsOf(t, b.id);
  const bears = tiles.some((tile) => bearsNow(t, tile) > 0);
  return Array.from({ length: 12 }, (_, i) =>
    !tiles.length
      ? 0
      : picks.includes(i + 1)
        ? bears
          ? BUILDINGS[b.kind].jobs
          : 0
        : cares.includes(i + 1)
          ? GROVE.tends
          : 0,
  );
}
/** On the first day of a month. */
function turnMonth(t: Town, b: Bld, month: number) {
  const { good } = PLANTS[plantOf(b)];
  const open = b.press ? turnPress({ plant: plantOf(b), press: b.press }, month) : 0;
  if (!open) return;
  const all = open + gift(t, good, open, spaceIn(t, b, good) - open);
  add(b, good, all);
  countMade(t, good, all);
}
/** A press that Undo brings back was gone since this tick. The months went on for it: its care is of another year, and its jars
 * may be open by now. */
export function passPress(t: Town, b: Bld, since: number) {
  if (!isPress(b)) return;
  const turns = (tick: number) => Math.floor((tick - SCHEDULE.fieldAt) / MONTH);
  const { month } = today(t);
  const now = t.month();
  for (let at = turns(since) + 1; at <= turns(t.state.tick); at++)
    turnMonth(t, b, ((((month - 1 - (now - at)) % 12) + 12) % 12) + 1);
}

/** Called some times a month, after the fields. */
export function stepGroves(t: Town, tickOfMonth: number) {
  if (tickOfMonth % SCHEDULE.fieldEvery !== SCHEDULE.fieldAt) return;
  const { month } = today(t);
  const isFirst = tickOfMonth === SCHEDULE.fieldAt;
  if (!t.state.freePlay?.groves) {
    // Undo can remove the first planting after the harvest. The jars are still in the press.
    if (isFirst && t.state.freePlay?.visits)
      for (const b of t.listOf('presses', PRESSES)) if (!b.site && b.press) turnMonth(t, b, month);
    return;
  }
  for (const b of t.listOf('presses', PRESSES)) {
    if (b.site) continue;
    const { good } = PLANTS[plantOf(b)];
    b.press ??= newPressing();
    if (isFirst) turnMonth(t, b, month);
    const share = shareWorked(t, b, SCHEDULE.fieldEvery);
    if (!share || !hasCartRoadNow(t, b)) continue;
    const run = runOf(t, b, b.press);
    const { oil } = workPress(run, month, seasonOf(t, plantOf(b)), share, spaceIn(t, b, good));
    if (oil) {
      const all = oil + gift(t, good, oil, spaceIn(t, b, good) - oil);
      add(b, good, all);
      countMade(t, good, all);
    }
    sendPickers(t, b, month, Math.floor(tickOfMonth / SCHEDULE.fieldEvery));
  }
}
/** Men who walk over the hill at the same time. Their walk is only for the eye, as on the fields. */
const WALKERS = 2;
function sendPickers(t: Town, b: Bld, month: number, turn: number) {
  if (!pressHands(t, b, month)) return;
  const out = t.state.walkers.filter((w) => w.job === 'farmer' && w.bld === b.id);
  if (out.length >= WALKERS) return;
  const plant = plantOf(b);
  const ripe = PLANTS[plant].picks.includes(month)
    ? hanging(runOf(t, b, b.press ?? newPressing()), seasonOf(t, plant)).map(({ tile }) => tile)
    : [];
  const tiles = ripe.length ? ripe : plantsOf(t, b.id);
  const goal = tiles[(ripe.length ? out.length : turn + b.id) % tiles.length];
  const ways = wayToPlant(t, b.id);
  if (goal === undefined || !ways?.has(goal) || out.some((w) => w.place === goal)) return;
  send(t, 'farmer', b.id, wayAlong(ways, goal), { place: goal });
}

/** Why this press waits. Undefined while it has work. */
export function pressWait(t: Town, b: Bld): Wait | undefined {
  const { good } = PLANTS[plantOf(b)];
  const tiles = plantsOf(t, b.id);
  if (!tiles.length) return { why: 'land', text: GROVE_WORDS.empty };
  if (has(b, good) && !storeWithRoom(t, doorsOf(t, b), good, 1))
    return { why: 'room', text: noRoom(t, good) };
  if (!hasCartRoad(t, b)) return { why: 'gate', text: TROUBLE.gate };
  if (pressHands(t, b)) return undefined;
  const isYoung = tiles.every((tile) => !bearsNow(t, tile));
  return { why: 'rest', text: isYoung ? GROVE_WORDS.young : GROVE_WORDS.idle };
}

// ---------- the brush ----------
export type GroveLack = 'taken' | 'soil' | 'press' | 'hands' | 'money';
export interface GrovePreviewTile {
  tile: number;
  /** The press that will tend it, 0 = none. */
  press: number;
  /** Units a year when it bears in full. */
  units: number;
  isHill: boolean;
  same: boolean;
  lack?: GroveLack;
  why: string;
}
export interface GrovePreview {
  plant: Plant;
  tiles: GrovePreviewTile[];
  cost: number;
  /** Why nothing of all this can be planted. Empty if something can. */
  why: string;
  /** Units a year of all that is new, when it bears in full. */
  units: number;
  /** Months until its first harvest begins. */
  first: number;
  /** Crops that go for it, each with its tiles. */
  crops: [FieldCrop, number][];
}
/** A pure and quick look, to be asked for each new tile under the pointer. "own" is the press with which these plants were bought:
 * then no other one may take them, however near it stands. */
export function previewGrove(t: Town, plant: Plant, drag: number[], own?: number): GrovePreview {
  const all = [...new Set(drag)].filter(
    (tile) => Number.isInteger(tile) && tile >= 0 && tile < t.map.size ** 2,
  );
  const { coins, units } = PLANTS[plant];
  const no = (why: string): GrovePreview => ({
    plant,
    tiles: [],
    cost: 0,
    why,
    units: 0,
    first: 0,
    crops: [],
  });
  if (!hasVines(t)) return no(GROVE_WORDS.closed);
  if (!all.length) return no(GROVE_WORDS.nothing);
  const used = new Map<number, number>();
  let purse = t.state.money - t.creditLimit;
  let cost = 0;
  const tiles = all.map((tile): GrovePreviewTile => {
    const old = groveAt(t, tile);
    const same = old?.plant === plant;
    let lack: GroveLack | undefined = !same && isBuiltOver(t, tile) ? 'taken' : undefined;
    if (!lack && !soilOf(t, tile)) lack = 'soil';
    if (!lack && !same && !hasPressNear(t, plant, tile)) lack = 'press';
    const press = lack ? 0 : same ? old.press : pressFor(t, plant, tile, used, own);
    if (!lack && !same && !press) lack = 'hands';
    if (!lack && !same) {
      if (purse < coins) lack = 'money';
      else {
        purse -= coins;
        cost += coins;
        used.set(press, (used.get(press) ?? 0) + 1);
      }
    }
    return {
      tile,
      press: lack ? 0 : press,
      units: lack ? 0 : units * plantGround(t, tile),
      isHill: isHill(t, tile),
      same,
      lack,
      why: !lack ? '' : lack === 'press' ? GROVE_WORDS.press[plant] : GROVE_WORDS[lack],
    };
  });
  const fresh = tiles.filter(({ lack, same }) => !lack && !same);
  return {
    plant,
    tiles,
    cost,
    why: fresh.length ? '' : (tiles.find(({ why }) => why)?.why ?? GROVE_WORDS.same),
    units: fresh.reduce((sum, one) => sum + one.units, 0),
    first: monthsToFirst(t, plant, t.month()),
    crops: cropsOn(
      t,
      fresh.map((one) => one.tile),
    ),
  };
}
function cropsOn(t: Town, tiles: number[]) {
  const count = new Map<FieldCrop, number>();
  for (const tile of tiles) {
    const crop = fieldAt(t, tile)?.crop;
    if (crop) count.set(crop, (count.get(crop) ?? 0) + 1);
  }
  return [...count];
}
/** Plants every tile of the stroke that can be planted. False if there is none. */
export function plantGrove(t: Town, plant: Plant, drag: number[], own?: number): boolean {
  const { tiles, cost, why } = previewGrove(t, plant, drag, own);
  if (why) return false;
  const book = t.state.freePlay!;
  t.act(() => {
    t.state.money -= cost;
    book.groves ??= {};
    const fresh = tiles.filter(({ lack, same }) => !lack && !same);
    groveBook(t).laid += fresh.length;
    groveBook(t).taken += fresh.filter(({ tile }) => book.groves![tile]).length;
    for (const { tile, press } of fresh) book.groves[tile] = { plant, press, since: t.month() };
  });
  t.rebuild();
  return true;
}
/** Takes these plants away. Nothing of their price comes back. */
export function clearGrove(t: Town, drag: number[]): boolean {
  const tiles = [...new Set(drag)].filter((tile) => groveAt(t, tile));
  if (!tiles.length) return false;
  groveBook(t).taken += tiles.length;
  t.act(() => {
    for (const tile of tiles) delete t.state.freePlay!.groves![tile];
  });
  t.rebuild();
  return true;
}
/** Tiles that this press can tend, with or without a plant on them. */
export function reachOfPress(t: Town, id: number): number[] {
  const b = t.bld(id);
  if (!b || !isPress(b)) return [];
  return [...(wayToPlant(t, id)?.keys() ?? [])].filter(
    (tile) => isNearPress(t, b, tile) && !!soilOf(t, tile) && (!isBuiltOver(t, tile) || !!groveAt(t, tile)),
  );
}
/** So many free tiles for this plant: the hill first and close to the press. Vines close together, olive trees apart. */
function goodPlaces(t: Town, plant: Plant, from: number[], near: (tile: number) => number, count: number) {
  const free = new Set(from);
  const own = new Set<number>();
  while (own.size < count && free.size) {
    let [best, most] = [-1, Number.NEGATIVE_INFINITY];
    for (const tile of free) {
      const beside = neighbours(t, tile).filter(
        (next) => own.has(next) || groveAt(t, next)?.plant === plant,
      ).length;
      // Vines stand in rows. An olive tree is wider than its tile, so it wants light: else nobody sees who works below.
      const worth =
        plant === 'vine'
          ? 10 * plantGround(t, tile) + beside - near(tile) / 4
          : 10 * plantGround(t, tile) - 0.9 * beside - near(tile) / 100;
      if (worth > most) [best, most] = [tile, worth];
    }
    free.delete(best);
    own.add(best);
  }
  return [...own];
}
/** A press never takes the ground of a crop by itself. Only the brush of the player does. */
const isFree = (t: Town, tile: number) => !!soilOf(t, tile) && !isBuiltOver(t, tile) && !isField(t, tile);
/** The free tiles that would fill all hands of this press. */
export function restOfPress(t: Town, id: number): number[] {
  const b = t.bld(id);
  if (!b || !isPress(b)) return [];
  const free = reachOfPress(t, id).filter((tile) => isFree(t, tile));
  return goodPlaces(t, plantOf(b), free, (tile) => farFromPress(t, b, tile), roomOfPress(t, id));
}
/** The ground of a press that somebody holds: what it would reach, the tiles that its plants would take, and the old plants
 * without a press that it would tend. They come first, as shareGroves() does it. */
export function previewPress(t: Town, kind: 'winePress' | 'olivePress', x: number, y: number) {
  const place = { id: 0, kind, x, y };
  const plant = plantOf(place);
  const own = new Set(tilesIn(t, x, y, BUILDINGS[kind].size));
  const land = [...waysToPlants(t, place, own).keys()].filter((tile) => isNearPress(t, place, tile));
  // Its walls can stand in the way of another press. What that one cannot reach any more comes to this one.
  const cutOff = new Set(plantsAlone(t, own));
  const old = land
    .filter((tile) => groveAt(t, tile)?.plant === plant && (!groveAt(t, tile)!.press || cutOff.has(tile)))
    .slice(0, GROVE.most);
  const tiles = land.filter((tile) => isFree(t, tile));
  const plants = goodPlaces(t, plant, tiles, (tile) => farFromPress(t, place, tile), GROVE.most - old.length);
  const all = [...old, ...plants];
  const { coins, units } = PLANTS[plant];
  return {
    tiles,
    hill: tiles.filter((tile) => isHill(t, tile)).length,
    onHill: all.filter((tile) => isHill(t, tile)).length,
    plants,
    old: old.length,
    cost: BUILDINGS[kind].cost + plants.length * coins,
    /** Units a year when all of them bear in full. */
    units: all.reduce((sum, tile) => sum + units * plantGround(t, tile), 0),
    /** The first harvest that its people can bring in. */
    harvest: nextHarvest(t, { plant, tiles: all, site: siteTicks(t, kind) }),
  };
}
/** What the years before the first wine or oil cost: the house and its plants, the people, and the repairs. */
export interface PressWait {
  /** Months until the first jar can be sold. Wine is picked in autumn, and opens in April. */
  months: number;
  /** Coins that go out until then. */
  coins: number;
  /** Too early for this town: it has made no bread yet, or too little would stay in the chest. */
  worry?: 'bread' | 'chest';
  /** Coins that would stay, if nothing else came in. */
  left: number;
}
/** Plants that have no place yet, for who only thinks of a press. */
const NOWHERE = -1;
export function waitOfPress(
  t: Town,
  kind: 'winePress' | 'olivePress',
  cost: number,
  harvest = nextHarvest(t, {
    plant: plantOf({ kind }),
    tiles: Array(GROVE.most).fill(NOWHERE),
    site: siteTicks(t, kind),
  }),
): PressWait {
  const months = harvest.opens ?? 0;
  const hands = harvest.paid.slice(0, months).reduce((sum, some) => sum + some, 0);
  const { upkeep } = LEVELS[t.state.freePlay?.level ?? 'roman'];
  const coins = Math.round(cost + hands * WAGE + (BUILDINGS[kind].cost * upkeep * months) / 12);
  const left = Math.floor(t.state.money - coins);
  const hasBread = t.state.flows.bread.made.some(Boolean) || stockOf(t, 'bread') > 0;
  return { months, coins, left, worry: !hasBread ? 'bread' : left < chestOf(t) ? 'chest' : undefined };
}
/** One click: a press with all its plants. Undo takes both away. */
export function layPress(t: Town, kind: 'winePress' | 'olivePress', x: number, y: number): Bld | null {
  const { plants, cost } = previewPress(t, kind, x, y);
  // The card named one price for both. A house without its plants would only cost wages.
  if (t.state.money - cost < t.creditLimit) return null;
  t.beginStroke();
  try {
    const b = t.place(kind, x, y);
    if (b && plants.length) plantGrove(t, plantOf(b), plants, b.id);
    return b;
  } finally {
    t.endStroke();
  }
}
/** Whole years since it was planted. */
export const yearsOf = (t: Town, tile: number) => Math.floor(ageOf(t, tile) / 12);
export const isOldPlant = (t: Town, tile: number) => ageOf(t, tile) >= GROVE.old;

// ---------- for the picture ----------
/** 0 = just planted, 1 = it bears half, 2 = it bears in full, 3 = an old one with a thick trunk. */
export function ageStep(t: Town, tile: number): 0 | 1 | 2 | 3 {
  const { half, full } = PLANTS[groveAt(t, tile)!.plant];
  const age = ageOf(t, tile);
  return age >= GROVE.old ? 3 : age >= full ? 2 : age >= half ? 1 : 0;
}
/** Fruit hangs from this many months before the first month of picking, until somebody picks it or the season is over. */
const FRUIT_BEFORE = 2;
export function hasFruit(t: Town, tile: number): boolean {
  const { plant, picked } = groveAt(t, tile)!;
  const season = seasonOf(t, plant);
  return bearsNow(t, tile) > 0 && picked !== season && t.month() >= season - FRUIT_BEFORE;
}
/** Jars that stand closed or open in the yard, for each load one. */
export interface PressLook {
  /** Feet in the tub in October, the mill in December and January. */
  isPressing: boolean;
  /** Loads in closed jars. Wine only: it waits for April. */
  closed: number;
  /** Loads that wait for a cart. */
  ready: number;
}
export function pressLook(t: Town, b: Bld): PressLook {
  const { picks, good } = PLANTS[plantOf(b)];
  const { month } = today(t);
  // In the first month they only pick. Then the house works, as long as there is something from this season.
  const season = seasonOf(t, plantOf(b));
  const isPressing =
    b.staffed &&
    picks.slice(1).includes(month) &&
    plantsOf(t, b.id).some((tile) => groveAt(t, tile)!.picked === season);
  return {
    isPressing,
    closed: Math.ceil((b.press?.jars ?? 0) / LOAD),
    ready: Math.ceil(has(b, good) / LOAD),
  };
}
/** The tile of the oldest olive tree of this press, for the bench below it. Only an old one has a bench. */
export function treeWithBench(t: Town, b: Bld): number | undefined {
  const old = plantsOf(t, b.id).filter((tile) => groveAt(t, tile)!.plant === 'olive' && isOldPlant(t, tile));
  return old.sort((one, other) => groveAt(t, one)!.since - groveAt(t, other)!.since || one - other)[0];
}
