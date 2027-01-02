// The nearest places that lack only a street: what the picture promises must be true after the street is paid.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { STREET_COST } from '../src/data/rules';
import { TERRAIN } from '../src/data/terrain';
import { doorsAt, isJoined, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { nearPlaces, wantedOf } from '../src/sim/nearPlaces';
import { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';

const KINDS: Kind[] = ['claypit', 'forester', 'pigs', 'sheep', 'landing', 'quay'];
function begin(map: (typeof FREE_MAPS)[number]) {
  const t = new Town(map, 'freePlay');
  t.state.money = 20000;
  return t;
}

for (const map of FREE_MAPS)
  test(`with the street that is shown the thing can stand there, for that price: ${map.key}`, () => {
    let shown = 0;
    for (const kind of KINDS) {
      const t = begin(map);
      for (const near of [t.map.gate, tileAt(t, Math.floor(map.size / 2), Math.floor(map.size / 2))]) {
        const places = nearPlaces(t, near, wantedOf(t, kind));
        shown += places.length;
        for (const { tile, street, coins } of places) {
          const [x, y] = xyOf(t, tile);
          expect(placeProblem(t, kind, x, y)).toBe('street');
          expect(street.length).toBeLessThanOrEqual(40);
          const money = t.state.money;
          expect(t.pave(street), kind).toBe(true);
          expect(money - t.state.money).toBe(coins);
          expect(coins).toBe(street.length * STREET_COST);
          expect(placeProblem(t, kind, x, y)).toBeUndefined();
          const b = t.place(kind, x, y)!;
          expect(isJoined(t, [t.map.gate], street.slice(-1))).toBe(true);
          expect(b).toBeTruthy();
          t.undo();
          t.undo();
        }
      }
    }
    expect(shown).toBeGreaterThan(12);
  });
test('any tool can ask, also one that is no building: a field of 3 by 3 on farmland', () => {
  const t = begin(FREE_MAPS[0]!);
  const isSoil = (x: number, y: number) =>
    tilesIn(t, x, y, 3).every((tile) => t.map.terrain[tile] === TERRAIN.farmland && !t.state.roads[tile]);
  const isBeside = (x: number, y: number, streets: ReadonlySet<number>) =>
    doorsAt(t, x, y, 3, streets).length > 0 && !tilesIn(t, x, y, 3).some((tile) => streets.has(tile));
  const wanted = {
    name: 'field',
    size: 3,
    coins: 10,
    lacksStreet: (x: number, y: number) => isSoil(x, y) && !isBeside(x, y, new Set()),
    fits: isBeside,
  };
  const [first] = nearPlaces(t, t.map.gate, wanted);
  expect(first && isSoil(...xyOf(t, first.tile))).toBe(true);
});
test('nothing that the player cannot pay, nothing beside a place that he sees, and three at most', () => {
  const t = begin(FREE_MAPS[0]!);
  const wanted = wantedOf(t, 'forester');
  const all = nearPlaces(t, t.map.gate, wanted);
  expect(all).toHaveLength(3);
  const [first] = all;
  const other = nearPlaces(t, t.map.gate, wanted, [first!.tile]);
  expect(other.map(({ tile }) => tile)).not.toContain(first!.tile);
  t.state.money = t.creditLimit + wanted.coins + 1;
  expect(nearPlaces(t, t.map.gate, wanted)).toEqual([]);
});
test('while only the map moves, no wood is looked at twice, and a change of the town asks again', () => {
  const t = begin(FREE_MAPS[0]!);
  const look = (near: number) => {
    const { gives, ...wanted } = wantedOf(t, 'forester');
    let asked = 0;
    const units = (x: number, y: number) => {
      if (!gives!.isKnown(x, y)) asked++;
      return gives!.units(x, y);
    };
    const places = nearPlaces(t, near, { ...wanted, gives: { ...gives!, units } });
    return { asked, places };
  };
  const first = look(t.map.gate);
  expect(first.asked).toBeGreaterThan(0);
  expect(first.asked).toBeLessThanOrEqual(6);
  expect(look(t.map.gate)).toEqual({ asked: 0, places: first.places });
  t.revision++;
  expect(look(t.map.gate)).toEqual(first);
});
