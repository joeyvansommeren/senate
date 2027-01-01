import { describe, expect, test } from 'bun:test';
import { Journal, replay } from '../../src/blackbox/replay';
import { FINE, RAIDS } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import { loadTown, saveTown } from '../../src/sim/save';
import { fightOf, finishFight, giveBack, sendAt, sendBand, tellBands } from '../../src/sim/war/battle';
import { warOf } from '../../src/sim/war/book';
import { ourCaptain, THEIR_CAPTAINS } from '../../src/sim/war/captain';
import { landOf } from '../../src/sim/war/field';
import { between, type Fight, fallenOf, isThere, menOf, stepBeat } from '../../src/sim/war/fight';
import { filesFor, flatLand, isOpenAt, type Land, SHUT, WOOD, wayTo } from '../../src/sim/war/land';
import { type Comes, type Ground, lineUp } from '../../src/sim/war/line';
import { lead, type Plan } from './general';
import { readyTown, run, untilFight } from './war-town';

const read = (text: string) => {
  const { town } = loadTown(text);
  if (!town) throw new Error('This town does not open');
  return town;
};
const GROUND: Ground = { x: 10, y: 10, wide: 24, deep: 16, ours: 0 };
const flat = flatLand(GROUND);
const of = (unit: Comes['unit'], n: number): Comes[] => new Array(n).fill({ unit });
const make = (kind: (x: number, y: number) => number): Land => ({
  ...flat,
  kind: Uint8Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) =>
    kind(i % GROUND.wide, Math.floor(i / GROUND.wide)),
  ),
});
const beat = (f: Fight, land = flat) => stepBeat(f, [ourCaptain, THEIR_CAPTAINS.road], land);
function many(ours: Comes[], theirs: number, plan: Plan, land = flat, days = 80) {
  let [won, fell] = [0, 0];
  for (let seed = 1; seed <= days; seed++) {
    const f = lineUp(GROUND, seed * 7919, ours, of('roadman', theirs));
    while (f.winner === undefined) {
      lead(f, land, plan);
      beat(f, land);
    }
    if (f.winner === 0) won++;
    fell += fallenOf(f, 0) / menOf(f, 0);
  }
  return { won: won / days, fell: fell / days };
}

describe('the ground', () => {
  const wall = make((x, y) => (y === 7 && x !== 3 ? SHUT : 0));
  test('a band goes round a house, and never through it', () => {
    const f = lineUp(GROUND, 5, of('levy', 1), of('roadman', 1));
    f.bands[1].x += 6 * FINE;
    f.bands[0].order = { manner: 'hold', x: 20 * FINE, y: 23 * FINE, look: 0 };
    for (let i = 0; i < 80 && f.winner === undefined; i++) {
      beat(f, wall);
      for (const b of f.bands) if (isThere(b)) expect(isOpenAt(wall, b.x, b.y)).toBe(true);
    }
  });
  test('no way leads into a wall or out of the ground', () => {
    const shut = make((_, y) => (y === 7 ? SHUT : 0));
    expect(wayTo(shut, 12 * FINE, 12 * FINE, 12 * FINE, 24 * FINE)).toBeUndefined();
    expect(wayTo(wall, 12 * FINE, 12 * FINE, 12 * FINE, 24 * FINE)).toBeDefined();
  });
  test('in a street one band holds two, and in the open it does not', () => {
    const street = make((x, y) => (y > 5 && y < 9 && x !== 11 && x !== 12 ? SHUT : 0));
    expect(filesFor(2)).toBe(4);
    expect(many(of('spearman', 1), 2, 'captain').won).toBeLessThan(0.1);
    expect(many(of('spearman', 1), 2, 'captain', street).won).toBeGreaterThan(0.9);
  });
  test('trees take blows for who waits among them', () => {
    const wood = make((_, y) => (y > 1 && y < 7 ? WOOD : 0));
    const open = many(of('levy', 1), 1, 'late');
    expect(many(of('levy', 1), 1, 'late', wood).fell).toBeLessThan(open.fell);
  });
});

