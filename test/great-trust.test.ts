// A saved town with a great work is the same town. Each of the works is built from its stakes to its end by a player who cannot sit
// still: he begins, stops, takes back, changes his mind and orders goods. At moments that nobody chose the town is saved and opened, and
// both towns live on side by side. And no load and no coin is ever lost on the way: the books are asked after every tick.

import { expect, test } from 'bun:test';
import { RACES } from '../src/data/circus';
import { ELITE } from '../src/data/elite';
import { sizeOf, spanOf } from '../src/data/footprint';
import { LOAD } from '../src/data/goods';
import { GAMES, GREAT, GREAT_WORKS, type Great, isGiant } from '../src/data/greatWorks';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { aqueductLine } from '../src/sim/aqueduct';
import { placePiece } from '../src/sim/beautyBuildings';
import { today } from '../src/sim/calendar';
import { note } from '../src/sim/coins';
import { familyArrives } from '../src/sim/elite';
import { giantSpot } from '../src/sim/giants';
import { add, countMade } from '../src/sim/goods';
import { greatStages, isFinished, restOf, stageNow } from '../src/sim/greatWorks';
import { doorsOf, gapTo, neighbours, placeProblem, tileAt, tilesIn, tilesOf, xyOf } from '../src/sim/ground';
import { paymentsAhead } from '../src/sim/payments';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, Good } from '../src/sim/types';
import { giantTown } from './giant-town';
import { build, greatTown, withChannel } from './great-town';
import { COINS_BOOK, compareFuture, GOODS_BOOK, TownLaw } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** The nearest ground that carries it, level or not. */
function stake(t: Town, kind: Great, [x, y]: [number, number]): Bld {
  for (let r = 0; r < t.map.size; r++)
    for (let j = Math.max(0, y - r); j <= y + r; j++)
      for (let i = Math.max(0, x - r); i <= x + r; i++) {
        if (Math.max(Math.abs(i - x), Math.abs(j - y)) !== r || placeProblem(t, kind, i, j)) continue;
        const gap = gapTo(t, new Set(tilesIn(t, i, j, sizeOf({ kind }))));
        const b = gap && (!gap.length || t.pave(gap)) && t.place(kind, i, j);
        if (b) return b;
      }
  throw new Error(`no ground for ${kind}`);
}
/** What no partner sells comes to the store by itself, with its line in the book. */
const MADE_HERE: Good[] = ['wood', 'clay', 'pottery', 'wine', 'oil'];
/** These come by cart and by boat only, so that the town is saved with them on the way. */
const BOUGHT: Good[] = ['stone', 'brick', 'bronze', 'marble'];

function worksTown(kind: Great) {
  // At the mouth of the river the barges come. The arch finds no straight street there.
  const map =
    GREAT[kind].maps.includes(RIVER_MOUTH.key) && kind !== 'greatArch'
      ? RIVER_MOUTH
      : FREE_MAPS.find(({ key }) => GREAT[kind].maps.includes(key))!;
  const { t, near, store, granary } = greatTown({ map, homes: Math.max(40, GREAT[kind].people / 30 + 2) });
  t.state.freePlay!.rank = 4;
  t.state.freePlay!.deeds.push('founded');
  if (map === RIVER_MOUTH) build(t, 'quay', near);
  if (kind === 'fountainWall') withChannel(t, near);
  // A rich family builds the tomb.
  const rich = kind === 'roundTomb' ? build(t, 'elite', near) : undefined;
  if (rich) {
    familyArrives(t, rich);
    rich.house!.level = 3;
  }
  const b = stake(t, kind, near);
  build(t, 'camp', [b.x, b.y]);
  granary.stock.grain = 200;
  for (const good of BOUGHT) {
    t.setOrder(store.id, good, { kind: 'takes', loads: 3 });
    for (const partner of partnersOf(map))
      if (mostLoads(t, partner, good, 'buy')) t.setTrade(partner, good, { kind: 'buy', loads: 3 });
  }
  const seller = partnersOf(map).find((one) => mostLoads(t, one, 'grain', 'buy'))!;
  t.setTrade(seller, 'grain', { kind: 'buy', loads: 20 });
  t.rebuild(true);
  return { t, b, store, granary, rich };
}

