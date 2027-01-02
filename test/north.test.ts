// The land of the north: which pictures a town there shows, and that no town of Italy ever asks for one of them.

import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { Sprite } from 'pixi.js';
import kinds from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import { ARRETIUM, FREE_MAPS } from '../src/data/maps';
import { HEIGHTS } from '../src/data/maps/heights';
import { NORTH_TEST } from '../src/data/maps/north';
import { NORTH_CARDS } from '../src/data/text/northCards';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { bookPicture } from '../src/ui/handbook/bookArt';
import { makeVillage } from '../src/ui/village';
import { asBackdrop, hasArt, loadArt, missingSprites, rowOf, showArtOf, themesOf } from '../src/view/art';
import { landOf } from '../src/view/lands';
import { northLook } from '../src/view/northLand';
import { northName } from '../src/view/northNames';
import { dressForSeason } from '../src/view/scenery';
import { groundColours } from '../src/view/season';
import { farRoofs, roofPicture, snowsIn } from '../src/view/snowRoofs';
import { workTables } from '../src/view/workTables';
import { neededSheets, wordsOfCode } from '../tools/neededSheets';
import { NORTH_MIDDLE, NORTH_RIVER, northTown } from './north-town';
import { draw, newView, standInPage } from './page-view';

const rows = table as unknown as Record<string, number[]>;
const isNorthern = (name: string) => kinds[rows[name][0]] === 'north';
/** The themes of the sheets that the page asked for since the last look. */
const asked = new Set<string>();
const far = landOf(NORTH_TEST)!;
let back = () => {};
beforeAll(async () => {
  back = standInPage();
  const page = globalThis.pageParts!;
  const { takeSheet } = page;
  page.takeSheet = (number) => {
    asked.add(kinds[number]);
    return takeSheet(number);
  };
  await loadArt();
});
afterAll(() => back());

/** The name of the picture that the page takes for this one now. */
const shown = (name: string) => (rowOf(name) === (rows[northName(name)] as unknown) ? northName(name) : name);
/** Draws it for a moment from each side, and gives the names of all that changes with the year. */
function look(t: Town, x: number, y: number) {
  const v = newView();
  showArtOf(t);
  v.centre(t, x, y);
  const names = new Set<string>();
  for (let turn = 0; turn < 4; turn++) {
    draw(v, t, 12);
    for (const block of v.ground.blocks) for (const { name } of block.seasonal) if (name) names.add(name);
    for (const { pose } of v.life.creatures.values()) names.add(shown(pose));
    for (const { name } of v.buildings.values()) names.add(shown(name));
    v.rotate(t, 1);
  }
  v.reset();
  return [...names];
}

test('every picture of Italy that has one of the north has it in all its stages, and no name is changed twice', () => {
  const taken = Object.keys(rows).filter((name) => northName(name) !== name);
  expect(taken.length).toBeGreaterThan(100);
  for (const name of taken) {
    const own = northName(name);
    if (!rows[own]) throw new Error(`${name} has no ${own}`);
    expect(isNorthern(own)).toBe(true);
    expect(northName(own)).toBe(own);
  }
});

test('the pictures of the north lie on sheets of their own', () => {
  const sheets = new Set(kinds.flatMap((kind, i) => (kind.startsWith('north') ? i : [])));
  // The last ones, so that no sheet of Italy got another number.
  expect(Math.min(...sheets)).toBe(kinds.length - sheets.size);
  for (const [name, [sheet]] of Object.entries(rows))
    if (/^(P?n(home|plot|edge|man_|cow)|beech|alder)/.test(name)) expect(sheets.has(sheet), name).toBe(true);
});

test('only a town on a northern map calls for the theme', () => {
  for (const map of [...FREE_MAPS, ARRETIUM]) {
    expect(map.land, map.key).toBeUndefined();
    expect(themesOf(new Town(map))).not.toContain('north');
  }
  expect(themesOf(northTown())).toContain('north');
});

test('no player finds the test map in a list', () => {
  expect(FREE_MAPS.map(({ key }) => key)).not.toContain(NORTH_TEST.key);
});

