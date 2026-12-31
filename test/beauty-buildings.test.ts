import { expect, test } from 'bun:test';
import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { REFUND, UPKEEP_PER_YEAR, WAGE } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { beautyAt, conditionOf, gradeOf, recountBeauty } from '../src/sim/beauty';
import { buildDesign, pieceAt, placePiece, removePieceAt } from '../src/sim/beautyBuildings';
import { gardenJobs } from '../src/sim/beautyCare';
import { hasGate, joinShape, piecesOf } from '../src/sim/beautyLayout';
import { honours } from '../src/sim/beautySites';
import { flow } from '../src/sim/goods';
import { canPave, doorsOf, placeProblem, waterUsed } from '../src/sim/ground';
import { closeMonth, countWork } from '../src/sim/money';
import { forgetPromises } from '../src/sim/promises';
import { countJobs, filledJobs, staffRows } from '../src/sim/staff';
import type { Walker } from '../src/sim/types';
import { potter } from './beauty-town';
import { put, settlers, valley } from './small-valley';

test('a tile can belong to one building only, and a wall takes neither tile', () => {
  const { t, at } = potter();
  const court = placePiece(t, 'orchard', at(10, 17))!;
  expect(pieceAt(t, at(12, 19))).toBe(court);
  expect(placePiece(t, 'herbs', at(12, 19))).toBeNull();
  expect(canPave(t, at(11, 19))).toBe(false);
  expect(placeProblem(t, 'well', 11, 19)).toBe('taken');
  expect(placePiece(t, 'wall', at(10, 17), at(10, 18))).toBeNull();
  expect(placePiece(t, 'wall', at(43), at(0, 11))).toBeNull();
  expect(placePiece(t, 'wall', at(12, 19), at(13, 19))).toBeTruthy();
  expect(placePiece(t, 'wall', at(13, 19), at(14, 19))).toBeTruthy();
  expect(placeProblem(t, 'plot', 13, 18)).toBe('taken');
  expect(canPave(t, at(13, 19))).toBe(true);
  expect(t.place('well', 14, 19)).toBeTruthy();
  expect(placePiece(t, 'pool', at(14, 19))).toBeNull();
  expect(placePiece(t, 'orchard', at(42, 1))).toBeNull();
  expect(placePiece(t, 'orchard', at(3, 29))).toBeNull();
  expect(placePiece(t, 'herbs', at(25, 20))).toBeNull();
});

test('each of the sixteen hedge shapes uses the four sides, never a diagonal', () => {
  const { t, at } = potter();
  const tile = at(10);
  const piece = placePiece(t, 'hedge', tile)!;
  placePiece(t, 'hedge', at(11, 11));
  const sides = [-t.map.size, 1, t.map.size, -1];
  for (let shape = 0; shape < 16; shape++) {
    for (const [k, d] of sides.entries()) {
      if (shape & (1 << k)) placePiece(t, 'hedge', tile + d);
      else removePieceAt(t, tile + d);
    }
    expect(joinShape(t, piece)).toBe(shape);
  }
  expect(joinShape(t, placePiece(t, 'herbs', at(7))!)).toBe(0);
  placePiece(t, 'herbs', at(6));
  expect(joinShape(t, pieceAt(t, at(7))!)).toBe(8);
});

test('a wall turns at the corner, meets a hedge and opens by a door', () => {
  const { t, at } = potter();
  const a = at(10, 19),
    b = at(10, 20);
  const well = put(t, 'well', 10, 19);
  const first = placePiece(t, 'wall', a, b)!;
  const second = placePiece(t, 'paintedWall', b, b + 1)!;
  expect(joinShape(t, first, 1)).toBe(12);
  expect(joinShape(t, second, 0)).toBe(12);
  expect(hasGate(t, first)).toBe(true);
  const hedge = placePiece(t, 'hedge', b)!;
  expect(joinShape(t, hedge)).toBe(3);
  expect(hasGate(t, hedge)).toBe(true);
  expect(doorsOf(t, well)).toEqual([b]);
  t.remove(b);
  expect(t.state.roads[b]).toBe(1);
  expect(pieceAt(t, a, b)).toBe(first);
});

