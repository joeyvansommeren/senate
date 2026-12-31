// The clearing and the stone yard: every picture is drawn, nobody jumps, and a town of before keeps its stumps.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { TREES } from '../src/data/land';
import { MOTION } from '../src/data/look';
import { TERRAIN } from '../src/data/terrain';
import { TILE_TICKS } from '../src/data/year';
import { UNLOADING } from '../src/sim/pit';
import type { Town } from '../src/sim/town';
import type { Walker } from '../src/sim/types';
import { grainsOf } from '../src/view/effects';
import { heightOfHall, partsOfHall } from '../src/view/halls';
import { armOf, cartAtYard, hangingBlock, isLifted } from '../src/view/lift';
import { menOfGang } from '../src/view/pitThings';
import { treeStage } from '../src/view/scenery';
import { fallenTree, fallsTo, lyingTrees, manAtTree, waitingOx } from '../src/view/timber';
import { craneNow, newYard, type YardLook } from '../src/view/yard';
import { at, rockyVillage, withYard } from './pit-town';
import { playWith } from './switches';

playWith({ pit: true, stone: true });

const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];

/** A woodman who stands west of his tree, "since" ticks after he came. */
function woodman(t: Town, since: number): Walker {
  const tree = at(20, 6);
  t.map.terrain[tree] = TERRAIN.wood;
  const isLying = since >= TREES.chopping;
  return {
    id: 7,
    job: 'woodman',
    path: [at(17, 6), at(18, 6), at(19, 6)],
    i: 2,
    t: 0,
    bld: 1,
    place: tree,
    left: isLying ? 3 : 2,
    wait: (isLying ? TREES.chopping + TREES.trimming : TREES.chopping) - since,
  };
}
const ALL = TREES.chopping + TREES.trimming;

