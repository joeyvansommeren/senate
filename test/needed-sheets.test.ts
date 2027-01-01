// What the build leaves out of the game: only sheets that nobody can ask for.
import { expect, test } from 'bun:test';
import themes from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import { BUILDINGS } from '../src/data/buildings';
import { GREAT_WORKS } from '../src/data/greatWorks';
import { MAPS } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { buildScenario } from '../src/sim/scenarioTown';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { themesOf } from '../src/view/art';
import { artName } from '../src/view/artName';
import { answersOf, tableOf } from '../src/view/greatParts';
import { picturesIn } from '../src/view/partsTable';
import { workTables } from '../src/view/workTables';
import { neededSheets, rowsOn, wordsOfCode } from '../tools/neededSheets';

const rows = table as unknown as Record<string, number[]>;
const words = await wordsOfCode();
const needed = neededSheets(rows, themes, words, workTables());

test('every picture that a great work with rules can lay is in the game', () => {
  for (const kind of GREAT_WORKS)
    for (const turn of [0, 1, 2, 3].slice(0, tableOf(kind).sides))
      for (const name of picturesIn(tableOf(kind), turn, answersOf(kind)))
        if (rows[name] && !needed.has(rows[name][0])) throw new Error(`${name} was left out`);
});

test('every theme that a town can call for is in the game, with all its sheets', () => {
  const towns = [
    ...MAPS.flatMap((map) => map.modes.map((mode) => new Town(map, mode))),
    ...SCENARIOS.map((one) => buildScenario(one).town),
  ];
  const wanted = new Set<string>(towns.flatMap(themesOf));
  // And one of each building: finished, and as a site.
  const free = towns.find(({ state }) => state.freePlay)!;
  for (const kind of Object.keys(BUILDINGS) as Kind[])
    for (const done of [0, 99]) {
      free.state.blds.push({ id: 1e6, kind, x: 0, y: 0, stock: {}, work: { done } } as unknown as Bld);
      for (const theme of themesOf(free)) wanted.add(theme);
      free.state.blds.pop();
    }
  expect(wanted.size).toBeGreaterThan(30);
  for (const [sheet, theme] of themes.entries())
    if (wanted.has(theme) && !needed.has(sheet)) throw new Error(`Sheet ${sheet} of ${theme} was left out`);
});

test('a great work without rules stays out, also when the game has its name in a text', () => {
  const left = themes.filter((_, i) => !needed.has(i));
  const works = new Set(GREAT_WORKS.map(artName));
  for (const theme of left) expect(works.has(theme)).toBe(false);
});

test('a sheet waits for the first line of code that names one of its pictures, and then its whole theme comes', () => {
  const art = { well_0: [0], Pgalley_1: [1], oar_1: [2], gw_arch_1: [3], gwx_tower_1: [3], gw_tower_1: [4] };
  const kinds = ['town', 'ships', 'ships', 'arch', 'tower'];
  const arch = [{ name: 'arch' }];
  const find = (code: string[], works = arch) => [...neededSheets(art, kinds, new Set(code), works)].sort();
  expect(find([])).toEqual([0, 3]);
  expect(find(['galley'])).toEqual([0, 1, 2, 3]);
  // The tower shares one picture with the arch, so it finds that one where it is.
  expect(find([], [{ name: 'tower' }])).toEqual([0, 3, 4]);
  expect(find([], [])).toEqual([0]);
  expect(() => neededSheets(art, kinds, new Set(), arch, ['lamp_1'])).toThrow('not drawn: lamp_1');
  expect([...neededSheets(art, kinds, new Set(), [], ['oar_1'])]).toContain(2);
  expect(rowsOn(art, new Set([0, 3]))).toEqual({ well_0: [0], gw_arch_1: [3], gwx_tower_1: [3] } as never);
});
