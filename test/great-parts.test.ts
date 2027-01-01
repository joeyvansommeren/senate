// How a great work grows in the picture: the table of its parts, how many states stand, what lies on what, and the limits.
import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sprites from '../art/out/sprites.json';
import { GIANTS, GREAT, GREAT_WORKS } from '../src/data/greatWorks';
import { workIn } from '../src/sim/greatWorks';
import { loadTown, saveTown } from '../src/sim/save';
import { artName } from '../src/view/artName';
import {
  answersOf,
  finishedOf,
  GREAT_LIMITS,
  greatLook,
  greatVariant,
  helpersAt,
  isFar,
  isTableWhole,
  kitAt,
  layersOf,
  layOf,
  menAt,
  newLayers,
  partNow,
  pixelsBetween,
  readGreatName,
  statesAt,
  statesDone,
  statesOf,
  tableOf,
  withOther,
} from '../src/view/greatParts';
import { type PartsTable, picturesIn, tableProblems } from '../src/view/partsTable';
import { workTables } from '../src/view/workTables';
import { giantTown } from './giant-town';
import { build, fill, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

for (const kind of GREAT_WORKS) {
  const table = tableOf(kind);
  test(`${kind}: each stage has parts, each patch comes once, and nothing goes that is not there`, () => {
    expect(isTableWhole(kind)).toBe(true);
    const { all, before } = statesOf(table);
    expect(before[0]).toBe(0);
    for (const [i] of GREAT[kind].stages.entries()) expect(before[i + 1]).toBeGreaterThan(before[i]);
    const numbers = all.flatMap(({ state }) => (state.patch === undefined ? [] : [state.patch]));
    expect(numbers).toEqual(numbers.map((_, i) => i));
    const there = new Set<string>();
    const names = new Set(table.parts.map(({ id }) => id));
    expect(names.size).toBe(table.parts.length);
    for (const { state, part } of all) {
      for (const key of state.goes ?? []) expect(there.delete(key), `${part.id} takes ${key}`).toBe(true);
      for (const key of state.comes ?? []) {
        expect(there.has(key), `${part.id} brings ${key} twice`).toBe(false);
        expect(table.beside[key], key).toBeDefined();
        there.add(key);
      }
      expect(part.men.length).toBeGreaterThan(0);
    }
    expect([...there]).toEqual([]);
    for (const { below } of Object.values(table.beside)) expect(names.has(below), below).toBe(true);
  });

  test(`${kind}: each patch lies there once, and the finished work is one picture, from all sides`, () => {
    const { all } = statesOf(table);
    for (let side = 0; side < 4; side++) {
      // Ready: only the finished picture. One state before that, no patch is there twice.
      expect(layOf(table, { states: all.length, look: 'w', side })).toEqual([{ from: 0, to: all.length }]);
      const lay = layOf(table, { states: all.length - 1, look: 'w', side });
      const own = lay.flatMap((one) =>
        'picture' in one && !one.clears && one.x === 0 && one.y === 0 && /^gw_/.test(one.picture)
          ? [one.picture]
          : [],
      );
      expect(new Set(own).size).toBe(own.length);
      // The pixels that stay come in steps that touch each other, and together they are all.
      const steps = lay.flatMap((one) => ('from' in one ? [[one.from, one.to]] : []));
      expect(steps[0][0]).toBe(0);
      for (const [i, [from]] of steps.entries()) if (i) expect(from).toBe(steps[i - 1][1]);
      expect(steps.at(-1)![1]).toBe(all.length - 1);
    }
  });
}

test('each answer of the player gives another picture, and the first one is the plain name', () => {
  const { all } = statesOf(tableOf('greatBronze'));
  const picture = (variant: number) => {
    const great = readGreatName(`gw-greatBronze_${all.length}_${variant}_0`)!;
    return finishedOf(tableOf('greatBronze'), great).picture;
  };
  expect(picture(0)).not.toContain('-');
  expect(picture(3)).toContain('-potter');
  expect(picture(6)).toContain('-god');
});

test('a side is far from two of the four views', () => {
  for (const side of ['f', 'r', 'b', 'l'] as const)
    expect([0, 1, 2, 3].filter((turn) => isFar(side, turn))).toHaveLength(2);
  expect([isFar('f', 0), isFar('b', 0), isFar('f', 2)]).toEqual([false, true, true]);
});

test('poles on the far side lie below what came later, and those on the near side above it', () => {
  const table = tableOf('greatBronze');
  const { all } = statesOf(table);
  const keys = Object.keys(table.beside).filter((key) => key.startsWith('poles'));
  const states = all.findIndex(({ state }) => state.goes?.some((key) => keys.includes(key)));
  const there = new Set(all.slice(0, states).flatMap(({ state }) => state.comes ?? []));
  const lay = layOf(table, { states, look: 'w', side: 0 });
  const last = Math.max(...lay.map((one, i) => ('from' in one || one.picture.startsWith('gw_') ? i : 0)));
  const at = (key: string) => {
    const { picture, x, y } = kitAt(table.beside[key].kit[0], 0);
    return lay.findIndex((one) => 'picture' in one && one.picture === picture && one.x === x && one.y === y);
  };
  let [far, near] = [0, 0];
  for (const key of keys.filter((one) => there.has(one))) {
    expect(at(key), key).toBeGreaterThanOrEqual(0);
    if (isFar(table.beside[key].side, 0)) {
      expect(at(key), key).toBeLessThan(last);
      far++;
    } else {
      expect(at(key), key).toBeGreaterThan(last);
      near++;
    }
  }
  expect(Math.min(far, near)).toBeGreaterThan(0);
});

test('what stays to the end comes from the finished picture, and never hides what stands before it', () => {
  // Two parts with a pole behind that stands on the first one. The second part is a repeated piece.
  const table: PartsTable = {
    name: 'trial',
    size: [1, 1],
    sides: 2,
    finished: true,
    // From the back this patch has a plain picture of its own.
    pieces: { 1: { 0: [['gw_trial_0', 4, -6]] } },
    clears: { 1: [0] },
    shades: [1, 3],
    beside: { pole: { side: 'b', below: 'low', kit: [['gwp_pole-1-0', 0.5, 0.25, 1]] } },
    rest: {
      over: [{ since: 2, until: 3, kit: [['gwp_straw-1-0', 0, 0, 0]] }],
      beside: [['gwp_cover-1-0', 0, -0.5, 0]],
    },
    parts: [
      {
        id: 'low',
        stage: 1,
        who: 'mason',
        load: 'stone',
        at: [0, 0, 0],
        days: 1,
        men: [],
        states: [{ patch: 0, comes: ['pole'] }],
      },
      {
        id: 'high',
        stage: 1,
        who: 'mason',
        load: 'stone',
        at: [0, 0, 1],
        days: 1,
        men: [],
        states: [{ patch: 1 }, {}, {}],
      },
    ],
  };
  const lay = (states: number, side = 0, look: 'w' | 'r' = 'w') => layOf(table, { states, look, side });
  expect(lay(4)).toEqual([{ from: 0, to: 4 }]);
  expect(lay(3)).toEqual([
    { picture: 'gw_trial_0_0_0', x: 0, y: 0 },
    { from: 0, to: 1 },
    // 0.5 + 0.25 tiles to the right, 0.5 - 0.25 down, and one unit up.
    { picture: 'gwp_pole-1-0_0_0', x: 30, y: 5 - 49 },
    { picture: 'gwx_trial_1_0_0', x: 0, y: 0, clears: true },
    { picture: 'gw_trial_0_0_0', x: 4, y: -6 },
    { from: 1, to: 3 },
  ]);
  // With two pictures it looks the same after half a turn, so the pole stands behind it there too.
  expect(lay(3, 2)).toEqual(lay(3));
  expect(lay(3, 1)).toContainEqual({ picture: 'gw_trial_1_0_1', x: 0, y: 0 });
  // Straw lies on the wall as long as it is open, and the cloth always.
  const resting = (states: number) => lay(states, 0, 'r').map((one) => ('picture' in one ? one.picture : ''));
  expect(resting(2).slice(-2)).toEqual(['gwp_straw-1-0_0_0', 'gwp_cover-1-0_0_0']);
  expect(resting(3)).not.toContain('gwp_straw-1-0_0_0');
  expect(resting(3).at(-1)).toBe('gwp_cover-1-0_0_0');
  expect(finishedOf(table, { side: 3 })).toEqual({ picture: 'gwf_trial_0_0_1', map: 'gwm_trial_0_0_1' });
  const pixels = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255]);
  const map = new Uint8ClampedArray([1, 0, 0, 255, 3, 0, 0, 255, 0, 0, 0, 0]);
  expect([...pixelsBetween(pixels, map, { from: 0, to: 1 })]).toEqual([1, 2, 3, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect([...pixelsBetween(pixels, map, { from: 1, to: 3 })]).toEqual([0, 0, 0, 0, 4, 5, 6, 255, 0, 0, 0, 0]);
  // All steps together are the finished picture, whatever the steps are.
  const steps = [0, 1, 2, 3].slice(1).map((to) => pixelsBetween(pixels, map, { from: to - 1, to }));
  expect(steps.map((some) => some.reduce((sum, n) => sum + n, 0)).reduce((a, b) => a + b)).toBe(
    6 + 255 + 15 + 255,
  );
});

test('the next state only adds to the picture, and a far thing that goes lays it again', () => {
  const lay = (states: number) =>
    layOf(tableOf('greatTemple'), { states, look: 'w', side: 1 }).filter((layer) => !('over' in layer));
  const { all } = statesOf(tableOf('greatTemple'));
  let again = 0;
  for (let states = 1; states < all.length - 1; states++) {
    const [old, now] = [lay(states), lay(states + 1)];
    const more = newLayers(old, now);
    if (!more) {
      again++;
      const { comes = [], goes = [] } = all[states].state;
      expect(comes.length + goes.length).toBeGreaterThan(0);
      continue;
    }
    expect(more.length).toBeLessThan(40);
    expect(more.at(-1)).toEqual(now.at(-1)!);
  }
  expect(again).toBeLessThan(all.length / 5);
});

test('a work that begins does not keep the finished picture that the player had in his hand', () => {
  for (const kind of GREAT_WORKS)
    for (const side of [0, 1, 2, 3]) {
      const table = tableOf(kind);
      const lay = (states: number) =>
        layOf(table, { states, look: 'w', side }).filter((layer) => !('over' in layer));
      const all = statesOf(table).all.length;
      for (const states of [0, 1, 2, Math.floor(all / 2)]) {
        expect(newLayers(lay(all), lay(states)), `${kind} ${states}`).toBeUndefined();
        // Nor one of its own later days, as after Undo.
        expect(newLayers(lay(states + 1), lay(states)), `${kind} ${states}`).toBeUndefined();
      }
    }
});

test('another answer takes some pixels away and brings others, each from its state on', () => {
  const px = (...reds: number[]) =>
    new Uint8ClampedArray(reds.flatMap((n) => (n ? [n, 0, 0, 255] : [0, 0, 0, 0])));
  const whole = { width: 3, height: 1, all: px(10, 20, 30), states: px(4, 5, 9) };
  const done = withOther(
    whole,
    7,
    { data: px(1, 1), width: 2, at: [1, 0] },
    // Its first pixel lies beside the finished work, and is no pixel of it.
    { data: px(99, 77, 88), width: 3, at: [-1, 0] },
  );
  expect([0, 4, 8].map((i) => done.all[i])).toEqual([77, 88, 0]);
  expect([0, 4, 8].map((i) => done.states[i])).toEqual([7, 7, 0]);
  expect(whole.all[0]).toBe(10);
});

test('whose house it is and what lies below the terrace are two answers of one picture', () => {
  const { t, near } = greatTown({ homes: 36 });
  t.state.freePlay!.rank = 4;
  const b = build(t, 'greatTemple', near);
  Object.assign(b.work!, { done: 6, god: 'hercules', answer: 'green' });
  const read = readGreatName(`gw-greatTemple_9_${greatVariant(t, b)}_2`)!;
  expect(read).toMatchObject({ look: 'w', side: 2, others: ['hercules', 'green'] });
  expect(read.answer).toBeUndefined();
  Object.assign(b.work!, { god: 'jupiter', answer: 'shops' });
  expect(readGreatName(`gw-greatTemple_9_${greatVariant(t, b)}_2`)!.others).toBeUndefined();
});

test('the picture follows from the save alone, and grows with each piece', () => {
  const { t, near, store } = greatTown();
  const b = build(t, 'greatBronze', near);
  build(t, 'camp', near);
  fill(store);
  t.rebuild(true);
  expect(greatVariant(t, b)).toBe(2);
  expect(statesDone(b)).toBe(0);
  b.work!.done = 1;
  t.startStage(b.id);
  let [last, seen] = [statesDone(b), 0];
  live(t, 2.5, () => {
    if (!b.work!.running) return;
    const now = statesDone(b);
    expect(now).toBeGreaterThanOrEqual(last);
    if (now > last) seen++;
    last = now;
    expect(partNow(b)).toBeDefined();
  });
  expect(seen).toBeGreaterThan(3);
  const work = b.work!;
  Object.assign(work, {
    done: 1,
    running: true,
    ticksLeft: Math.round(workIn(GREAT.greatBronze.stages[1]) / 2),
    got: {},
    paid: 3,
  });
  const copy = loadTown(saveTown(t)).town!;
  const same = copy.bld(b.id)!;
  expect(greatLook(same)).toEqual(greatLook(b));
  const [name, states] = greatLook(b);
  const read = readGreatName(`${name}_${states}_${greatVariant(t, b)}_1`)!;
  expect(read).toMatchObject({ kind: 'greatBronze', states, side: 1, look: 'r' });
  expect(layersOf(read)).toEqual(layersOf({ ...read, states: statesDone(same) }));
});

test('a large town shows fewer men at the works, and a site that waits shows none', () => {
  const { t, near, store } = greatTown();
  const b = build(t, 'greatBronze', near);
  build(t, 'camp', near);
  fill(store);
  b.work!.done = 1;
  t.rebuild(true);
  expect(menAt(t, b, 0)).toEqual([]);
  t.startStage(b.id);
  expect(menAt(t, b, 0)).toEqual([]);
  live(t, 1);
  expect(menAt(t, b, 0).length).toBeGreaterThan(0);
  expect(menAt(t, b, 0).length).toBeLessThanOrEqual(GREAT_LIMITS.menAtPart);
  expect(menAt(t, b, GREAT_LIMITS.crowd + 1).length).toBeLessThanOrEqual(GREAT_LIMITS.menInCrowd);
});

test('a giant has more hands, each of them at a bay beside the one that they set, and a large town shows none of them', () => {
  const { stages } = GREAT.colosseum;
  const { t, b } = giantTown();
  expect(t.grow(b.id)).toBe('');
  delete b.work!.small;
  const most: number[] = [];
  for (const [done, stage] of stages.entries()) {
    const got = Object.fromEntries(Object.entries(stage.goods));
    const quarters = stages.slice(0, done + 1).flatMap(({ many }) => (many ? ['stalls'] : []));
    for (const share of [0.1, 0.5, 0.9]) {
      const ticksLeft = Math.round(workIn(stage) * share);
      b.work = { done, running: true, ticksLeft, got, paid: 99, ...(quarters.length && { quarters }) };
      if (stage.master) b.work.master = { here: true } as never;
      t.rebuild(true);
      for (const one of t.listOf('camp', ['camp'])) one.staffed = true;
      const part = partNow(b)!;
      const all = [...part.men.slice(0, GREAT_LIMITS.menAtPart), ...helpersAt(t, b, 0).map(({ man }) => man)];
      most.push(all.length);
      expect(all.length).toBeLessThanOrEqual(GREAT_LIMITS.menAtPart + GREAT_LIMITS.helpersAtGiant);
      for (const [i, [x, y]] of all.entries())
        for (const [a, c] of all.slice(i + 1)) expect(Math.hypot(a - x, c - y), part.id).toBeGreaterThan(0.2);
      expect(helpersAt(t, b, GREAT_LIMITS.crowd + 1)).toEqual([]);
    }
  }
  expect(Math.max(...most)).toBeGreaterThan(8);
});

test('the Colosseum after half a turn: the cranes in front of it still stand in front of it', () => {
  for (let states = 1; states < statesOf(tableOf('colosseum')).all.length; states++) {
    const from = (side: number) => layersOf({ kind: 'colosseum', states, look: 'w', side });
    expect(from(2)).toEqual(from(0));
    expect(from(3)).toEqual(from(1));
  }
});

test('while the first masters are still on their way the small work stands there, from each side, and after Undo too', () => {
  for (const [small, giant] of Object.entries(GIANTS) as [
    'amphitheatre' | 'circus',
    'colosseum' | 'greatCircus',
  ][]) {
    const { t, b } = giantTown(small);
    const before = greatLook(b);
    const { kind } = b;
    const own = (side: number) =>
      layersOf(readGreatName(`${greatLook(b)[0]}_${greatLook(b)[1]}_${greatVariant(t, b)}_${side}`)!);
    expect(t.grow(b.id)).toBe('');
    expect(b.kind).toBe(giant as string as typeof kind);
    expect(statesDone(b)).toBe(0);
    for (const side of [0, 1, 2, 3]) {
      const picture = `gwf_${small}_0_0_${side % tableOf(giant).sides}`;
      expect(own(side)).toContain(picture);
      // It stays below the first stakes and the first cut.
      expect(layersOf({ kind: giant, states: 1, look: 'w', side })).toContain(picture);
    }
    t.undo();
    expect(greatLook(b)).toEqual(before);
  }
});

/** A small work as the artist would write it: an example of every field of the plan. */
const EXAMPLE: PartsTable = {
  name: 'great_bronze',
  size: [3, 3],
  sides: 2,
  finished: true,
  pieces: { 1: { 1: [['gw_great_bronze_0', 40, -20]] } },
  clears: { 3: [0, 1] },
  shades: [2, 4],
  beside: {
    'poles 1 f': { side: 'f', below: 'ground', kit: [['gwp_bay-2-0', -0.78, -0.8, 1.43]] },
  },
  rest: {
    over: [{ since: 2, until: 3, kit: [['gwp_straw-1-0', 0, 0, 0.66]] }],
    beside: [['gwp_cover-1-0', -0.2, -1.6, 0]],
  },
  parts: ['ground', 'base', 'clay', 'cast', 'opening'].map((id, i) => ({
    id,
    stage: i + 1,
    who: 'mason',
    load: i ? 'stone' : '',
    at: [0, 0, 0],
    days: 2,
    men: [[1, -1.75, 0, 2]],
    states: [
      { patch: i, ...(i === 2 && { byAnswer: true as const }), ...(i === 1 && { comes: ['poles 1 f'] }) },
      ...(i === 4 ? [{ goes: ['poles 1 f'] }] : []),
    ],
  })),
};

test('a table of the artist is read from its folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'works-'));
  try {
    expect(workTables(join(folder, 'nothing'))).toEqual([]);
    writeFileSync(join(folder, 'great_bronze.json'), JSON.stringify(EXAMPLE));
    writeFileSync(join(folder, 'notes.txt'), 'not a table');
    expect(workTables(folder)).toEqual([EXAMPLE]);
    expect(artName('greatTemple')).toBe('great_temple');
    writeFileSync(join(folder, 'other.json'), JSON.stringify(EXAMPLE));
    // A table without rules waits, and nobody hears of it. With rules it must be right.
    expect(workTables(folder)).toHaveLength(1);
    expect(() => workTables(folder, ['other'])).toThrow('other.json: the file has another name');
  } finally {
    rmSync(folder, { recursive: true });
  }
  expect(picturesIn(EXAMPLE, 1, ['wheat', 'potter'])).toEqual([
    'gw_great_bronze_0_0_1',
    'gw_great_bronze_2_0_1',
    'gw_great_bronze_2-potter_0_1',
    'gw_great_bronze_3_0_1',
    'gw_great_bronze_4_0_1',
    'gwp_bay-2-0_0_1',
    'gwp_straw-1-0_0_1',
    'gwp_cover-1-0_0_1',
    'gws_great_bronze_2_0_1',
    'gws_great_bronze_4_0_1',
    'gwf_great_bronze_0_0_1',
    'gwm_great_bronze_0_0_1',
    'gws_great_bronze_2-potter_0_1',
    'gws_great_bronze_4-potter_0_1',
    'gwf_great_bronze-potter_0_0_1',
    'gwm_great_bronze-potter_0_0_1',
  ]);
});

