// What a second reader looked for in the rules of crossings, and the defects that he found. Beauty is on too, because
// both write on the same tiles, share the undo list and take workers.
import { expect, test } from 'bun:test';
import { PIECES, type PieceKind } from '../src/data/beauty';
import { CROSSINGS, type CrossingKind } from '../src/data/crossings';
import { GOODS } from '../src/data/goods';
import { TERRAIN } from '../src/data/terrain';
import { PLACE_PROBLEMS } from '../src/data/text';
import { beautyAt } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { proposeAvenue, proposeSquare } from '../src/sim/beautyPlans';
import { crossingAt, crossingsOf } from '../src/sim/crossingLine';
import {
  buildCrossing,
  closeCrossing,
  crossingOffers,
  damageCrossing,
  mendCrossing,
} from '../src/sim/crossings';
import { streetStillOpen } from '../src/sim/crossingTraffic';
import { cliffsOn, distancesFrom, pathBetween, xyOf } from '../src/sim/ground';
import { leavesStreet } from '../src/sim/land';
import { send } from '../src/sim/people';
import { comingTo, countPromises, goingFrom } from '../src/sim/promises';
import { Town } from '../src/sim/town';
import type { MapDef, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { river } from './crossing-town';
import { Books } from './small-valley';

const copyOf = (t: Town): State => JSON.parse(JSON.stringify(t.state));

function dice(seed: number) {
  let now = seed;
  return (below: number) => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((now / 0x7fffffff) * below) % below;
  };
}
const KINDS = Object.keys(CROSSINGS) as CrossingKind[];
const BEAUTIES = Object.keys(PIECES) as PieceKind[];

/** A river of this width between banks of their own height, with a second street net on the far bank. */
function twoBanks(width: number, west: number, east: number) {
  const all = river(width);
  const { t, at } = all;
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 40; x++) {
      // The land near the gate stays flat.
      const far = Math.max(0, x - 5);
      if (x < 11) t.map.height[at(x, y)] = Math.min(west, far);
      else if (x > 10 + width) t.map.height[at(x, y)] = Math.min(east, Math.max(0, 39 - x));
    }
  (t.map.terrain as Uint8Array)[at(12, 3)] = width > 2 ? TERRAIN.fish : TERRAIN.water;
  t.state.money = 100000;
  const far = 11 + width;
  t.pave(Array.from({ length: 18 }, (_, i) => at(far + 3, 8 + i)));
  t.pave([at(far + 4, 16), at(far + 5, 16), at(far + 6, 16)]);
  t.pave(Array.from({ length: 14 }, (_, i) => at(9, 10 + i)));
  const store = t.place('store', far + 4, 17);
  if (store) Object.assign(store, { site: 0, stock: { clay: 100, wood: 100 } });
  const kiln = t.place('kiln', 6, 14);
  if (kiln) kiln.site = 0;
  t.rebuild(true);
  return all;
}

function sameAsFresh(t: Town, when: string) {
  const fresh = new Town(t.map, copyOf(t));
  const streets = t.state.roads.flatMap((road, tile) => (road ? [tile] : []));
  const some = streets.filter((_, i) => i % 9 === 0);
  for (const a of some)
    for (const cart of [true, false]) {
      const [old, now] = [distancesFrom(t, a, cart), distancesFrom(fresh, a, cart)];
      for (const b of streets)
        if (
          old.stepsTo(b) !== now.stepsTo(b) ||
          old.tilesTo(b) !== now.tilesTo(b) ||
          old.tileBefore(b) !== now.tileBefore(b)
        )
          throw new Error(
            `${when}: from ${a} to ${b}, ${cart ? 'cart' : 'foot'}: ${old.stepsTo(b)} is ${now.stepsTo(b)}`,
          );
    }
  expect([...t.carts].sort(), when).toEqual([...fresh.carts].sort());
  for (let tile = 0; tile < t.state.roads.length; tile++)
    if (beautyAt(t, tile) !== beautyAt(fresh, tile)) throw new Error(`${when}: beauty of ${tile}`);
}

function checkPeople(t: Town, when: string) {
  const onDeck = new Map<object, number>();
  for (const w of t.state.walkers) {
    if (w.job === 'boat' || w.job === 'barge' || leavesStreet(w)) continue;
    expect(streetStillOpen(t, w), `${when}: the way of a ${w.job}`).toBe(true);
    const part = crossingAt(t, w.path[w.i]);
    if (part?.water && (w.job === 'cart' || w.job === 'merchant'))
      onDeck.set(part.crossing, (onDeck.get(part.crossing) ?? 0) + 1);
  }
  for (const count of onDeck.values()) expect(count, `${when}: carts on one deck`).toBe(1);
  const fresh = countPromises(t.state.walkers);
  for (const b of t.state.blds)
    for (const good of GOODS) {
      expect(comingTo(t, b.id, good), when).toBe(fresh.coming.get(b.id)?.[good] ?? 0);
      expect(goingFrom(t, b.id, good), when).toBe(fresh.going.get(b.id)?.[good] ?? 0);
    }
}

