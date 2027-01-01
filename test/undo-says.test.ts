// The button of Undo says what Undo then does: the same steps, and the same coins. And a late Undo gives nothing that removing would not give.
import { expect, test } from 'bun:test';
import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { VALLEY } from '../src/data/maps';
import { REFUND, UNDO_FULL_MONTHS } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { refundOfCrossing } from '../src/sim/crossingSites';
import { buildCrossing } from '../src/sim/crossings';
import { flow } from '../src/sim/goods';
import { xyOf } from '../src/sim/ground';
import { callMasons } from '../src/sim/masons';
import { paveWithStone } from '../src/sim/paving';
import { spotFor } from '../src/sim/spots';
import { setRate } from '../src/sim/taxes';
import { Town } from '../src/sim/town';
import type { Good } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { ready, river } from './crossing-town';

const WAY = VALLEY.start[1] - VALLEY.start[0];
const LATE = UNDO_FULL_MONTHS * MONTH;
function free() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 5000;
  t.pave(Array.from({ length: 14 }, (_, i) => VALLEY.gate + WAY * i));
  const store = t.place('store', ...xyOf(t, spotFor(t, 'store', VALLEY.gate)!.tile))!;
  Object.assign(store, { site: 0, stock: { wood: 200, pottery: 100, stone: 200 } });
  t.rebuild();
  t.clearUndo();
  return { t };
}
const place = (t: Town, kind: 'plot' | 'store') =>
  t.place(kind, ...xyOf(t, spotFor(t, kind, VALLEY.gate)!.tile))!;
/** What the button says, and what Undo then gives. */
function both(t: Town) {
  const says = t.undoGives;
  const loses = t.undoLoses;
  const { money } = t.state;
  t.undo();
  return { says, gives: t.state.money - money, loses };
}

test('a drag of which one piece is a tick younger', () => {
  const { t } = free();
  t.beginStroke();
  place(t, 'plot');
  t.state.tick++;
  place(t, 'plot');
  t.endStroke();
  t.state.tick += LATE - 1;
  const { cost } = BUILDINGS.plot;
  const { says, gives } = both(t);
  expect(gives).toBe(cost + cost / 2);
  expect(says).toBe(gives);
});

test('a step that is over does not hide the one below it', () => {
  const { t } = free();
  const { cost } = BUILDINGS.store;
  const store = place(t, 'store');
  t.state.tick += LATE - 10;
  expect(setRate(t, 'small', 'light')).toBe(true);
  // The tax cannot be taken back in the next month.
  t.state.tick += MONTH;
  expect(both(t)).toEqual({ says: cost / 2, gives: cost / 2, loses: false });
  expect(t.bld(store.id)).toBeUndefined();
  expect(t.undoGives).toBeUndefined();
});

test('stone, wood and plates come back with the full price, and not later', () => {
  type Scene = ReturnType<typeof river>;
  const does: [Good, (town: Scene) => unknown][] = [
    [
      'stone',
      ({ t, at }) =>
        paveWithStone(
          t,
          [4, 5, 6, 7].map((x) => at(x, 16)),
        ),
    ],
    ['pottery', ({ t, at }) => placePiece(t, 'fruitPot', at(2, 22))],
    ['wood', ({ t, at }) => placePiece(t, 'arbour', at(2, 22))],
    ['wood', ({ t, from, to }) => buildCrossing(t, from, to, 'timberLow')],
  ];
  for (const [good, build] of does)
    for (const [later, isBack] of [
      [LATE - 1, true],
      [LATE, false],
      [13 * MONTH, false],
    ] as const) {
      const town = river(4);
      const { t, store } = town;
      store.stock = { wood: 60, pottery: 40, stone: 60 };
      t.clearUndo();
      const had = store.stock[good]!;
      expect(build(town)).toBeTruthy();
      const spent = had - store.stock[good]!;
      expect([good, spent > 0]).toEqual([good, true]);
      t.state.tick += later;
      const used = flow(t, good).used;
      const { says, gives, loses } = both(t);
      expect([good, later, loses]).toEqual([good, later, !isBack]);
      expect([good, later, store.stock[good]]).toEqual([good, later, isBack ? had : had - spent]);
      // What was used stays used, so the months that the store lasts are never below zero.
      expect(flow(t, good).used).toBeCloseTo(isBack ? used - spent : used);
      expect(says).toBe(isBack ? undefined : gives);
    }
});