test('a table that cannot be used says in words what is wrong with it', () => {
  expect(tableProblems(EXAMPLE)).toEqual([]);
  const wrong = (change: (table: PartsTable) => void) => {
    const table = structuredClone(EXAMPLE);
    change(table);
    return tableProblems(table).join(' | ');
  };
  expect(wrong((table) => (table.parts[1].states[0].comes = ['crane']))).toContain('brings "crane"');
  expect(wrong((table) => (table.parts[4].states = [{ patch: 4 }]))).toContain(
    'still beside the finished work',
  );
  expect(wrong((table) => (table.parts[3].stage = 5))).toContain('jumps from stage 3 to 5');
  expect(wrong((table) => (table.parts[3].states[0].patch = 2))).toContain('lays patch 2 again');
  expect(wrong((table) => (table.beside['poles 1 f'].below = 'roof'))).toContain('is no part');
  expect(wrong((table) => delete (table.beside['poles 1 f'] as { kit?: unknown }).kit)).toContain(
    'a piece without a place',
  );
  expect(wrong((table) => (table.rest.over[0].until = 1))).toContain('from state 2 to 1');
  expect(wrong((table) => (table.parts[0].days = 0))).toContain('needs days');
  expect(wrong((table) => (table.sides = 3))).toContain('sides');
  expect(wrong((table) => (table.parts[0].states = Array.from({ length: 260 }, () => ({}))))).toContain(
    'more than 255',
  );
  expect(tableProblems({} as PartsTable)).toEqual(['it has no parts']);
});