/** Somebody walks from one street to another one: a cart with wood from this store, or a person. */
function sendSomebody(t: Town, roll: (below: number) => number) {
  const streets = t.state.roads.flatMap((road, tile) => (road && !crossingAt(t, tile)?.water ? [tile] : []));
  const [a, b] = [streets[roll(streets.length)], streets[roll(streets.length)]];
  const store = t.state.blds.find((one) => one.kind === 'store' && (one.stock.wood ?? 0) >= 10);
  const isCart = !!store && roll(2) === 0;
  const way = pathBetween(t, [a], [b], isCart);
  const owner = isCart ? store : t.state.blds.find((one) => one.kind === 'plot');
  if (!way || !owner) return;
  if (isCart) {
    store.stock.wood! -= 10;
    send(t, 'cart', store.id, way, { carry: 'wood', units: 10 });
  } else send(t, roll(2) ? 'resident' : 'hand', owner.id, way);
}

function doSomething(t: Town, roll: (below: number) => number, width: number) {
  const { size } = t.map;
  const at = (x: number, y: number) => y * size + x;
  const near = () => at(3 + roll(18 + width), 8 + roll(18));
  const all = crossingsOf(t);
  const c = all[roll(all.length || 1)];
  const what = roll(17);
  if (what < 3) {
    const y = 9 + roll(14);
    const line = [at(10, y), at(11 + width, y)];
    if (roll(2)) line.reverse();
    buildCrossing(t, line[0], line[1], KINDS[roll(4)]);
  }
  if (what === 3 && c) closeCrossing(t, c, !c.closed);
  if (what === 4 && c) damageCrossing(t, c, roll(3));
  if (what === 5 && c) mendCrossing(t, c);
  if (what === 6 && c) t.remove(c.from + (c.to > c.from ? 1 : -1) * (roll(3) - 1));
  if (what === 7 || what === 8) t.undo();
  if (what === 9) t.pave([near(), near()]);
  if (what === 10) t.remove(near());
  if (what === 11)
    t.place((['plot', 'store', 'kiln', 'quay', 'landing', 'well'] as const)[roll(6)], ...xyOf(t, near()));
  if (what === 12 || what === 13) {
    const tile = c && roll(2) ? c.from + roll(3) : near();
    placePiece(t, BEAUTIES[roll(BEAUTIES.length)], tile);
  }
  if (what === 14) for (const b of t.state.blds) if (b.kind === 'plot' && b.live) b.floors = 1 + roll(9);
  if (what === 15)
    t.setStaffOrder(
      roll(2)
        ? ['works', 'food', 'stores', 'workshops', 'services']
        : ['services', 'workshops', 'stores', 'food', 'works'],
    );
  if (what === 16 && c) c.ticksLeft = Math.min(c.ticksLeft, 1 + roll(40));
}

for (let seed = 1; seed <= 8; seed++)
  test(`ways, goods, saves and views agree with a new count under any mix of commands (${seed})`, () => {
    const roll = dice(seed * 977);
    const width = 1 + roll(8);
    let { t } = twoBanks(width, roll(4), roll(4));
    const map: MapDef = t.map;
    t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
    const books = new Books(t);
    beautyAt(t, 0);
    for (let turn = 0; turn < 110; turn++) {
      const when = `seed ${seed}, turn ${turn}`;
      for (let i = 0; i < 6; i++) sendSomebody(t, roll);
      doSomething(t, roll, width);
      sameAsFresh(t, when);
      checkPeople(t, when);
      books.run(roll(4) * 60);
      for (const b of t.state.blds)
        if (b.kind === 'plot') Object.assign(b, { hungry: Math.min(b.hungry, 0) });
      checkPeople(t, when);
      expect(isWhole(copyOf(t), map), when).toBe(true);
      for (const good of GOODS) {
        const { there, should } = books.check(good);
        expect(`${when} ${good} ${there}`).toBe(`${when} ${good} ${should}`);
      }
      if (turn % 12 === 0) {
        // The town that goes on, and the same town from its save.
        const loaded = new Town(map, copyOf(t));
        books.run(200);
        for (let i = 0; i < 200; i++) loaded.step();
        expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), when).toBe(true);
        if (turn % 36 === 0) books.t = t = new Town(map, copyOf(t));
      }
    }
  }, 30000);

test('every width and every pair of banks has an offer that works, or a reason', () => {
  for (let width = 1; width <= 9; width++)
    for (let west = 0; west <= 3; west++)
      for (let east = 0; east <= 3; east++)
        for (const kind of KINDS) {
          const { t, from, to } = twoBanks(width, west, east);
          const offer = crossingOffers(t, from, to).find((one) => one.kind === kind);
          if (!offer) continue;
          const c = buildCrossing(t, from, to, kind);
          expect(!!c, `${kind} ${width} ${west} ${east}: ${offer.why}`).toBe(!offer.why);
        }
});

