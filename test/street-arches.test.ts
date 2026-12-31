// A new street may cross an aqueduct and never lie along it. River Mouth, seeds 1554962974 and 2269640238: a theatre and a
// landing came with such a street, the player paid for it, and it had a hole.
import { expect, test } from 'bun:test';
import { outsideArches } from '../src/sim/aqueduct';
import { gapTo, neighbours, xyOf } from '../src/sim/ground';
import { newStreetTo, streetWays } from '../src/sim/spots';
import { aqueductTown } from './aqueduct-town';
import { playWith } from './switches';

playWith({ bigTown: true });

test('every way of a new street can be paved whole, also past the arches', () => {
  let crossings = 0;
  for (const way of [1, -1])
    for (const isTurned of [false, true]) {
      const { t } = aqueductTown({ way, isTurned });
      const line = new Set(t.state.blds.flatMap((b) => b.line ?? []));
      expect(line.size).toBeGreaterThan(20);
      const ways = streetWays(t);
      for (const goal of ways.tiles.keys()) {
        const [x, y] = xyOf(t, goal);
        if ((x + y) % 3) continue;
        for (const street of [gapTo(t, new Set([goal])) ?? [], newStreetTo(t, ways, goal)]) {
          expect(outsideArches(t, street)).toEqual(street);
          for (const [i, tile] of street.entries())
            if (i) expect(neighbours(t, tile)).toContain(street[i - 1]);
          if (street.some((tile) => line.has(tile))) crossings++;
        }
      }
    }
  expect(crossings).toBeGreaterThan(0);
});
