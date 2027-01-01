// Seven defects that Codex found while it built bridges and gardens (docs/review/16-codex-gardens-and-bridges.md). Each test
// failed before its repair.
import { expect, test } from 'bun:test';
import { FERRY } from '../src/data/crossings';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { CROSSING_WORDS } from '../src/data/text/crossings';
import { MONTH } from '../src/data/year';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { proposeAvenue } from '../src/sim/beautyPlans';
import { waterOn } from '../src/sim/crossingDrag';
import {
  buildCrossing,
  closeCrossing,
  crossingOffers,
  crossingTraffic,
  removeCrossing,
} from '../src/sim/crossings';
import { doorsOf, pathBetween } from '../src/sim/ground';
import { fisheryAt } from '../src/sim/landing';
import { send, stepWalkers } from '../src/sim/people';
import { proposeRound } from '../src/sim/rounds';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { spanOf } from '../src/view/decks';
import { wayUp } from '../src/view/height';
import { placeOfWalker } from '../src/view/people';
import type { View } from '../src/view/view';
import { ready, river, run } from './crossing-town';

const between = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const VIEW = { turn: 0, world: { x: 0, y: 0, scale: { x: 1, y: 1 } } } as unknown as View;
function walk(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    t.state.tick++;
    stepWalkers(t);
  }
}
function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`no ${kind} at ${x}, ${y}`);
  b.site = 0;
  t.rebuild(true);
  return b;
}
const at = (x: number, y: number) => y * VALLEY.size + x;
/** The Valley with a street to the river, a store with wood and three homes. */
function valley() {
  const t = new Town(VALLEY, 'freePlay');
  t.pave(between(2, 26).map((x) => at(x, 24)));
  t.pave(between(24, 30).map((y) => at(26, y)));
  t.pave(between(26, 35).map((x) => at(x, 30)));
  const store = put(t, 'store', 18, 25);
  store.stock = { wood: 120, pottery: 160 };
  for (const x of [27, 29, 31]) Object.assign(put(t, 'plot', x, 28), { live: true, floors: 3, q: 2 });
  t.rebuild(true);
  return { t, store };
}

// ---------- 2 ----------
test('a tree in the new street keeps the wood away, so the bridge is not sold', () => {
  const drag = (t: Town) =>
    waterOn(
      t,
      between(30, 41).map((y) => at(26, y)),
    )!.over!;
  const free = valley().t;
  const clear = drag(free);
  expect(crossingOffers(free, clear.from, clear.to, clear.street).some((o) => o.wood && !o.why)).toBe(true);
  const { t, store } = valley();
  expect(placePiece(t, 'plane', at(26, 33))).toBeTruthy();
  const { from, to, street } = drag(t);
  const { money } = t.state;
  for (const { kind, wood, why } of crossingOffers(t, from, to, street)) {
    if (!wood) continue;
    expect(why, kind).toBe(CROSSING_WORDS.noWay);
    expect(buildCrossing(t, from, to, kind, street), kind).toBeNull();
  }
  expect([t.state.money, store.stock.wood]).toEqual([money, 120]);
});

test('new street that closes a gap in the old one still brings the wood', () => {
  const { t, from, to } = river(5);
  // The street from the store ends three tiles before the bank, and there is an old piece between two gaps.
  for (const tile of [from, from - 1, from - 3]) t.state.roads[tile] = 0;
  t.rebuild(true);
  const why = (street: number[]) => crossingOffers(t, from, to, street).find((o) => o.wood)!.why;
  expect(why([])).toBe(CROSSING_WORDS.noWay);
  expect(why([from - 1])).toBe(CROSSING_WORDS.noWay);
  expect(why([from - 3, from - 2, from - 1])).toBe('');
});

// ---------- 3 ----------
test('Undo of an avenue gives a round its old walk back, as Undo of a street does', () => {
  for (const kind of ['avenue', 'street']) {
    const { t } = valley();
    t.remove(at(26, 26));
    const yard = put(t, 'yard', 24, 22);
    t.setAuto(true);
    const before = structuredClone(t.state.beats);
    expect(before.some(({ broken }) => !broken)).toBe(true);
    if (kind === 'avenue') {
      const { problem, ...design } = proposeAvenue(t, at(26, 24), at(26, 30));
      expect(problem).toBeFalsy();
      expect(buildDesign(t, design)).toBeTruthy();
    } else t.pave([at(26, 26)]);
    run(t, MONTH);
    expect(t.state.beats[0].tiles, kind).toContain(at(26, 26));
    t.undo();
    expect(t.state.beats, kind).toEqual(before);
    expect(yard.beats.length, kind).toBeGreaterThan(0);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
  }
});

