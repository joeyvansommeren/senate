import { expect, test } from 'bun:test';
import type { Offer } from '../src/data/freePlay';
import { VALLEY } from '../src/data/maps';
import { buildSites } from '../src/sim/buildSites';
import { doorsAt, isJoined, placeProblem, tileAt, xyOf } from '../src/sim/ground';
import { newStreetFor } from '../src/sim/nearPlaces';
import { goodOffers } from '../src/sim/rankActs';
import { loadTown, saveTown } from '../src/sim/save';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { MAIN, put, valley } from './small-valley';

const copy = (t: Town) => new Town(t.map, structuredClone(t.state));

test('moving one street tile changes the free sites and the shortest new street', () => {
  const t = valley('freePlay');
  const site = tileAt(t, 9, 10);
  const read = (town: Town) => ({
    sites: buildSites(town, 'well'),
    street: newStreetFor(town, 'well', site),
  });
  const before = read(t);
  expect(t.remove(tileAt(t, 9, MAIN))).toBe(true);
  expect(t.pave([tileAt(t, 8, MAIN - 1)])).toBe(true);
  const after = read(copy(t));
  expect(after.sites).not.toEqual(before.sites);
  expect(after.street).not.toEqual(before.street);
  expect(read(t)).toEqual(after);
  t.undo();
  t.undo();
  expect(read(t)).toEqual(before);
});

test('the guide asks for the pig yard after the road is laid, and the road again after Undo', () => {
  const t = new Town(VALLEY, 'freePlay');
  const offers: Offer[] = [{ tool: 'pigs', at: 'oakWood' }];
  const read = (town: Town) => goodOffers(town, offers)[0]!;
  const first = read(t);
  expect(first.needsStreet).toBe(true);
  const road = newStreetFor(t, 'pigs', first.place)!;
  expect(road.at(-1)).toBe(first.end);
  expect(t.pave(road)).toBe(true);
  const save = saveTown(t);
  const opened = loadTown(save).town!;
  expect(read(opened)).toEqual({ tool: 'pigs', place: first.place });
  expect(read(t)).toEqual(read(opened));
  expect(saveTown(t)).toBe(save);
  t.undo();
  expect(read(t)).toEqual(first);
  expect(read(opened).needsStreet).toBeUndefined();
});

test('the well marker moves when its door is lost but the home keeps a way to the gate', () => {
  const t = valley('freePlay');
  put(t, 'plot', 15, MAIN + 1);
  expect(t.pave([13, 14, 15].map((x) => tileAt(t, x, MAIN - 1)))).toBe(true);
  const book = t.state.freePlay!;
  book.corner = { act: 'settle', month: 0 };
  book.seen.push('step-decent');
  const first = guide(t)!;
  expect(first.tool).toBe('well');
  const [door] = doorsAt(t, ...xyOf(t, first.place!), 1);
  expect(t.remove(door)).toBe(true);
  expect(placeProblem(t, 'well', ...xyOf(t, first.place!))).toBe('street');
  const fresh = guide(copy(t))!;
  expect(fresh.tool).toBe('well');
  expect(placeProblem(t, 'well', ...xyOf(t, fresh.place!))).toBeUndefined();
  expect(guide(t)).toEqual(fresh);
});

test('a plot with a street still needs a way to the gate', () => {
  const t = valley('freePlay');
  put(t, 'plot', 15, MAIN + 1);
  const book = t.state.freePlay!;
  book.corner = { act: 'plots', plots: 7, month: 0 };
  book.seen.push('step-decent');
  const well = put(t, 'well', 8, MAIN - 1);
  well.site = 0;
  t.rebuild();
  const first = guide(t)!;
  expect(first.tool).toBe('plot');
  const doors = doorsAt(t, ...xyOf(t, first.place!), 2);
  expect(isJoined(t, [t.map.gate], doors)).toBe(true);
  expect(t.remove(tileAt(t, well.x, well.y))).toBe(true);
  expect(t.remove(tileAt(t, 6, MAIN))).toBe(true);
  expect(placeProblem(t, 'plot', ...xyOf(t, first.place!))).toBeUndefined();
  expect(isJoined(t, [t.map.gate], doors)).toBe(false);
  const next = guide(t)!;
  expect(next.tool).toBe('plot');
  expect(isJoined(t, [t.map.gate], doorsAt(t, ...xyOf(t, next.place!), 2))).toBe(true);
});