test('a bridge that became stone in the meantime takes nothing from the ferry', () => {
  const { t, c, store, at } = ready('timberHigh', 5);
  store.stock = { wood: 400, stone: 400 };
  t.rebuild();
  c.since = 0;
  expect(callMasons(t, c)).toBe('');
  const ferry = buildCrossing(t, at(10, 24), at(16, 24), 'ferry')!;
  expect(ferry).not.toBeNull();
  t.state.tick += 13 * MONTH;
  Object.assign(c, { kind: 'stone', masons: undefined });
  const half = refundOfCrossing(t, ferry);
  expect(half).toBeGreaterThan(0);
  expect(both(t)).toEqual({ says: half, gives: half, loses: false });
});

test('the button looks once at each piece of a large garden', () => {
  const looks = (many: number) => {
    const { t, at } = river(4);
    const tiles = Array.from({ length: many }, (_, i) => at(i % 9, 20 + Math.floor(i / 9)));
    const design = { pieces: tiles.map((tile) => ({ kind: 'hedge' as const, tile })), roads: [] };
    expect(buildDesign(t, design)).toHaveLength(many);
    t.state.tick += LATE;
    const real = Array.prototype.includes;
    let seen = 0;
    Array.prototype.includes = function (this: unknown[], ...what) {
      seen += this.length;
      return real.apply(this, what as [unknown]);
    };
    try {
      expect(t.undoGives).toBe(many * Math.floor(PIECES.hedge.coins * REFUND));
    } finally {
      Array.prototype.includes = real;
    }
    return seen;
  };
  // Twice the garden is twice the work, and not four times.
  expect(looks(120)).toBeLessThanOrEqual(2 * looks(60) + 100);
});

test('the button knows the part that the basilica has given back in January', () => {
  const builds: ((t: Town) => unknown)[] = [
    (t) => place(t, 'store'),
    (t) => placePiece(t, 'orchard', spotFor(t, 'store', VALLEY.gate)!.tile),
  ];
  for (const build of builds) {
    const { t } = free();
    expect(build(t)).toBeTruthy();
    const { tick } = t.state;
    // The books close a month later, with a tenth of all that was paid.
    t.state.tick += MONTH;
    const bids = { tick: t.state.tick, paid: 400, share: 0.1, back: 0 };
    t.state.freePlay!.bids = { ...bids };
    t.state.tick = tick + LATE;
    const { says, gives } = both(t);
    expect(says).toBe(gives);
    expect(t.state.freePlay!.bids!.paid).toBeLessThan(bids.paid);
  }
});

test('a stage of a great work gives all for three months, and later nothing but its carts', () => {
  for (const [later, part] of [
    [LATE - 1, 1],
    [LATE, 0],
  ]) {
    const { t } = free();
    t.state.money = 20000;
    const b = t.place('marketHall', ...xyOf(t, spotFor(t, 'marketHall', VALLEY.gate)!.tile))!;
    Object.assign(b.work!, { done: 0, running: false, ticksLeft: 0, got: {} });
    b.site = 0;
    const store = t.state.blds.find(({ kind }) => kind === 'store')!;
    store.stock = {};
    t.rebuild();
    const [stage] = stagesOf(t, b);
    t.clearUndo();
    expect(t.startStage(b.id)).toBe('');
    b.work!.got = { wood: 20 };
    t.state.tick += later;
    const { says, gives, loses } = both(t);
    expect([later, loses]).toEqual([later, !part]);
    expect([later, gives, says]).toEqual([later, stage.coins * part, part ? undefined : 0]);
    expect([later, store.stock.wood ?? 0]).toEqual([later, 20 * part]);
    expect(b.work!.running).toBe(false);
  }
});