// ---------- 11 ----------
/** A landing on the river, with fish above and below it. */
function fishers() {
  const all = river(5);
  const { t } = all;
  const spot = (x: number, y: number) => (t.map.terrain as Uint8Array)[all.at(x, y)];
  expect(spot(12, 4)).toBe(TERRAIN.water);
  const fish = (x: number, y: number) => {
    (t.map.terrain as Uint8Array)[all.at(x, y)] = TERRAIN.fish;
  };
  t.pave([all.at(8, 15), all.at(8, 14), all.at(8, 13), all.at(8, 12), all.at(8, 11)]);
  return { ...all, fish };
}
test('a low bridge warns about fishing boats only if they reach no fish at all', () => {
  for (const hasOther of [true, false]) {
    const { t, at, fish } = fishers();
    fish(12, 4);
    if (hasOther) fish(12, 25);
    const landing = put(t, 'landing', 9, 11);
    expect(fisheryAt(t, landing)!.ground.tiles).toEqual([at(12, 4)]);
    const [from, to] = [at(10, 8), at(16, 8)];
    t.pave([at(8, 10), at(8, 9), at(8, 8), at(9, 8)]);
    const low = crossingOffers(t, from, to).find(({ kind }) => kind === 'timberLow')!;
    expect(low.why).toBe('');
    expect(low.landings).toEqual(hasOther ? [] : [landing.id]);
    expect(low.warnings.includes(CROSSING_WORDS.landing)).toBe(!hasOther);
    // The warning tells the truth about the bridge that stands there.
    buildCrossing(t, from, to, 'timberLow');
    expect(!!fisheryAt(t, landing)).toBe(hasOther);
  }
});

// ---------- 12 ----------
test('a round goes over a whole ferry or not at all, also one that the game proposes', () => {
  const { t, from, to } = ready('ferry', 5);
  expect(t.addBeat([from, from + 1, from + 2, from + 1])).toBeNull();
  const whole = [...between(from, to), ...between(from + 1, to - 1).reverse()];
  const beat = t.addBeat(whole)!;
  expect(beat.broken).toBe(false);
  expect(t.changeBeat(beat.id, [from, from + 1, from + 2, from + 1])).toBe(false);
  expect(beat.tiles).toEqual(whole);
  // The game likes to walk as far as it can, but on a wide ferry it must not turn round.
  for (let width = 3; width <= 20; width++) {
    const town = ready('ferry', width);
    for (const start of [town.from, town.from - 3, town.from - 6]) {
      const round = proposeRound(town.t, start);
      const wet = new Set(round.filter((tile) => tile > town.from && tile < town.to));
      expect([0, width], `${width} from ${start}`).toContain(wet.size);
    }
  }
});
test('an old save with a round that turns on the water has a broken round', () => {
  const { t, from } = ready('ferry', 5);
  t.state.beats.push({ id: t.state.next++, tiles: [from, from + 1, from + 2, from + 1], broken: false });
  t.rebuild();
  expect(t.state.beats.at(-1)!.broken).toBe(true);
});

// ---------- 13 ----------
test('two carts that come from both sides never stand on the same deck', () => {
  for (const kind of ['timberLow', 'timberHigh'] as const)
    for (let width = 3; width <= 8; width++) {
      const { t, c, home, from, to } = ready(kind, width);
      const way = pathBetween(t, [from], [to], true)!;
      const carts = [way, [...way].reverse(), way, [...way].reverse()].map((path) =>
        send(t, 'cart', home.id, path),
      );
      const { low, high } = spanOf(t, c);
      for (let tick = 0; tick < MONTH && t.state.walkers.length; tick++) {
        walk(t, 1);
        const onDeck = t.state.walkers.filter((w) => {
          const { x } = placeOfWalker(VIEW, t, w);
          return x > low + 1e-6 && x < high - 1e-6;
        });
        expect(onDeck.length, `${kind} ${width}, tick ${tick}`).toBeLessThanOrEqual(1);
      }
      expect(carts.every((w) => w.i >= way.length - 1)).toBe(true);
      expect(crossingTraffic(t, c).carts).toBe(4);
    }
});

test('a bridge really carries as many carts a month as its offer says', () => {
  for (let width = 3; width <= 8; width++) {
    const { t, c, home, from, to } = ready('timberLow', width);
    const shown = crossingOffers(river(width).t, from, to).find(({ kind }) => kind === 'timberLow')!;
    const way = pathBetween(t, [from], [to], true)!;
    for (let i = 0; i < 60; i++) send(t, 'cart', home.id, i % 2 ? way : [...way].reverse());
    // The first month begins with an empty bridge.
    walk(t, 2 * MONTH - 1);
    const { carts } = crossingTraffic(t, c);
    expect(Math.abs(carts - shown.capacity), `${width}: ${carts} of ${shown.capacity}`).toBeLessThanOrEqual(
      1,
    );
    expect(carts).toBeGreaterThanOrEqual(shown.capacity);
  }
});