test('each moment of a falling tree has its picture, for a pine and for an oak in every season', () => {
  const t = rockyVillage();
  const frames = new Set<number>();
  for (let since = 0; since < ALL; since++) {
    const tree = fallenTree(t, woodman(t, since));
    if (tree) frames.add(tree.frame);
  }
  expect([...frames]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  for (const side of SIDES)
    for (const shade of ['', '_s']) {
      for (const frame of [2, 3, 4, 5, 6, 7, 8])
        expect(names.has(`falling_${frame}_0_${side}${shade}`)).toBe(true);
      for (const frame of [2, 3, 4, 6, 7, 8])
        for (const leaves of [0, 1, 2])
          expect(names.has(`fallingoak_${frame}_${leaves}_${side}${shade}`)).toBe(true);
    }
  for (const variant of [0, 1])
    for (const name of [`woodcut_1_${variant}_0`, ...[1, 2, 3].map((f) => `oldcut_${f}_${variant}_0`)])
      for (const shade of ['', '_s']) expect(names.has(name + shade)).toBe(true);
});

/** Where the tree falls when he comes from this tile: the side of the map, and whether his ox must step aside. */
function falls(t: Town, from: number, wood: number[] = []) {
  for (const tile of wood) t.map.terrain[tile] = TERRAIN.wood;
  const { side, isToOx } = fallsTo(t, { ...woodman(t, 100), path: [from, from] });
  for (const tile of wood) t.map.terrain[tile] = TERRAIN.grass;
  return { side, isToOx };
}
test('a tree falls to the open side, and not into the wood', () => {
  const t = rockyVillage();
  // On open land it goes away from the man.
  expect(falls(t, at(19, 6)).isToOx).toBe(false);
  const wood = [at(21, 6), at(22, 6), at(20, 5), at(20, 4), at(20, 7), at(20, 8)];
  expect(falls(t, at(19, 6), wood)).toEqual({ side: 2, isToOx: true });
  expect(falls(t, at(19, 6), [at(21, 6), at(20, 5)])).toEqual({ side: 1, isToOx: false });
  expect(falls(t, at(20, 7), wood.slice(0, 4))).toEqual({ side: 2, isToOx: false });
});

test('he keeps to the side that he has chosen, whatever grows or falls beside it', () => {
  const t = rockyVillage();
  const w = woodman(t, 10);
  const { side } = fallsTo(t, w);
  const [dx, dy] = fallsTo(t, w).way;
  t.map.terrain[at(20 + dx, 6 + dy)] = TERRAIN.wood;
  expect(fallsTo(t, w).side).toBe(side);
});

test('the stump is there before the tree lands', () => {
  const t = rockyVillage();
  const w = woodman(t, 100);
  t.state.walkers = [woodman(t, 10)];
  t.state.tick++;
  expect([...lyingTrees(t)]).toEqual([]);
  expect(treeStage(t, w.place!)).toBe('old');
  t.state.walkers = [w];
  t.state.tick++;
  expect([...lyingTrees(t)]).toEqual([w.place!]);
  expect(treeStage(t, w.place!)).toBe('felled');
});

/** One tree from the first blow until the ox leaves, seen each tick by the same walker. */
function fellOne(t: Town) {
  const w = woodman(t, 0);
  const { way } = fallsTo(t, w);
  const [x, y] = [19.5, 6.74];
  return Array.from({ length: ALL }, (_, since) => {
    Object.assign(w, { left: woodman(t, since).left, wait: woodman(t, since).wait });
    const man = manAtTree(t, w, x, y)!;
    const [a, b] = [x + man.off[0] - 20.5, y + man.off[1] - 6.5];
    const [along, aside] = [a * way[0] + b * way[1], Math.abs(a * way[1] - b * way[0])];
    return { since, man, ox: waitingOx(t, w)!, along, aside };
  });
}
/** Wood on all sides but the one from which he comes. */
const WOOD_ROUND = [at(21, 6), at(22, 6), at(20, 5), at(20, 4), at(20, 7), at(20, 8)];
for (const [what, wood] of [
  ['away from him', []],
  ['to where he came from', WOOD_ROUND],
] as const)
  test(`when a tree falls ${what}, he and his ox walk round it and never jump`, () => {
    const t = rockyVillage();
    for (const tile of wood) t.map.terrain[tile] = TERRAIN.wood;
    const days = fellOne(t);
    const pace = 1.5 / TILE_TICKS;
    expect(Math.hypot(...days[0].man.off)).toBeLessThan(0.1);
    expect(Math.hypot(...days[ALL - 1].man.off)).toBeLessThan(0.1);
    for (const [i, now] of days.entries()) {
      const before = days[Math.max(0, i - 1)];
      const far = Math.hypot(now.man.off[0] - before.man.off[0], now.man.off[1] - before.man.off[1]);
      expect(far).toBeLessThan(pace);
      expect(Math.hypot(now.ox.at[0] - before.ox.at[0], now.ox.at[1] - before.ox.at[1])).toBeLessThan(pace);
      // Nobody stands where the trunk lies, or walks through it.
      if (now.since > TREES.chopping)
        expect(now.along > 0.1 && now.along < 1.3 && now.aside < 0.2).toBe(false);
      if (now.man.isChopping) expect(now.man.way).toBe(0);
    }
    expect(days.filter(({ man }) => man.isChopping).length / ALL).toBeGreaterThan(0.5);
    // The ox is out of the way when it comes down.
    const down = days[TREES.chopping].ox.at;
    const { way } = fallsTo(t, woodman(t, 0));
    const [a, b] = [down[0] - 20.5, down[1] - 6.5];
    if (a * way[0] + b * way[1] > 0) expect(Math.abs(a * way[1] - b * way[0])).toBeGreaterThan(0.9);
  });

test('the ox and its trunk have all their pictures', () => {
  for (const side of SIDES) {
    for (const step of [0, 1, 2, 3])
      for (const who of ['oxrest', 'oxled', 'oxcart_drag', 'pitpick', 'pry'])
        expect(names.has(`P${who}_${step}_${side}`)).toBe(true);
    for (const rock of [0, 1, 2, 3]) {
      expect(names.has(`Poxload_great${rock}_0_${side}`)).toBe(true);
      expect(names.has(`loose_1_${rock}_${side % 2}`)).toBe(true);
    }
    expect(names.has(`pitladder_1_0_${side}`)).toBe(true);
    expect(names.has(`pitwedges_1_0_${side % 2}`)).toBe(true);
    for (const rope of [1, 2, 3, 4, 5])
      for (const rock of [0, 1, 2, 3]) expect(names.has(`hewlift_${rope}_${rock}_${side}`)).toBe(true);
  }
});

test('a town of before keeps its stump and its man with a log', () => {
  const t = rockyVillage();
  delete t.state.freePlay!.pit;
  t.state.walkers = [woodman(t, 100)];
  t.state.tick++;
  expect([...lyingTrees(t)]).toEqual([]);
  expect(manAtTree(t, woodman(t, 60), 0, 0)).toBeUndefined();
  expect(waitingOx(t, woodman(t, 60))).toBeUndefined();
  expect(fallenTree(t, woodman(t, 100))).toBeUndefined();
});

test('the yard has all its pictures: each rock, each of eight steps, at work, waiting and empty', () => {
  const lost = new Set<string>();
  const look = (more: Partial<YardLook>): YardLook => ({ ...newYard(0), ...more });
  const looks = [0, 1, 2, 3].flatMap((rock) => [
    look({ rock, block: 0 }),
    look({ rock, block: 0, rests: true }),
    ...[8, 7, 6, 5, 4, 3, 2, 1].flatMap((block) => [
      look({ rock, block, rests: true }),
      look({ rock, block }),
      look({ rock, block, isDressing: true, isWorking: true, helpers: 1, loads: (block % 2) + 1 }),
    ]),
  ]);
  for (const one of looks)
    for (const side of SIDES) {
      const { parts, movers } = partsOfHall(one, side, 5);
      for (const { name } of parts) if (!names.has(name)) lost.add(name);
      for (const mover of movers)
        for (let clock = 0; clock < 40000; clock += 130) {
          const now = mover(clock);
          if (now && !names.has(now.name)) lost.add(now.name);
        }
    }
  expect([...lost]).toEqual([]);
  expect(names.has('hewyard_1_0_0_s')).toBe(true);
  expect(names.has('loose_1_0_0')).toBe(true);
  expect(heightOfHall('hewyard_1_2_0')).toBeGreaterThan(60);
});

test('men stand at the block only while they cut it, and the block gets smaller from one end', () => {
  const men = (look: YardLook) =>
    partsOfHall(look, 0, 5).movers.filter((mover) => mover(0)?.name.startsWith('Phewer')).length;
  const working: YardLook = { ...newYard(0), isWorking: true, isDressing: true };
  expect(men(working)).toBe(2);
  expect(men({ ...working, isDressing: false })).toBe(0);
  const blockOf = (block: number) =>
    partsOfHall({ ...working, block }, 0, 5).parts.find(({ name }) => name.startsWith('hewblock'))?.name;
  expect(blockOf(8)).toBe('hewblock_1_0_0');
  expect(blockOf(1)).toBe('hewblock_8_0_0');
  expect(blockOf(0)).toBeUndefined();
  // Seen from the front, one man stands behind the block and the other before it.
  const { parts, movers } = partsOfHall(working, 0, 5);
  const stone = parts.find(({ name }) => name.startsWith('hewblock'))!.depth;
  const [first, second] = ['A', 'B'].map((who) =>
    movers.map((mover) => mover(0)).find((now) => now?.name.startsWith(`Phewer${who}`)),
  );
  expect(first!.depth).toBeGreaterThan(stone);
  expect(second!.depth).toBeLessThan(stone);
  const { yard } = withYard();
  expect(yard.kind).toBe('quarry');
});

test('the crane takes the great block from the cart and lays it on the rollers, without a jump', () => {
  const { t, yard } = withYard();
  const stop = at(yard.x + 1, yard.y + 3);
  const all = UNLOADING;
  const w: Walker = {
    id: 9,
    job: 'ox',
    path: [stop - 1, stop],
    i: 1,
    t: 0,
    bld: yard.id,
    left: 3,
    wait: all,
  };
  t.state.walkers = [w];
  expect(armOf(w)).toBe(0);
  expect(isLifted(t, w)).toBe(false);
  let before = hangingBlock(w);
  let tied = 0;
  // Down to the last tick, when nothing is left to wait for and the block is not on the rollers yet.
  for (let wait = all; wait >= 0; wait--) {
    w.wait = wait;
    const now = hangingBlock(w);
    if (isLifted(t, w)) {
      tied++;
      if (tied > 1)
        // One step of the arm is the longest way.
        expect(Math.hypot(now.off[0] - before.off[0], now.off[1] - before.off[1])).toBeLessThan(0.4);
      expect(now.up).toBeGreaterThanOrEqual(0);
    }
    before = now;
  }
  expect(tied).toBeGreaterThan(all / 2);
  // It hangs over its place at the end.
  expect(Math.hypot(...before.off)).toBeLessThan(0.03);
  expect(before.up).toBeLessThan(2);
  // At another side of the yard the arm cannot reach the cart, and stays still.
  w.path = [at(yard.x - 1, yard.y), at(yard.x - 1, yard.y + 1)];
  expect(cartAtYard(t, w)).toBeUndefined();
  expect(isLifted(t, w)).toBe(false);
});

test('men in a pit stand on their own tiles, look at the rock, and never in each other', () => {
  const t = rockyVillage();
  const tile = at(20, 6);
  for (const places of [[at(19, 6)], [at(20, 7), at(19, 6)], [tile]])
    for (const men of [1, 3, 5]) {
      const placed = menOfGang(t, { tile, places, men, part: 0, does: 'pick' });
      expect(placed).toHaveLength(men);
      const spots = placed.map((one) => one.at.map((n) => n.toFixed(2)).join());
      if (men <= 3 * places.length || places[0] === tile) expect(new Set(spots).size).toBe(men);
      for (const { at: spot } of placed)
        expect(places).toContain(at(Math.floor(spot[0]), Math.floor(spot[1])));
    }
});

test('the crane follows the block: it carries each piece to the front, and waits nearer to the front after each cut', () => {
  const look: YardLook = { ...newYard(0), isWorking: true, isDressing: true };
  const seed = 901;
  let clock = 0;
  /** The next seconds of the crane while the block has this size. */
  const during = (block: number) =>
    Array.from({ length: 60 }, () => {
      clock += 100;
      return { ...craneNow({ ...look, block }, seed, clock) };
    });
  expect(during(8).every(({ step, does }) => step === 0 && !does)).toBe(true);
  for (const block of [7, 6, 5, 4, 3, 2, 1]) {
    const days = during(block);
    const carried = days.filter(({ does }) => does === 'carries').map(({ step }) => step);
    expect([carried[0], carried.at(-1)]).toEqual([3, 7]);
    for (const [i, { step }] of days.entries())
      if (i) expect(Math.abs(step - days[i - 1].step)).toBeLessThanOrEqual(1);
    expect(days.at(-1)).toMatchObject({ step: 8 - block, does: undefined });
  }
  // While nobody works it stands still.
  const before = craneNow({ ...look, block: 1 }, seed, clock).step;
  expect(craneNow({ ...look, block: 0, isWorking: false }, seed, clock + 5000).step).toBe(before);
});

test('the haze of a loose block is low and uneven, spreads, and thins out within a second', () => {
  const ages = [0, 0.2, 0.4, 0.6, 0.8, 0.99].map((age) => grainsOf(1234, age));
  const wide = ages.map((grains) => Math.max(...grains.map(({ x }) => Math.abs(x)), 0));
  for (const [i, grains] of ages.entries()) {
    if (i) expect(grains.length).toBeLessThanOrEqual(ages[i - 1].length);
    for (const { y } of grains) expect(Math.abs(y)).toBeLessThan(40);
  }
  expect(ages[0].length).toBeGreaterThan(40);
  expect(ages[5].length).toBeLessThan(5);
  expect(wide[2]).toBeGreaterThan(wide[0]);
  expect(MOTION.dust).toBeLessThanOrEqual(1000);
  expect(grainsOf(1235, 0)).not.toEqual(ages[0]);
});

test('the men of a yard that rests sit down, with their ox beside them and the crane still', () => {
  const resting: YardLook = { ...newYard(0), rests: true };
  const now = (look: YardLook, side = 0, clock = 0) =>
    partsOfHall(look, side, 905).movers.flatMap((mover) => mover(clock) ?? []);
  const sitting = (look: YardLook) => now(look).filter(({ name }) => /^P(seated0|lawn0)_/.test(name));
  for (const block of [8, 5, 1, 0]) expect(sitting({ ...resting, block })).toHaveLength(3);
  // Nobody sits in the air when the block has become short.
  const onBlock = (block: number) => sitting({ ...resting, block }).filter(({ up }) => up).length;
  expect([onBlock(8), onBlock(4), onBlock(1), onBlock(0)]).toEqual([2, 1, 0, 0]);
  expect(now(resting).some(({ name }) => name.startsWith('Poxrest'))).toBe(true);
  expect(now(resting).some(({ name }) => /^P(hewer|haul|dig)/.test(name))).toBe(false);
  const arm = (clock: number) => now(resting, 0, clock).find(({ name }) => /^quarrycrane_\d_0_0$/.test(name));
  expect(arm(60000)?.name).toBe(arm(0)?.name);
  // A yard without people, or one that the player closed, stays empty.
  expect(sitting({ ...resting, rests: false })).toHaveLength(0);
});
