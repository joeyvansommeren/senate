// The pictures of stone: every part of the quarry, of the stone bridge while it rises, and of blocks on carts and in stores
// is drawn, for all four rocks and from all sides.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { bays, buildingTicks, STONE_SPANS } from '../src/data/crossings';
import { VALLEY } from '../src/data/maps';
import { BANKS } from '../src/data/stone';
import { Town } from '../src/sim/town';
import { type Part, partsOf } from '../src/view/crossings';
import { spanOf } from '../src/view/decks';
import { partsOfHall } from '../src/view/halls';
import { craneAt, depthOfCut, greenOf, newQuarry, type QuarryLook } from '../src/view/quarry';
import { rocksOf } from '../src/view/rockKinds';
import { posesOf } from '../src/view/turnAbout';
import { river } from './crossing-town';
import { playWith } from './switches';

playWith({ stone: true });

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const lostOf = (all: Iterable<string>) => [...new Set(all)].filter((name) => !names.has(name));

test('a quarry has all its pictures: each rock, depth and side, at rest, at work and empty', () => {
  const all: string[] = [];
  for (const rock of [0, 1, 2, 3])
    for (const depth of [1, 2, 3, 4])
      for (const more of [
        {},
        { isWorking: true, blocks: 2 },
        { isWorking: true, helpers: 1, blocks: 0 },
        { isEmpty: true, blocks: 0 },
        { isEmpty: true, blocks: 0, green: [2, 1] },
      ] as Partial<QuarryLook>[])
        for (const side of SIDES) {
          const { parts, movers } = partsOfHall({ ...newQuarry(depth, rock), ...more }, side, 5);
          all.push(...parts.map(({ name }) => name));
          for (const mover of movers)
            for (let clock = 0; clock < 20000; clock += 90) {
              const now = mover(clock);
              if (now) all.push(now.name);
            }
        }
  expect(all.length).toBeGreaterThan(1000);
  expect(lostOf(all)).toEqual([]);
});

test('more people work in winter, and somebody shows from behind while the rock is high', () => {
  const men = (look: Partial<QuarryLook>, side: number) =>
    partsOfHall({ ...newQuarry(1, 0), isWorking: true, ...look }, side, 5)
      .movers.map((mover) => mover(0))
      .filter((now) => now?.name.startsWith('P'));
  expect(men({ helpers: 1 }, 0).length).toBeGreaterThan(men({ helpers: 0 }, 0).length + 1);
  for (const depth of [1, 2])
    for (const side of [1, 2]) {
      const rock = partsOfHall(newQuarry(depth, 0), side).parts.find(({ name }) =>
        /^quarryrock\d_\d_0_\d$/.test(name),
      )!;
      // He stands on the rock, so he comes after it.
      expect(men({ depth }, side).some((man) => man!.depth > rock.depth)).toBe(true);
    }
  expect(men({ isWorking: false }, 0)).toEqual([]);
});

test('the crane turns there with a block and back without one, and never jumps', () => {
  let last = craneAt(0);
  const seen = new Set<string>();
  for (let clock = 0; clock < 40000; clock += 100) {
    const now = craneAt(clock);
    expect(Math.abs(now.frame - last.frame), `${clock}`).toBeLessThan(2);
    seen.add(`${now.frame} ${now.hasBlock}`);
    last = now;
  }
  expect(seen.size).toBe(16);
});

test('a bank gets deeper in four steps, and its last step begins before it is empty', () => {
  for (const { loads } of Object.values(BANKS)) {
    const depths = Array.from({ length: loads + 1 }, (_, cut) => depthOfCut(loads, loads - cut));
    expect(depths[0]).toBe(1);
    expect([...new Set(depths)]).toEqual([1, 2, 3, 4]);
    expect(depths.at(-2)).toBe(4);
  }
  expect(rocksOf(VALLEY)).toEqual(['tufa']);
});

test('a stone bridge of each width has all its pictures, in each month of its work', () => {
  const lost = new Set<string>();
  for (const isVertical of [false, true])
    for (let width = 1; width <= 14; width++) {
      const { t, from, to } = river(width, isVertical);
      const { piers, arches } = STONE_SPANS[width];
      const all = buildingTicks('stone', width);
      let before = 0;
      for (let step = 0; step <= (piers + arches) * 4; step++) {
        const ticksLeft = Math.round(all * (1 - step / ((piers + arches) * 4)));
        const plan = { kind: 'stone' as const, from, to, ticksLeft };
        for (const turn of SIDES) {
          const parts: Part[] = partsOf({ turn }, t, plan, spanOf(t, plan as never));
          for (const { name } of parts) if (!names.has(name)) lost.add(name);
          if (turn) continue;
          // What stands never goes away again.
          const decks = parts.filter(({ name }) => name.startsWith('stonedeck')).length;
          expect(decks).toBeGreaterThanOrEqual(before);
          before = decks;
        }
      }
      expect(before).toBeGreaterThanOrEqual(width);
      expect(bays(width).length).toBe(arches);
    }
  expect([...lost]).toEqual([]);
});

