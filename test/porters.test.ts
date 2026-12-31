// A small load shows as a man who carries it. For the rules he is a cart.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { PORTER_UNITS, SMALL_SENDERS } from '../src/data/porters';
import { SCENARIOS } from '../src/data/scenarios';
import { isPorter, wheelStreets } from '../src/sim/porters';
import { rulesOfScenario } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import type { Walker } from '../src/sim/types';
import { liveFree } from './players/freeYears';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';

const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state));
/** Two years of a plain town. */
const plain = (() => {
  let town: Town | undefined;
  return () => {
    if (!town) {
      const mayor = new Steward(VALLEY, TRADES.pottery, { people: 300, wantsComfort: false });
      liveFree(mayor, 2);
      town = mayor.t;
    }
    return copyOf(town);
  };
})();

const sizeOf = (w: Walker) => Math.max(w.units ?? 0, w.wanted ?? 0);

test('whoever carries it, all that is saved stays the same, and small loads go with a man there and back', () => {
  const play = () => {
    const t = plain();
    const old = new Set(t.state.walkers.map(({ id }) => id));
    /** What each one set out for, and what he was in each tick. */
    const trips = new Map<number, { units: number; was: Set<boolean> }>();
    for (let i = 0; i < 840 * 6; i++) {
      t.step();
      for (const w of t.state.walkers) {
        if (w.job !== 'cart' || old.has(w.id)) continue;
        const trip = trips.get(w.id) ?? { units: sizeOf(w), was: new Set() };
        trips.set(w.id, trip);
        trip.was.add(isPorter(t, w));
      }
    }
    return { state: JSON.stringify(t.state), trips: [...trips.values()] };
  };
  const before = during({ porters: false }, play);
  const now = during({ porters: true }, play);
  expect(now.state).toBe(before.state);
  expect(now.trips.length).toBeGreaterThan(20);
  for (const { was } of before.trips) expect([...was]).toEqual([false]);
  // Nobody turns into a cart when he is empty on his way home.
  for (const { units, was } of now.trips) expect([...was]).toEqual([units <= PORTER_UNITS]);
  expect(new Set(now.trips.flatMap(({ was }) => [...was])).size).toBe(2);
});

test('one block of stone goes with oxen, a town that was opened knows its porters, and a long year forgets the old ones', () => {
  during({ porters: true }, () => {
    const t = plain();
    const cart = { ...t.state.walkers[0], id: 1e6, job: 'cart' as const, units: 10, wanted: undefined };
    expect(isPorter(t, { ...cart, carry: 'clay' })).toBe(true);
    expect(isPorter(t, { ...cart, carry: 'clay', units: 11 })).toBe(false);
    expect(isPorter(t, { ...cart, carry: 'stone' })).toBe(false);
    const isOut = (w: Walker) => isPorter(t, w) && !!sizeOf(w);
    for (let i = 0; i < 2000 && !t.state.walkers.some(isOut); i++) t.step();
    const loaded = copyOf(t);
    expect(loaded.loads.size).toBe(0);
    for (const w of t.state.walkers.filter(isOut))
      expect(isPorter(loaded, loaded.state.walkers.find(({ id }) => id === w.id)!)).toBe(true);
    // And who was out with a load comes home as the man that he was.
    const men = new Set(loaded.state.walkers.filter((w) => isPorter(loaded, w)).map(({ id }) => id));
    for (let i = 0; i < 840; i++) {
      loaded.step();
      for (const w of loaded.state.walkers) if (men.has(w.id)) expect(isPorter(loaded, w)).toBe(true);
    }
    for (let i = 0; i < 840 * 12; i++) t.step();
    expect(t.loads.size).toBeLessThan(2 * t.state.walkers.length + 60);
  });
});

test('the episodes and the scenarios keep their carts', () => {
  expect([MODES.story, MODES.test].some(({ porters }) => porters)).toBe(false);
  during({ porters: true }, () => {
    for (const { id } of SCENARIOS) expect(rulesOfScenario(id).porters).toBe(false);
  });
});

test('the plan of the carts draws wheels only where carts go', () => {
  during({ porters: true }, () => {
    const t = plain();
    const wheels = wheelStreets(t);
    const kindOf = (id: number) => t.bld(id)!.kind;
    const waysOf = (areMen: boolean) =>
      [...t.carts].filter(([id]) => SMALL_SENDERS.includes(kindOf(id)) === areMen).flatMap(([, way]) => way);
    const carts = new Set(waysOf(false));
    const men = waysOf(true).filter((tile) => !carts.has(tile));
    expect(men.length).toBeGreaterThan(0);
    for (const tile of men) expect([t.busy[tile], wheels[tile]]).toEqual([1, 0]);
    for (const tile of carts) expect(wheels[tile]).toBe(1);
  });
  during({ porters: false }, () => {
    const t = plain();
    expect(wheelStreets(t)).toEqual(t.busy);
  });
});
