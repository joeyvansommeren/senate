// Faults that a review found in the great works before they went online: docs/review/37-codex-great-works.md.
import { afterEach, expect, test } from 'bun:test';
import { OPEN } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { GREAT, type Great, isGreat, MASTER_COMES } from '../src/data/greatWorks';
import { TREES } from '../src/data/land';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { OFFER_WORDS } from '../src/data/text/gods';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { beautyAt } from '../src/sim/beauty';
import { today } from '../src/sim/calendar';
import { greatTempleStageDone, templeOfGod } from '../src/sim/gods';
import { flow, onTheWay, stockOf } from '../src/sim/goods';
import { treesUnder } from '../src/sim/greatTrees';
import { partDone, peopleAt, pieceNow, restOf } from '../src/sim/greatWorks';
import { canPave, doorsOf, gapTo, isJoined, placeProblem, tileAt } from '../src/sim/ground';
import { giveOffering, offeringProblem } from '../src/sim/offerings';
import { send } from '../src/sim/people';
import { forgetPromises } from '../src/sim/promises';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { underOrder } from '../src/sim/trade';
import { planBuying, trade } from '../src/sim/traders';
import { isGrown, treeAge } from '../src/sim/trees';
import type { Bld, Good, MapDef, Stock, TradeTrip } from '../src/sim/types';
import { stormAtSea } from '../src/sim/voyages';
import { isWhole } from '../src/sim/whole';
import { lackingGoods } from '../src/sim/works';
import { amongTrees, build, greatTown, live } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** A town with a camp and a work of which so many stages stand. */
function workTown(kind: Great, done: number, map: MapDef = FREE_MAPS[0], homes = 30) {
  const town = greatTown({ map, homes });
  const { t, near } = town;
  const b = build(t, kind, near);
  const camp = build(t, 'camp', near);
  b.work!.done = done;
  t.rebuild(true);
  return { ...town, b, camp };
}
const opened = (t: Town) => {
  const reading = loadTown(saveTown(t));
  if (!reading.town) throw new Error(reading.problem);
  return reading.town;
};

// ---------- one block between other things ----------
/** The altar waits for its first marble, and the town buys six loads of it beside all its grain. */
function waitingAltar() {
  const all = workTown('peaceAltar', 1, RIVER_MOUTH);
  const { t, near, b, store, granary } = all;
  build(t, 'quay', near).staffed = true;
  t.setOrder(store.id, 'marble', { kind: 'takes', loads: 6 });
  t.setTrade('pisae', 'marble', { kind: 'buy', loads: 6 });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 40 });
  granary.stock.grain = 20;
  expect(t.startStage(b.id)).toBe('');
  t.rebuild(true);
  return all;
}

test('a town opens while a barge brings one block of marble and a load of grain', () => {
  const { t } = waitingAltar();
  let seen = 0;
  for (let i = 0; i < 5 * MONTH && seen < 3; i++) {
    t.state.money = 9000;
    t.step();
    const barge = t.state.walkers.find(({ job, trip }) => job === 'barge' && trip?.stops.length);
    if (!barge || i % 40) continue;
    const { stops } = barge.trip!;
    if (!stops.some(({ good }) => good === 'marble') || stops.length < 2) continue;
    seen++;
    expect(opened(t).state).toEqual(t.state);
    expect(compareFuture(t, 300)).toBeUndefined();
  }
  expect(seen).toBe(3);
});

test('a boat and a caravan carry one block at most, and never more than they hold', () => {
  const { t } = waitingAltar();
  const quay = t.state.blds.find(({ kind }) => kind === 'quay')!;
  const plan = (place: Bld | undefined, room: number) => {
    const trip: TradeTrip = { partner: 'pisae', year: t.state.freePlay!.trade.year, stops: [], load: {} };
    planBuying(t, trip, room, place);
    return trip.stops;
  };
  for (const [place, room] of [
    [quay, 80],
    [quay, 30],
    [undefined, 80],
  ] as const) {
    t.state.money = 9000;
    const stops = plan(place, room);
    const blocks = stops.filter(({ good }) => good === 'marble');
    expect(blocks.map(({ units }) => units)).toEqual([LOAD]);
    // Two oxen pull one block on the road.
    const space = stops.reduce((sum, { units, good }) => sum + (good === 'marble' && !place ? 40 : units), 0);
    expect(space).toBeLessThanOrEqual(room);
  }
  expect(PARTNER_DEFS.pisae.hasBarge).toBe(true);
});