// ---------- 14 ----------
const TRIP = FERRY.loading + FERRY.tileTicks * 5;
test('a closed ferry brings its passengers to the bank first, and takes nobody else on board', () => {
  for (const tick of [1, 20, 60, 150])
    for (const how of ['close', 'no hands'] as const) {
      const { t, c, home, from, to } = ready('ferry', 5);
      const way = pathBetween(t, [from], [to])!;
      const first = send(t, 'resident', home.id, way);
      walk(t, tick);
      const late = send(t, 'resident', home.id, way);
      if (how === 'close') closeCrossing(t, c, true);
      else {
        home.floors = 0;
        t.rebuild(true);
        expect(c.staffed).toBe(false);
      }
      const when = `${how} at ${tick}`;
      expect(t.state.walkers, when).toContain(first);
      expect(t.state.walkers, when).not.toContain(late);
      walk(t, TRIP - tick - 1);
      expect(t.state.walkers, when).toContain(first);
      expect(first.i, when).toBe(way.length - 2);
      walk(t, 1);
      expect(first.i, when).toBe(way.length - 1);
      expect(crossingTraffic(t, c).people, when).toBe(1);
    }
});

// The made river above is no map of the game, so a save of it never opens. This one lies in the valley.
test('a ferry that is closed on the way goes on after a save, and brings him to the bank', () => {
  for (const tick of [1, 20, 60]) {
    const { t } = valley();
    const { from, to, street } = waterOn(
      t,
      between(30, 41).map((y) => at(26, y)),
    )!.over!;
    const c = buildCrossing(t, from, to, 'ferry', street)!;
    c.ticksLeft = 0;
    t.rebuild(true);
    c.staffed = true;
    const home = t.state.blds.find((b) => b.kind === 'plot')!;
    const first = send(t, 'resident', home.id, pathBetween(t, [from], [to])!);
    walk(t, tick);
    closeCrossing(t, c, true);
    expect(t.state.walkers.map(({ id }) => id)).toEqual([first.id]);
    const { town } = loadTown(saveTown(t));
    expect(town).toBeTruthy();
    for (let i = 0; i < 2 * TRIP && t.state.walkers.includes(first); i++) {
      walk(t, 1);
      walk(town!, 1);
      expect(town!.state.walkers, `closed at ${tick}, ${i} later`).toEqual(t.state.walkers);
    }
    // He is over, and the boat is empty.
    expect(first.i).toBe(first.path.length - 1);
  }
});

test('Undo of the closing changes nothing for who is on board, and he walks on', () => {
  const { t, c, home, from, to } = ready('ferry', 5);
  const same = ready('ferry', 5);
  for (const one of [{ t, home }, same]) send(one.t, 'resident', one.home.id, pathBetween(t, [from], [to])!);
  walk(t, 60);
  closeCrossing(t, c, true);
  t.undo();
  walk(t, 200);
  walk(same.t, 260);
  const people = (town: Town) => town.state.walkers.map(({ i, t, path }) => [i, t, path]);
  expect(people(t)).toEqual(people(same.t));
});

test('a cart on the ferry whose store is gone turns round on the bank, not on the water', () => {
  const { t, c, home, store, from, to, at } = ready('ferry', 5);
  t.pave(between(to, to + 5));
  const far = put(t, 'store', 18, 17);
  const way = pathBetween(t, [from], doorsOf(t, far), true)!;
  const cart = send(t, 'cart', store.id, way, { place: far.id, carry: 'wood', units: 20 });
  store.stock.wood! -= 20;
  walk(t, 60);
  t.remove(at(19, 18));
  expect(home).toBeTruthy();
  for (let i = 60; i < TRIP; i++) {
    expect(cart.path[cart.i + 1] - cart.path[cart.i]).toBe(1);
    walk(t, 1);
  }
  expect(cart.path[cart.i]).toBe(to);
  expect(cart.place).toBeUndefined();
  walk(t, TRIP * 3);
  expect(crossingTraffic(t, c).carts).toBe(2);
  expect(t.state.walkers).not.toContain(cart);
});

test('who is on a ferry that is pulled down is gone with it, as on every bridge', () => {
  const { t, c, home, from, to } = ready('ferry', 5);
  send(t, 'resident', home.id, pathBetween(t, [from], [to])!);
  walk(t, 60);
  removeCrossing(t, c);
  expect(t.state.walkers).toEqual([]);
});

// ---------- 19 ----------
test('people climb from a side street onto a ramp without a jump', () => {
  for (const kind of ['timberLow', 'timberHigh'] as const)
    for (const height of [0, 1])
      for (const side of [-1, 1]) {
        const { t, from, at } = ready(kind, 5);
        for (const y of [16 + side, 16 + 2 * side]) (t.map.height as Uint8Array)[at(10, y)] = height;
        t.pave([at(10, 16 + side), at(10, 16 + 2 * side)]);
        const way = [at(10, 16 + 2 * side), at(10, 16 + side), from];
        for (const path of [way, [...way].reverse()]) {
          let last = Number.NaN;
          for (const i of [0, 1])
            for (let part = 0; part <= 1; part += 1 / 32) {
              const up = wayUp(t, path[i], path[i + 1], part);
              if (!Number.isNaN(last))
                expect(Math.abs(up - last), `${kind} ${height} ${i + part}`).toBeLessThan(5);
              last = up;
            }
        }
      }
});
