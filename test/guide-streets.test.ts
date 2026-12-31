import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { stepsAround, tileAt } from '../src/sim/ground';
import { enclosedStreets, newStreetTo, streetWays } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { firstStreets } from './players/free';
import { varied } from './players/starts';
import { MAIN, SOUTH, valley } from './small-valley';

test('a street beyond the ford costs only the new tiles on the far bank', () => {
  const t = valley('freePlay');
  const ways = streetWays(t);
  const door = tileAt(t, SOUTH - 2, 32);
  const branch = [tileAt(t, SOUTH - 1, 32), door];
  expect(ways.behind.has(tileAt(t, SOUTH, MAIN))).toBe(false);
  expect(ways.behind.has(door)).toBe(true);
  expect(ways.tiles.get(door)).toBe(branch.length);
  expect(newStreetTo(t, ways, door)).toEqual(branch);
});

test('the guide stops at the last free tile, or keeps the gate streets in the same order', () => {
  for (const [i, map] of FREE_MAPS.entries()) {
    const t = varied(new Town(map, 'freePlay'), i);
    firstStreets(t);
    const { tiles } = streetWays(t);
    const streets = [...tiles.keys()].filter((tile) => !tiles.get(tile));
    expect(new Set(streets)).toEqual(new Set(stepsAround(t, [map.gate], Infinity).keys()));
    const free = tiles.size - streets.length;
    expect(free).toBeGreaterThan(60);
    expect(enclosedStreets(t, 60)).toBeUndefined();
    expect(enclosedStreets(t, free)).toBeUndefined();
    expect([...(enclosedStreets(t, free + 1) ?? [])]).toEqual(streets);
  }
});
