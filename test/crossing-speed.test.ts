import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { buildCrossing, crossingOffers } from '../src/sim/crossings';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { bigTown } from './big-town';

test('offers and changes on a 192 by 192 map with 10,000 people', () => {
  const big = bigTown(192, 10000)!;
  const t = new Town(big.map, big.state);
  expect(countPeople(t)).toBe(10000);
  const from = t.map.terrain.indexOf(TERRAIN.water, t.map.gate) - 1,
    to = from + 7;
  t.pave([from - 1, from]);
  const offers: number[] = [],
    adding: number[] = [],
    removing: number[] = [];
  // One practice drag, then alternate the three choices on the same banks.
  for (const kind of [
    'ferry',
    'timberLow',
    'timberHigh',
    'ferry',
    'timberLow',
    'timberHigh',
    'ferry',
  ] as const) {
    const start = performance.now();
    const choices = crossingOffers(t, from, to);
    const asked = performance.now();
    const c = buildCrossing(t, from, to, kind);
    const built = performance.now();
    const removed = t.remove(from + 1);
    const end = performance.now();
    expect(choices).toHaveLength(4);
    expect(c).not.toBeNull();
    expect(removed).toBe(true);
    offers.push(asked - start);
    adding.push(built - asked);
    removing.push(end - built);
    t.undo();
    t.undo();
  }
  for (const [what, times, limit] of [
    ['offer', offers, 5],
    ['add', adding, 50],
    ['remove', removing, 50],
  ] as const) {
    const measured = times.slice(1).sort((a, b) => a - b);
    console.log(what, 'ms', measured.map((ms) => ms.toFixed(2)).join(' '));
    expect(measured.at(-1)!).toBeLessThanOrEqual(limit);
  }
});
