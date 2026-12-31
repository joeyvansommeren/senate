import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { recountBeauty } from '../src/sim/beauty';
import { gardenVisit } from '../src/sim/gardenVisit';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';

test('35 of 48 kept leads to the first overgrown bed, then moves on when it recovers', () => {
  const t = varied(new Town(VALLEY, 'freePlay'), 4);
  expect(gardenVisit(t)).toBeUndefined();
  const beds = Array.from({ length: 48 }, (_, i) => ({
    id: i + 1,
    kind: 'roses' as const,
    tile: (20 + Math.floor(i / 12)) * t.map.size + 10 + (i % 12),
    tended: i < 35 ? 0 : undefined,
  }));
  t.state.freePlay!.pieces = beds;
  t.rebuild();
  expect(gardenVisit(t)).toEqual({ piece: beds[35], reason: 'untended', kept: 35, total: 48 });
  beds[35].tended = 0;
  recountBeauty(t);
  expect(gardenVisit(t)?.piece).toBe(beds[36]);
  for (const p of beds) p.tended = 0;
  recountBeauty(t);
  expect(gardenVisit(t)).toBeUndefined();
});

test('a dry pool and an unserved shrine piece have different causes', () => {
  for (const [kind, reason] of [
    ['pool', 'dry'],
    ['figure', 'keeper'],
  ] as const) {
    const t = varied(new Town(VALLEY, 'freePlay'), 5);
    t.state.freePlay!.pieces = [{ id: 1, kind, tile: 22 * t.map.size + 18 }];
    t.rebuild();
    expect(gardenVisit(t)?.reason).toBe(reason);
  }
});