test('a town opens while a caravan brings a block of stone and grain to the inn', () => {
  const { t, near, b, store, granary } = workTown('greatBronze', 1);
  granary.stock.grain = 20;
  const inn = build(t, 'gateInn', near);
  Object.assign(inn.work!, { done: 2, running: false });
  inn.staffed = true;
  t.setOrder(store.id, 'stone', { kind: 'takes', loads: 4 });
  t.setTrade('pisae', 'stone', { kind: 'buy', loads: 4 });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 40 });
  // Its first piece waits for that stone.
  expect(t.startStage(b.id)).toBe('');
  t.rebuild(true);
  let seen = 0;
  for (let i = 0; i < 3 * MONTH && seen < 2; i++) {
    inn.staffed = true;
    t.state.money = 9000;
    t.step();
    const ox = t.state.walkers.find(({ job, trip }) => job === 'merchant' && (trip?.stops.length ?? 0) > 1);
    if (!ox || i % 40 || !ox.trip!.stops.some(({ good }) => good === 'stone')) continue;
    seen++;
    expect(opened(t).state).toEqual(t.state);
  }
  expect(seen).toBe(2);
});

// ---------- every load stays somewhere ----------
/** All of a good that the town has or has built in: on shelves, on carts and in the running stage. */
const allOf = (t: Town, good: Good) =>
  stockOf(t, good) +
  onTheWay(t, good) +
  t.state.blds.reduce((sum, b) => sum + (isGreat(b.kind) ? (b.work!.got[good] ?? 0) : 0), 0);

test('a cart with wood that comes after the trees have fallen takes it back to the store', () => {
  const { t, b, store } = amongTrees();
  store.stock.wood = 100;
  t.startStage(b.id, undefined, 'jupiter');
  // The surveyor is not there yet, and a cart has just left the store with its wood.
  const cart = () =>
    t.state.walkers.find((w) => w.job === 'cart' && w.bld === b.id && w.units && w.place === undefined);
  while (!cart()) t.step();
  b.work!.got = {};
  b.work!.master = { here: true };
  const had = allOf(t, 'wood');
  while (!b.work!.trees) t.step();
  const { into } = b.work!.trees!;
  expect(into).toBe(3 * LOAD);
  expect(allOf(t, 'wood')).toBe(had + into);
  while (t.state.walkers.some((w) => w.bld === b.id && w.carry === 'wood')) {
    t.step();
    expect(allOf(t, 'wood')).toBe(had + into);
    expect(b.work!.got.wood).toBeLessThanOrEqual(3 * LOAD);
    expect(isWhole(t.state, t.map)).toBe(true);
  }
  expect(opened(t).state).toEqual(t.state);
  expect(stockOf(t, 'wood')).toBe(had);
});

// ---------- what a stage costs ----------
const spentOn = (t: Town) => -(t.state.coins!.works ?? []).reduce((sum, coins) => sum + coins, 0);
/** The casting of the bronze: its caster is there, all its loads lie at the site, and an open temple of Hercules stands in the town. */
function casting() {
  const all = workTown('greatBronze', 3);
  const { t, b, near, store, granary } = all;
  // A camp has the size of his temple.
  const temple = build(t, 'camp', near);
  Object.assign(temple, {
    kind: 'hercules',
    work: { done: OPEN, running: false, ticksLeft: 0, got: {} },
    god: { whole: true, opened: t.month() },
  });
  t.state.freePlay!.rank = 4;
  b.work!.answer = 'wheat';
  Object.assign(store.stock, { wood: 2 * LOAD, bronze: 4 * LOAD });
  granary.stock.beans = 2 * LOAD;
  t.rebuild(true);
  expect(t.startStage(b.id)).toBe('');
  t.buildWhen(b.id, 'first');
  b.work!.master = { here: true };
  while (Object.values(b.work!.got).reduce((sum, n) => sum + n, 0) < 6 * LOAD) t.step();
  while (pieceNow(b) < 1) t.step();
  return { ...all, temple };
}
const CASTING = GREAT.greatBronze.stages[3].coins;

