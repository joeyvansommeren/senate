import { expect, test } from 'bun:test';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { settle } from './free-town';

function saved() {
  const t = new Town(VALLEY);
  const a = settle(t, 'store', 17, 26)!;
  const b = settle(t, 'plot', 24, 26)!;
  a.site = 0;
  a.heat = 100;
  b.watched = 26;
  t.state.tick = 27 * MONTH;
  const book = t.state.freePlay!;
  book.trade.year += 2;
  book.fire = { month: 27, id: a.id };
  book.ruins = [
    { id: t.state.next++, kind: 'plot', x: 0, y: 0, floors: 2, q: 1, lost: { grain: 3 }, month: 27 },
  ];
  return t;
}

test('old towns need no fire fields, and a hot store is distinct from a kiln firing', () => {
  for (const t of [new Town(VALLEY), saved()]) {
    const text = saveTown(t);
    expect(saveTown(loadTown(text).town!)).toBe(text);
  }
  const story = new Town(ARRETIUM);
  story.state.blds[0].heat = 5;
  expect(loadTown(saveTown(story)).town).toBeNull();
});

test('bad heat, visits, alarms and overlapping or invented ruins cannot enter a town', () => {
  const t = saved();
  const book = t.state.freePlay!;
  const ruin = book.ruins![0];
  const hot = t.bld(book.fire!.id)!;
  const bad = (target: object, changes: object[]) => {
    for (const change of changes) {
      const copy = { ...target };
      Object.assign(target, change);
      expect(loadTown(saveTown(t)).town, JSON.stringify(change)).toBeNull();
      for (const key of Object.keys(change)) Reflect.deleteProperty(target, key);
      Object.assign(target, copy);
    }
  };
  bad(hot, [{ heat: -1 }, { heat: 101 }, { heat: 0.1 }, { heat: 99 }, { watched: 28 }, { watched: null }]);
  bad(book, [{ fire: null }, { fire: {} }, { ruins: null }, { ruins: [null] }, { ruins: [ruin, ruin] }]);
  bad(book.fire!, [
    { month: 28 },
    { month: -1 },
    { id: 'x' },
    { neighbour: hot.id },
    { neighbour: 'x' },
    { saved: true },
    { burnt: 3 },
    { burnt: 2 },
  ]);
  bad(book, [
    { homeless: null },
    { homeless: [null] },
    { homeless: [{ id: 5, floors: 0, month: 27 }] },
    { homeless: [{ id: 5, floors: 2, month: 28 }] },
  ]);
  bad(hot, [{ risen: 28 }, { risen: 'now' }]);
  bad(ruin, [
    { kind: 'temple' },
    { kind: 'bogus' },
    { kind: 'store' },
    { x: -1 },
    { x: hot.x, y: hot.y },
    { id: hot.id },
    { floors: 7 },
    { lost: { gold: 2 } },
    { lost: { bread: -1 } },
    { lost: null },
    { month: 28 },
    { month: null },
    { orders: { gold: { kind: 'takes', loads: 1 } } },
    { orders: { grain: { kind: 'eats', loads: 1 } } },
  ]);
});

test('only free play knows fire, and a town without danger gets no new fields when time passes', () => {
  const { story, freePlay, test: map } = MODES;
  expect([story.fire, freePlay.fire, map.fire]).toEqual([false, true, false]);
  const t = new Town(VALLEY);
  Object.assign(settle(t, 'plot', 17, 26)!, { live: true, floors: 1 });
  t.state.tick = 27 * MONTH - 1;
  t.step();
  for (const field of ['fire', 'ruins', 'homeless']) expect(t.state.freePlay).not.toHaveProperty(field);
});