describe('an order', () => {
  test('good orders win more than the captain, and with equal numbers he needs none', () => {
    const both = [...of('levy', 1), ...of('spearman', 1)];
    const street = make((x, y) => (y > 5 && y < 9 && x !== 11 && x !== 12 ? SHUT : 0));
    expect(many(both, 2, 'captain').won).toBeGreaterThan(0.9);
    expect(many(of('levy', 2), 2, 'captain').won).toBeGreaterThan(0.85);
    const post = make((_, y) => (y > 3 && y < 10 ? WOOD : 0));
    const captain = many(of('levy', 1), 1, 'captain', post);
    const led = many(of('levy', 1), 1, 'place', post);
    expect(led.won).toBeGreaterThanOrEqual(captain.won);
    expect(led.fell).toBeLessThan(captain.fell - 0.03);
    expect(many(of('levy', 2), 3, 'mouth', street).won).toBeGreaterThan(
      many(of('levy', 2), 3, 'captain', street).won,
    );
  });
  test('shields up: he loses less and strikes less', () => {
    const after = (manner: 'go' | 'shields') => {
      let [ours, theirs] = [0, 0];
      for (let seed = 1; seed <= 60; seed++) {
        const f = lineUp(GROUND, seed * 31, of('spearman', 1), of('roadman', 1));
        f.bands[0].order = { manner };
        for (let i = 0; i < 40; i++) beat(f);
        ours += fallenOf(f, 0);
        theirs += fallenOf(f, 1);
      }
      return { ours, theirs };
    };
    const [go, shields] = [after('go'), after('shields')];
    expect(shields.ours).toBeLessThan(go.ours);
    expect(shields.theirs).toBeLessThan(go.theirs);
  });
  test('a band stands before the fight where he puts it, and goes there once it has begun', () => {
    const t = readyTown(32);
    untilFight(t);
    const f = fightOf(t)!;
    const land = landOf(t, f);
    const [b] = f.bands;
    const free = [-2, -1, 1, 2]
      .map((n) => [b.x + (f.ours % 2 ? 0 : n * FINE), b.y + (f.ours % 2 ? n * FINE : 0)])
      .find(([x, y]) => isOpenAt(land, x, y))!;
    expect(sendBand(t, 0, free[0], free[1], f.ours)).toBe(true);
    expect([b.x, b.y]).toEqual(free);
    expect(b.order).toBeUndefined();
    run(t, 40);
    const from = { x: b.x, y: b.y };
    expect(
      sendBand(t, 0, from.x + (f.ours % 2 ? 0 : 3 * FINE), from.y + (f.ours % 2 ? 3 * FINE : 0), f.ours),
    ).toBe(true);
    expect([b.x, b.y]).toEqual([from.x, from.y]);
    run(t, 40);
    expect(between(b, from)).toBeGreaterThan(8);
    // Nobody can give an order to them, or send somebody out of the ground.
    expect(sendBand(t, f.bands.length - 1, b.x, b.y, 0)).toBe(false);
    expect(sendAt(t, 0, 1)).toBe(false);
    expect(sendBand(t, 0, -40, -40, 0)).toBe(false);
    giveBack(t);
    expect(f.bands.some(({ order }) => order)).toBe(false);
  });
  test('orders lie in the save and in the black box, and the end is the same', () => {
    const t = readyTown(48);
    while (t.state.tick < MONTH + RAIDS.day - 2) run(t, 1);
    const journal = new Journal(t);
    const step = (n: number) => {
      for (let i = 0; i < n; i++) {
        t.step();
        journal.stepped();
      }
    };
    step(100);
    const f = fightOf(t)!;
    const foe = f.bands.findIndex(({ side }) => side === 1);
    journal.record(() => sendAt(t, 0, foe));
    step(60);
    journal.record(() => tellBands(t, 'shields', 1));
    step(37);
    expect(replay(journal.snapshot()).state).toEqual(t.state);
    const saved = read(saveTown(t));
    expect(fightOf(saved)).toEqual(fightOf(t));
    finishFight(saved);
    finishFight(t);
    expect(warOf(saved)!.past).toEqual(warOf(t)!.past);
  });
  test('a wrong order in a save goes, and the town stays', () => {
    const t = readyTown(32);
    untilFight(t);
    Object.assign(fightOf(t)!.bands[0], { order: { manner: 'fly' } });
    expect(() => run(read(saveTown(t)), 100)).not.toThrow();
  });
});
