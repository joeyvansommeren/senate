import { expect, test } from 'bun:test';
import { type CrossingKind, FERRY } from '../src/data/crossings';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH, TILE_TICKS } from '../src/data/year';
import { crossingLine } from '../src/sim/crossingLine';
import {
  buildCrossing,
  closeCrossing,
  crossingDetour,
  crossingOffers,
  crossingSentence,
  crossingTraffic,
  damageCrossing,
  mendCrossing,
  threatenedQuays,
} from '../src/sim/crossings';
import { distancesFrom, doorsAt, linked, pathBetween, stepsAround, tilesBetween } from '../src/sim/ground';
import { fisheryAt } from '../src/sim/landing';
import { send, stepWalkers } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Job } from '../src/sim/types';
import { wayToEdge } from '../src/sim/water';
import { waysOnFoot, waysOverWater } from '../src/sim/ways';
import { ready, river } from './crossing-town';

const kinds: CrossingKind[] = ['planks', 'timberLow', 'timberHigh', 'ferry'];
const jobs: Job[] = ['round', 'resident', 'mover', 'hand', 'herder', 'woodman', 'cart', 'merchant'];
function walk(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    t.state.tick++;
    stepWalkers(t);
  }
}

for (const kind of kinds)
  test(`every permitted walker goes both ways on ${kind}`, () => {
    for (const job of jobs)
      for (const reverse of [false, true]) {
        const { t, c, home, from, to } = ready(kind);
        const [a, b] = reverse ? [to, from] : [from, to];
        const cart = job === 'cart' || job === 'merchant';
        const way = pathBetween(t, [a], [b], cart);
        if (kind === 'planks' && cart) {
          expect(way).toBeNull();
          continue;
        }
        expect(way?.length).toBe(to - from + 1);
        const walker = send(t, job, home.id, way!);
        for (let i = 0; i < MONTH && walker.i < way!.length - 1; i++) walk(t, 1);
        expect(walker.path[walker.i], job).toBe(b);
        expect(crossingTraffic(t, c)).toMatchObject({ people: cart ? 0 : 1, carts: cart ? 1 : 0 });
        t.state.tick = MONTH;
        expect(crossingTraffic(t, c)).toMatchObject({ people: 0, carts: 0 });
      }
  });

test('herders and woodmen can reach land on the other side, but cannot leave from a rail', () => {
  for (const kind of kinds) {
    const { t, to, home } = ready(kind);
    const ways = waysOnFoot(t, home, 32);
    expect(ways.has(to)).toBe(true);
    expect(ways.has(to - 1 + 40)).toBe(false);
  }
});

test('a ferry counts twice the width plus one in both directions, including fetch limits and errands', () => {
  for (let width = 3; width <= 20; width++) {
    const { t, from, to } = ready('ferry', width);
    const steps = width * 2 + 1;
    for (const [a, b] of [
      [from, to],
      [to, from],
    ]) {
      expect(distancesFrom(t, a).stepsTo(b)).toBe(steps);
      expect(tilesBetween(t, [a], [b], true)).toBe(steps);
      expect(stepsAround(t, [a], steps - 1).has(b)).toBe(false);
      expect(stepsAround(t, [a], steps).get(b)).toBe(steps);
    }
  }
});

test('one cart or eight people on the ferry, including loading, the return and an empty trip', () => {
  const { t, c, from, to, home } = ready('ferry');
  const way = pathBetween(t, [from], [to])!;
  const trip = FERRY.loading + FERRY.tileTicks * 5;
  for (let i = 0; i < 9; i++) send(t, 'hand', home.id, way);
  send(t, 'cart', home.id, [...way].reverse());
  send(t, 'merchant', home.id, [...way].reverse());
  walk(t, trip - 1);
  expect(crossingTraffic(t, c)).toEqual({ people: 0, carts: 0, cartsWaiting: 2, peopleWaiting: 1 });
  expect(crossingSentence(t, c)).toContain('waiting');
  walk(t, 1);
  expect(crossingTraffic(t, c).people).toBe(8);
  walk(t, trip);
  expect(crossingTraffic(t, c).carts).toBe(1);
  walk(t, trip);
  expect(crossingTraffic(t, c).people).toBe(9);
  walk(t, trip);
  expect(crossingTraffic(t, c).carts).toBe(2);
  send(t, 'cart', home.id, [...way].reverse());
  walk(t, trip);
  expect(t.month()).toBe(1);
  expect(crossingTraffic(t, c).carts).toBe(0);
  walk(t, FERRY.tileTicks * 5);
  expect(crossingTraffic(t, c).carts).toBe(1);
});

