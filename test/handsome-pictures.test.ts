// The pictures of the Handsome house: every part of every height is drawn, and the family goes out in its own clothes.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { HANDSOME_HOUSE, HOME_SHAPES, RESIDENTS } from '../src/data/cast';
import { flamesOn } from '../src/view/fire';
import { memberOf } from '../src/view/looks';
import { groundPart, highOf, liftOf, partsAbove } from '../src/view/stack';

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 0.5);

test('a Handsome house of each height, outline and side has all its parts, in all months', () => {
  const lost = new Set<string>();
  for (let floors = 1; floors <= HANDSOME_HOUSE.floors; floors++)
    for (let shape = 0; shape < HOME_SHAPES; shape++)
      for (const side of SIDES) {
        const name = `${HANDSOME_HOUSE.picture}_${floors}_${shape}_${side}`;
        const parts = MONTHS.flatMap((place) => partsAbove(name, place).map((part) => part.name));
        for (const one of [`${name}_s`, groundPart(name), ...parts]) if (!names.has(one)) lost.add(one);
      }
  expect([...lost]).toEqual([]);
});

test('each floor is one part, 20 pixels above the one below it, and other homes have no parts', () => {
  const ups = (name: string) =>
    partsAbove(name, 6)
      .filter(({ name, isCloth }) => !isCloth && !name.includes('_vine'))
      .map(({ up }) => up);
  expect(ups('home4_1_0_0')).toEqual([]);
  expect(ups('home4_2_0_0')).toEqual([0]);
  // The picture of the highest floor stands on the second one already.
  expect(ups('home4_4_2_3')).toEqual([0, 20, 40]);
  expect(partsAbove('home3_4_2_3', 6)).toEqual([]);
  expect(groundPart('home3_4_2_3')).toBe('home3_4_2_3');
  expect(groundPart('home4_1_2_3')).toBe('home4_1_2_3');
});

test('the lady and the nurse come only from a Handsome house, and are drawn walking and standing', () => {
  const ids = Array.from({ length: 60 }, (_, id) => id);
  expect(ids.every((id) => RESIDENTS.includes(memberOf({ q: 3 }, id)))).toBe(true);
  const family = ids.map((id) => memberOf({ q: HANDSOME_HOUSE.quality }, id));
  for (const who of HANDSOME_HOUSE.people) {
    expect(family).toContain(who);
    for (const side of SIDES) {
      for (let k = 0; k < 8; k++) expect(names.has(`P${who}_${k}_${side}`)).toBe(true);
      for (let k = 0; k < 4; k++) expect(names.has(`P${who}_stand_${k}_${side}`)).toBe(true);
    }
  }
});

test('a Handsome house burns on its highest floor, and its roof is as high as its parts', () => {
  for (let floors = 1; floors <= HANDSOME_HOUSE.floors; floors++)
    for (let shape = 0; shape < HOME_SHAPES; shape++)
      for (const side of SIDES) {
        const flames = flamesOn(`home4_${floors}_${shape}_${side}`);
        for (const n of [0, 1, 2]) expect(names.has(flames?.(n) ?? '')).toBe(true);
      }
  expect(flamesOn('home4_4_2_3')!(1)).toBe('home4_burns_2_7_3');
  expect([1, 2, 3, 4].map((floors) => liftOf(`home4_${floors}_2_3`))).toEqual([0, 0, 20, 40]);
  expect(liftOf('home3_4_2_3')).toBe(0);
  expect(highOf('home4_4_0_0') - highOf('home4_3_0_0')).toBe(20);
});
