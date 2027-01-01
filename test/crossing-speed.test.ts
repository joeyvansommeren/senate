import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { buildCrossing, crossingOffers } from '../src/sim/crossings';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { bigTown } from './big-town';
import { costOf, quickEnough, watch } from './clock';

test('offers and changes on a 192 by 192 map with 10,000 people', () => {
  const big = bigTown(192, 10000)!;
  const t = new Town(big.map, big.state);
  expect(countPeople(t)).toBe(10000);
  const from = t.map.terrain.indexOf(TERRAIN.water, t.map.gate) - 1,
    to = from + 7;
  t.pave([from - 1, from]);
  // The three choices on the same banks. Undo brings the town back, so each round begins with the same one.
  const costs = costOf(() => {
    const offer: number[] = [];
    const add: number[] = [];
    const remove: number[] = [];
    for (const kind of ['ferry', 'timberLow', 'timberHigh'] as const) {
      const asks = watch();
      const choices = crossingOffers(t, from, to);
      offer.push(asks());
      const builds = watch();
      const c = buildCrossing(t, from, to, kind);
      add.push(builds());
      const removes = watch();
      const removed = t.remove(from + 1);
      remove.push(removes());
      expect(choices).toHaveLength(4);
      expect(c).not.toBeNull();
      expect(removed).toBe(true);
      t.undo();
      t.undo();
    }
    return { offer, add, remove };
  });
  for (const [what, limit] of [
    ['offer', 1.3],
    ['add', 42],
    ['remove', 26],
  ] as const) {
    const measured = costs[what].sort((a, b) => a - b);
    console.log(what, 'ms', measured.map((ms) => ms.toFixed(2)).join(' '));
    quickEnough(measured.at(-1)!, limit, what);
  }
});