test('timber takes opposing carts one by one while people keep walking', () => {
  for (const kind of ['timberLow', 'timberHigh'] as const) {
    const { t, c, home, from, to } = ready(kind);
    const way = pathBetween(t, [from], [to], true)!;
    const first = send(t, 'cart', home.id, way);
    const second = send(t, 'merchant', home.id, [...way].reverse());
    const person = send(t, 'hand', home.id, way);
    walk(t, TILE_TICKS * 3);
    expect(first.i).toBeGreaterThan(0);
    expect(person.i).toBe(first.i);
    expect(second.i).toBe(0);
    expect(crossingTraffic(t, c).cartsWaiting).toBe(1);
    walk(t, TILE_TICKS * 14);
    expect(crossingTraffic(t, c)).toMatchObject({ carts: 2, people: 1 });
  }
});

test('no side doors, shortcuts or jumps between adjacent decks; carts take the long way round', () => {
  const { t, c, from, to, at } = ready('planks');
  const near = at(10, 17),
    far = at(13, 17);
  t.pave([near, far]);
  const other = buildCrossing(t, near, far, 'timberLow')!;
  other.ticksLeft = 0;
  t.rebuild(true);
  expect(linked(t, from + 1, near + 1)).toBe(false);
  expect(doorsAt(t, 11, 15, 1)).not.toContain(from + 1);
  expect(pathBetween(t, [from], [to])!).toHaveLength(4);
  expect(pathBetween(t, [from], [to], true)).toEqual([from, near, near + 1, near + 2, far, to]);
  expect(crossingDetour(t, c)).toBe(6);
  expect(crossingDetour(t, other)).toBe(-1);
  expect(pathBetween(t, [from], [to])!).toHaveLength(4);
  closeCrossing(t, c, true);
  expect(crossingSentence(t, c)).toContain('6 steps');
  expect(pathBetween(t, [from], [to])!).toHaveLength(6);
  damageCrossing(t, other, 0);
  expect(pathBetween(t, [from], [to], true)).toBeNull();
  expect(pathBetween(t, [from], [to])).toHaveLength(6);
  expect(mendCrossing(t, other)).toBe('');
  expect(pathBetween(t, [from], [to], true)).toBeNull();
});

test('a low bridge warns only the quay it actually cuts off, and cached boat ways reopen on removal', () => {
  const { t, at, from, to } = river(5);
  for (let x = 11; x <= 15; x++) t.map.terrain[at(x, 0)] = TERRAIN.grass;
  t.map.terrain[at(12, 18)] = TERRAIN.fish;
  t.pave([at(8, 15), at(8, 14), at(8, 13), at(8, 12), at(8, 11)]);
  const quay = t.place('quay', 9, 11)!;
  const landing = { id: 99, kind: 'landing' as const, x: 9, y: 11 };
  expect(wayToEdge(t, quay)).not.toBeNull();
  expect(fisheryAt(t, landing)).toBeDefined();
  const before = JSON.stringify(t.state);
  const offers = crossingOffers(t, from, to);
  expect(offers[0].kind).toBe('timberHigh');
  const low = offers.find((o) => o.kind === 'timberLow')!;
  expect(low.quays).toEqual([quay.id]);
  expect(low.warnings.join()).toContain('quay');
  expect(threatenedQuays(t, from, to, 'timberLow')).toEqual([quay]);
  expect(threatenedQuays(t, from, to, 'timberHigh')).toEqual([]);
  expect(JSON.stringify(t.state)).toBe(before);
  expect(buildCrossing(t, from, to, 'timberLow')).not.toBeNull();
  expect(wayToEdge(t, quay)).toBeNull();
  expect(fisheryAt(t, landing)).toBeUndefined();
  expect(waysOverWater(t, [from + 1]).size).toBe(0);
  expect(t.remove(from + 1)).toBe(true);
  expect(wayToEdge(t, quay)).not.toBeNull();
  expect(fisheryAt(t, landing)).toBeDefined();
  t.undo();
  expect(wayToEdge(t, quay)).toBeNull();
  t.undo();
  expect(wayToEdge(t, quay)).not.toBeNull();
});

test('boats and barges go both ways below a high deck and across a ferry line; only the ferry admits a mast', () => {
  for (const kind of kinds)
    for (const job of ['boat', 'barge'] as const)
      for (const reverse of [false, true]) {
        const { t, c, from, home } = ready(kind);
        const line = [from + 1 - 40, from + 1, from + 1 + 40];
        if (reverse) line.reverse();
        const passes = kind === 'timberHigh' || kind === 'ferry';
        expect(waysOverWater(t, [line[0]]).has(line[2])).toBe(passes);
        expect(waysOverWater(t, [line[0]], Infinity, undefined, true).has(line[2])).toBe(kind === 'ferry');
        if (!passes) continue;
        const boat = send(t, job, home.id, line);
        walk(t, TILE_TICKS * 2);
        expect(boat.i).toBe(2);
        expect(crossingTraffic(t, c)).toMatchObject({ people: 0, carts: 0 });
      }
});

