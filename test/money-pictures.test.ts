// The pictures of the clerks and of silver: all are there, each in a theme of its own, and nothing stands in for them.
import { expect, test } from 'bun:test';
import sheets from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import { canBurn } from '../src/data/fire';
import { VALLEY } from '../src/data/maps';
import { BARGE } from '../src/data/trade';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { silverOnQuay, spriteName, WORK_INSIDE } from '../src/view/pictures';
import { View } from '../src/view/view';

const rows = table as Record<string, number[]>;
const sides = [0, 1, 2, 3];
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
function areIn(theme: string, names: string[]) {
  for (const name of names) {
    expect(rows[name], name).toBeDefined();
    expect(sheets[rows[name][0]], name).toBe(theme);
  }
}

test("the clerks' house has its picture, its work, its flames and its pair in the street", () => {
  areIn(
    'clerks',
    sides.flatMap((side) => [
      `clerks_1_0_${side}`,
      `clerks_1_0_${side}_s`,
      ...upTo(6).map((i) => `clerks_work_${i + 1}_0_${side}`),
      ...upTo(8).map((i) => `Pclerk_${i}_${side}`),
      ...upTo(4).map((i) => `Pclerk_stand_${i}_${side}`),
    ]),
  );
  expect(WORK_INSIDE.clerks).toBeGreaterThan(0);
  expect(canBurn('clerks')).toBe(true);
  for (const side of sides)
    for (const i of upTo(3)) expect(rows[`clerks_burns_1_${i}_${side}`]).toBeDefined();
  const t = new Town(VALLEY, 'freePlay');
  const b = { id: 5, kind: 'clerks', x: 20, y: 20, site: 0, stock: {} } as unknown as Bld;
  expect(spriteName(new View(), t, b, 'works')).toStartWith('clerks_1_0_');
});

test('silver has its cart, its man and its heaps, and lies on a quay without other goods', () => {
  areIn('silver', [
    ...upTo(3).map((i) => `pile_silver_${i + 1}`),
    ...sides.flatMap((side) =>
      ['cart', 'cartless', 'carrier'].flatMap((who) => upTo(8).map((i) => `P${who}_silver_${i}_${side}`)),
    ),
  ]);
  const quay = (stock: Bld['stock']) =>
    ({ id: 5, kind: 'quay', x: 20, y: 20, site: 0, stock }) as unknown as Bld;
  const [t, v] = [new Town(VALLEY, 'freePlay'), new View()];
  expect([0, 5, 20, 40, 80].map((silver) => silverOnQuay(quay({ silver })))).toEqual([0, 1, 1, 2, 3]);
  expect(spriteName(v, t, quay({ silver: 80 }), 'works')).toStartWith('quay_1_');
  expect(spriteName(v, t, quay({ silver: 80, wood: BARGE }), 'works')).not.toStartWith('quay_1_');
});
