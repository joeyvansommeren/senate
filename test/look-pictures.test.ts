// What was added after the visual review: marks on roofs, signs of work behind a wall, the look-out of the watch, the last
// bay of a scaffold, and stones where a street or a path ends.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { HOME_SHAPES, ROOF_MARKS } from '../src/data/cast';
import { VALLEY } from '../src/data/maps';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { isPathEnd } from '../src/view/floors';
import { type HallLook, lastWing } from '../src/view/halls';
import { WORK_BEHIND } from '../src/view/pictures';
import { partsAbove, roofMark } from '../src/view/stack';

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const lostOf = (all: string[]) => all.filter((name) => !names.has(name));

test('each mark is drawn for each roof, and a roof with a court or a terrace has none', () => {
  const all: string[] = [];
  for (const quality of [1, 2, 3])
    for (let shape = 0; shape < HOME_SHAPES; shape++)
      for (const mark of ROOF_MARKS)
        for (const side of SIDES) {
          const part = roofMark(`home${quality}_2_${shape}_${side}`, mark);
          if (part) all.push(part.name);
        }
  expect(all.length).toBeGreaterThan(80);
  expect(lostOf(all)).toEqual([]);
  expect(roofMark('home2_3_1_0', 2)).toEqual({ name: 'home2_roof_1_4_0', up: 20 });
  expect(roofMark('home2s_1_1_0', 2)?.up).toBe(-20);
  expect(roofMark('home2_2_1_0', 0)).toBeUndefined();
  expect(roofMark('homesite_2_1_0', 1)).toBeUndefined();
  expect(roofMark('home4_2_1_0', 1)).toBeUndefined();
});

test('the signs behind a workshop, the look-out, the dry field and the stones are drawn from all sides', () => {
  const all = SIDES.flatMap((side) => [
    ...Object.entries(WORK_BEHIND).flatMap(([kind, { pictures }]) =>
      Array.from({ length: pictures }, (_, i) => `${kind}_sign_${i + 1}_0_${side}`),
    ),
    ...['watch', 'watchfine'].flatMap((name) => partsAbove(`${name}_1_0_${side}`, 0).map((p) => p.name)),
    ...[1, 2, 3, 4, 5].map((stage) => `templebay_${stage}_0_${side}`),
    `farm_dry_1_0_${side}`,
    `fordbank_${side}`,
    `threshold_${side}`,
  ]);
  expect(lostOf(all)).toEqual([]);
});

const HALL: HallLook = {
  what: 'market',
  stage: 1,
  isRunning: true,
  hasBuilders: false,
  isOpen: true,
  crowd: 0,
  goods: [],
  isWet: true,
  isWarm: true,
};
test('when a stage of a hall is ready, one part of its scaffold stays for a moment', () => {
  for (const side of SIDES) {
    for (const stage of [1, 2, 3]) {
      const wing = lastWing({ ...HALL, stage }, { ...HALL, stage: stage + 1, isRunning: false }, side);
      expect(names.has(wing?.name ?? ''), `${stage} ${side}`).toBe(true);
    }
    const site: HallLook = { ...HALL, what: 'site', stage: 2 };
    const before = lastWing(site, { ...HALL, what: 'baths' }, side);
    expect(before?.name).toStartWith('hallraw_2');
    expect(before?.depth).toBeGreaterThan(0);
    expect(lastWing({ ...site, stage: 0 }, HALL, side)?.name).toStartWith('hallraw_1');
    // Work that begins, or that stops for a while, leaves nothing.
    expect(lastWing({ ...HALL, isRunning: false }, HALL, side)).toBeUndefined();
    expect(lastWing(HALL, { ...HALL, isRunning: false }, side)).toBeUndefined();
  }
});

test('a stone lies where a path of one tile ends at a square, and not along a street beside it', () => {
  const t = new Town(VALLEY as MapDef, 'freePlay');
  const at = (x: number, y: number) => y * t.map.size + x;
  t.state.money = 1e6;
  const pave = (tiles: number[]) => t.pave(tiles);
  // A square of three by three, a street that ends at its side, and one that runs along it.
  const square = [30, 31, 32].flatMap((x) => [24, 25, 26].map((y) => at(x, y)));
  t.state.freePlay!.pieces = square.map((tile, i) => ({ id: 9000 + i, kind: 'paving', tile }));
  pave([at(33, 25), at(34, 25), at(35, 25)]);
  pave([29, 30, 31, 32, 33].map((x) => at(x, 27)));
  t.rebuild(true);
  expect(isPathEnd(t, at(33, 25), [-1, 0])).toBe(true);
  // The stone belongs to the path, and not to the square.
  expect(isPathEnd(t, at(32, 25), [1, 0])).toBe(false);
  expect(isPathEnd(t, at(31, 27), [0, -1])).toBe(false);
  expect(isPathEnd(t, at(31, 25), [1, 0])).toBe(false);
  expect(isPathEnd(t, at(30, 25), [-1, 0])).toBe(false);
});