test('saving a full ferry during loading and during the trip keeps the queue, the return and the count', () => {
  const t = new Town(VALLEY, 'freePlay');
  // The first place is the pool of the great spring.
  const from = VALLEY.terrain.findIndex(
    (_, tile) => tile > 10 * 64 && !!crossingLine(VALLEY, tile, tile + 320, 'ferry'),
  );
  const to = from + 320;
  const home = t.place('plot', 1, 25)!;
  Object.assign(home, { live: true, floors: 2 });
  t.rebuild();
  const ferry = buildCrossing(t, from, to, 'ferry')!;
  const way = pathBetween(t, [from], [to])!;
  for (let i = 0; i < 9; i++) send(t, 'hand', home.id, way);
  send(t, 'cart', home.id, [...way].reverse());
  for (const ticks of [11, 60, 100, 155, 255]) {
    const loaded = loadTown(saveTown(t)).town!;
    expect(loaded).not.toBeNull();
    walk(t, ticks);
    walk(loaded, ticks);
    expect(saveTown(loaded)).toBe(saveTown(t));
  }
  expect(crossingTraffic(t, ferry)).toMatchObject({ people: 9, carts: 1 });
});

test('seven water tiles carry seven carts in a month without carts meeting', () => {
  const { t, c, home, from, to } = ready('timberLow', 7);
  const way = pathBetween(t, [from], [to], true)!;
  for (let i = 0; i < 16; i++) send(t, 'cart', home.id, i % 2 ? way : [...way].reverse());
  // The first one has to walk up from the bank, so the first month brings one less.
  for (const carts of [6, 7]) {
    for (let tick = t.state.tick % MONTH; tick < MONTH - 1; tick++) {
      walk(t, 1);
      const onDeck = t.state.walkers.filter((w) => w.i > 0 && w.i < way.length - 1);
      expect(onDeck.length).toBeLessThanOrEqual(1);
    }
    expect(crossingTraffic(t, c).carts).toBe(carts);
    walk(t, 1);
  }
});

test('a quay with a second exit keeps trading; another town on this map keeps the original route', () => {
  const { t, at, from, to } = river(5);
  t.pave([at(8, 15), at(8, 14), at(8, 13), at(8, 12), at(8, 11)]);
  const quay = t.place('quay', 9, 11)!;
  const other = new Town(t.map, structuredClone(t.state));
  const a = at(10, 9),
    b = at(16, 9);
  t.pave([at(8, 10), at(8, 9), at(9, 9), a]);
  const near = wayToEdge(t, quay)!;
  expect(near).toContain(at(11, 9));
  expect(threatenedQuays(t, a, b, 'timberLow')).toEqual([]);
  expect(buildCrossing(t, a, b, 'timberLow')).not.toBeNull();
  expect(wayToEdge(t, quay)!.length).toBeGreaterThan(near.length);
  expect(wayToEdge(other, quay)).toEqual(near);
  expect(threatenedQuays(t, from, to, 'timberLow')).toEqual([quay]);
});

test('a cart on a removed deck returns its load once, even after undo', () => {
  const { t, from, to, store, c } = ready('timberLow');
  const before = store.stock.wood!;
  const cart = send(t, 'cart', store.id, pathBetween(t, [from], [to], true)!, { carry: 'wood', units: 20 });
  walk(t, 45);
  expect(cart.i).toBeGreaterThan(0);
  t.remove(from + 1);
  expect(t.state.walkers).not.toContain(cart);
  expect(store.stock.wood).toBe(before + 20);
  t.undo();
  expect(store.stock.wood).toBe(before + 20);
  expect(crossingTraffic(t, c).carts).toBe(0);
  expect(pathBetween(t, [from], [to], true)).not.toBeNull();
});

test('a warmed street net agrees with a fresh one through a new shortcut, damage, closure, removal and undo', () => {
  const { t, from, to, at } = river(5);
  const lane = [from, at(10, 17), at(10, 18), at(10, 19), at(10, 20)];
  const across = lane.map((tile) => tile + to - from);
  t.pave([...lane, ...across]);
  const check = () => {
    const fresh = new Town(t.map, structuredClone(t.state));
    for (const a of [from, to, lane[4], across[4]])
      for (const cart of [true, false]) {
        const old = distancesFrom(t, a, cart);
        const now = distancesFrom(fresh, a, cart);
        for (const b of [...lane, ...across, from + 2, lane[4] + 2]) {
          expect([old.stepsTo(b), old.tilesTo(b), old.tileBefore(b)]).toEqual([
            now.stepsTo(b),
            now.tilesTo(b),
            now.tileBefore(b),
          ]);
        }
      }
  };
  check();
  const ferry = buildCrossing(t, lane[4], across[4], 'ferry')!;
  check();
  const bridge = buildCrossing(t, from, to, 'timberHigh')!;
  check();
  bridge.ticksLeft = 0;
  t.rebuild(true);
  check();
  damageCrossing(t, bridge, 1);
  check();
  closeCrossing(t, ferry, true);
  check();
  t.remove(from + 1);
  check();
  t.undo();
  check();
  t.undo();
  check();
});
