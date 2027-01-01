// Life from the water: a ground that can run out, the weir that closes a river, people who wade, oysters, salt and sauce.

import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FISH_SPOILS, LOAD } from '../src/data/goods';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { BRINE, FISH_MONTHS, OYSTERS, SHORE_KINDS, STOCK } from '../src/data/shore';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { onTheWay, stockOf } from '../src/sim/goods';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { fisheryAt, fishGrounds } from '../src/sim/landing';
import { loadTown, saveTown } from '../src/sim/save';
import {
  countsFish,
  growStocks,
  hutOf,
  setTakes,
  shellsOf,
  shoreWait,
  stockAt,
  takeAllOysters,
  waterOf,
  yearFrom,
} from '../src/sim/shore';
import { closedWater, weirLine } from '../src/sim/shoreSide';
import { jobsOf } from '../src/sim/staff';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Good, Kind } from '../src/sim/types';

/** The mouth of the river with people enough, food, and a street to everything that is put there. */
function shore(map = RIVER_MOUTH): Town {
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 1e5;
  return t;
}
function put(t: Town, kind: Kind, x: number, y: number, more: Partial<Bld> = {}): Bld {
  if (placeProblem(t, kind, x, y) === 'street')
    t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)))!);
  expect(placeProblem(t, kind, x, y)).toBeUndefined();
  const b = t.place(kind, x, y)!;
  Object.assign(b, { site: 0, ...more });
  t.rebuild();
  return b;
}
/** Everybody works, all the time, and nobody plays. */
function live(t: Town, months: number, each?: () => void) {
  for (let i = 0; i < months * MONTH; i++) {
    for (const b of t.state.blds) if (!b.staffed && jobsOf(t, b)) b.staffed = true;
    t.state.money = 1e5;
    t.step();
    each?.();
  }
}
const landings = (t: Town, count: number, all: boolean) => {
  const spots: Bld[] = [];
  for (let y = 0; y < t.map.size - 2 && spots.length < count; y++)
    for (let x = 0; x < t.map.size - 2 && spots.length < count; x++) {
      const why = placeProblem(t, 'landing', x, y);
      if (why && why !== 'street') continue;
      const fishery = fisheryAt(t, { id: 9999, kind: 'landing', x, y });
      if (!fishery || fishery.steps > 6) continue;
      if (!gapTo(t, new Set(tilesIn(t, x, y, 2)))) continue;
      const b = put(t, 'landing', x, y);
      if (all) b.takes = 'all';
      spots.push(b);
    }
  expect(spots).toHaveLength(count);
  return spots;
};
/** Fish caught in each year, with a shelf that is empty again each day. */
function years(t: Town, count: number) {
  const list: number[] = [];
  let caught = 0;
  live(t, count * 12, () => {
    for (const b of t.listOf('landing', ['landing'])) {
      caught += b.stock.fish ?? 0;
      b.stock.fish = 0;
    }
    if (t.state.tick % (12 * MONTH) === 0) {
      list.push(caught);
      caught = 0;
    }
  });
  return list;
}

test('each water moves its fish between the months, and gives the same in a year', () => {
  for (const months of Object.values(FISH_MONTHS)) {
    expect(months).toHaveLength(8);
    expect(months.reduce((a, b) => a + b, 0)).toBeCloseTo(8, 5);
  }
  const t = shore();
  expect(fishGrounds(t).map((ground) => waterOf(t, ground))).toEqual(['sea', 'river', 'lagoon', 'sea']);
  expect(fishGrounds(shore(VALLEY)).map((ground) => waterOf(shore(VALLEY), ground))).toEqual(['river']);
});

test('one landing can go on for ever, and greed pays for two years', () => {
  const one = years(
    (() => {
      const t = shore(VALLEY);
      landings(t, 1, false);
      return t;
    })(),
    4,
  );
  expect(Math.min(...one.slice(1))).toBeGreaterThan(125);
  expect(Math.max(...one)).toBeLessThanOrEqual(150);
  const care = years(
    (() => {
      const t = shore(VALLEY);
      landings(t, 3, false);
      return t;
    })(),
    6,
  );
  const greed = years(
    (() => {
      const t = shore(VALLEY);
      landings(t, 3, true);
      return t;
    })(),
    6,
  );
  expect(greed[0] + greed[1]).toBeGreaterThan(care[0] + care[1]);
  expect(greed[5]).toBeLessThan(care[5]);
  expect(care[5]).toBeGreaterThan(170);
}, 30000);

