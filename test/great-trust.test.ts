// A saved town with a great work is the same town. Each of the works is built from its stakes to its end by a player who cannot sit
// still: he begins, stops, takes back, changes his mind and orders goods. At moments that nobody chose the town is saved and opened, and
// both towns live on side by side. And no load and no coin is ever lost on the way: the books are asked after every tick.

import { expect, test } from 'bun:test';
import { ELITE } from '../src/data/elite';
import { sizeOf } from '../src/data/footprint';
import { LOAD } from '../src/data/goods';
import { GREAT, GREAT_WORKS, type Great } from '../src/data/greatWorks';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { note } from '../src/sim/coins';
import { familyArrives } from '../src/sim/elite';
import { add, countMade } from '../src/sim/goods';
import { isFinished, restOf, stageNow } from '../src/sim/greatWorks';
import { gapTo, placeProblem, tileAt, tilesIn } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, Good } from '../src/sim/types';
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

test('each great work, saved and opened at any moment, is the same town for the months after it', () => {
  const seen = new Set<string>();
  for (const [i, kind] of GREAT_WORKS.entries())
    for (const seed of [11 + i, 71 + i]) for (const one of play(kind, seed)) seen.add(one);
  // None of them stood still in the frost since each order has its turn on a cart. This one does.
  for (const one of play('greatBronze', 131)) seen.add(one);
  for (const kind of GREAT_WORKS)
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
