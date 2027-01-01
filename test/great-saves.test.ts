// A later change of a bill or of a picture never breaks or confuses a saved town: see src/sim/greatBills.ts.
import { afterEach, expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GREAT, GREAT_WORKS, type GreatStage } from '../src/data/greatWorks';
import { isFinished, partDone, stageNow } from '../src/sim/greatWorks';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { statesAt, statesOf, tableOf } from '../src/view/greatParts';
import { build, fill, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** These names are in the saves of the players. Never change one, never take one away and never give it another place. A new stage comes
 * at the end of its row, and a new work below. */
const IN_SAVES: Record<string, string[]> = {
  greatBronze: ['bronzeGround', 'bronzeBase', 'bronzeClay', 'bronzeCast', 'bronzeOpening'],
  greatTemple: ['templeEarth', 'templeWalls', 'templeColumns', 'templeTiles', 'templeFigures', 'templeFeast'],
  circus: ['circusTrack', 'circusWall', 'circusGates', 'circusTimber', 'circusStone'],
  greatArch: ['archPiers', 'archVault', 'archReliefs'],
  peaceAltar: ['altarSteps', 'altarTable', 'altarWalls', 'altarCarving', 'altarColours'],
  fountainWall: ['wallBasin', 'wallBricks', 'wallColumns', 'wallWater'],
  lighthouse: ['lightMole', 'lightFoot', 'lightFloors', 'lightFire'],
  greatSundial: ['sundialFloor', 'sundialShip', 'sundialNeedle', 'sundialLines'],
  roundTomb: ['tombRing', 'tombHill', 'tombRoom', 'tombGarden'],
  library: ['libraryWalls', 'libraryRoof', 'libraryDoor', 'libraryInside', 'libraryOpening'],
  forum: ['forumSquare', 'forumWalk', 'forumHall', 'forumRoof', 'forumOpening'],
  amphitheatre: ['bowlHollow', 'bowlRing', 'bowlStairs', 'bowlAwning'],
  colosseum: [
    'coloGround',
    'coloFoot',
    'coloOne1',
    'coloOne2',
    'coloOne3',
    'coloOne4',
    'coloTwo1',
    'coloTwo2',
    'coloTwo3',
    'coloTwo4',
    'coloThree1',
    'coloThree2',
    'coloThree3',
    'coloThree4',
    'coloTop1',
    'coloTop2',
    'coloSand',
    'coloAwning',
    'coloOpening',
  ],
  greatCircus: [
    'circLong',
    'circSide1',
    'circSide2',
    'circSide3',
    'circSide4',
    'circHigh1',
    'circHigh2',
    'circHigh3',
    'circHigh4',
    'circCurve',
    'circGates',
    'circBox',
  ],
};
const ANSWERS: Record<string, string[]> = {
  bronzeClay: ['wheat', 'potter', 'god'],
  templeEarth: ['jupiter', 'minerva', 'hercules'],
  templeWalls: ['shops', 'stores', 'green'],
  archReliefs: ['builders', 'welcome', 'year'],
  altarCarving: ['families', 'trades', 'fields'],
  wallColumns: ['river', 'jar', 'frogs'],
  bowlStairs: ['guests', 'builders', 'children'],
  forumOpening: ['work', 'names', 'prices'],
  libraryInside: ['letters', 'plays', 'fields'],
  tombRoom: ['freed', 'house', 'family'],
  sundialLines: ['months', 'feasts', 'fields'],
  lightFire: ['boats', 'ships'],
  circSide1: ['stalls', 'party', 'meals'],
  circSide2: ['stalls', 'party', 'meals'],
  circSide3: ['stalls', 'party', 'meals'],
  circSide4: ['stalls', 'party', 'meals'],
  coloOne1: ['stalls', 'stairs', 'beds'],
  coloOne2: ['stalls', 'stairs', 'beds'],
  coloOne3: ['stalls', 'stairs', 'beds'],
  coloOne4: ['stalls', 'stairs', 'beds'],
};
test('the names of the stages and of the answers that saves know are still there', () => {
  expect(Object.keys(IN_SAVES)).toEqual(GREAT_WORKS);
  for (const kind of GREAT_WORKS) {
    const { stages } = GREAT[kind];
    expect(stages.slice(0, IN_SAVES[kind].length).map(({ id }) => id)).toEqual(IN_SAVES[kind]);
    for (const { id, asks } of stages)
      expect([...(asks ?? [])].slice(0, ANSWERS[id]?.length)).toEqual(ANSWERS[id] ?? []);
  }
});

const before = GREAT.greatBronze.stages;
afterEach(() => {
  GREAT.greatBronze.stages = before;
});
/** The base of the bronze, half done, in a saved town. */
function halfDone() {
  const { t, near, store } = greatTown({ homes: 24 });
  const b = build(t, 'greatBronze', near);
  build(t, 'camp', near);
  t.rebuild(true);
  b.work!.done = 1;
  fill(store);
  expect(t.startStage(b.id)).toBe('');
  while (partDone(b) < 0.5) live(t, 0.05);
  return { t, b };
}
const opened = (t: Town) => {
  const reading = loadTown(saveTown(t));
  if (!reading.town) throw new Error(reading.problem);
  return reading.town;
};

test('another bill for a running stage: the town opens, has done the same share, and finishes it', () => {
  const { t, b } = halfDone();
  const share = partDone(b);
  const half = (stage: GreatStage): GreatStage => ({
    ...stage,
    hands: 4,
    months: 1,
    loads: ['stone'],
    goods: { stone: LOAD },
  });
  const twice = (stage: GreatStage): GreatStage => {
    const loads = [...stage.loads, ...stage.loads, 'wood' as const];
    return { ...stage, months: 5, loads, goods: { stone: 4 * LOAD, brick: 8 * LOAD, wood: LOAD } };
  };
  for (const change of [half, twice]) {
    GREAT.greatBronze.stages = before.map((stage, i) => (i === 1 ? change(stage) : stage));
    const now = opened(t);
    const work = now.bld(b.id)!;
    expect(partDone(work)).toBeCloseTo(share, 2);
    expect(stageNow(work)!.id).toBe('bronzeBase');
    const { paid, got } = work.work!;
    expect(paid! / stageNow(work)!.loads.length).toBeGreaterThanOrEqual(share - 0.01);
    for (const [good, units] of Object.entries(got))
      expect(units).toBeLessThanOrEqual(stageNow(work)!.goods[good as 'stone'] ?? 0);
    // And it is saved and opened again like any other town.
    expect(opened(now).state).toEqual(now.state);
    for (let i = 0; i < 24 && work.work!.running; i++) {
      fill(now.state.blds.find(({ kind }) => kind === 'store')!);
      now.state.money = 5000;
      live(now, 1);
    }
    expect(work.work!.done).toBe(2);
    GREAT.greatBronze.stages = before;
  }
});

test('one stage more at the end of a finished work: it waits for that stage, and nothing is lost', () => {
  const { t, near } = greatTown({ homes: 24 });
  const b = build(t, 'greatBronze', near);
  Object.assign(b.work!, { done: before.length, answer: 'potter', ready: 0 });
  t.rebuild(true);
  GREAT.greatBronze.stages = [...before, { ...before[0], id: 'bronzeLamps' }];
  const now = opened(t);
  expect(isFinished(now.bld(b.id)!)).toBe(false);
  expect(now.bld(b.id)!.work).toMatchObject({ done: before.length, answer: 'potter', running: false });
});

test('another table of the artist: the save has no number of a part, and the share of the stage gives the picture', () => {
  const { b } = halfDone();
  const KNOWN = [
    'done',
    'running',
    'ticksLeft',
    'got',
    'paid',
    'hands',
    'came',
    'bill',
    'master',
    'when',
    'answer',
    'trees',
  ];
  for (const key of Object.keys(b.work!)) expect(KNOWN).toContain(key);
  for (const kind of GREAT_WORKS) {
    const table = tableOf(kind);
    // Each part in two, and one more at the front of each stage.
    const other = structuredClone(table);
    other.parts = table.parts.flatMap((part, i) => {
      const own = [
        { ...part, days: part.days / 2 },
        { ...part, id: `${part.id} again`, days: part.days / 2 },
      ];
      const isFirst = part.stage !== table.parts[i - 1]?.stage;
      return isFirst ? [{ ...part, id: `new ${part.stage}`, states: [{}] }, ...own] : own;
    });
    const days = (one: typeof table, stage: number) => statesOf(one).days[stage];
    for (const [i] of GREAT[kind].stages.entries()) {
      const at = (one: typeof table, share?: number) => statesAt(one, i, share) - statesOf(one).before[i];
      const all = (one: typeof table) => statesOf(one).before[i + 1] - statesOf(one).before[i];
      // A stage begins bare, its last state comes with its end, and it never goes back.
      for (const one of [table, other]) {
        expect(at(one)).toBe(0);
        expect(at(one, 1)).toBe(all(one) - 1);
        const row = Array.from({ length: 21 }, (_, n) => at(one, n / 20));
        expect(row).toEqual([...row].sort((a, c) => a - c));
      }
      expect(days(other, i)).toBeGreaterThan(0);
    }
  }
});