test('a ground grows back, never above full, and never stays empty', () => {
  const t = shore(VALLEY);
  const [ground] = fishGrounds(t);
  const [tile] = ground.tiles;
  t.state.freePlay!.shore!.stock[tile] = 0;
  for (let i = 0; i < 36; i++) growStocks(t);
  expect(stockAt(t, tile)).toBeGreaterThan(STOCK.fish * STOCK.half);
  for (let i = 0; i < 60; i++) growStocks(t);
  expect(stockAt(t, tile)).toBe(STOCK.fish);
  expect(t.state.freePlay!.shore!.stock).toEqual({});
  const taker = { id: 1, most: 140, leaves: true, part: () => 1, months: 12 };
  expect(yearFrom(t, tile, [taker]).get(1)).toBeCloseTo(140, 5);
});

test('with "Leave enough" the boats stay on the bank at half, and the panel says why', () => {
  const t = shore(VALLEY);
  const [b] = landings(t, 1, false);
  const [tile] = fisheryAt(t, b)!.ground.tiles;
  t.state.freePlay!.shore!.stock[tile] = 150;
  expect(shoreWait(t, b)?.why).toBe('rest');
  setTakes(t, b.id, true);
  expect(b.takes).toBe('all');
  expect(shoreWait(t, b)).toBeUndefined();
  t.undo();
  expect(b.takes).toBeUndefined();
});

test('a weir goes from bank to bank, closes the river, and gives eels in autumn', () => {
  const t = shore();
  const line = weirLine(t, 26, 15)!;
  expect(line.width).toBeLessThanOrEqual(6);
  const b = put(t, 'weir', 26, 15);
  expect(line.tiles.every((tile) => closedWater(t).has(tile))).toBe(true);
  let caught = 0;
  const months = new Set<number>();
  live(t, 12, () => {
    if (b.stock.fish) months.add(today(t).month);
    caught += b.stock.fish ?? 0;
    b.stock.fish = 0;
  });
  expect([...months].sort((a, b) => a - b)).toEqual([9, 10, 11]);
  expect(caught).toBeGreaterThan(55);
  expect(caught).toBeLessThanOrEqual(60);
});

test('people wade from September to June, and look after the oysters', () => {
  const t = shore();
  expect(placeProblem(t, 'oysterbed', 21, 39)).toBe('hut');
  const hut = put(t, 'shorehut', 26, 33);
  expect(t.rules.goods).toContain('shellfish');
  const bed = put(t, 'oysterbed', 21, 39);
  expect(hutOf(t, bed)).toBe(hut);
  let shells = 0;
  const months = new Set<number>();
  const before = stockAt(t, shellsOf(t, hut)!);
  live(t, 12, () => {
    if (hut.stock.shellfish) months.add(today(t).month);
    shells += hut.stock.shellfish ?? 0;
    hut.stock.shellfish = 0;
  });
  expect(months.has(7) || months.has(8)).toBe(false);
  expect(shells).toBeGreaterThan(60);
  expect(shells).toBeLessThanOrEqual(75);
  expect(stockAt(t, shellsOf(t, hut)!)).toBeLessThan(before);
  expect(bed.grown).toBe(12);
  expect(takeAllOysters(t, bed.id)).not.toBe('');
  live(t, 6);
  expect(bed.grown).toBe(OYSTERS.months);
  hut.stock.shellfish = 0;
  live(t, 1, () => {
    hut.stock.shellfish = 0;
  });
  while (!hut.staffed || today(t).month === 7) live(t, 1);
  hut.stock.shellfish = 0;
  expect(takeAllOysters(t, bed.id)).toBe('');
  expect(hut.stock.shellfish).toBe(OYSTERS.all);
  expect(bed.grown).toBe(0);
});

