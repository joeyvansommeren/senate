// Vines and olive trees: every age and season has its picture, the people stand beside their plant and never jump, and a town
// without a press needs none of it.
import { expect, test } from 'bun:test';
import sheets from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import { FIELDS } from '../src/data/fields';
import { VALLEY } from '../src/data/maps';
import { TILE_TICKS } from '../src/data/year';
import { layPress, plantsOf } from '../src/sim/groves';
import { Town } from '../src/sim/town';
import type { Bld, Walker } from '../src/sim/types';
import {
  basketOf,
  olivePicture,
  pickedTree,
  placeAtPlant,
  vinePicture,
  workAtPlant,
} from '../src/view/grovePlants';
import { POSES } from '../src/view/poses';
import { lidsOf, PRESS_NAMES, pressMoves, pressStage } from '../src/view/presses';
import { playWith } from './switches';

playWith({ fields: true, vines: true });

const rows = table as Record<string, number[]>;
const SIDES = [0, 1, 2, 3];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const has = (name: string) => expect(name in rows, name).toBe(true);
const withShade = (name: string) => [name, `${name}_s`].forEach(has);

test('each age, season and harvest of both plants is drawn from all sides', () => {
  const seen = new Set<string>();
  for (const age of [0, 1, 2, 3])
    for (const bears of age ? [true, false] : [false])
      for (const month of MONTHS)
        for (const form of [0, 1]) {
          seen.add(`winerow_${vinePicture(age, month, bears)}_${form}`);
          seen.add(`oiltree_${olivePicture(age, bears)}_${form}`);
        }
  expect(seen.size).toBe(2 * 7 + 2 * 7);
  for (const side of SIDES) {
    for (const name of seen) withShade(`${name}_${side}`);
    for (const form of [0, 1]) {
      has(`winehill_1_${form}_${side}`);
      has(`oilsoil_1_${form}_${side}`);
      for (const step of [1, 2, 3, 4, 5, 6, 7, 8]) withShade(`oilpick_${step}_${form}_${side}`);
    }
    for (const bears of [1, 2]) withShade(`oilbench_${bears}_0_${side}`);
  }
});

test('both presses, their people, lids, jars and lamps are drawn', () => {
  for (const side of SIDES) {
    for (const stage of [1, 2, 3]) withShade(`winepress_${stage}_0_${side}`);
    for (const stage of [1, 2]) withShade(`oilpress_${stage}_0_${side}`);
    for (const lids of [1, 2, 3, 4]) has(`winelids_${lids}_0_${side}`);
    has(`food_jars_1_0_${side}`);
    for (const shape of [0, 1, 2]) has(`home4_lamp_1_${shape}_${side}`);
    for (const kind of ['winePress', 'olivePress'] as const)
      for (let clock = 0; clock < 8000; clock += 95)
        has(`${pressMoves({ id: 3, kind } as Bld, clock)}_${side}`);
    for (const who of ['vintager', 'gleaner', 'oilreach'] as const) {
      expect(POSES[who]).toBeGreaterThan(100);
      for (let i = 0; i < 6; i++) has(`P${who}_${i}_${side}`);
    }
    for (const good of ['wine', 'oil']) {
      for (const who of ['cart', 'cartless', 'carrier'])
        for (let i = 0; i < 8; i++) has(`P${who}_${good}_${i}_${side}`);
      for (let i = 0; i < 3; i++) has(`Ppiece_${good}_${i}_${side}`);
      for (const size of [1, 2, 3])
        for (let place = 0; place < 6; place++) has(`store_${good}_${size}_${place}_${side}`);
    }
    for (const who of ['grapebearer', 'olivebearer']) for (let i = 0; i < 8; i++) has(`P${who}_${i}_${side}`);
  }
  for (const good of ['wine', 'oil']) for (const size of [1, 2, 3]) has(`pile_${good}_${size}`);
});

test('all of it lies in a theme of its own', () => {
  const themeOf = (name: string) => sheets[rows[name][0]];
  for (const name of Object.values(PRESS_NAMES)) expect(themeOf(`${name}_1_0_0`)).toBe('groves');
  for (const name of [
    'winerow_3_0_0',
    'oiltree_6_1_2',
    'food_jars_1_0_0',
    'Pcart_oil_0_0',
    'store_wine_3_0_1',
  ])
    expect(themeOf(name)).toBe('groves');
});

