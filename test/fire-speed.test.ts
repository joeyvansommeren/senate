import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { stepFire, watchAt } from '../src/sim/fire';
import { countPeople } from '../src/sim/homes';
import { bigTown } from './big-town';

test('fire in a 192 by 192 town of 10,000 takes under a millisecond a month', () => {
  const t = bigTown(192, 10000)!;
  expect(countPeople(t)).toBe(10000);
  const walked: number[] = [];
  const tiles = t.state.beats.flatMap((beat) => beat.tiles);
  // Charge every step of every round to one month, even when a post would alternate between two.
  for (let month = 0; month < 80; month++) {
    t.state.tick = (27 + month) * MONTH;
    const start = performance.now();
    for (const tile of tiles) watchAt(t, tile);
    stepFire(t);
    const time = performance.now() - start;
    if (month >= 12) walked.push(time);
  }
  const bare = bigTown(192, 10000)!;
  const samples: number[] = [];
  const losses: number[] = [];
  // Exercise the whole summer scan and also the path that removes a roof. Nobody walks in this test.
  for (let year = 2; year < 55; year++) {
    for (let i = 0; i < 12; i++) {
      bare.state.tick = (year * 12 + i) * MONTH;
      const before = bare.state.blds.length;
      const start = performance.now();
      stepFire(bare);
      const time = performance.now() - start;
      if (year < 6) continue;
      if (bare.state.blds.length < before) losses.push(time);
      if (i >= 3 && i <= 5) samples.push(time);
    }
  }
  for (const [name, values] of [
    ['all rounds', walked],
    ['summer', samples],
    ['ruin', losses],
  ] as const) {
    expect(values.length).toBeGreaterThan(20);
    values.sort((a, b) => a - b);
    const p95 = values[Math.floor(values.length * 0.95)];
    console.log(
      `Fire ${name} (ms), median ${values[Math.floor(values.length / 2)].toFixed(3)}, p95 ${p95.toFixed(3)}`,
    );
    expect(p95).toBeLessThan(1);
  }
});
