// One calm line before a street or a home takes the last ground for a quarry.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FREE_MAPS } from '../src/data/maps';
import { placeProblem, tilesIn } from '../src/sim/ground';
import { closesLastRock } from '../src/sim/lastRock';
import { greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

test('nobody is warned in an open town, and the last ground for a quarry is named before it goes', () => {
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 6 });
    t.state.money = 1e6;
    const free = () => {
      const all: [number, number][] = [];
      for (let y = 0; y < t.map.size; y++)
        for (let x = 0; x < t.map.size; x++) {
          const why = placeProblem(t, 'quarry', x, y);
          if (!why || why === 'street') all.push([x, y]);
        }
      return all;
    };
    const { size } = BUILDINGS.quarry;
    const sites = free();
    expect(sites.length, map.key).toBeGreaterThan(20);
    for (const [x, y] of sites.slice(0, 5)) expect(closesLastRock(t, tilesIn(t, x, y, size))).toBe(false);
    // Homes on every place but one.
    const [x, y] = sites[0];
    const keep = new Set(tilesIn(t, x, y, size));
    for (const [a, b] of sites)
      for (const tile of tilesIn(t, a, b, size))
        if (!keep.has(tile) && !t.state.roads[tile]) t.state.roads[tile] = 1;
    t.rebuild(true);
    const left = free();
    if (!left.length) continue;
    const shared = tilesIn(t, ...left[0], size).filter((tile) =>
      left.every(([a, b]) => tilesIn(t, a, b, size).includes(tile)),
    );
    expect(shared.length, map.key).toBeGreaterThan(0);
    expect(closesLastRock(t, [shared[0]]), map.key).toBe(true);
    const away = tilesIn(t, 0, 0, 1);
    expect(closesLastRock(t, away)).toBe(false);
  }
}, 60000);
