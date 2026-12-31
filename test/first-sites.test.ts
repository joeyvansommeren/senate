import { expect, test } from 'bun:test';
import { buildSites } from '../src/sim/buildSites';
import { placeProblem, whyNot, xyOf } from '../src/sim/ground';
import { valley } from './small-valley';

test('a ring always takes the building, and goes away after the click', () => {
  const t = valley('freePlay');
  for (const kind of ['claypit', 'forester', 'farm', 'beans', 'pigs', 'sheep', 'landing', 'quay'] as const) {
    const all: number[] = [];
    for (let i = 0; i < t.map.terrain.length; i++) {
      const [x, y] = xyOf(t, i);
      if (!placeProblem(t, kind, x, y)) all.push(i);
      else expect(whyNot(t, kind, x, y).split(/\s+/).length).toBeLessThanOrEqual(6);
    }
    expect(buildSites(t, kind).sort((a, b) => a - b)).toEqual(all);
    if (kind === 'claypit') {
      const [first] = all;
      expect(t.place(kind, ...xyOf(t, first))).toBeTruthy();
      expect(buildSites(t, kind)).not.toContain(first);
    }
  }
});
test('a refused place names the ground in the footprint', () => {
  const t = valley();
  expect(whyNot(t, 'plot', 14, 23)).toContain('tree');
  expect(whyNot(t, 'well', 4, 30)).toContain('water');
  expect(whyNot(t, 'farm', 7, 32)).toContain('farmland');
});