test('Hercules halves the work that is left, and the town pays the stage in full all the same', () => {
  const { t, b, temple } = casting();
  const [paid, left] = [spentOn(t), b.work!.ticksLeft];
  expect(paid).toBeLessThan(CASTING / 2);
  expect(giveOffering(t, temple.id)).toBe('');
  expect(b.work!.ticksLeft).toBe(Math.ceil(left / 2));
  while (b.work!.running) t.step();
  expect(spentOn(t)).toBe(CASTING);
});

test('Undo of a stage gives back what was paid, also after Hercules and with an empty chest', () => {
  for (const isPoor of [false, true]) {
    const { t, b, temple } = casting();
    expect(giveOffering(t, temple.id)).toBe('');
    if (isPoor) t.state.money = t.creditLimit + 1;
    for (let i = 0; i < 30; i++) t.step();
    if (isPoor) expect(restOf(t, b)?.why).toBe('coins');
    // The offering is given for good, so the stage is the next thing.
    while (b.work!.running && t.canUndo) t.undo();
    expect(b.work!.running).toBe(false);
    expect(spentOn(t)).toBeCloseTo(0);
  }
});

// ---------- Undo ----------
test('Undo of a street does not bring back the temple that Hercules has left', () => {
  for (const isCut of [false, true]) {
    const { t, b, near } = workTown('greatTemple', 5);
    t.state.freePlay!.rank = 4;
    const old = build(t, 'greatBronze', near);
    Object.assign(old, {
      kind: 'hercules',
      work: { done: OPEN, running: false, ticksLeft: 0, got: {} },
      god: { whole: true, opened: 0 },
    });
    Object.assign(b, { god: { whole: true } });
    Object.assign(b.work!, { god: 'hercules', answer: 'shops' });
    t.rebuild(true);
    t.clearUndo();
    // He lays a street somewhere, and the last stage ends.
    const free = t.map.terrain.findIndex((_, tile) => canPave(t, tile));
    expect(t.pave([free])).toBe(true);
    if (isCut) {
      for (const door of doorsOf(t, old)) t.state.roads[door] = 0;
      t.rebuild(true);
    }
    b.work!.done = 6;
    greatTempleStageDone(t, b);
    expect(templeOfGod(t, 'hercules')).toBe(b);
    const seen = () => t.state.blds.map(({ kind, x, y }) => `${kind} ${x},${y}`);
    const before = seen();
    expect(before.filter((one) => one.startsWith('shrine'))).toHaveLength(1);
    expect(t.undo()).toBe(true);
    expect(t.state.roads[free]).toBe(0);
    expect(seen()).toEqual(before);
    expect(templeOfGod(t, 'hercules')).toBe(b);
    expect(opened(t).state.blds.map(({ kind, x, y }) => `${kind} ${x},${y}`)).toEqual(before);
  }
});

test('Undo does not build a temple again whose god has a greater one by now', () => {
  const { t, b, near } = workTown('greatTemple', 5);
  t.state.freePlay!.rank = 4;
  const old = build(t, 'camp', near);
  Object.assign(old, {
    kind: 'hercules',
    work: { done: OPEN, running: false, ticksLeft: 0, got: {} },
    god: { whole: true, opened: 0 },
  });
  Object.assign(b, { god: { whole: true } });
  Object.assign(b.work!, { god: 'hercules', answer: 'shops' });
  t.rebuild(true);
  expect(t.remove(tileAt(t, old.x, old.y))).toBe(true);
  b.work!.done = 6;
  greatTempleStageDone(t, b);
  while (t.canUndo) t.undo();
  expect(t.state.blds.some(({ kind }) => kind === 'hercules')).toBe(false);
});

// ---------- another bill from a later version ----------
const usualBase = GREAT.greatBronze.stages;
afterEach(() => {
  GREAT.greatBronze.stages = usualBase;
});
/** Another version of the game asks something else for the base of the bronze. */
const withBase = (loads: Good[]) => {
  const goods: Stock = {};
  for (const good of loads) goods[good] = (goods[good] ?? 0) + LOAD;
  GREAT.greatBronze.stages = usualBase.map((stage, i) => (i === 1 ? { ...stage, loads, goods } : stage));
};
/** The base of the bronze with all its loads at the site, and a store with room. */
function loadedBase() {
  const all = workTown('greatBronze', 1);
  const { t, b, store, camp } = all;
  store.stock = { stone: 2 * LOAD, brick: 4 * LOAD };
  expect(t.startStage(b.id)).toBe('');
  // The carts come, and nobody builds yet.
  t.pause(camp.id, true);
  while (Object.values(b.work!.got).reduce((sum, n) => sum + n, 0) < 6 * LOAD) t.step();
  return all;
}

