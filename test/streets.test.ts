// When a street changes, the town keeps the distances that are still right. They must be the same as new ones, also the
// choice between two ways that are equally short.
import { expect, test } from 'bun:test';
import { TEST_MAPS } from '../src/data/maps/test';
import { distancesFrom, tileAt } from '../src/sim/ground';
import { Distances, followStreets, netOf } from '../src/sim/streetNet';
import { Town } from '../src/sim/town';

/** The tiles around some hills, and streets that come and go by chance. */
function changes(seed: number, count: number, look: (t: Town) => void) {
  const t = new Town(TEST_MAPS[1]);
  let now = seed;
  const chance = (most: number) => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return (now >>> 8) % most;
  };
  const inside = () => tileAt(t, 8 + chance(9), 10 + chance(9));
  for (let i = 0; i < 45; i++) t.state.roads[inside()] = 1;
  followStreets(t);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 6; k++) distancesFrom(t, inside());
    for (let k = 0; k <= chance(3); k++) {
      const tile = inside();
      t.state.roads[tile] = t.state.roads[tile] ? 0 : 1;
    }
    followStreets(t);
    look(t);
  }
}

test('kept distances are the same as new ones', () => {
  let kept = 0;
  for (let seed = 1; seed <= 6; seed++)
    changes(seed * 7919, 60, (t) => {
      const known = [...t.distances];
      kept += known.length;
      const fresh = new Town(t.map);
      fresh.state.roads = t.state.roads;
      fresh.distances.clear();
      const net = netOf(fresh);
      for (const [from, distances] of known) {
        const right = new Distances(net, [from]);
        const all = (one: Distances) =>
          [...net.inOrder].map((tile) => [one.stepsTo(tile), one.tilesTo(tile), one.tileBefore(tile)]).join();
        expect(all(distances)).toBe(all(right));
        expect(distances.steps.join()).toBe(right.steps.join());
      }
    });
  // Else the test would compare nothing.
  expect(kept).toBeGreaterThan(1000);
});

test('a dead end keeps all distances, a short cut does not', () => {
  const t = new Town(TEST_MAPS[0]);
  t.pave([16, 17, 18, 19, 20].map((y) => tileAt(t, 6, y)));
  t.pave([3, 4, 5].map((x) => tileAt(t, x, 20)));
  t.pave([7, 8].map((x) => tileAt(t, x, 16)));
  t.pave([17, 18, 19, 20].map((y) => tileAt(t, 8, y)));
  const corner = distancesFrom(t, tileAt(t, 8, 20));
  t.pave([tileAt(t, 9, 18)]);
  expect(distancesFrom(t, tileAt(t, 8, 20))).toBe(corner);
  expect(corner.stepsTo(tileAt(t, 9, 18))).toBe(3);
  t.pave([tileAt(t, 7, 20)]);
  expect(distancesFrom(t, tileAt(t, 8, 20))).not.toBe(corner);
  expect(distancesFrom(t, tileAt(t, 8, 20)).stepsTo(tileAt(t, 6, 20))).toBe(2);
});
