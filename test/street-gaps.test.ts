import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { linked, tileAt } from '../src/sim/ground';
import { streetGaps } from '../src/sim/streetGaps';
import { Town } from '../src/sim/town';
import { SMALL } from './small-valley';

for (const obstacle of ['wood', 'rock', 'slope'] as const)
  test(`a detour closes the gap at ${obstacle}`, () => {
    const map = structuredClone(SMALL);
    const t = new Town(map);
    const line = [5, 6, 7, 8, 9].map((x) => tileAt(t, x, 10));
    const middle = line[2];
    if (obstacle === 'slope') map.height[middle] = 2;
    else map.terrain[middle] = TERRAIN[obstacle];
    const plan = streetGaps(t, line);
    expect(plan.reason).toBeTruthy();
    expect(plan.gaps).toContain(middle);
    expect(plan.better.length).toBeGreaterThan(0);
    t.pave(line);
    t.pave(plan.better);
    const reached = new Set([line[0]]);
    for (const a of reached)
      for (const b of [a - 1, a + 1, a - map.size, a + map.size]) if (linked(t, a, b)) reached.add(b);
    expect(reached.has(line.at(-1)!)).toBe(true);
  });
