// Undo is for a mistake. In the first three months it gives the full price back, and after that what pulling down gives. Otherwise
// every old building was worth twice as much to who pressed Undo than to who pulled it down.
import { expect, test } from 'bun:test';
import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { UNDO_FULL_MONTHS } from '../src/data/rules';
import { scenarioOf } from '../src/data/scenarios';
import { BAR } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { coinTotal } from '../src/sim/coins';
import { refundOfCrossing } from '../src/sim/crossingSites';
import { xyOf } from '../src/sim/ground';
import { buildScenario } from '../src/sim/scenarioTown';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { ready } from './crossing-town';

const LATE = UNDO_FULL_MONTHS * MONTH;
function free() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 5000;
  const way = VALLEY.start[1] - VALLEY.start[0];
  t.pave(Array.from({ length: 14 }, (_, i) => VALLEY.gate + way * i));
  t.clearUndo();
  return t;
}
const build = (t: Town) => t.place('store', ...xyOf(t, spotFor(t, 'store', t.map.gate)!.tile))!;
/** Coins that Undo gives so many ticks later. Nothing else happens in the town. */
function gives(t: Town, later: number) {
  t.state.tick += later;
  const { money } = t.state;
  const book = coinTotal(t, 'building');
  const says = t.undoGives;
  t.undo();
  const back = t.state.money - money;
  expect(coinTotal(t, 'building') - book).toBeCloseTo(back);
  // The button says it only when it is less than the price.
  expect(says).toBe(later < LATE ? undefined : back);
  return back;
}

test('a building: the full price for three months, and then half of it', () => {
  const { cost } = BUILDINGS.store;
  for (const [later, back] of [
    [0, cost],
    [LATE - 1, cost],
    [LATE, cost / 2],
    [36 * MONTH, cost / 2],
  ]) {
    const t = free();
    const store = build(t);
    expect(gives(t, later)).toBe(back);
    expect(t.bld(store.id)).toBeUndefined();
  }
});

test('a street gives nothing later, as when it is pulled down', () => {
  for (const [later, isBack] of [
    [LATE - 1, true],
    [LATE, false],
  ] as const) {
    const t = free();
    const { money } = t.state;
    const end = Math.max(...t.state.roads.flatMap((road, tile) => (road ? [tile] : [])));
    const way = VALLEY.start[1] - VALLEY.start[0];
    t.pave([end + way, end + 2 * way]);
    const cost = money - t.state.money;
    expect(cost).toBeGreaterThan(0);
    expect(gives(t, later)).toBe(isBack ? cost : 0);
  }
});

test('a bridge and a garden piece give half later, as when they are taken down', () => {
  const { t, c } = ready('timberHigh', 4);
  // Bridge, approaches and its first street are one step.
  t.state.tick = Math.max(t.state.tick, LATE);
  const half = refundOfCrossing(t, c);
  expect(t.undoGives).toBe(half);
  const { money } = t.state;
  t.undo();
  expect(t.state.money - money).toBe(half);

  for (const [later, part] of [
    [LATE - 1, 1],
    [LATE, 0.5],
  ]) {
    const town = free();
    const spot = spotFor(town, 'store', town.map.gate)!;
    expect(placePiece(town, 'orchard', spot.tile)).not.toBeNull();
    expect(gives(town, later)).toBe(Math.floor(PIECES.orchard.coins * part));
  }
});

test('what was pulled down comes back for the coins that it gave, however late', () => {
  const t = free();
  const store = build(t);
  const { x, y } = store;
  t.clearUndo();
  t.remove(y * t.map.size + x);
  t.state.tick += LATE;
  const { money } = t.state;
  expect(t.undoGives).toBeUndefined();
  t.undo();
  expect(money - t.state.money).toBe(BUILDINGS.store.cost / 2);
});

test('a scenario and the story keep the full price', () => {
  const { town } = buildScenario(scenarioOf('creditor'));
  town.state.money = 5000;
  const { cost } = BUILDINGS.store;
  for (const t of [town, new Town(ARRETIUM, 'story')]) {
    t.state.money = 5000;
    t.clearUndo();
    const spot = spotFor(t, 'store', t.map.gate);
    if (!spot) throw new Error('no place');
    t.place('store', ...xyOf(t, spot.tile));
    t.state.tick += 2 * LATE;
    const { money } = t.state;
    expect(t.undoGives).toBeUndefined();
    t.undo();
    expect(t.state.money - money).toBe(cost);
  }
});

test('the button says what comes back in few words', () => {
  expect(BAR.undoGives(60, false)).toBe('Undo: 60 coins back');
  expect(BAR.undoGives(1, false)).toBe('Undo: 1 coin back');
  expect(BAR.undoGives(0, false)).toBe('Undo: no coins back');
  expect(BAR.undoGives(0, true)).toBe('Undo: no coins back. What is built in is lost.');
});