test('a town in Italy asks for no sheet of the north, also right after a town that lies there', async () => {
  look(northTown(), NORTH_MIDDLE.x, NORTH_MIDDLE.y);
  await Bun.sleep(0);
  expect(asked).toContain('north');
  asked.clear();
  const names = look(asBackdrop(makeVillage()), 19, 24);
  await Bun.sleep(0);
  expect(asked).not.toContain('north');
  expect(names.filter((name) => rows[name] && isNorthern(name))).toEqual([]);
  expect(hasArt('home3_1_0_0')).toBe(true);
});

test('the northern town shows each group in every season, and never a picture that is not drawn', () => {
  const before = missingSprites.size;
  const all = new Set<string>();
  // The town, and the bank of the river.
  for (const month of [1.8, 4.5, 7.7, 10.35])
    for (const [x, y] of [
      [NORTH_MIDDLE.x, NORTH_MIDDLE.y],
      [NORTH_RIVER.x, NORTH_RIVER.y],
      [44, 26],
      [51, 27],
    ])
      for (const name of look(northTown(month), x, y)) all.add(name);
  expect(missingSprites.size).toBe(before);
  const names = [...all];
  for (const kind of [
    ...['nlong_', 'nbrewhouse_', 'beech_', 'alder_', 'nwillow_', 'ngrove_', 'nedge_', 'nunder_'],
    ...[
      'nlogroad_',
      'npool_',
      'nlitter_',
      'temple_',
      'plot_',
      'home0_',
      'home1s_',
      'home2_',
      'home3_',
      'home4_',
    ],
    ...['Pngoose', 'Pncow', 'Pnbeaver'],
  ])
    expect(
      names.some((name) => name.startsWith(kind)),
      kind,
    ).toBe(true);
  // All four looks of a tree, and no tree of Italy.
  for (const stage of [1, 2, 3, 4])
    expect(names.some((name) => name.startsWith(`beech_${stage}_`))).toBe(true);
  expect(
    names.filter((name) => /^(oak|pine|olive|cypress|fruit|grove|macchia|pinegrove)_/.test(name)),
  ).toEqual([]);
});

test('spring comes between the bare trees and the green ones', () => {
  const year = Array.from({ length: 24 }, (_, i) => northLook(i / 2));
  expect(year.filter((stage, i) => stage !== year[i - 1])).toEqual([3, 4, 1, 2, 3]);
});

test('rain stands in the ruts in autumn, there is ice in winter, and in summer they are dry', () => {
  const t = northTown();
  const v = newView();
  draw(v, t);
  const all = Array.from({ length: t.map.size ** 2 }, (_, i) =>
    far.lyingAt(v, t, i % t.map.size, Math.floor(i / t.map.size)),
  );
  const at = (place: number) => all.flatMap((one) => one?.nameAt(place) ?? []);
  expect(at(10).some((name) => name.startsWith('npool_1'))).toBe(true);
  expect(at(0.5).some((name) => name.startsWith('npool_2'))).toBe(true);
  expect(at(6.5).every((name) => name.startsWith('nlogroad'))).toBe(true);
});

test('the ground has the colours of its land, and that of Italy stays as it was', () => {
  const [italy, north] = [groundColours(6.5), groundColours(6.5, far.colours)];
  expect(north.rows).toBe(italy.rows);
  expect(north.colours).not.toEqual(italy.colours);
  expect(groundColours(6.5, undefined)).toEqual(italy);
});

test('the rules do not know where a map lies', () => {
  const [north, south] = [NORTH_TEST, { ...NORTH_TEST, land: undefined }].map((map) => {
    const t = new Town(map, structuredClone(northTown().state));
    for (let i = 0; i < 3 * MONTH; i++) t.step();
    return JSON.stringify(t.state);
  });
  expect(north).toBe(south);
});

