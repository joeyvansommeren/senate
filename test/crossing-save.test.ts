import { expect, test } from 'bun:test';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { DEEP } from '../src/data/terrain';
import { crossingLine } from '../src/sim/crossingLine';
import { loadTown, SAVE_VERSION, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Crossing } from '../src/sim/types';

test('version 2 towns open without adding crossing data', () => {
  for (const map of [ARRETIUM, VALLEY]) {
    const { state } = new Town(map);
    const text = JSON.stringify({ version: 2, state });
    expect(JSON.stringify(loadTown(text).town!.state)).toBe(JSON.stringify(state));
  }
});

function withSite() {
  const town = new Town(VALLEY, 'freePlay');
  const { size, terrain } = town.map;
  const from = terrain.findIndex((_, tile) => {
    if (!DEEP.includes(terrain[tile + size])) return false;
    return crossingLine(VALLEY, tile, tile + size * 5, 'timberLow') !== null;
  });
  const site: Crossing = {
    id: town.state.next++,
    kind: 'timberLow',
    from,
    to: from + size * 5,
    ticksLeft: 400,
    closed: false,
    staffed: false,
    month: 0,
    carts: 0,
    people: 0,
    laid: [],
  };
  const line = crossingLine(VALLEY, site.from, site.to, site.kind)!;
  site.laid = line.ends.map(({ tile }) => tile);
  for (const tile of site.laid) town.state.roads[tile] = 1;
  town.state.freePlay!.crossings = [site];
  return { town, site };
}

test('a crossing site is kept in free play and bad lines, ids and counts are refused', () => {
  const { town, site } = withSite();
  const text = saveTown(town);
  expect(JSON.parse(text).version).toBe(SAVE_VERSION);
  expect(loadTown(text).town!.state.freePlay!.crossings).toEqual([site]);
  for (const change of [
    { kind: 'stone' },
    { id: 1 },
    { to: site.to + 1 },
    { from: -1 },
    { carts: -1 },
    { ticksLeft: -2 },
    { damagedBay: 4 },
    { laid: [town.map.gate] },
    { staffed: 1 },
    { sailing: { to: site.to, until: 20 } },
  ]) {
    town.state.freePlay!.crossings = [{ ...site, ...change } as Crossing];
    expect(loadTown(saveTown(town)).town).toBeNull();
  }
  town.state.freePlay!.crossings = [site, { ...site, id: town.state.next++ }];
  expect(loadTown(saveTown(town)).town).toBeNull();
});
