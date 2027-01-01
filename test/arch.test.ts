// The arch over the street: where it can stand, that nobody ever waits for it, and who comes below it.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GREAT_ARCH, TAKEN_IN_USE } from '../src/data/greatWorks';
import { VALLEY } from '../src/data/maps';
import { archStreet, archTurn, passesArch, roadToll, streetBelow, wayBelowArch } from '../src/sim/arch';
import { startGreat, whyNotBegin } from '../src/sim/greatWorks';
import { doorsOf, pathBetween, placeProblem, tileAt, tilesOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { statesDone } from '../src/view/greatParts';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** Each place on the way from the gate to the first home where an arch can stand. */
function placesOn(t: Town, to: number[]) {
  const way = pathBetween(t, [t.map.gate], to)!;
  const all: { x: number; y: number; front: number }[] = [];
  for (const tile of way) {
    const turn = archTurn(t, tile);
    if (turn === undefined) continue;
    const [i, j] = [tile % t.map.size, Math.floor(tile / t.map.size)];
    for (const side of [1, 2])
      for (const far of [0, 1]) {
        const [x, y] = turn ? [i - far, j - side] : [i - side, j - far];
        if (!placeProblem(t, 'greatArch', x, y, undefined, undefined, turn)) all.push({ x, y, front: turn });
      }
  }
  return all;
}
/** A town with a bare road of its own from the gate, and an arch over it. */
function archTown(homes = 24) {
  const all = greatTown({ map: VALLEY, homes });
  const { t } = all;
  const first = t.state.blds.find(({ kind }) => kind === 'plot')!;
  const [site] = placesOn(t, doorsOf(t, first));
  if (!site) throw new Error('no place over the street');
  const b = t.place('greatArch', site.x, site.y, undefined, site.front)!;
  return { ...all, first, b, site };
}

test('it stands over a straight street and over nothing else, and the street stays', () => {
  const { t, b, first, site } = archTown();
  const lane = tilesOf(t, b).filter((tile) => t.state.roads[tile]);
  expect(lane.length).toBeGreaterThanOrEqual(2);
  expect([...archStreet(t)].sort()).toEqual([...lane].sort());
  for (const tile of lane) {
    expect(t.buildingAt[tile]).toBe(0);
    // It cannot be taken away from below the arch.
    expect(t.remove(tile)).toBe(false);
    expect(t.state.roads[tile]).toBeGreaterThan(0);
  }
  for (const tile of tilesOf(t, b)) if (!lane.includes(tile)) expect(t.buildingAt[tile]).toBe(b.id);
  expect(pathBetween(t, [t.map.gate], doorsOf(t, first))!.some((tile) => lane.includes(tile))).toBe(true);
  expect(doorsOf(t, b).length).toBeGreaterThan(0);
  // Turned a quarter it would stand across the street.
  expect(streetBelow(t, { ...site, front: site.front + 1 })).toBeUndefined();
  expect(placeProblem(t, 'greatArch', 2, 2)).toBeDefined();
  expect(isWhole(t.state, t.map)).toBe(true);
  // Its piers can go, and the street is still there.
  const pier = tilesOf(t, b).find((tile) => !lane.includes(tile))!;
  expect(t.remove(pier)).toBe(true);
  expect(lane.every((tile) => t.state.roads[tile] > 0)).toBe(true);
});

test('it begins with a deed that the town can show', () => {
  const { t, b } = archTown(70);
  build(t, 'camp', [b.x, b.y]);
  expect(t.state.freePlay!.deeds).toEqual([]);
  expect(whyNotBegin(t, b)).toContain('deed');
  t.state.freePlay!.deeds.push('founded');
  expect(whyNotBegin(t, b)).toBe('');
  expect(startGreat(t, b)).toBe('');
});

test('from the day on which its vault is closed a family goes below it first, and brings a full cart', () => {
  const grown = (done: number) => {
    const { t, b, first } = archTown();
    b.work!.done = done;
    t.rebuild(true);
    Object.assign(first, {
      live: false,
      floors: 0,
      q: 0,
      got: { food: 0, bread: 0, goods: 0, yard: 0, watch: 0 },
    });
    const way = pathBetween(t, [t.map.gate], doorsOf(t, first))!;
    expect(passesArch(t, way)).toBe(done >= GREAT_ARCH.from);
    expect(passesArch(t, [t.map.gate])).toBe(false);
    // Wherever a home stands: first the arch.
    for (const plot of t.state.blds.filter(({ kind }) => kind === 'plot')) {
      const to = wayBelowArch(t, doorsOf(t, plot));
      expect(!!to).toBe(done >= GREAT_ARCH.from);
      if (to) expect([passesArch(t, to), doorsOf(t, plot).includes(to.at(-1)!)]).toEqual([true, true]);
    }
    for (let i = 0; i < 60 && !first.live; i++) live(t, 0.05);
    expect(first.live).toBe(true);
    expect(isWhole(t.state, t.map)).toBe(true);
    const { town } = loadTown(saveTown(t));
    expect(town?.buildingAt).toEqual(t.buildingAt);
    return { floors: first.floors, q: first.q, goods: first.got.goods };
  };
  expect(grown(1)).toEqual({ floors: 1, q: 0, goods: 0 });
  expect(grown(2)).toEqual({ floors: GREAT_ARCH.floors, q: GREAT_ARCH.quality, goods: GREAT_ARCH.plates });
});

test('the way below it is found from one tile of street', () => {
  const { t, site } = archTown();
  const [i, j] = site.front ? [site.x, site.y + 1] : [site.x + 1, site.y];
  const under = [tileAt(t, i, j), site.front ? tileAt(t, i, j + 1) : tileAt(t, i + 1, j)];
  expect(under.some((tile) => t.state.roads[tile])).toBe(true);
});

test('three years after the last stage somebody has put a stall beside it', () => {
  const { t, b } = archTown();
  Object.assign(b.work!, { done: 3, answer: 'welcome', ready: t.month() });
  const before = statesDone(b);
  live(t, TAKEN_IN_USE * 12 - 1);
  expect(statesDone(b)).toBe(before);
  live(t, 1.1);
  expect(b.work).toMatchObject({ inUse: true });
  expect(statesDone(b)).toBeGreaterThan(before);
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('a trader pays for each load that goes below a finished arch, in and out, and the look ahead knows it', () => {
  const run = (done: number) => {
    const { t, b, granary } = archTown();
    Object.assign(b.work!, { done, ...(done > 2 && { answer: 'year' }) });
    t.rebuild(true);
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 30 });
    t.state.money = 5000;
    granary.stock.grain = 100;
    const ahead = yearAhead(t, undefined, 6);
    live(t, 6);
    return {
      ahead: {
        coins: ahead.coins,
        loads: ahead.trips.reduce((sum, { units }) => sum + units, 0) / LOAD,
      },
      coins: t.state.money,
      loads: (t.state.freePlay!.trade.done.pisae.bought.grain ?? 0) / LOAD,
      toll: roadToll(t),
    };
  };
  const [without, paid] = [run(2), run(3)];
  expect(without.toll).toBe(0);
  expect(paid.toll).toBe(GREAT_ARCH.toll);
  expect(paid.loads).toBeGreaterThan(5);
  expect(paid.loads).toBe(without.loads);
  // The look ahead brings the same grain, and its tolls.
  expect(Math.abs(paid.ahead.loads - paid.loads)).toBeLessThanOrEqual(2);
  expect(paid.ahead.loads).toBeCloseTo(without.ahead.loads);
  expect(paid.ahead.coins - without.ahead.coins).toBeCloseTo(paid.ahead.loads * GREAT_ARCH.toll);
  // The last loads may still be on their way.
  expect(paid.coins - without.coins).toBeGreaterThan((paid.loads - 4) * GREAT_ARCH.toll);
  expect(paid.coins - without.coins).toBeLessThanOrEqual(paid.loads * GREAT_ARCH.toll + 1e-6);
});