test('what a later version asks no more at a site goes to the stores when the town opens', () => {
  const { t, b } = loadedBase();
  withBase(['stone', 'brick', 'stone']);
  const now = opened(t);
  expect(now.bld(b.id)!.work!.got).toEqual({ stone: 2 * LOAD, brick: LOAD });
  expect(stockOf(now, 'brick')).toBe(3 * LOAD);
  // Made less used is still what there is.
  const { made, used } = flow(now, 'brick');
  const before = flow(t, 'brick');
  expect(made - used - (before.made - before.used)).toBe(3 * LOAD);
  expect(opened(now).state).toEqual(now.state);
});

test('a piece that stands is paid, whatever a later version would build it of, and the rest is asked in full', () => {
  // Two of six pieces stand: a stone and a brick.
  const { t, b, store } = workTown('greatBronze', 1);
  store.stock = { stone: LOAD, brick: LOAD };
  expect(t.startStage(b.id)).toBe('');
  while (partDone(b) < 2 / 6 - 1e-6) t.step();
  live(t, 0.2);
  expect(stockOf(t, 'stone') + stockOf(t, 'brick')).toBe(0);
  // Now the first piece would be marble, and the last one too.
  withBase(['marble', 'brick', 'brick', 'brick', 'brick', 'marble']);
  const now = opened(t);
  const work = now.bld(b.id)!;
  expect(partDone(work)).toBeCloseTo(2 / 6);
  // The stone is built in, and nobody asks marble for that place. Nothing of it comes back either.
  expect(stockOf(now, 'stone')).toBe(0);
  expect(lackingGoods(work)).toEqual([
    ['brick', 3 * LOAD],
    ['marble', LOAD],
  ]);
  const shop = now.bld(store.id)!;
  shop.stock = { brick: 3 * LOAD };
  live(now, 4);
  expect(restOf(now, work)).toMatchObject({ why: 'goods', good: 'marble', loads: 1 });
  shop.stock.marble = LOAD;
  live(now, 2);
  expect(work.work!.done).toBe(2);
  expect(stockOf(now, 'brick') + stockOf(now, 'marble')).toBe(0);
  expect(opened(opened(t)).state).toEqual(opened(t).state);
});

// ---------- who is on the road ----------
/** The bronze has the street of the gate on its left and a street of the camp on its right, and nothing joins the two. */
function twoStreets() {
  const { t } = greatTown({ homes: 30 });
  const { size } = t.map;
  const column = (x: number, y: number) => [0, 1, 2].map((i) => tileAt(t, x, y + i));
  for (let y = 2; y < size - 6; y++)
    for (let x = 2; x < size - 10; x++) {
      const why = [placeProblem(t, 'greatBronze', x, y), placeProblem(t, 'camp', x + 4, y)];
      if (why.some((one) => one && one !== 'street')) continue;
      const [left, lane] = [column(x - 1, y), column(x + 3, y)];
      const gap = gapTo(t, new Set(left));
      const beside = new Set([...lane, ...column(x + 2, y - 1), ...column(x + 4, y - 1)]);
      if (
        !gap ||
        gap.some((tile) => beside.has(tile)) ||
        ![...left, ...lane].every((tile) => canPave(t, tile))
      )
        continue;
      t.pave([...gap, ...left]);
      t.pave(lane);
      const b = t.place('greatBronze', x, y);
      const camp = t.place('camp', x + 4, y);
      if (!b || !camp) continue;
      camp.site = 0;
      t.rebuild(true);
      if (isJoined(t, [t.map.gate], doorsOf(t, b)) && !isJoined(t, [t.map.gate], doorsOf(t, camp)))
        return { t, b, camp, lane };
    }
  throw new Error('no ground');
}

