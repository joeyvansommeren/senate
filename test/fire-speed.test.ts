import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { stepFire, watchAt } from '../src/sim/fire';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { bigTown } from './big-town';
import { costOf, quickEnough, watch } from './clock';

test('fire in a 192 by 192 town of 10,000 takes under a millisecond a month', () => {
  const big = bigTown(192, 10000)!;
  expect(countPeople(big)).toBe(10000);
  const start = structuredClone(big.state) as State;
  const again = () => new Town(big.map, structuredClone(start));
  const costs = costOf(() => {
    const t = again();
    const walked: number[] = [];
    const tiles = t.state.beats.flatMap((beat) => beat.tiles);
    // Charge every step of every round to one month, even when a post would alternate between two.
    for (let month = 0; month < 80; month++) {
      t.state.tick = (27 + month) * MONTH;
      const spent = watch();
      for (const tile of tiles) watchAt(t, tile);
      stepFire(t);
      const time = spent();
      if (month >= 12) walked.push(time);
    }
    const bare = again();
    const summer: number[] = [];
    const ruin: number[] = [];
    // Exercise the whole summer scan and also the path that removes a roof. Nobody walks in this test.
    for (let year = 2; year < 55; year++) {
      for (let i = 0; i < 12; i++) {
        bare.state.tick = (year * 12 + i) * MONTH;
        const before = bare.state.blds.length;
        const spent = watch();
        stepFire(bare);
        const time = spent();
        if (year < 6) continue;
        if (bare.state.blds.length < before) ruin.push(time);
        if (i >= 3 && i <= 5) summer.push(time);
      }
    }
    return { walked, summer, ruin };
  });
  for (const [name, limit] of [
    ['walked', 0.7],
    ['summer', 1],
    ['ruin', 1],
  ] as const) {
    const values = costs[name];
    expect(values.length).toBeGreaterThan(20);
    values.sort((a, b) => a - b);
    const p95 = values[Math.floor(values.length * 0.95)];
    console.log(
      `Fire ${name} (ms), median ${values[Math.floor(values.length / 2)].toFixed(3)}, p95 ${p95.toFixed(3)}`,
    );
    quickEnough(p95, limit, name);
  }
});