/** What is going on in the town at the moment of a save. */
function* momentsOf(t: Town, b: Bld): Generator<string> {
  const { work } = b;
  if (stageNow(b)) yield `${b.kind} ${work!.done + 1}`;
  for (const { job, trip, carry, units, place, left, bld } of t.state.walkers) {
    const brings = trip?.stops.filter(({ way }) => way === 'in') ?? [];
    if (brings.some(({ good }) => good === 'marble')) {
      yield `marble by ${job}`;
      if (brings.length > 1) yield 'marble between other goods';
    }
    if (brings.some(({ good }) => good === 'bronze')) yield 'bronze on the road';
    if (job === 'master') yield left ? 'masters on their way home' : 'masters on the road';
    if (job === 'cart' && bld === b.id && carry)
      yield place && !units ? 'a cart to the store' : 'a cart to the work';
  }
  if (work!.master?.here) yield 'masters in the camp';
  if (work!.trees) yield 'trees felled';
  if (work!.when) yield `built ${work!.when}`;
  if (b.paused) yield 'stopped';
  if (t.canUndo) yield 'Undo waits';
  const rest = restOf(t, b);
  if (rest) yield `waits: ${rest.why}`;
  if (isFinished(b)) yield 'finished';
  if (t.state.blds.some(({ house }) => (house?.bad ?? 0) > ELITE.down))
    yield 'a family holds out for its grave';
}

/** Gives the moments in which it was saved. */
function play(kind: Great, seed: number): Set<string> {
  const { t, b, store, granary, rich } = worksTown(kind);
  let random = seed;
  const roll = (n: number) => {
    random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
    return (random >> 8) % n;
  };
  const books = new TownLaw(t, [GOODS_BOOK, COINS_BOOK]);
  const check = (what: string) => {
    const wrong = books.check();
    if (wrong.length) throw new Error(`${kind}, seed ${seed}, tick ${t.state.tick}, ${what}: ${wrong[0]}`);
  };
  const give = (place: Bld, good: Good, units: number) => {
    add(place, good, units);
    countMade(t, good, units);
  };
  const moments = new Set<string>();
  // Stone and bricks for the large ring come by cart, a few loads a year.
  const end = (kind === 'amphitheatre' ? 24 : 12) * 12 * MONTH;
  for (let after = 0; t.state.tick < end && after < (rich ? 40 : 3); ) {
    if (isFinished(b)) after++;
    // What the town lives from: the same for every player.
    // The large ring wants nothing but these, and a store that is full of wine has no room for its stone.
    for (const good of kind === 'amphitheatre' ? (['wood', 'cloth'] as const) : MADE_HERE)
      if ((store.stock[good] ?? 0) < LOAD) give(store, good, 2 * LOAD);
    if ((granary.stock.grain ?? 0) < 60) give(granary, 'grain', 60);
    for (const home of t.state.blds)
      if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
    // The rich family lacks this and that. When it falls for it, somebody helps it up again.
    if (rich?.house?.level && rich.house.level < 3) Object.assign(rich.house!, { level: 3, bad: 0, good: 0 });
    if (t.state.money < 2000) {
      t.state.money += 5000;
      note(t, 'rewards', 5000);
    }
    // And what comes into his mind.
    const answers = stageNow(b) || isFinished(b) ? undefined : GREAT[kind].stages[b.work!.done].asks;
    const isIdle = !stageNow(b) && !isFinished(b);
    const idea = roll(20);
    if (isIdle && roll(3)) t.startStage(b.id, undefined, answers?.[roll(answers.length)]);
    else if (idea < 2) t.undo();
    else if (idea < 4) t.buildWhen(b.id, ([undefined, 'first', 'winter'] as const)[roll(3)]);
    else if (idea < 6) t.pause(b.id, !b.paused);
    else if (idea < 9) {
      const tile = tileAt(t, b.x - 3 + roll(12), b.y - 3 + roll(12));
      if (roll(2)) t.pave([tile]);
      else if (t.state.roads[tile] && t.remove(tile)) t.undo();
    }
    if (kind === 'amphitheatre' && !roll(6)) t.inviteGuests(b.id, roll(3) ? partnersOf(t.map)[0] : 'nobody');
    if (b.paused && roll(3)) t.pause(b.id, false);
    if (!t.bld(b.id)) throw new Error(`${kind}: Undo took the work away`);
    check('after an act');
    for (let i = 20 + roll(300); i > 0; i--) {
      t.step();
      t.news.length = 0;
      check('in time');
    }
    if (roll(4)) continue;
    const now = [...momentsOf(t, b)];
    const text = saveTown(t);
    const reading = loadTown(text);
    if (!reading.town)
      throw new Error(`${kind}, seed ${seed}, tick ${t.state.tick}: ${reading.problem} (${now})`);
    expect(JSON.parse(saveTown(reading.town)).state).toEqual(JSON.parse(text).state);
    // Most of the time some days, and now and then a season.
    const other = compareFuture(t, roll(5) ? 60 + roll(400) : 3 * MONTH, () => check('beside its twin'));
    if (other) throw new Error(`${kind}, seed ${seed} (${now}): ${other.wrong}`);
    for (const one of now) moments.add(one);
  }
  expect(isFinished(b), `${kind}, seed ${seed}: ${JSON.stringify([b.work, restOf(t, b)])}`).toBe(true);
  return moments;
}

