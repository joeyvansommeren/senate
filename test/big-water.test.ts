import { expect, test } from 'bun:test';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { isCold } from '../src/sim/baths';
import { dryPlaces } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { potter } from './beauty-town';
import { put } from './small-valley';
import { during, playWith } from './switches';

playWith({ bigTown: true });

test('only a free town with the switch on can start a large work', () => {
  const t = new Town(VALLEY);
  t.bld(2)!.work!.done = 2;
  t.state.freePlay!.seen.push('aqueduct');
  expect(tools(t)).toContain('aqueduct');
  t.pave([12 * 64 + 25]);
  const b = t.place('aqueduct', 25, 13)!;
  expect(b.line?.[0]).toBe(VALLEY.springs![0].tile);
  const text = saveTown(t);
  expect(loadTown(text).town?.state).toEqual(t.state);
  during({ bigTown: false }, () => {
    expect(tools(t)).not.toContain('aqueduct');
    expect(loadTown(text).town).toBeNull();
    t.undo();
    expect(t.place('aqueduct', 25, 13)).toBeNull();
  });
});

test('saves refuse a broken water line, an impossible stage or heat without baths', () => {
  for (const map of [VALLEY, RIVER_MOUTH]) {
    const t = new Town(map);
    t.bld(2)!.work!.done = 2;
    const [x, y] = map === VALLEY ? [23, 24] : [44, 34];
    t.pave([(y - 1) * map.size + x]);
    const b = t.place('aqueduct', x, y)!;
    expect(b.line!.length).toBeGreaterThan(1);
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
    const changes: ((copy: Bld) => void)[] = [
      (c) => {
        delete c.line;
      },
      (c) => {
        c.line![1] = -1;
      },
      (c) => {
        c.line!.pop();
      },
      (c) => {
        c.work!.done = 6;
      },
      (c) => {
        c.heatedUntil = 100;
      },
      (c) => {
        c.work!.answer = 'streets';
      },
    ];
    for (const change of changes) {
      const copy = JSON.parse(saveTown(t));
      change(copy.state.blds.at(-1));
      expect(loadTown(JSON.stringify(copy)).town).toBeNull();
    }
  }
});

test('only the large baths make their street loud: the small ones get their wood by handcart, and old towns none', () => {
  const { t } = potter();
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const baths = Object.assign(put(t, 'baths', 10, 21), { site: 0, staffed: true });
  t.rebuild();
  expect(t.carts.has(baths.id)).toBe(false);
  expect(t.state.blds.filter((b) => b.kind === 'plot').some((home) => !hasNeed(t, home, 'quiet'))).toBe(
    false,
  );
  // The wood comes all the same.
  while (!baths.heatedUntil && t.state.tick < 3 * MONTH) t.step();
  expect(isCold(t, baths)).toBe(false);
  // The same place with large baths. An old town burns no wood in them either.
  baths.kind = 'largeBaths';
  t.rebuild();
  expect(t.carts.has(baths.id)).toBe(true);
  delete t.state.freePlay!.fuel;
  t.rebuild();
  expect(t.carts.has(baths.id)).toBe(false);
  expect(dryPlaces(t).size).toBe(0);
});