test('materials come from free stock, a failed plan takes nothing, undo returns the payment', () => {
  const { t, at, store } = potter();
  const money = t.state.money;
  store.stock.pottery = 4;
  t.state.walkers.push({ job: 'cart', place: store.id, carry: 'pottery', wanted: 3 } as Walker);
  forgetPromises(t);
  const plan = {
    pieces: [
      { kind: 'bench', tile: at(9) },
      { kind: 'urn', tile: at(10) },
    ],
    roads: [],
  } as const;
  const build = () => buildDesign(t, { ...plan, pieces: [...plan.pieces], roads: [] });
  expect(build()).toBeNull();
  expect(store.stock.wood).toBe(120);
  t.state.walkers.pop();
  forgetPromises(t);
  expect(build()).toHaveLength(2);
  expect(store.stock).toEqual({ wood: 118, pottery: 1 });
  expect(t.state.money).toBe(money - 10);
  expect(flow(t, 'wood').used).toBe(2);
  t.undo();
  expect(store.stock).toEqual({ wood: 120, pottery: 4 });
  expect(t.state.money).toBe(money);
  expect(flow(t, 'wood').used).toBe(0);
  expect(pieceAt(t, at(9))).toBeUndefined();
  t.state.money = t.creditLimit;
  expect(build()).toBeNull();
  expect(piecesOf(t)).toHaveLength(0);
});

test('orders of different kinds share one undo history, with the usual refund for removal', () => {
  const { t, at } = potter();
  const before = t.state.money;
  const p = placePiece(t, 'plane', at(10))!;
  const well = put(t, 'well', 10, 19);
  expect(t.remove(at(10))).toBe(true);
  const money = t.state.money;
  t.undo();
  expect(t.state.money).toBe(money - Math.floor(PIECES.plane.coins * REFUND));
  expect(pieceAt(t, at(10))).toBe(p);
  t.undo();
  expect(t.bld(well.id)).toBeUndefined();
  expect(beautyAt(t, at(10))).toBe(1);
  t.undo();
  expect(t.state.money).toBe(before);
  expect(beautyAt(t, at(10))).toBe(0);
});

test('three hands keep forty tiles within twelve, then need another crew', () => {
  const { t, at } = potter();
  const jobs = countJobs(t),
    filled = filledJobs(t);
  const before = staffRows(t).find((r) => r.group === 'services')!;
  for (let i = 0; i < 40; i++) placePiece(t, 'herbs', at(4 + (i % 8), 4 + Math.floor(i / 8)));
  expect(countJobs(t)).toBe(jobs + 3);
  expect(filledJobs(t)).toBe(filled + 3);
  expect(staffRows(t).find((r) => r.group === 'services')).toMatchObject({
    jobs: before.jobs + 3,
    filled: before.filled + 3,
  });
  placePiece(t, 'herbs', at(12, 4));
  expect(gardenJobs(t)).toBe(6);
  t.undo();
  t.remove(at(5, 4));
  placePiece(t, 'herbs', at(16, 4));
  expect(gardenJobs(t)).toBe(3);
  t.undo();
  placePiece(t, 'herbs', at(17, 4));
  expect(gardenJobs(t)).toBe(6);
});

test('the town pays upkeep and a full year of work costs 36 coins per crew', () => {
  const { t, at } = potter();
  const before = t.state.freePlay!.pay.hands;
  const value = t.state.blds.reduce((sum, b) => sum + BUILDINGS[b.kind].cost, 0);
  placePiece(t, 'herbs', at(8));
  for (let i = 0; i < MONTH; i++) countWork(t);
  closeMonth(t);
  expect((-t.state.coins!.wages!.at(-2)! - before * WAGE) * 12).toBeCloseTo(36);
  expect(-t.state.coins!.upkeep!.at(-2)! * 12).toBeCloseTo((value + PIECES.herbs.coins) * UPKEEP_PER_YEAR);
});

