// The picture of the farms: the crop of each tile through the year, the soil and its rim, the yard, the men and the wheel.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { CROPS, FIELD_CROPS } from '../src/data/fields';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { Town } from '../src/sim/town';
import type { Bld, Field, FieldCrop } from '../src/sim/types';
import { depthOf } from '../src/view/camera';
import { ovenSmoke, yardScene } from '../src/view/farmyard';
import { pictureOfField, plantOf, ploughTurn, ploughWay, soilTiles, waistAt } from '../src/view/fieldPlants';
import { placeOfWheel, spriteName } from '../src/view/pictures';
import { teamAt } from '../src/view/ploughing';
import type { View } from '../src/view/view';
import { playWith } from './switches';

playWith({ water: true, fields: true });

const { size } = VALLEY;
const at = (x: number, y: number) => y * size + x;
const names = new Set(Object.keys(table));
const view = () => ({ turn: 0, fronts: new Map(), hints: {}, chosen: {} }) as unknown as View;
/** The tick at the middle of a month of the year. The first month of a town is March. */
const middleOf = (month: number, part = 0.5) => (((month + 9) % 12) + 12 + part) * 840;

function town(month: number, fields: Record<number, Partial<Field>>, part?: number) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.tick = middleOf(month, part);
  t.state.freePlay!.fields = Object.fromEntries(
    Object.entries(fields).map(([tile, field]) => [
      tile,
      { crop: 'wheat', farm: 0, grown: 0, made: 0, ...field } as Field,
    ]),
  );
  return t;
}
const look = (month: number, field: Partial<Field>) => {
  const tile = at(24, 46);
  return pictureOfField(town(month, { [tile]: field }), tile)!.picture;
};
const [GREEN, RIPE, STUBBLE, WINTER] = [2, 6, 7, 8];

test('every picture that a field can ask for is drawn', () => {
  const lost: string[] = [];
  const need = (name: string) => names.has(name) || lost.push(name);
  for (const crop of FIELD_CROPS)
    for (let picture = GREEN; picture <= WINTER; picture++)
      for (const variant of [0, 1]) need(plantOf(crop, picture, variant));
  for (const side of [0, 1, 2, 3]) {
    for (const stage of [1, 2, 3]) need(`farmhouse_${stage}_0_${side}`);
    for (let picture = 1; picture <= 9; picture++) need(`treadpump_${picture}_0_${side}`);
    need(`shocks_1_0_${side}`);
  }
  expect(lost).toEqual([]);
});

test('wheat stands green in winter, ripens in summer, and is stubble until the oxen come', () => {
  for (const month of [11, 12, 1, 2])
    expect(look(month, { crop: 'wheat', cut: true, grown: 1000 })).toBe(GREEN);
  expect(look(3, { crop: 'wheat', grown: 0 })).toBe(GREEN);
  expect(look(6, { crop: 'wheat', grown: 1000 })).toBe(RIPE);
  expect(look(6, { crop: 'wheat', grown: 1000, cut: true })).toBe(STUBBLE);
  expect(look(9, { crop: 'wheat', grown: 1000, cut: true })).toBe(STUBBLE);
});

test('from seed to ripe no picture is lower than the one before', () => {
  for (const crop of FIELD_CROPS) {
    const month = CROPS[crop].grows.at(-1)!;
    const seen = Array.from({ length: 21 }, (_, i) => look(month, { crop, grown: i * 50 }));
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
    expect(seen.at(-1)).toBe(RIPE);
  }
});

test('in October the soil turns behind the oxen, tile by tile, each second row the other way', () => {
  const tiles = [at(24, 46), at(25, 46), at(26, 46), at(26, 47), at(25, 47), at(24, 47)];
  const cut = { crop: 'wheat' as FieldCrop, grown: 1000, cut: true as const };
  const fields = Object.fromEntries(tiles.map((tile) => [tile, cut]));
  expect(ploughWay(town(10, fields), [...tiles].reverse())).toEqual(tiles);
  expect(tiles.filter((tile) => ploughTurn(tile, tiles) < 0.5)).toEqual(tiles.slice(0, 3));
  // Millet stands as stubble over the winter.
  expect(ploughWay(town(10, { [tiles[0]]: { ...cut, crop: 'millet' } }), tiles)).toEqual([]);
  expect(teamAt(town(9, fields), 0)).toBeUndefined();
});