test('people in the north are Romans, in Roman homes', async () => {
  const taken = Object.keys(rows).filter((name) => northName(name) !== name);
  for (const name of taken) expect(name).toMatch(/^(brewhouse|farmhouse|fallingoak)_/);
  // The homes and people that were drawn for this land rest. No page carries them.
  const needed = neededSheets(rows, kinds, await wordsOfCode(), workTables());
  const resting = kinds.flatMap((kind, i) => (kind === 'northRest' ? i : []));
  expect(resting.length).toBeGreaterThan(0);
  for (const sheet of resting) expect(needed.has(sheet)).toBe(false);
  expect(kinds[rows.nhome4_1_0_0[0]]).toBe('northRest');
  expect(kinds[rows.Pnman_0_0[0]]).toBe('northRest');
});

test('no tree of Italy stands on a northern mountain', () => {
  const t = new Town({ ...HEIGHTS, land: 'north' }, 'test');
  const v = newView();
  draw(v, t, 30);
  // Every tree there changes with the year, so each has a name.
  const named = new Map(
    v.ground.blocks.flatMap(({ seasonal }) => seasonal.map((one) => [one.sprite, one.name])),
  );
  const trees = v.ground.blocks.flatMap(({ trees }) => trees.map(({ sprite }) => named.get(sprite)));
  expect(trees.length).toBeGreaterThan(20);
  for (const name of trees) expect(name).toMatch(/^(beech|alder|noak|nwillow|nhazel|nyoung|ngrove|nedge)_/);
});

test('each tree and each animal of the north has its card', () => {
  const t = northTown();
  const met = new Set<string>();
  for (const name of Object.keys(rows)) {
    const what = far.thingOf(name);
    if (what) met.add(what);
  }
  expect([...met].sort()).toEqual(Object.keys(NORTH_CARDS).sort());
  for (const name of look(t, NORTH_MIDDLE.x, NORTH_MIDDLE.y))
    if (
      /^(beech|alder|noak|nwillow|nhazel|ngrove|nedge|nyoung|Pnc|Png|Pnbeav)/.test(name) &&
      !/^Pngirl|^Pngoosew|^Pncold/.test(name)
    )
      expect(far.thingOf(name), name).toBeTruthy();
});

test('a picture of the handbook has the place of the picture that it shows', async () => {
  const t = northTown();
  showArtOf(t);
  const row = rows.nbrewhouse_1_0_0;
  const picture = await bookPicture('brewhouse_1_0_0', () => true);
  expect([picture!.left, picture!.top]).toEqual([row[5], row[6]]);
});

test('the first snow calls for the roofs of the north too, also in the complete game', () => {
  snowsIn(NORTH_TEST);
  const bring = spyOn(farRoofs!, 'bring').mockImplementation(async () => {});
  roofPicture();
  expect(bring).toHaveBeenCalled();
  bring.mockRestore();
});

test('a young willow and a young hazel have their own card, though they share a picture', () => {
  for (const tree of ['beech', 'noak', 'alder', 'nwillow', 'nhazel'] as const)
    expect(far.cardOf(tree)).toBe(far.thingOf(`${tree}_1_0_0`)!);
  const t = northTown();
  const v = newView();
  showArtOf(t);
  v.centre(t, NORTH_RIVER.x, NORTH_RIVER.y);
  // A forester was here three years ago.
  t.state.freePlay!.felled = Object.fromEntries(
    [...t.map.terrain.keys()].map((tile) => [tile, t.month() - 40]),
  );
  t.rebuild(true);
  draw(v, t, 12);
  const young = v.ground.blocks
    .flatMap(({ seasonal }) => seasonal)
    .filter(({ name }) => name?.startsWith('nyoung'));
  const cards = new Set(young.map(({ what }) => what));
  expect(cards).toContain('willow');
  expect(cards).toContain('alder');
});

test('a pool takes its colour again with each picture', () => {
  const pool = new Sprite();
  const nameAt = (place: number) => (place > 11 ? 'npool_2_0_0' : 'npool_1_0_0');
  const block = { seasonal: [{ sprite: pool, nameAt, name: undefined }] } as unknown as Parameters<
    typeof dressForSeason
  >[0];
  dressForSeason(block, 10);
  const rain = pool.tint;
  expect(rain).not.toBe(0xffffff);
  dressForSeason(block, 11.5);
  expect(pool.tint).toBe(0xffffff);
  dressForSeason(block, 10);
  expect(pool.tint).toBe(rain);
});
