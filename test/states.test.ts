// The states of buildings, the shifts of workplaces, and looks: all that the picture works out from the rules.
import { expect, test } from 'bun:test';
import pens from '../art/pens.json';
import { HOME_CLOTHS, HOME_SHAPES, LOOKS } from '../src/data/cast';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { tileAt } from '../src/sim/ground';
import { fullHerd } from '../src/sim/land';
import { Town } from '../src/sim/town';
import type { Bld, Walker } from '../src/sim/types';
import { stepAside, stepTowards } from '../src/view/apart';
import { newCarts, shownCart, stepCartGaps } from '../src/view/carts';
import { WALK, whereIs } from '../src/view/day';
import { characterOf } from '../src/view/doors';
import { familyEvents } from '../src/view/family';
import { isAtWater } from '../src/view/guests';
import { lookOf, lookOfHome } from '../src/view/looks';
import { type MomentPlace, momentsIn, WINDOW } from '../src/view/moments';
import { crewSize, SHIFT, shiftAt, shiftStarts } from '../src/view/shift';
import { hasPeople, stateOf } from '../src/view/states';
import { BANK, coast, ready } from './small-coast';
import { finishSites, MAIN, put, run, runFed, settlers, valley } from './small-valley';

const bld = (id: number, kind: Bld['kind'], x: number, y: number, more: Partial<Bld> = {}) =>
  ({
    id,
    kind,
    x,
    y,
    site: 0,
    live: kind === 'plot',
    q: 1,
    calm: 0,
    bad: 0,
    hungry: 0,
    change: 0,
    ...more,
  }) as Bld;

test('a building says in one word what it is doing, and it follows the rules at once', () => {
  const t = valley();
  const homes = settlers(t, 8);
  const store = put(t, 'store', 8, 21);
  const kiln = put(t, 'kiln', 12, 21);
  expect(stateOf(t, kiln)).toBe('site');
  finishSites(t);
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  store.stock.wood = 40;
  runFed(t, homes, 2);
  expect(stateOf(t, kiln)).toBe('waits');
  store.stock.clay = 40;
  runFed(t, homes, 1);
  expect(stateOf(t, kiln)).toBe('works');
  t.pause(kiln.id, true);
  expect(stateOf(t, kiln)).toBe('paused');
  t.pause(kiln.id, false);
  kiln.staffed = false;
  expect(stateOf(t, kiln)).toBe('nobody');
  kiln.staffed = true;
  Object.assign(kiln, { fire: undefined });
  kiln.stock.pottery = 40;
  expect(stateOf(t, kiln)).toBe('full');
  expect(['works', 'waits', 'full', 'enough'].every((state) => hasPeople(state as 'works'))).toBe(true);
  expect(hasPeople('nobody') || hasPeople('paused') || hasPeople('cutOff')).toBe(false);
});