test('who walks through ripe wheat stands in it as deep in every step, before and behind all plants near him', () => {
  const [x, y] = [24, 46];
  const ripe = { grown: 1000, made: 1000 };
  const t = town(7, { [at(x, y)]: ripe, [at(x + 1, y)]: ripe, [at(x, y + 1)]: { ...ripe, cut: true } });
  const v = view();
  const plants = depthOf(v, t, x + 0.5, y + 0.5);
  for (const step of [0.02, 0.3, 0.5, 0.8, 0.98]) {
    const waist = waistAt(v, t, x + step, y + 0.5, depthOf(v, t, x + step, y + 0.5))!;
    expect(waist.up).toBe(12);
    expect(waist.low).toBeLessThan(plants);
    expect(waist.high).toBeGreaterThan(depthOf(v, t, x + 1.5, y + 0.5));
  }
  // Stubble and grass hide nobody.
  expect(waistAt(v, t, x + 0.5, y + 1.5, 0)).toBeUndefined();
  expect(waistAt(v, t, x + 0.5, y - 0.5, 0)).toBeUndefined();
});

test('soil lies on each field and spills only over free ground beside it', () => {
  const t = town(5, {});
  const field = at(24, 46);
  const plots = new Map([
    [field, { isWet: false, isAlone: false }],
    [field + 1, { isWet: true, isAlone: false }],
  ]);
  const kinds = () => {
    const tiles = soilTiles({ turn: 0 }, t, plots);
    const count = (surface: string) => tiles.filter((tile) => tile.surface === surface).length;
    return { field: count('field'), wet: count('wetField'), rim: count('fieldRim') + count('wetRim') };
  };
  // Two tiles have ten neighbours, with the corners.
  expect(kinds()).toEqual({ field: 1, wet: 1, rim: 10 });
  t.state.roads[field - size] = 1;
  expect(kinds()).toEqual({ field: 1, wet: 1, rim: 9 });
  // A field that nobody works has darker soil.
  plots.set(field, { isWet: false, isAlone: true });
  const alone = soilTiles({ turn: 0 }, t, plots).find((tile) => tile.surface === 'field')!;
  expect(alone.light).toBeLessThan(0.8);
});

test('at a brink the soil knows on which sides the ground falls, and spills nowhere', () => {
  // The high bank of the river ends between these two tiles.
  const [high, low] = [at(23, 33), at(24, 33)].map((tile) => VALLEY.height[tile]);
  const [x, y] = high === low ? [24, 33] : [23, 33];
  expect(VALLEY.height[at(x + 1, y)]).not.toBe(VALLEY.height[at(x, y)]);
  const t = town(7, { [at(x, y)]: {} });
  const plots = new Map([[at(x, y), pictureOfField(t, at(x, y))!]]);
  const tiles = soilTiles(view(), t, plots);
  const own = tiles.find((tile) => tile.x === x && tile.y === y)!;
  expect(own.closed).toBeGreaterThan(0);
  expect(tiles.some((tile) => tile.x === x + 1)).toBe(false);
  // On level ground no side of a field is a brink.
  const flat = town(7, { [at(24, 46)]: {} });
  const level = soilTiles(view(), flat, new Map([[at(24, 46), pictureOfField(flat, at(24, 46))!]]));
  expect(level.find((tile) => tile.x === 24 && tile.y === 46)).toMatchObject({ closed: 0, corners: 0 });
});

test('a yard has one scene at a time and a rest between them, and nobody is in an empty one', () => {
  const [may, january] = [town(5, {}), town(1, {})];
  const all = new Set(Array.from({ length: 4000 }, (_, i) => yardScene(may, { id: 7 }, 'works', i * 200)));
  expect(all.has(undefined)).toBe(true);
  const scenes = new Set([...all].flatMap((name) => (name ? [name.split('_')[1]] : [])));
  expect([...scenes].sort()).toEqual(['feed', 'hone', 'rest']);
  for (const name of all)
    if (name) for (const side of [0, 1, 2, 3]) expect(names.has(`${name}_${side}`)).toBe(true);
  expect(yardScene(may, { id: 7 }, 'nobody', 1000)).toBeUndefined();
  expect(ovenSmoke(may, { id: 7 }, 'works', 1000)).toBeUndefined();
  expect(names.has(`${ovenSmoke(january, { id: 7 }, 'rests', 1000)}_0`)).toBe(true);
});

test('the wheel stands in the river before its ground, at the height of the water', () => {
  const t = town(5, {});
  const wheel = { id: 902, kind: 'pump', x: 17, y: 34, stock: {} } as unknown as Bld;
  // The river lies one level below this bank, on the side of +y.
  expect(VALLEY.terrain[at(17, 36)]).toBe(TERRAIN.water);
  expect(VALLEY.height[at(17, 34)] - VALLEY.height[at(17, 36)]).toBe(1);
  expect(placeOfWheel(view(), t, wheel)).toEqual({ x: 18, y: 36, level: VALLEY.height[at(17, 36)] });
  expect(spriteName(view(), t, wheel, 'works')).toStartWith('treadpump_2_0_');
  expect(spriteName(view(), t, wheel, 'nobody')).toStartWith('treadpump_1_0_');
});