test('dry, unstaffed and sacred pieces heal without a second purchase', () => {
  const t = valley('freePlay');
  const at = (x: number) => 18 * t.map.size + x;
  const bed = placePiece(t, 'herbs', at(10))!;
  const pool = placePiece(t, 'pool', at(11))!;
  const shrine = placePiece(t, 'crossroads', at(12));
  expect(shrine).toBeNull();
  expect([conditionOf(t, bed), conditionOf(t, pool)]).toEqual(['untended', 'dry']);
  expect(beautyAt(t, at(10))).toBe(0);
  settlers(t, 8);
  expect(conditionOf(t, bed)).toBe('kept');
  expect(beautyAt(t, at(10))).toBe(1);
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
  t.rebuild();
  expect(conditionOf(t, pool)).toBe('kept');
  expect(waterUsed(t)).toBe(1);
  const baths = put(t, 'baths', 16, 17);
  expect(waterUsed(t)).toBe(12);
  expect(gradeOf(t, pool)).toBe(0);
  t.remove(at(baths.x));
  expect(gradeOf(t, pool)).toBe(1);
  expect(waterUsed(t)).toBe(1);
  const p = potter();
  const altar = placePiece(p.t, 'offering', p.at(10, 18))!;
  expect(conditionOf(p.t, altar)).toBe('keeper');
  const keeper = put(p.t, 'shrine', 16, 19);
  keeper.site = 0;
  p.t.rebuild();
  expect(gradeOf(p.t, altar)).toBe(1);
  p.t.pause(keeper.id, true);
  expect(gradeOf(p.t, altar)).toBe(0);
  p.t.pause(keeper.id, false);
  expect(gradeOf(p.t, altar)).toBe(1);
});

test('one memorial per deed or great work, with the right restored by removal', () => {
  const { t, at, conduit } = potter();
  conduit.work!.done = 0;
  expect(placePiece(t, 'trophy', at(9))).toBeNull();
  t.state.freePlay!.deeds.push('oaks');
  expect(placePiece(t, 'trophy', at(9))?.honour).toBe('oaks');
  expect(placePiece(t, 'trophy', at(11))).toBeNull();
  conduit.work!.done = 2;
  expect(honours(t)).toEqual(['work-conduit']);
  expect(placePiece(t, 'trophy', at(11))?.honour).toBe('work-conduit');
  t.remove(at(9));
  expect(honours(t)).toEqual(['oaks']);
  t.undo();
  expect(honours(t)).toEqual([]);
});

test('local edits, breaks, dry spells and undo agree with a new count everywhere', () => {
  const { t, at, conduit } = potter();
  const snapshot = () => t.state.roads.map((_, i) => beautyAt(t, i));
  const check = () => {
    const now = snapshot();
    recountBeauty(t);
    expect(snapshot()).toEqual(now);
  };
  check();
  for (let i = 0; i < 40; i++) {
    const kind = (['herbs', 'pool', 'plane', 'urn', 'hedge', 'roses'] as const)[i % 6];
    placePiece(t, kind, at(5 + (i % 8), 5 + Math.floor(i / 8)));
    if (i % 5 === 0) check();
  }
  for (const n of [0, 2]) {
    conduit.work!.done = n;
    t.rebuild();
    check();
  }
  for (let i = 0; i < 5; i++) {
    t.remove(at(5 + i, 5));
    check();
  }
  for (let i = 0; i < 10; i++) {
    t.undo();
    check();
  }
});

test('if the first store filled while time passed, undo returns the goods to another store', () => {
  const { t, at, store } = potter();
  const spare = put(t, 'store', 19, 17);
  spare.site = 0;
  t.rebuild();
  expect(placePiece(t, 'urn', at(8))).toBeTruthy();
  store.stock.clay = 203;
  t.undo();
  expect(spare.stock.pottery).toBe(3);
  expect(flow(t, 'pottery').used).toBe(0);
});
