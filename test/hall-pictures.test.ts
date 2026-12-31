// The market hall and the large baths: every part and everybody in them is drawn, from all sides and in all states.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import type { Bld } from '../src/sim/types';
import { flamesOn } from '../src/view/fire';
import { hallNameOf } from '../src/view/hallState';
import { type HallLook, heightOfHall, partsOfHall } from '../src/view/halls';

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const LOOK: HallLook = {
  what: 'market',
  stage: 4,
  isRunning: false,
  hasBuilders: false,
  isOpen: true,
  crowd: 2,
  goods: ['grain', 'bread', 'beans', 'pork', 'fish', 'pottery', 'cloth'],
  isWet: true,
  isWarm: true,
};

/** All pictures of this look that art/ does not have, in the first two minutes. */
function missing(look: HallLook) {
  const lost = new Set<string>();
  for (const side of SIDES) {
    const { parts, movers } = partsOfHall(look, side, 7);
    for (const { name } of parts) if (!names.has(name)) lost.add(name);
    for (const mover of movers)
      for (let clock = 0; clock < 120000; clock += 170) {
        const now = mover(clock);
        if (now && !names.has(now.name)) lost.add(now.name);
      }
  }
  return [...lost];
}

test('each stage of the market hall has its pictures, at work and while the next one rises', () => {
  for (const stage of [1, 2, 3, 4])
    for (const isRunning of [false, true])
      for (const goods of [LOOK.goods, []])
        for (const upper of [undefined, 'beds', 'weights'] as const)
          expect(missing({ ...LOOK, stage, isRunning, hasBuilders: isRunning, goods, upper })).toEqual([]);
  for (const stage of [0, 1, 2]) expect(missing({ ...LOOK, what: 'site', stage })).toEqual([]);
});

test('the large baths have their pictures: full, with few people, cold, dry and shut', () => {
  const baths: HallLook = { ...LOOK, what: 'baths', stage: 0 };
  for (const crowd of [0, 1, 2] as const) expect(missing({ ...baths, crowd })).toEqual([]);
  expect(missing({ ...baths, crowd: 0, isWarm: false })).toEqual([]);
  expect(missing({ ...baths, crowd: 0, isWarm: false, isWet: false })).toEqual([]);
  expect(partsOfHall({ ...baths, isOpen: false }, 0).movers).toEqual([]);
});

test('somebody there means that it works: a hall without sellers has nobody in it, and no table has a seller without goods', () => {
  expect(partsOfHall({ ...LOOK, isOpen: false }, 0).movers).toEqual([]);
  expect(partsOfHall({ ...LOOK, goods: [] }, 0).movers).toEqual([]);
  // One table of bread: its seller, and the buyers.
  expect(partsOfHall({ ...LOOK, goods: ['bread'], crowd: 0 }, 0).movers).toHaveLength(1);
});

test('buyers walk between the tables and the fish house, and never through them', () => {
  const { movers } = partsOfHall(LOOK, 0, 3);
  let seen = 0;
  for (const mover of movers)
    for (let clock = 0; clock < 200000; clock += 90) {
      const now = mover(clock);
      if (!now || /^P(seller|sellerB|weigher|fishwife)_/.test(now.name)) continue;
      seen++;
      expect(Math.hypot(...now.at)).toBeGreaterThan(0.84);
      expect(Math.max(Math.abs(now.at[0]), Math.abs(now.at[1]))).toBeLessThan(1.51);
    }
  expect(seen).toBeGreaterThan(1000);
});

test('the shade of a hall and its height are known in each stage', () => {
  const hall = (done: number, more = {}) =>
    hallNameOf({ id: 1, kind: 'marketHall', work: { done }, ...more } as unknown as Bld)!;
  expect(hall(0)).toEqual(['hallsite', 1]);
  expect(hall(3)).toEqual(['hall', 3]);
  expect(hallNameOf({ id: 1, kind: 'store' } as Bld)).toBeUndefined();
  for (const [name, stage] of [hall(0), hall(1), hall(2), hall(3), hall(4)])
    for (const side of SIDES) {
      expect(names.has(`${name}_${stage}_0_${side}_s`)).toBe(true);
      expect(heightOfHall(`${name}_${stage}_0_${side}`)).toBeGreaterThan(50);
    }
  expect(heightOfHall('home3_2_0_1')).toBeUndefined();
});

test('the large baths have flames, a ruin with weeds, and ash', () => {
  for (const side of SIDES) {
    for (const n of [0, 1, 2]) expect(names.has(flamesOn(`largeBaths_1_0_${side}`)?.(n) ?? '')).toBe(true);
    for (const name of [`ruin5_1_0_${side}`, `ruin5_1_0_${side}_s`, `ruin5_weeds_1_0_${side}`])
      expect(names.has(name)).toBe(true);
  }
  expect(names.has('ash5_1_0_0')).toBe(true);
});