test('blocks on a cart, in a store and in a heap are drawn for each rock', () => {
  const all = [0, 1, 2, 3].flatMap((rock) => [
    ...SIDES.map((side) => `Poxload_stone${rock}_0_${side}`),
    ...[1, 2, 3].flatMap((size) => [
      `pile_stone${rock}_${size}`,
      // From the front one picture serves all three places.
      ...[0, 3].map((side) => `store_stone${rock}_${size}_1_${side}`),
      ...[1, 2].flatMap((side) => [0, 1, 2].map((place) => `store_stone${rock}_${size}_${place}_${side}`)),
    ]),
    ...[1, 2, 3].flatMap((face) => [0, 1].map((kind) => `stonebank${rock}_${face}_${kind}_0`)),
  ]);
  const shared = ['Poxcart_7_3', 'Poxload_grain_0_2', 'banksod_3_1_0', 'deckworn_2_0_3', 'deckworn_1_0_0'];
  expect(lostOf([...all, ...shared])).toEqual([]);
});

test('an ox cart turns round as one picture, with its block and without it', () => {
  for (const parts of [1, 2])
    for (let from = 0; from < 4; from++)
      for (let age = 0; age <= 1; age += 0.05) {
        const poses = posesOf({ from, age }, 0, parts);
        expect(poses.length).toBe(1);
        const [{ heading, frame }] = poses;
        expect(lostOf([`Poxcart_${frame}_${heading}`, `Poxload_stone0_0_${heading}`])).toEqual([]);
      }
  expect(posesOf({ from: 0, age: 0.5 }, 0, 3).length).toBe(3);
});

test('masons below a timber bridge have all their pictures, and the old deck stays until the last day', () => {
  const lost = new Set<string>();
  for (const kind of ['timberLow', 'timberHigh'] as const)
    for (let width = kind === 'timberLow' ? 1 : 3; width <= (kind === 'timberLow' ? 2 : 8); width++) {
      const { t, from, to } = river(width);
      const all = buildingTicks('stone', width);
      let before = 0;
      for (let step = 0; step < 24; step++) {
        const masons = Math.max(1, Math.round(all * (1 - step / 23)));
        const plan = { kind, from, to, masons };
        for (const turn of SIDES) {
          const parts = partsOf({ turn }, t, plan, spanOf(t, plan as never)).map(({ name }) => name);
          for (const name of parts) if (!names.has(name)) lost.add(name);
          expect(parts.filter((name) => /^deck(low|high)_\d_0/.test(name)).length).toBe(width);
          expect(parts.some((name) => /^stone(deck|wall|ramp)/.test(name))).toBe(false);
          if (turn) continue;
          const stones = parts.filter((name) => /^stone(low|high)_/.test(name)).length;
          expect(stones).toBeGreaterThanOrEqual(before);
          before = stones;
        }
      }
      expect(before).toBe(2 * width);
    }
  expect([...lost]).toEqual([]);
});

test('an empty pit is bare at first, and green comes over the years', () => {
  const greens = (green: QuarryLook['green']) =>
    partsOfHall({ ...newQuarry(4, 0), isEmpty: true, green }, 0)
      .parts.filter(({ name }) => name.startsWith('quarrygreen'))
      .map(({ name, alpha }) => [name, alpha]);
  expect(greens([1, 0])).toEqual([]);
  expect(greens([1, 0.5])).toEqual([['quarrygreen_1_0_0', 0.5]]);
  expect(greens([2, 1])).toEqual([['quarrygreen_2_0_0', 1]]);

  const t = new Town(VALLEY, 'freePlay');
  const tile = 7;
  const green = (months: number) => {
    t.state.tick = months * 840;
    t.state.freePlay!.bare = { [tile]: 0 };
    return greenOf(t, tile);
  };
  expect([0, 2, 3, 18, 36, 60, 72].map(green)).toEqual([
    [1, 0],
    [1, 0],
    [1, 1 / 12],
    [1, 0.5],
    [1, 1],
    [1, 1],
    [2, 1],
  ]);
  // A town that does not know the month has its grass at once.
  expect(greenOf(t, 8)).toEqual([1, 1]);
  expect(greenOf(t, undefined)).toEqual([1, 1]);
});