test('one person for three workers, never more than four', () => {
  expect([1, 3, 4, 5, 6, 8, 10, 12, 30].map(crewSize)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('equal workplaces near each other are never in the same part of a shift', () => {
  const blds = [bld(1, 'kiln', 0, 0), bld(2, 'kiln', 4, 0), bld(3, 'store', 2, 2), bld(4, 'kiln', 8, 0)];
  const starts = shiftStarts(blds);
  const kilns = [1, 2, 4].map((id) => starts.get(id)!);
  for (const [i, a] of kilns.entries())
    for (const c of kilns.slice(i + 1)) {
      const apart = Math.abs(a - c);
      expect(Math.min(apart, 1 - apart)).toBeGreaterThan(0.3);
    }
  // Another one changes nothing for those that are there.
  const more = shiftStarts([...blds, bld(9, 'kiln', 2, 6)]);
  for (const b of blds) expect(more.get(b.id)).toBe(starts.get(b.id)!);
  expect(shiftAt(2.5 * SHIFT, 0.25)).toEqual({ number: 2, time: 0.75 * SHIFT });
});

test('nobody jumps: from one moment to the next he goes no further than he can walk', () => {
  const stops = [
    { from: 0, at: [0, -2] as [number, number], looks: 2 },
    { from: 500, at: [1, -1] as [number, number], to: [-1, 0] as [number, number], looks: 0 },
    { from: 31000, at: [0.5, -1.2] as [number, number], looks: 1 },
    { from: 40000, at: [0, -2] as [number, number], looks: 0, isLast: true },
  ];
  let last = whereIs(stops, 0)!;
  for (let time = 50; time < 60000; time += 50) {
    const now = whereIs(stops, time);
    if (!now) {
      expect(time).toBeGreaterThan(40000);
      return;
    }
    const far = Math.hypot(now.post[0] - last.post[0], now.post[1] - last.post[1]);
    expect(far, `at ${time}`).toBeLessThan((1.5 * 50) / WALK);
    last = now;
  }
  throw new Error('He never goes');
});

test('homes that stand side by side never look alike, wherever they stand', () => {
  let walls = 0;
  let cloths = 0;
  let pairs = 0;
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) {
      const one = lookOfHome({ x, y });
      for (const [dx, dy] of [
        [2, 0],
        [0, 2],
        [2, 1],
        [1, 2],
        [2, 2],
      ]) {
        const other = lookOfHome({ x: x + dx, y: y + dy });
        expect(one.shape === other.shape && one.tint === other.tint, `${x} ${y} ${dx} ${dy}`).toBe(false);
        pairs++;
        if (one.shape === other.shape) walls++;
        if (one.cloth === other.cloth) cloths++;
      }
    }
  // By chance it would be a third and a sixth.
  expect(walls / pairs).toBeLessThan(0.25);
  expect(cloths / pairs).toBeLessThan(0.08);
});

test('no wall has an awning that belongs to it, and no look repeats along a street', () => {
  const seen = new Set<string>();
  const street: string[] = [];
  for (let x = 0; x < 48; x += 2)
    for (let y = 0; y < 48; y++) {
      const { shape, tint, cloth } = lookOfHome({ x, y });
      seen.add(`${shape} ${cloth}`);
      if (y === 5) street.push(`${shape} ${tint} ${cloth}`);
    }
  expect(seen.size).toBe(HOME_SHAPES * HOME_CLOTHS.length);
  for (const step of [2, 3, 4, 5, 6]) {
    const same = street.filter((look, i) => look === street[i + step]).length;
    expect(same, `every ${step} homes`).toBeLessThan(5);
  }
});

test('neighbours do not have the same mark on their roofs, and half of the roofs stay plain', () => {
  let marks = 0;
  let long = 0;
  let plain = 0;
  let pairs = 0;
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const { roof } = lookOfHome({ x, y });
      if (!roof) plain++;
      for (const other of [lookOfHome({ x: x + 2, y }), lookOfHome({ x, y: y + 2 })]) {
        pairs++;
        if (roof && roof === other.roof) marks++;
        if (!roof && !other.roof) long++;
      }
    }
  expect(plain / 48 ** 2).toBeGreaterThan(0.4);
  expect(plain / 48 ** 2).toBeLessThan(0.6);
  expect(marks).toBe(0);
  // By chance it would be a quarter.
  expect(long / pairs).toBeLessThan(0.23);
});

test('people who come one after the other never look the same, and a load changes no clothes', () => {
  for (const [role, looks] of Object.entries(LOOKS))
    for (let id = 1; id < 400; id++) {
      expect(looks).toContain(lookOf(role, id));
      expect(lookOf(role, id), `${role} ${id}`).not.toBe(lookOf(role, id + 1));
    }
  const clothes = (id: number) => [
    LOOKS.farmer.indexOf(lookOf('farmer', id)),
    LOOKS.sack.indexOf(lookOf('sack', id)),
  ];
  for (let id = 1; id < 50; id++) expect(clothes(id)[0]).toBe(clothes(id)[1]);
  expect(lookOf('resident_jar', 7)).toBe(lookOf('resident', 7));
  expect(lookOf('woodman', 7)).toBe('woodman');
});

test('who comes from a shrine never gets a jar when the town is saved and opened', () => {
  const t = valley();
  const homes = [...settlers(t, 8), ...[9, 11, 14, 16].map((x) => put(t, 'plot', x, 21))];
  // Both on one tile of the street.
  put(t, 'well', 13, 21);
  put(t, 'shrine', 13, 19);
  finishSites(t);
  for (const home of homes) Object.assign(home, { live: true, floors: 1 });
  t.rebuild();
  let coming = 0;
  for (let i = 0; i < 80; i++) {
    for (const home of homes) home.got.food = 3;
    run(t, 20);
    const copy = new Town(t.map, JSON.parse(JSON.stringify(t.state)));
    for (const w of t.state.walkers) {
      const same = copy.state.walkers.find(({ id }) => id === w.id)!;
      expect(isAtWater(copy, same)).toBe(isAtWater(t, w));
      if (w.job === 'resident' && w.left) coming++;
    }
  }
  expect(coming).toBeGreaterThan(10);
});

test('in winter nobody waits at the boats, also when fish lies there', () => {
  const t = coast();
  const landing = ready(t, 'landing', 12, BANK);
  landing.staffed = true;
  t.state.tick = 9 * MONTH + 40; // December
  expect(today(t).month).toBe(12);
  landing.stock.fish = 56;
  expect(stateOf(t, landing)).toBe('rests');
});

test('a full pen has a place for every animal', () => {
  expect(fullHerd('sheep')).toBe(12);
  expect(pens.sheep.length).toBe(fullHerd('sheep'));
  expect(pens.pigs.length).toBe(fullHerd('pigs'));
});

test('animals make room for the herder and for each other, softly', () => {
  const herd = [
    { x: 5, y: 5 },
    { x: 5, y: 5 },
    { x: 5.2, y: 5.1 },
    { x: 7, y: 7 },
    { x: 9, y: 9 },
  ];
  const herder = { x: 7.1, y: 7 };
  const places = stepAside(herd, [herder]);
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  expect(far(places[0], places[1])).toBeGreaterThan(0.25);
  expect(far(places[3], herder)).toBeGreaterThan(0.45);
  expect(places[4]).toEqual(herd[4]);
  // They step aside slowly, also when he is there all at once.
  let off = { x: 0, y: 0 };
  for (let i = 0; i < 60; i++) {
    const next = stepTowards(off, { x: 0.3, y: 0.1 }, 50);
    expect(far(next, off)).toBeLessThan(0.02);
    off = next;
  }
  expect(off).toEqual({ x: 0.3, y: 0.1 });
});

test('carts that go the same way keep a distance, and none goes backwards', () => {
  const t = valley();
  const row = Array.from({ length: 24 }, (_, i) => tileAt(t, 8 + i, MAIN));
  const cart = (id: number, path: number[]): Walker => ({
    id,
    job: 'cart',
    bld: 0,
    path,
    i: 0,
    t: 0,
    wait: 20,
  });
  // Three leave the same door in one moment, and one comes towards them.
  const same = [1, 2, 3].map((id) => cart(id, row));
  const other = cart(4, [...row].reverse());
  t.state.walkers = [...same, other];
  const carts = newCarts();
  const places = () =>
    [...same, other].map((w) => {
      const shown = shownCart(t, carts, w, 0).w;
      return (shown.path[shown.i] % t.map.size) + shown.t / 16;
    });
  let last: number[] | undefined;
  for (let tick = 0; tick < 420; tick++) {
    for (const w of t.state.walkers) {
      if (w.wait) w.wait--;
      else if (w.i < w.path.length - 1 && ++w.t >= 16) Object.assign(w, { t: 0, i: w.i + 1 });
    }
    stepCartGaps(t, carts, 0);
    const now = places();
    if (last)
      for (const i of [0, 1, 2])
        expect(now[i], `cart ${i} at ${tick}`).toBeGreaterThanOrEqual(last[i] - 1e-6);
    last = now;
    if (tick > 120) {
      expect(now[0] - now[1]).toBeGreaterThan(1.5);
      expect(now[1] - now[2]).toBeGreaterThan(1.5);
    }
  }
  // They have arrived, and stand in a row. The first one turns round, and goes past the others.
  const before = places()[1];
  same[1].path = [...row].reverse();
  Object.assign(same[1], { i: 0, t: 0, wait: 10 });
  stepCartGaps(t, carts, 0);
  const shown = shownCart(t, carts, same[1], 0).w;
  expect(Math.abs((shown.path[shown.i] % t.map.size) - shown.t / 16 - before)).toBeLessThan(0.05);
});

test('moments are seldom, and two of the same kind are never near each other', () => {
  const places: MomentPlace[] = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    x: (i % 20) * 2,
    y: Math.floor(i / 20) * 3,
    isHome: i % 3 > 0,
  }));
  let count = 0;
  for (let window = 0; window < 40; window++) {
    const plans = momentsIn(places, window);
    count += plans.length;
    for (const one of plans) {
      expect(one.until).toBeLessThanOrEqual(WINDOW);
      const { x, y } = places[one.id - 1];
      for (const other of plans)
        if (other.id < one.id && other.kind === one.kind)
          expect(Math.hypot(places[other.id - 1].x - x, places[other.id - 1].y - y)).toBeGreaterThanOrEqual(
            10,
          );
    }
  }
  expect(count / 40).toBeLessThan(200 / 6);
  expect(count).toBeGreaterThan(40);
});

test('at most one home in twenty shows a wreath, garlands or cypress', () => {
  const homes = Array.from({ length: 60 }, (_, i) =>
    bld(i + 1, 'plot', i * 2, 0, { q: 2, calm: i % 2 ? 1 : 4 }),
  );
  expect(familyEvents(homes, 7).size).toBe(3);
  expect([...familyEvents([homes[1]], 7).values()]).toEqual(['wedding']);
});

test('a street has the character of what stands near it', () => {
  const home = bld(1, 'plot', 10, 10);
  expect(characterOf(home, [home])).toBeUndefined();
  expect(characterOf(home, [bld(2, 'kiln', 14, 10), bld(3, 'fountain', 17, 10)])).toBe('pots');
  // One shop is no market.
  expect(characterOf(home, [bld(2, 'food', 11, 10), bld(3, 'fountain', 15, 10)])).toBe('jars');
  expect(characterOf(home, [bld(2, 'food', 11, 10), bld(3, 'goods', 12, 10)])).toBe('basket');
});