// The giants have a file of their own.
const SMALL = GREAT_WORKS.filter((kind) => !isGiant(kind));
test('each great work, saved and opened at any moment, is the same town for the months after it', () => {
  const seen = new Set<string>();
  for (const [i, kind] of SMALL.entries())
    for (const seed of [11 + i, 71 + i]) for (const one of play(kind, seed)) seen.add(one);
  // None of them stood still in the frost since each order has its turn on a cart. This one does.
  for (const one of play('greatBronze', 131)) seen.add(one);
  for (const kind of SMALL)
    for (const [i] of GREAT[kind].stages.entries()) expect(seen).toContain(`${kind} ${i + 1}`);
  for (const one of MOMENTS) expect(seen).toContain(one);
}, 300000);
/** It is no proof if one of these never happened at a save. */
const MOMENTS = [
  'marble by barge',
  'marble by merchant',
  'marble between other goods',
  'bronze on the road',
  'a cart to the store',
  'a cart to the work',
  'masters on the road',
  'masters in the camp',
  'masters on their way home',
  'trees felled',
  'Undo waits',
  'stopped',
  'built first',
  'built winter',
  'waits: goods',
  'waits: master',
  'waits: season',
  'waits: frost',
  'waits: sea',
  'a family holds out for its grave',
  'finished',
];