test('each picture that a table of the artist names lies on the sheets', () => {
  const lost: string[] = [];
  for (const table of workTables()) {
    const kind = GREAT_WORKS.find((one) => artName(one) === table.name);
    // A table may come before its work is in the game.
    const answers = kind ? answersOf(kind) : [];
    for (let turn = 0; turn < table.sides; turn++)
      lost.push(...picturesIn(table, turn, answers).filter((name) => !(name in sprites)));
  }
  expect(lost).toEqual([]);
});

test('a white cord lies round the place of the next part, only where a peg holds, and never on what is ready', () => {
  const table = tableOf('greatTemple');
  const { all } = statesOf(table);
  const pegs = (states: number, side = 0) =>
    layOf(table, { states, look: 'w', side }).filter(
      (one) => 'picture' in one && 'over' in one && one.picture.startsWith('gwp_cord'),
    ).length;
  // The cord of the stakes goes with the last field. From then on there is only that of the next part.
  const free = Math.max(
    ...all.map(({ state }, i) => (state.goes?.some((key) => key.startsWith('cord')) ? i + 1 : 0)),
  );
  for (let states = free; states < all.length; states += 7)
    for (const side of [0, 1, 2, 3]) expect(pegs(states, side)).toBe(all[states].part.at[2] <= 0.1 ? 8 : 0);
  expect(pegs(all.length)).toBe(0);
});

test('a finished work has no cord, also when a tree or a stall comes some years later', () => {
  for (const kind of GREAT_WORKS) {
    const table = tableOf(kind);
    const states = statesAt(table, GREAT[kind].stages.length);
    const cords = layOf(table, { states, look: 'w', side: 0 }).filter(
      (one) => 'picture' in one && one.picture.startsWith('gwp_cord'),
    );
    expect(cords, kind).toEqual([]);
  }
});