test('a deck and its ramps carry no beautiful thing, and a crossing needs ends without one', () => {
  const { t, from, to } = twoBanks(5, 0, 0);
  const c = buildCrossing(t, from, to, 'timberHigh')!;
  c.ticksLeft = 0;
  t.rebuild(true);
  for (const tile of [from, from - 1, from + 1, from + 3, to])
    expect(placePiece(t, 'hedge', tile), `${tile}`).toBeNull();
  // A square goes round the ramp, and does not fail as a whole.
  expect(proposeSquare(t, from - 41, from - 40).problem).not.toContain('taken');
  expect(proposeSquare(t, from - 41, from + 40).pieces.map(({ tile }) => tile)).not.toContain(from);
  t.remove(from + 1);
  expect(placePiece(t, 'hedge', from)).toBeTruthy();
  expect(crossingOffers(t, from, to).every(({ why }) => why)).toBe(true);
});

test('before you buy you hear that a high ramp cuts the street on the bank, or a door', () => {
  const { t, at, from, to } = river(5);
  // The far bank is three levels high, so the near one gets a ramp of three tiles.
  for (let x = 16; x < 40; x++) for (let y = 0; y < 40; y++) t.map.height[at(x, y)] = 3;
  const said = () =>
    crossingOffers(t, from, to)
      .find(({ kind }) => kind === 'timberLow')!
      .warnings.join();
  t.state.money = 100000;
  const quiet = said();
  t.pave([at(10, 15), at(10, 14)]);
  expect(quiet).not.toBe(said());
  expect(said()).toContain('ramp');
  t.undo();
  expect(said()).toBe(quiet);
  t.place('well', 10, 17);
  expect(said()).toContain('ramp');
});

test('a low bridge names the landing whose boats it stops', () => {
  const { t, at } = twoBanks(5, 0, 0);
  const landing = t.place('landing', 9, 8) ?? t.place('landing', 7, 10);
  if (!landing) throw new Error('no place for the landing');
  const [from, to] = [at(10, 6), at(16, 6)];
  const offers = crossingOffers(t, from, to);
  const low = offers.find(({ kind }) => kind === 'timberLow')!;
  expect(low.landings).toEqual([landing.id]);
  expect(low.warnings.join()).toContain('fishing boats');
  expect(offers.find(({ kind }) => kind === 'timberHigh')!.warnings).toEqual([]);
});

test('a bridge in the way of a barge frees its goods and its part of the year', () => {
  const { t, at, from, to } = river(5);
  for (let x = 11; x <= 15; x++) (t.map.terrain as Uint8Array)[at(x, 0)] = TERRAIN.grass;
  t.state.money = 100000;
  t.pave([at(8, 15), at(8, 14), at(8, 13), at(8, 12), at(8, 11)]);
  const quay = t.place('quay', 9, 11)!;
  quay.site = 0;
  for (const b of t.state.blds) if (b.kind === 'plot') b.floors = 30;
  t.rebuild();
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
  const books = new Books(t);
  quay.stock.pottery = 60;
  t.state.flows.pottery.made[11] += 60;
  const barge = () => t.state.walkers.find((w) => w.job === 'barge');
  for (let i = 0; i < 900 && !barge(); i++) t.step();
  expect(barge()!.trip!.stops).toHaveLength(1);
  while (barge()!.place !== undefined) t.step();
  expect(barge()!.trip!.load.pottery).toBe(60);
  expect(buildCrossing(t, from, to, 'timberLow')).toBeTruthy();
  expect(barge()).toBeUndefined();
  expect(t.state.freePlay!.trade.done.pisae.sold.pottery).toBe(0);
  expect(books.check('pottery').there).toBe(60);
});

test('a ferry in a damaged save cannot stay away for ever', () => {
  const { t, from, to } = river(5);
  const c = buildCrossing(t, from, to, 'ferry')!;
  c.sailing = { to, until: t.state.tick + 100 };
  expect(isWhole(copyOf(t), t.map)).toBe(true);
  c.sailing.until = t.state.tick + 100000;
  expect(isWhole(copyOf(t), t.map)).toBe(false);
});

test('a finished deck keeps the look of its street when something else changes', () => {
  const { t, from, to } = river(5);
  const c = buildCrossing(t, from, to, 'timberLow')!;
  c.ticksLeft = 0;
  t.rebuild(true);
  t.state.roads[from + 2] = 3;
  t.pave([to + 1]);
  expect(t.state.roads[from + 2]).toBe(3);
});

test('no street and no plan goes on from the side of a high ramp', () => {
  const { t, at, from, to } = river(5);
  for (let x = 16; x < 40; x++) for (let y = 0; y < 40; y++) t.map.height[at(x, y)] = 3;
  t.state.money = 100000;
  const beside = [from, at(10, 15), at(10, 14)];
  expect(cliffsOn(t, beside)).toEqual([]);
  expect(buildCrossing(t, from, to, 'timberLow')).toBeTruthy();
  expect(cliffsOn(t, beside)).toEqual([1]);
  expect(proposeAvenue(t, from, at(10, 14)).problem).toBe(PLACE_PROBLEMS.slope);
});