test('a missing street between the gate and the camp is the cause, and not a surveyor who never comes', () => {
  const { t, b, camp, lane } = twoStreets();
  const gate = [t.map.gate];
  expect(isJoined(t, gate, doorsOf(t, b))).toBe(true);
  expect(isJoined(t, doorsOf(t, camp), doorsOf(t, b))).toBe(true);
  expect(isJoined(t, gate, doorsOf(t, camp))).toBe(false);
  expect(t.startStage(b.id)).toBe('');
  expect(restOf(t, b)?.why).toBe('campStreet');
  live(t, 3);
  expect(t.state.walkers.some(({ job }) => job === 'master')).toBe(false);
  // He joins the two, and the surveyor comes.
  const gap = gapTo(t, new Set(lane));
  expect(gap && t.pave(gap)).toBe(true);
  expect(restOf(t, b)?.why).toBe('master');
  for (let i = 0; i < 2 * MONTH && !b.work!.master?.here; i++) t.step();
  expect(b.work!.master?.here).toBe(true);
});

test('a surveyor who is on his way when the stage is taken back does not begin the next one', () => {
  const { t, b } = workTown('greatBronze', 0);
  expect(t.startStage(b.id)).toBe('');
  const masters = () => t.state.walkers.filter(({ job, left }) => job === 'master' && !left);
  while (!masters().length) t.step();
  const [walker] = masters();
  while (b.work!.running) t.undo();
  expect(masters()).toEqual([]);
  expect(t.startStage(b.id)).toBe('');
  const due = t.month() + MASTER_COMES;
  expect(b.work!.master).toEqual({ due });
  // Also in a save from before this: who comes too early was called by nobody.
  t.state.walkers.push(walker);
  for (let i = 0; i < MONTH; i++) t.step();
  expect(b.work!.master).toEqual({ due });
  while (!b.work!.master?.here) t.step();
  expect(t.month()).toBeGreaterThanOrEqual(due);
});

// ---------- trees ----------
/** A temple among trees of which two were cut two months ago, and its builders have felled them all. */
function felledWood() {
  const all = amongTrees();
  const { t, b, store } = all;
  store.stock.wood = 0;
  const tiles = treesUnder(t, b);
  t.state.tick += 4 * MONTH;
  const cutAt = t.month() - 2;
  const young = tiles.slice(0, 2);
  for (const tile of young) t.state.freePlay!.felled[tile] = cutAt;
  t.rebuild(true);
  t.clearUndo();
  return { ...all, tiles, young, cutAt };
}
const fell = (t: Town, b: Bld) => {
  expect(t.startStage(b.id, undefined, 'jupiter')).toBe('');
  b.work!.master = { here: true };
  while (!b.work!.trees) t.step();
};

test('Undo of the first stage gives every tree its own age back, and no wood for nothing', () => {
  const { t, b, tiles, young, cutAt } = felledWood();
  const ages = () => tiles.map((tile) => treeAge(t, tile));
  const before = { ages: ages(), beauty: beautyAt(t, tiles[3]) };
  fell(t, b);
  const { into, over } = b.work!.trees!;
  expect(into + over).toBe(Math.min((tiles.length - 2) * TREES.wood, 7 * LOAD));
  expect(isWhole(t.state, t.map)).toBe(true);
  while (b.work!.running) t.undo();
  expect(ages()).toEqual(before.ages);
  expect(beautyAt(t, tiles[3])).toBe(before.beauty);
  for (const tile of young) expect(t.state.freePlay!.felled[tile]).toBe(cutAt);
  fell(t, b);
  expect(b.work!.trees).toMatchObject({ into, over });
});

test('a work that Undo takes away leaves no bare ground: the trees grow again', () => {
  const { t, b, tiles } = felledWood();
  // As if the stakes were the last thing that he placed.
  t.remove(tileAt(t, b.x, b.y));
  t.clearUndo();
  const again = t.place('greatTemple', b.x, b.y)!;
  fell(t, again);
  Object.assign(again.work!, { done: 1, running: false, ticksLeft: 0, got: {} });
  for (const key of ['bill', 'master', 'paid', 'hands', 'came'] as const) delete again.work![key];
  while (t.canUndo) t.undo();
  expect(t.bld(again.id)).toBeUndefined();
  expect(t.state.cleared).toBeUndefined();
  expect(tiles.map((tile) => treeAge(t, tile))).toEqual(tiles.map(() => 0));
  live(t, TREES.growsIn + 1);
  expect(tiles.every((tile) => isGrown(t, tile))).toBe(true);
  expect(opened(t).state).toEqual(t.state);
});