const PLACE = 40 * VALLEY.size + 40;
/** A free town in this month, counted from March, with one plant that is so old. */
function hill(plant: 'vine' | 'olive', month: number, years: number): Town {
  const t = new Town(VALLEY, 'freePlay');
  t.state.tick = month * 840 + 300;
  t.state.freePlay!.groves = { [PLACE]: { plant, press: 5, since: t.month() - 12 * years } };
  t.revision++;
  return t;
}
const OCTOBER = 31;
const DECEMBER = 33;
const farmer = (more: Partial<Walker>): Walker => ({
  id: 8,
  job: 'farmer',
  path: [PLACE - 1, PLACE],
  i: 1,
  t: 0,
  bld: 5,
  place: PLACE,
  left: 1,
  wait: 60,
  ...more,
});

test('a picker walks to the side of his vine, works there with his face to it, and comes back without a jump', () => {
  const t = hill('vine', OCTOBER, 5);
  for (const id of [8, 9]) {
    let before: number[] | undefined;
    let works = 0;
    for (let wait = FIELDS.stays; wait > 0; wait--) {
      const { off, looks, way } = placeAtPlant(t, farmer({ id, wait }), 40.5, 40.74, FIELDS.stays)!;
      if (before) expect(Math.hypot(off[0] - before[0], off[1] - before[1])).toBeLessThan(1.5 / TILE_TICKS);
      if (!way) {
        works++;
        // He looks at the row: the way to it is the other way than the way from it.
        expect(Math.sign(looks[0])).toBe(-Math.sign(off[0]));
        expect(Math.abs(off[0])).toBeGreaterThan(0.3);
      }
      before = off;
    }
    expect(Math.hypot(...(before as [number, number]))).toBeLessThan(0.1);
    expect(works / FIELDS.stays).toBeGreaterThan(0.6);
  }
});

test('people do what the month asks', () => {
  expect(workAtPlant(hill('vine', OCTOBER, 5), farmer({ id: 9 }))).toBe('vintager');
  expect(workAtPlant(hill('vine', 24, 5), farmer({}))).toBe('prune');
  expect(workAtPlant(hill('vine', 26, 5), farmer({}))).toBe('fieldhoe');
  expect(workAtPlant(hill('olive', DECEMBER, 3), farmer({}))).toBe('oilreach');
  // At a full tree he stands on the ladder in the picture of the tree, and not beside it.
  expect(pickedTree(hill('olive', DECEMBER, 6), farmer({}))).toBe(PLACE);
  expect(pickedTree(hill('olive', DECEMBER, 3), farmer({}))).toBeUndefined();
  expect(pickedTree(hill('olive', 27, 6), farmer({}))).toBeUndefined();
  expect(basketOf(hill('vine', OCTOBER, 5), farmer({ wait: 0 }))).toBe('grapebearer');
  expect(basketOf(hill('vine', OCTOBER, 5), farmer({ wait: 0, left: undefined }))).toBeUndefined();
  expect(basketOf(hill('olive', 27, 5), farmer({ wait: 0 }))).toBeUndefined();
});

test('the jars are closed in the cold months, and the vat is full only while somebody treads', () => {
  const press = (jars: number) =>
    ({ id: 5, kind: 'winePress', stock: {}, press: { jars, tended: 0, work: 0, bits: 0 } }) as unknown as Bld;
  const [december, june] = [DECEMBER, 27].map((month) => hill('vine', month, 5));
  expect(pressStage(december, press(60))).toBe(3);
  expect(lidsOf(december, press(60))).toMatch(/^winelids_[1-4]_0$/);
  expect(lidsOf(december, press(0))).toBeUndefined();
  expect(pressStage(june, press(0))).toBe(1);
  // The vat fills when the first grapes are in the house, and not before.
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 5000;
  t.pave(Array.from({ length: 24 }, (_, i) => 26 * VALLEY.size + 35 + i));
  const house = layPress(t, 'winePress', 50, 27)!;
  const tiles = plantsOf(t, house.id);
  expect(tiles.length).toBeGreaterThan(10);
  t.state.tick = OCTOBER * 840 + 300;
  for (const tile of tiles) t.state.freePlay!.groves![tile].since = t.month() - 60;
  Object.assign(house, { site: 0, staffed: true });
  expect(pressStage(t, house)).toBe(1);
  t.state.freePlay!.groves![tiles[0]].picked = t.month() - 1;
  expect(pressStage(t, house)).toBe(2);
});
