// A saved town with raids is the same town. A player who cannot sit still forms bands, builds and mends walls, answers, gives orders and
// changes his mind. At moments that nobody chose the town is saved and opened, and both towns live on side by side. No load and no coin is
// ever lost on the way: the books are asked after every tick. test/great-trust.test.ts does the same for the great works.
import { expect, test } from 'bun:test';
import { partnersOf } from '../../src/data/trade';
import { isWarKind } from '../../src/data/war/pieces';
import { OUR_UNITS, UNITS } from '../../src/data/war/units';
import { MONTH } from '../../src/data/year';
import { note } from '../../src/sim/coins';
import { add as addGood, countMade } from '../../src/sim/goods';
import { placeProblem, tileAt } from '../../src/sim/ground';
import { loadTown, saveTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import { mostLoads } from '../../src/sim/trade';
import type { Bld, Good } from '../../src/sim/types';
import { dealPieces, dropBand, formBand } from '../../src/sim/war/bands';
import { finishFight } from '../../src/sim/war/battle';
import { isArmed, isResting, warOf } from '../../src/sim/war/book';
import { answerPensions } from '../../src/sim/war/pension';
import { buyRoad, offerPeace } from '../../src/sim/war/quarrel';
import { answerRaid, chooseField, fieldsFor, isAsked, raidOf, sendRaid } from '../../src/sim/war/raids';
import { chooseWar } from '../../src/sim/war/setting';
import { breakWall, isClosed, mendWall, wallAt, wallsOf } from '../../src/sim/war/walls';
import { add } from '../god-town';
import { COINS_BOOK, compareFuture, GOODS_BOOK, TownLaw } from '../law';
import { WAR } from '../warLaw';
import { close } from './ring';
import { anyOrder, anyWall, warTown } from './war-town';

/** What is going on in the town at the moment of a save. */
function* momentsOf(t: Town): Generator<string> {
  const book = warOf(t);
  if (!book) return;
  const { coming, fight, bands, quarrel, toll, herds, hurt, stone, next } = book;
  if (coming) {
    yield coming.waits !== undefined
      ? 'they wait before the gate'
      : isAsked(t, coming)
        ? 'the question'
        : 'the cause';
    if (!t.bld(coming.aim)) yield 'their store is gone';
    if (coming.brings?.length) yield 'engines on the road';
  }
  if (bands.some(({ called }) => called)) yield 'men are called';
  if (fight) {
    yield fight.walls ? 'a fight at the wall' : 'a fight in the open';
    if (!fight.beat) yield 'before the first step';
    if (fight.winner !== undefined) yield 'the last men go home';
    if (fight.bands.some(({ order }) => order)) yield 'an order';
    if (coming && t.month() > coming.due) yield 'a fight after a wait';
  }
  for (const w of wallsOf(t)) {
    if (w.broken) yield w.ticksLeft ? (w.got ? 'a repair' : 'a repair without goods') : 'a hole';
    else if (w.ticksLeft) yield 'a wall is built';
  }
  if (quarrel) yield 'a quarrel';
  if (toll) yield 'they sit at the bridge';
  if (herds !== undefined) yield 'the herds come';
  if (hurt.length) yield 'somebody lies at home';
  if (stone.some(({ pension }) => pension)) yield 'a pension';
  if (t.state.blds.some(({ lot }) => lot)) yield 'arms are made';
  if (t.state.blds.some((b) => isResting(t, b))) yield 'peace beside an armoury';
  if (next) yield 'another choice from January on';
  if (t.canUndo) yield 'Undo waits';
  if (book.shut)
    for (const { job, trip, path, i } of t.state.walkers)
      if (wallAt(t, path[i + 1])?.kind === 'gate')
        yield trip ? 'a merchant at the bar' : `a ${job} at the bar`;
}

/** Gives the moments in which it was saved. */
function play(seed: number): Set<string> {
  let random = seed * 7919;
  const roll = (n: number) => {
    random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
    return (random >> 8) % n;
  };
  const isRing = seed % 3 > 0;
  const { t } = warTown(seed % 2 ? 'wars' : 'raids');
  t.state.money = 20_000;
  if (isRing) close(t);
  for (const [kind, x, y] of [
    ['signaltower', 12, 23],
    ['horseyard', 33, 25],
    ['surgeon', 37, 25],
  ] as const)
    if (!t.buildingAt[tileAt(t, x, y)]) add(t, kind, x, y);
  // Merchants and carts come through the gate all the time.
  for (const partner of partnersOf(t.map))
    for (const good of ['grain', 'iron', 'wood'] as Good[])
      if (mostLoads(t, partner, good, 'buy')) t.setTrade(partner, good, { kind: 'buy', loads: 4 });
  t.rebuild(true);
  const books = new TownLaw(t, [GOODS_BOOK, COINS_BOOK, WAR]);
  const check = (what: string) => {
    const [wrong] = books.check();
    if (wrong) throw new Error(`seed ${seed}, tick ${t.state.tick}, ${what}: ${wrong}`);
  };
  const give = (place: Bld | undefined, good: Good, units: number) => {
    if (!place || (place.stock[good] ?? 0) >= units) return;
    addGood(place, good, units);
    countMade(t, good, units);
  };
  const store = (kind: 'store' | 'granary') => t.state.blds.filter((b) => b.kind === kind && !b.site)[0];
  const moments = new Set<string>();
  for (let round = 0; round < 130; round++) {
    const book = warOf(t)!;
    // The store is empty now and then, so that a mason waits for his bricks.
    for (const good of ['wood', 'clay', 'iron'] as Good[]) if (roll(3)) give(store('store'), good, 60);
    give(store('granary'), 'grain', 200);
    for (const b of t.state.blds)
      if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3, q: 2, hungry: -1000 });
    if (t.state.money < 5000) {
      t.state.money += 10_000;
      note(t, 'rewards', 10_000);
    }
    const raid = raidOf(t);
    const idea = roll(24);
    // They sit there into the next month, and then he goes out after all.
    if (raid?.waits !== undefined && t.month() > raid.due && roll(3)) answerRaid(t, 'go');
    if (book.fight) {
      if (!roll(7)) finishFight(t);
      else for (let n = roll(4); n > 0 && book.fight; n--) anyOrder(t, roll);
      if (!roll(6)) chooseWar(t, 'peace');
    } else if (isArmed(t) && !raid && idea < 12)
      sendRaid(t, roll(3) ? 1 : 5, 16 * (1 + roll(4)), (['road', 'unpaid', 'valley'] as const)[roll(3)]);
    else if (raid && idea < 9) {
      // Who sits before the gate is mostly left alone, else he never goes home.
      if (raid.waits === undefined || !roll(12))
        answerRaid(
          t,
          isClosed(t) && roll(3) ? 'shut' : (['talk', 'pay', 'go', 'go', 'give', 'go'] as const)[roll(6)],
        );
      if (raid.who === 'unpaid' && isClosed(t) && !roll(2)) raid.brings = ['ladders', 'ram', 'onager'];
      const fields = raidOf(t) ? fieldsFor(t, raid) : [];
      if (fields.length) chooseField(t, fields[roll(fields.length)].middle);
    } else if (idea < 15 && isArmed(t)) {
      const unit = OUR_UNITS[roll(OUR_UNITS.length)];
      const band = formBand(t, unit);
      // Half of them get all that they need, and the others wait for the shops.
      if (band && roll(3)) {
        for (const piece of UNITS[unit].pieces) book.pieces[piece] += 16;
        band.drill = 4;
        dealPieces(t);
      }
    } else if (idea === 15 && book.bands.length) dropBand(t, book.bands[roll(book.bands.length)].id);
    else if (idea < 19) {
      // Two of three towns keep their ring, or nobody would ever stand before it.
      if (!isRing || !roll(6)) anyWall(t, roll);
    } else if (idea === 19) chooseWar(t, (['peace', 'raids', 'wars', 'wars'] as const)[roll(4)]);
    else if (idea === 20) t.undo();
    else if (idea === 21) {
      // Another store takes its place, so that the town can go on.
      const old = store('granary');
      if (old && t.state.blds.filter(({ kind }) => kind === 'granary').length > 1)
        t.remove(tileAt(t, old.x, old.y));
      else if (!placeProblem(t, 'granary', 30, 15)) add(t, 'granary', 30, 15, { staffed: true });
      t.rebuild(true);
    } else if (idea === 22) offerPeace(t);
    else buyRoad(t);
    for (const w of wallsOf(t)) {
      if (w.broken && !w.ticksLeft && !roll(2)) mendWall(t, w);
      // Somebody is careless with a cart.
      else if (!w.ticksLeft && !w.broken && !roll(isRing ? 2000 : 150) && !book.shut && !book.fight)
        breakWall(t, w.tiles[0]);
    }
    if (roll(3)) answerPensions(t, true);
    check('after an act');
    // Peace at a moment in which carts of the shops are out: on their way to a store, and on their way back.
    const cartsOut = () => t.state.walkers.filter((w) => w.job === 'cart' && isWarKind(t.bld(w.bld)?.kind));
    if (isArmed(t) && !roll(9))
      for (let i = roll(900); i > 0 && !(cartsOut().length && !roll(20)); i--) {
        t.step();
        check('before peace');
      }
    const carts = cartsOut();
    if (isArmed(t) && !book.fight && carts.length && !roll(3)) {
      for (const { units, place } of carts)
        moments.add(
          units
            ? 'peace with a loaded cart'
            : place === undefined
              ? 'peace with an empty cart'
              : 'peace with a cart on its way',
        );
      const bench = () => t.state.blds.map(({ lot, work }) => lot && JSON.stringify(work!.got)).join();
      const before = bench();
      chooseWar(t, 'peace');
      check('at peace');
      const other = compareFuture(t, 20 + roll(400), () => check('beside its twin, at peace'));
      if (other) throw new Error(`seed ${seed}, peace with carts: ${other.wrong}`);
      expect(bench()).toBe(before);
      chooseWar(t, seed % 2 ? 'wars' : 'raids');
    }
    for (let i = roll(3) ? roll(250) : roll(2 * MONTH); i > 0; i--) {
      t.step();
      t.news.length = 0;
      check('in time');
    }
    // While the gates are shut, a merchant comes to them sooner or later. That is a good moment for a save.
    const isAtBar = () => [...momentsOf(t)].includes('a merchant at the bar');
    for (let i = 500; i > 0 && warOf(t)?.shut && !book.fight && !isAtBar(); i--) {
      t.step();
      check('behind the gates');
    }
    if (!isAtBar() && !roll(3)) continue;
    const now = [...momentsOf(t)];
    const text = saveTown(t);
    const { town, ...reading } = loadTown(text);
    if (!town) throw new Error(`seed ${seed}, tick ${t.state.tick}: ${JSON.stringify(reading)} (${now})`);
    expect(town.state).toEqual(t.state);
    const other = compareFuture(t, roll(8) ? 30 + roll(300) : 2 * MONTH, () => check('beside its twin'));
    if (other) throw new Error(`seed ${seed} (${now}): ${other.wrong}`);
    for (const one of now) moments.add(one);
  }
  return moments;
}

test('a town with raids and wars, saved and opened at any moment, is the same town afterwards', () => {
  const seen = new Map<string, number>();
  for (let seed = 1; seed <= 16; seed++)
    for (const one of play(seed)) seen.set(one, (seen.get(one) ?? 0) + 1);
  const never = MOMENTS.filter((one) => !seen.has(one));
  expect(never, [...seen].join('; ')).toEqual([]);
}, 600_000);
/** It is no proof if one of these never happened at a save. */
const MOMENTS = [
  'the cause',
  'the question',
  'engines on the road',
  'men are called',
  'they wait before the gate',
  'a fight in the open',
  'a fight at the wall',
  'a fight after a wait',
  'before the first step',
  'an order',
  'the last men go home',
  'a wall is built',
  'a hole',
  'a repair',
  'a repair without goods',
  'a quarrel',
  'they sit at the bridge',
  'somebody lies at home',
  'a pension',
  'arms are made',
  'peace beside an armoury',
  'another choice from January on',
  'a merchant at the bar',
  'Undo waits',
  'peace with a loaded cart',
  'peace with a cart on its way',
];
