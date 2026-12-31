import { expect, test } from 'bun:test';
import art from '../art/out/sprites.json';
import { BUILDINGS, SITE_TICKS } from '../src/data/buildings';
import { VALLEY } from '../src/data/maps';
import { takesWalk } from '../src/data/patron';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { TILE_X, turned } from '../src/view/camera';
import { depthOfWalk, walkParts } from '../src/view/coveredWalk';
import { layerOf, spriteName } from '../src/view/pictures';
import type { View } from '../src/view/view';

const SIDES = [0, 1, 2, 3];
const isThere = (name: string) => expect(Object.hasOwn(art, name), name).toBe(true);

test('the town house has a picture from every side, on its site and at home, with and without wine and oil', () => {
  const t = new Town(VALLEY, 'freePlay');
  for (const turn of SIDES) {
    const v = { turn, fronts: new Map() } as unknown as View;
    const house = { id: 1, kind: 'patron', x: 20, y: 20, site: 0, stock: {} } as unknown as Bld;
    const name = spriteName(v, t, house);
    isThere(name);
    isThere(`${name}_s`);
    isThere(`${layerOf('patron', 'works')}_1_0_${name.slice(-1)}`);
    expect(layerOf('patron', 'waits')).toBeUndefined();
    const ticks = SITE_TICKS[BUILDINGS.patron.size];
    const sites = Array.from({ length: ticks }, (_, i) => spriteName(v, t, { ...house, site: i + 1 }));
    // Pegs, footings and walls.
    expect(new Set(sites).size).toBe(3);
    for (const site of sites) for (const one of [site, `${site}_s`]) isThere(one);
  }
});

test('the covered walk fits each building that can get one, with the name once over the middle', () => {
  const kinds = (Object.keys(BUILDINGS) as Kind[]).filter(takesWalk);
  expect(kinds).toHaveLength(3);
  for (const kind of kinds)
    for (const side of SIDES) {
      const { size } = BUILDINGS[kind];
      const parts = walkParts(side, size);
      expect(parts).toHaveLength(size);
      expect(parts.filter(({ name }) => name.startsWith('walk_2'))).toHaveLength(1);
      // The front line lies on the side of the player from two sides of the map, and behind the building from the others.
      for (const { name, y, isBehind } of parts) {
        for (const one of [name, `${name}_s`]) isThere(one);
        if (size === 1) expect(isBehind).toBe(y < 0);
      }
    }
});

test('who works at the door stands behind the columns, and who goes by in the street before them', () => {
  for (const side of [0, 3])
    for (const size of [1, 3])
      for (let along = -size / 2 + 0.1; along < size / 2; along += 0.1) {
        const at = (out: number) => {
          const [x, y] = turned(along, size / 2 + out, 0, side);
          return { depth: x + y, walk: depthOfWalk({ side, size }, (x - y) * TILE_X) };
        };
        const [priest, passer] = [at(0.02), at(0.26)];
        expect(priest.depth).toBeLessThan(priest.walk);
        expect(passer.depth).toBeGreaterThan(passer.walk);
      }
});