test('pans need sand at the sea, and give five loads in late summer', () => {
  const t = shore();
  expect(placeProblem(t, 'pans', 40, 34)).toBe('terrain');
  const pans = put(t, 'pans', 10, 44);
  let salt = 0;
  live(t, 14, () => {
    salt += pans.stock.salt ?? 0;
    pans.stock.salt = 0;
  });
  expect(salt).toBeGreaterThan(90);
  expect(salt).toBeLessThanOrEqual(100);
});

test('a sauce yard turns fish and a little salt into sauce, and salt keeps the fish of the granary', () => {
  const t = shore();
  const yard = put(t, 'sauceyard', 31, 36);
  yard.stock = { fish: 40, salt: 10 };
  t.state.flows.fish.made[11] += 40;
  live(t, 3);
  const { fish = 0, salt = 0 } = yard.stock;
  const made = (yard.stock.sauce ?? 0) + stockOf(t, 'sauce') - (yard.stock.sauce ?? 0) + onTheWay(t, 'sauce');
  expect(made).toBeGreaterThan(20);
  expect(40 - fish).toBe(made);
  expect(10 - salt).toBe(Math.ceil(made / BRINE));

  const granary = put(t, 'granary', 40, 29, { stock: { fish: 100 } });
  const store = put(t, 'store', 44, 29, { stock: { salt: 2 } });
  t.pause(yard.id, true);
  while (t.state.tick % MONTH !== MONTH - 1) t.step();
  const has = (b: Bld, good: Good) => b.stock[good] ?? 0;
  const [there, white] = [has(granary, 'fish'), has(store, 'salt')];
  live(t, 0.1);
  expect(countsFish(t)).toBe(true);
  expect(there - has(granary, 'fish')).toBe(Math.floor(there * FISH_SPOILS) - 2 * white);
  expect(has(store, 'salt')).toBe(0);
  // After the heat of August nothing more is lost, without salt too.
  live(t, 3);
  expect(today(t).month).toBe(10);
  const cool = has(granary, 'fish');
  expect(cool).toBeLessThan(there - 5);
  live(t, 4);
  expect(has(granary, 'fish')).toBe(cool);
});

test('an old town keeps its fish, and may still build at the shore', () => {
  const t = shore();
  delete t.state.freePlay!.shore;
  expect(countsFish(t)).toBe(false);
  put(t, 'shorehut', 26, 33);
  expect(t.state.freePlay!.shore).toMatchObject({ stock: {}, old: true });
  expect(countsFish(t)).toBe(false);
  live(t, 7);
  expect(Object.keys(t.state.freePlay!.shore!.stock)).toHaveLength(1);
});

test('inland only a weir can be built, and a town at the shore opens again as it was', () => {
  const inland = shore(VALLEY);
  for (const kind of SHORE_KINDS)
    if (kind !== 'weir') expect(placeProblem(inland, kind, 20, 20)).toBe('closed');
  const t = shore();
  put(t, 'shorehut', 26, 33, { takes: 'all' });
  put(t, 'oysterbed', 21, 39, { grown: 7 });
  put(t, 'weir', 26, 15);
  put(t, 'pans', 10, 44);
  put(t, 'sauceyard', 31, 36, { stock: { fish: LOAD, salt: LOAD } });
  live(t, 3);
  const text = saveTown(t);
  const { town } = loadTown(text);
  expect(town && saveTown(town)).toBe(text);
  for (let i = 0; i < MONTH; i++) {
    t.step();
    town!.step();
  }
  expect(saveTown(town!)).toBe(saveTown(t));
});

test('a jar of fish sauce does for a fine table what oil does', () => {
  const t = shore();
  put(t, 'sauceyard', 31, 36);
  const home = Object.assign(t.state.blds[0] && newBuilding(9999, 'plot', 50, 40), {
    live: true,
    floors: 2,
    q: 3,
  });
  home.meals = ['bread', 'fish', 'bread', 'fish', 'bread', 'fish'];
  expect(hasNeed(t, home, 'thirdFood')).toBe(false);
  home.sauce = 3;
  expect(hasNeed(t, home, 'thirdFood')).toBe(true);
});