// ---------- a block is whole ----------
test('a trader unloads a whole block or none, and what he keeps may be ordered again', () => {
  for (const good of ['marble', 'stone'] as const)
    for (const lacks of ['coins', 'room', 'nothing'] as const) {
      const { t, store } = workTown('peaceAltar', 1, RIVER_MOUTH);
      t.setOrder(store.id, good, { kind: 'takes', loads: 2 });
      expect(t.setTrade('pisae', good, { kind: 'buy', loads: 1 })).toBe('');
      t.rebuild(true);
      const trip: TradeTrip = { partner: 'pisae', year: today(t).year, stops: [], load: {} };
      const trader = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
      planBuying(t, trip, 40);
      const [stop] = trip.stops;
      expect(stop).toMatchObject({ good, units: LOAD });
      const bought = () => t.state.freePlay!.trade.done.pisae.bought[good] ?? 0;
      expect(bought()).toBe(LOAD);
      const coins = t.state.money;
      if (lacks === 'coins') t.state.money = t.creditLimit + stop.price! / 2 + 1;
      if (lacks === 'room') store.stock.wood = t.rules.sharedRoom.store! - LOAD / 2;
      const before = t.state.money;
      trade(t, trip, stop, store);
      const units = lacks === 'nothing' ? LOAD : 0;
      expect(store.stock[good] ?? 0, `${good} without ${lacks}`).toBe(units);
      expect(bought()).toBe(units);
      if (units) expect(t.state.money).toBeCloseTo(coins - stop.price!);
      else expect(t.state.money).toBe(before);
      t.state.walkers = t.state.walkers.filter((w) => w !== trader);
      forgetPromises(t);
      // One load less than he wants: the next cart may bring it.
      expect(underOrder(t, 'pisae', good)).toBe(LOAD - units);
    }
});

test('the storm throws a block over the side, and never half of one', () => {
  const { t, near } = workTown('peaceAltar', 1, RIVER_MOUTH);
  const quay = build(t, 'quay', near);
  t.state.freePlay!.ships = [{ id: 77, kind: 'barge', home: quay.id, since: 0 }];
  const stops: TradeTrip['stops'] = [
    { place: quay.id, good: 'marble', units: LOAD, way: 'in' },
    { place: quay.id, good: 'grain', units: 60, way: 'in' },
  ];
  const trip: TradeTrip = { partner: 'pisae', year: today(t).year, stops, load: {}, own: 77 };
  const w = send(t, 'barge', quay.id, [t.map.gate], { trip, units: 0, left: 1 });
  stormAtSea(t);
  expect(w.trip!.stops.map(({ good, units }) => [good, units])).toEqual([
    ['marble', 0],
    ['grain', 30],
  ]);
});

test('while people build a great work the temple of Hercules never says that nobody is at work', () => {
  const { t, b, temple } = casting();
  const says = () => offeringProblem(t, temple);
  expect(says()).toBe('');
  // The same people at the same work. Only the order of the player is another one.
  t.buildWhen(b.id);
  while (!peopleAt(t, b)) t.step();
  expect(says()).toBe(OFFER_WORDS.heFirst);
  // Also when loads are still on their way: with all of them there he would not help either.
  const whole = b.work!.got;
  b.work!.got = { ...whole, bronze: 3 * LOAD };
  expect(peopleAt(t, b)).toBeGreaterThan(0);
  expect(says()).toBe(OFFER_WORDS.heFirst);
  // It goes first, and a load or its hands are not there yet.
  t.buildWhen(b.id, 'first');
  expect(peopleAt(t, b)).toBeGreaterThan(0);
  expect(says()).toBe(OFFER_WORDS.heWaits);
  b.work!.got = whole;
  b.staffed = false;
  expect(peopleAt(t, b)).toBeGreaterThan(0);
  expect(says()).toBe(OFFER_WORDS.heWaits);
  b.staffed = true;
  expect(says()).toBe('');
  // When nobody is there the old sentence is true.
  t.pause(b.id, true);
  expect(peopleAt(t, b)).toBe(0);
  expect(says()).toBe(OFFER_WORDS.nothing.hercules);
});