// ---------- the giants ----------
/** Nothing stands in anything else, and no street lies below a house. A save does not ask for all of this. */
function overlaps(t: Town): string | undefined {
  const taken = new Map<number, number>();
  for (const b of t.state.blds)
    for (const tile of tilesOf(t, b)) {
      if (taken.has(tile)) return `${b.kind} stands in ${t.bld(taken.get(tile))?.kind}`;
      if (t.state.roads[tile] && b.kind !== 'greatArch') return `a street lies below ${b.kind}`;
      taken.set(tile, b.id);
    }
  return undefined;
}
/** A town with a small work and things round it that somebody put there, here and there, and took away again. Then he wants the giant. */
function playGiant(small: 'amphitheatre' | 'circus', seed: number): Set<string> {
  const { t, b, store, near } = giantTown(small, seed % 3 ? seed : 0);
  // Only then the town may build arches of its own.
  withChannel(t, near);
  // Guests find something to buy.
  const shop = build(t, 'goods', near);
  let random = seed;
  const roll = (n: number) => {
    random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
    return (random >> 8) % n;
  };
  const seen = new Set<string>();
  const care = () => {
    t.state.money = 40000;
    for (const one of [store, shop]) one.staffed = true;
    shop.stock.pottery = 400;
    Object.assign(store.stock, { pottery: 60, brick: 80, wood: 80, stone: 80 });
    for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 600;
    for (const home of t.state.blds)
      if (home.kind === 'plot' && home.live) Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
  };
  const check = (what: string) => {
    const where = `${small}, seed ${seed}, tick ${t.state.tick}, ${what}`;
    const wrong = overlaps(t);
    if (wrong) throw new Error(`${where}: ${wrong}`);
    const reading = loadTown(saveTown(t));
    if (!reading.town) throw new Error(`${where}: ${reading.problem}`);
    // The tool of the small work is in the hand now and then. The day goes on all the same.
    t.revision++;
    t.rebuild(true);
    if (roll(2)) expect(placeProblem(t, small, roll(t.map.size - 12), roll(t.map.size - 12))).toBe('oneWork');
    if (doorsOf(t, b).length)
      expect(
        paymentsAhead(t, 12).map(({ kind }) => kind),
        where,
      ).toEqual([b.kind] as Great[]);
  };
  // So that the day of the small work comes in the first stage of the giant now and then.
  const { month, start } = small === 'circus' ? RACES : GAMES;
  if (roll(2))
    while (today(t).month !== month || t.state.tick % MONTH !== (start + MONTH - 15) % MONTH) {
      if (t.state.tick % 60 === 0) care();
      t.step();
      t.news.length = 0;
      if (today(t).month === month && start < 15 && t.state.tick % MONTH > start) break;
    }
  care();
  const spot = giantSpot(b);
  const ground = tilesIn(t, spot.x - 1, spot.y - 1, [
    spanOf(sizeOf(spot))[0] + 2,
    spanOf(sizeOf(spot))[1] + 2,
  ]).filter((tile) => t.buildingAt[tile] !== b.id);
  const somewhere = () => ground[roll(ground.length)];
  const things: [string, () => unknown][] = [
    ['a plot', () => Array.from({ length: 80 }, somewhere).some((tile) => t.place('plot', ...xyOf(t, tile)))],
    ['a street', () => t.pave([somewhere()])],
    ['a street away', () => t.state.roads[somewhere()] && t.remove(somewhere())],
    [
      'a wall',
      () => {
        const tile = somewhere();
        return placePiece(t, 'wall', tile, neighbours(t, tile)[roll(4)]);
      },
    ],
    ['a tree', () => placePiece(t, 'plane', somewhere())],
    [
      'an aqueduct',
      () => {
        // Its line goes over the ground, and its tower stands beside it.
        if (t.state.blds.some(({ kind }) => kind === 'aqueduct')) return false;
        const own = new Set(ground);
        const small = new Set(tilesOf(t, b));
        const inner = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)).filter((tile) => !small.has(tile)));
        for (let y = Math.max(0, spot.y - 24); y < spot.y + 40; y++)
          for (let x = Math.max(0, spot.x - 24); x < spot.x + 40; x++) {
            const why = placeProblem(t, 'aqueduct', x, y);
            if (why && why !== 'street') continue;
            const line = aqueductLine(t, x, y);
            const tower = tilesIn(t, x, y, sizeOf({ kind: 'aqueduct' }));
            if (!line?.some((tile) => inner.has(tile)) || tower.some((tile) => own.has(tile))) continue;
            const gap = gapTo(t, new Set(tower));
            if (gap && !gap.some((tile) => line.includes(tile)) && (!gap.length || t.pave(gap)))
              return !!t.place('aqueduct', x, y);
          }
        return false;
      },
    ],
    ['a library', () => t.place('library', ...xyOf(t, somewhere()))],
  ];
  // Now and then arches, and nothing else that could be in the way.
  const isArches = seed % 4 === 1;
  const wanted = isArches ? 1 : 1 + roll(3);
  for (let i = 0; i < wanted; i++) {
    const [name, put] = isArches
      ? things.find(([one]) => one === 'an aqueduct')!
      : things[roll(things.length)];
    care();
    if (!put()) continue;
    seen.add(name);
    // Most of it he takes away again, and Undo knows that.
    if (roll(3)) {
      const tile = ground.find((one) => t.buildingAt[one] && t.buildingAt[one] !== b.id);
      if (tile !== undefined && name !== 'an aqueduct' && t.remove(tile)) seen.add(`${name} taken away`);
    }
    check(name);
  }
  const why = t.grow(b.id);
  check(why ? 'refused' : 'begun');
  seen.add(why ? 'refused' : 'begun');
  if (why) return seen;
  care();
  for (let i = 0; i < 30 + roll(60); i++) {
    t.step();
    t.news.length = 0;
  }
  if ((b.races ?? b.games)?.last?.sales) seen.add('its day came in the first stage');
  check('in the first stage');
  if (roll(2)) {
    t.undo();
    expect(b.kind).toBe(small);
    seen.add('taken back');
    check('taken back');
    for (let i = roll(4); i > 0 && t.canUndo; i--) t.undo();
    check('and more taken back');
    return seen;
  }
  while (!b.work!.done) {
    if (t.state.tick % 20 === 0) care();
    Object.assign(b.work!.got, greatStages(b)[0].goods);
    if (b.work!.master) b.work!.master = { here: true } as never;
    t.step();
    t.news.length = 0;
  }
  check('the first stage is ready');
  for (let i = 0; i < 12 && t.canUndo; i++) {
    t.undo();
    check('Undo after the first stage');
  }
  seen.add('first stage ready');
  return seen;
}
test('a giant on any ground: it refuses or it grows, and each town on the way opens, also after Undo', () => {
  const seen = new Set<string>();
  for (const small of ['amphitheatre', 'circus'] as const)
    for (let seed = 1; seed <= 40; seed++)
      for (const one of playGiant(small, seed * 7919)) seen.add(`${small}: ${one}`);
  for (const one of [
    'a plot',
    'a plot taken away',
    'a street',
    'a wall',
    'refused',
    'begun',
    'taken back',
    'first stage ready',
    'its day came in the first stage',
  ])
    for (const small of ['amphitheatre', 'circus']) expect(seen).toContain(`${small}: ${one}`);
  expect(seen).toContain('circus: an aqueduct');
}, 300000);
