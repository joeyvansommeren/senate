// The ground of a pit: walls that stay inside their tiles, floors on which people can stand, and what the years do to it.
import { expect, test } from 'bun:test';
import { GROUND_COLOURS } from '../src/data/look';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { PIT } from '../src/data/rockFields';
import { type Field, rockFieldsOf, sidesOf } from '../src/sim/pitLand';
import { Town } from '../src/sim/town';
import { LEVEL } from '../src/view/camera';
import { surfaceAt } from '../src/view/height';
import { floorNumber, PAINT, PIT_ROCK, PIT_ROCKS, PIT_ROWS, POND, wallNumber } from '../src/view/pitRock';
import {
  FLOOR_DEEP,
  inPit,
  MOST_QUARTERS,
  PIT_PART,
  pitAt,
  pitLandOf,
  platesOf,
  STEP_HIGH,
} from '../src/view/pitShape';
import { playWith } from './switches';

playWith({ stone: true, pit: true });

const { size, height } = VALLEY;
const placeOf = (tile: number) => [tile % size, Math.floor(tile / size)] as const;
/** A second floor, with the ledge of one tile round it that the rules leave. */
function wholePit(field: Field, months = 0) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.tick = 100 * 840;
  const pit = t.state.freePlay!.pit!;
  pit.first[field.id] = field.tiles[0];
  for (const tile of field.tiles) {
    pit.floors[tile] = sidesOf(VALLEY, tile).every((side) => field.tiles.includes(side)) ? 2 : 1;
    pit.since[tile] = t.month() - months;
  }
  t.revision++;
  return t;
}
const field = () => rockFieldsOf(VALLEY)[1];
const around = (tile: number) => [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => tile + j * size + i));

test('the land beside a pit keeps its height up to the last point', () => {
  const t = wholePit(field());
  const before = new Town(VALLEY, 'freePlay');
  const own = new Set(field().tiles);
  const beside = new Set([...own].flatMap(around).filter((tile) => !own.has(tile)));
  for (const tile of beside) {
    const [x, y] = placeOf(tile);
    for (const u of [0.001, 0.5, 0.999])
      for (const w of [0.001, 0.5, 0.999])
        expect(surfaceAt(t, x + u, y + w)).toBe(surfaceAt(before, x + u, y + w));
  }
});

test('in the middle of each tile there is a floor to stand on, as deep as the rules say', () => {
  const t = wholePit(field());
  const { floors } = t.state.freePlay!.pit!;
  for (const tile of field().tiles) {
    const [x, y] = placeOf(tile);
    for (const [u, w] of [
      [0.5, 0.5],
      [0.45, 0.5],
      [0.5, 0.55],
    ]) {
      const deep = height[tile] * LEVEL - surfaceAt(t, x + u, y + w);
      expect([0, STEP_HIGH]).toContain(floors[tile] * FLOOR_DEEP - deep);
    }
  }
});

test('no side of a pit is a ruler: a wall goes in and out along its tiles', () => {
  const land = pitLandOf(wholePit(field()))!;
  const own = new Set(field().tiles);
  let sides = 0;
  for (const tile of own) {
    if (own.has(tile - size)) continue;
    const [x, y] = placeOf(tile);
    const starts = new Set<number>();
    for (let u = 0.02; u < 1; u += 0.04)
      for (let w = 0; w < 1; w += 0.02) {
        pitAt(land, x + u, y + w, tile);
        if (inPit.part === PIT_PART.rim) continue;
        starts.add(Math.round(w * 50));
        break;
      }
    expect(starts.size).toBeGreaterThan(1);
    sides++;
  }
  expect(sides).toBeGreaterThan(2);
});

test('rain stands only on the second floor and only after three years of rest, and higher each winter', () => {
  const [deep] = field().tiles.filter((tile) =>
    sidesOf(VALLEY, tile).every((side) => field().tiles.includes(side)),
  );
  const [ledge] = field().tiles;
  const lookAt = (tile: number, months: number) => {
    const [x, y] = placeOf(tile);
    pitAt(pitLandOf(wholePit(field(), months))!, x + 0.5, y + 0.5, tile);
    return { ...inPit };
  };
  expect(lookAt(deep, 35).part).toBe(PIT_PART.floor);
  const [third, sixth] = [lookAt(deep, 36), lookAt(deep, 72)];
  expect([third.part, sixth.part]).toEqual([PIT_PART.water, PIT_PART.water]);
  expect(sixth.deep).toBeLessThan(third.deep);
  // It never reaches the ledge.
  expect(sixth.deep).toBeGreaterThan(FLOOR_DEEP);
  expect(lookAt(ledge, 72).part).not.toBe(PIT_PART.water);
});

test('grass comes back on a floor that rests, and on none where somebody still cuts', () => {
  const hasGrass = (quarters: number) =>
    Array.from({ length: 200 }, (_, k) => k).some((k) => {
      const point = { x: 10 + k / 40, y: 10, floor: 1, quarters, rock: 0, part: PIT_PART.floor, wall: 0.5 };
      const [cloud, grain] = [(k % 17) / 17, (k % 11) / 11];
      return floorNumber({ ...point, cloud, grain, isTrench: false, chance: () => 0.5 }) === PAINT.grass;
    });
  expect(hasGrass(0)).toBe(false);
  expect(hasGrass(12)).toBe(true);
});

test('plates of bare rock tell how large a field is: about one for three tiles, and none far from its border', () => {
  for (const map of FREE_MAPS) {
    const plates = platesOf(map);
    const fields = rockFieldsOf(map);
    const all = fields.flatMap(({ tiles }) => tiles);
    expect(plates.filter((plate) => plate > 0).length).toBe(all.filter((tile) => plates[tile]).length);
    for (const { tiles } of fields) {
      const own = tiles.filter((tile) => plates[tile]);
      expect(tiles.length / own.length).toBeGreaterThan(2.4);
      expect(tiles.length / own.length).toBeLessThan(4.5);
      const far = (a: number, b: number) =>
        Math.hypot((a % map.size) - (b % map.size), Math.floor(a / map.size) - Math.floor(b / map.size));
      for (const tile of tiles) expect(Math.min(...own.map((one) => far(tile, one)))).toBeLessThan(2);
    }
  }
});

test('each rock and the standing water have a row of colours, and no wall asks for a number outside of it', () => {
  expect(GROUND_COLOURS.length).toBe(PIT_ROWS + PIT_ROCKS + 1);
  expect(POND).toBe(PIT_ROCK + PIT_ROCKS);
  for (let rock = 0; rock < PIT_ROCKS; rock++)
    for (let k = 0; k < 500; k++) {
      const number = wallNumber({
        rock,
        along: k * 3,
        down: k % (FLOOR_DEEP * PIT.floors),
        above: k % FLOOR_DEEP,
        isLit: k % 2 === 0,
        slow: (k % 21) / 10 - 1,
        fine: (k % 7) / 3 - 1,
        quarters: k % (MOST_QUARTERS + 1),
        chance: (a, b) => Math.abs((a * 31 + b * 17) % 100) / 100,
      });
      expect(number === PAINT.grass || (number >= 0 && number < 16)).toBe(true);
    }
});

test('a new block changes the picture, and so do three months, but not a single day', () => {
  const t = wholePit(field());
  const first = pitLandOf(t)!;
  t.state.tick += 28;
  expect(pitLandOf(t)).toBe(first);
  t.state.tick += 3 * 840;
  expect(pitLandOf(t)).not.toBe(first);
  t.state.freePlay!.pit = undefined;
  expect(pitLandOf(t)).toBeUndefined();
});
