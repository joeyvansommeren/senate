import { expect, test } from 'bun:test';
import type { PieceKind } from '../src/data/beauty';
import { BAD_MONTHS } from '../src/data/homes';
import { TREES } from '../src/data/land';
import { TERRAIN } from '../src/data/terrain';
import { MONTH, SCHEDULE } from '../src/data/year';
import {
  beautyAt,
  beautyDetails,
  beautyOf,
  beautyWord,
  bestView,
  gradeOf,
  pictureLevel,
} from '../src/sim/beauty';
import { pieceAt, placePiece, removePieceAt } from '../src/sim/beautyBuildings';
import { tileAt, waterUsed } from '../src/sim/ground';
import { missingNeeds, stepHome } from '../src/sim/homes';
import { streetLevel } from '../src/sim/streets';
import { Town } from '../src/sim/town';
import { growTrees, woodmanArrives } from '../src/sim/trees';
import type { Bld, Walker } from '../src/sim/types';
import { potter } from './beauty-town';
import { put, SMALL, settlers, valley } from './small-valley';

test('the four words have three exact thresholds', () => {
  expect([-5, 2, 3, 5, 6, 9, 10, 15].map(beautyWord)).toEqual([
    'Plain',
    'Plain',
    'Pleasant',
    'Pleasant',
    'Fine',
    'Fine',
    'Splendid',
    'Splendid',
  ]);
});

test('one best tile of the building counts water, height and four standing trees, in free play only', () => {
  const map = structuredClone(SMALL);
  const at = (x: number, y: number) => y * map.size + x;
  map.height[at(5, 19)] = 1;
  map.terrain[at(8, 16)] = TERRAIN.water;
  for (const y of [16, 17, 18, 19]) map.terrain[at(8, y + 1)] = TERRAIN.wood;
  // Without the house of the potter, because its kiln smokes.
  map.fixed = [];
  const free = new Town(map, 'freePlay');
  const store = { kind: 'store', x: 3, y: 17 } as Bld;
  expect(beautyAt(free, at(5, 19))).toBe(3);
  expect(beautyAt(free, at(4, 19))).toBe(0);
  expect(beautyOf(free, store)).toBe(3);
  expect(bestView(free, store)).toBe(at(5, 19));
  expect(beautyAt(new Town(map, 'story'), at(5, 19))).toBe(0);
});

test('one best grade per family, its last tile, and the next tile', () => {
  const t = valley('freePlay');
  settlers(t, 6);
  const at = (x: number, y = 10) => tileAt(t, x, y);
  const lay = (kind: PieceKind, x: number, y = 10) => expect(placePiece(t, kind, at(x, y))).toBeTruthy();
  lay('herbs', 10);
  expect([beautyAt(t, at(13)), beautyAt(t, at(14))]).toEqual([1, 0]);
  for (let x = 11; x < 14; x++) lay('herbs', x);
  expect([beautyAt(t, at(18)), beautyAt(t, at(19))]).toEqual([2, 0]);
  for (let x = 10; x < 14; x++) for (const y of [11, 12]) lay('herbs', x, y);
  expect(beautyAt(t, at(18))).toBe(2);
  lay('clippedBird', 14);
  expect([beautyAt(t, at(21)), beautyAt(t, at(22))]).toEqual([3, 0]);
  lay('cypress', 17);
  expect(beautyAt(t, at(18))).toBe(4);
  t.remove(at(14));
  expect(beautyAt(t, at(18))).toBe(3);
  t.undo();
  expect(beautyAt(t, at(18))).toBe(4);
});

test('thirty copies are no better than four and a break can leave two weaker groups', () => {
  const { t, at } = potter();
  for (let i = 0; i < 30; i++) placePiece(t, 'plane', at(5 + (i % 10), 6 + Math.floor(i / 10)));
  expect(beautyAt(t, at(10, 6))).toBe(2);
  for (let x = 6; x < 11; x++) placePiece(t, 'herbs', at(x, 12));
  expect(beautyDetails(t, at(8, 12))!.families.garden).toBe(2);
  t.remove(at(8, 12));
  expect(beautyDetails(t, at(8, 12))!.families.garden).toBe(1);
  t.undo();
  expect(beautyDetails(t, at(8, 12))!.families.garden).toBe(2);
});

test('the 2 and 3 tile courts count from their far side and reveal the smaller grade after removal', () => {
  const { t, at } = potter();
  expect(gradeOf(t, placePiece(t, 'arbour', at(4))!)).toBe(2);
  expect(beautyAt(t, at(10))).toBe(2);
  placePiece(t, 'herbs', at(11));
  placePiece(t, 'orchard', at(14));
  expect(beautyAt(t, at(23))).toBe(3);
  expect(beautyAt(t, at(11))).toBe(3);
  expect(t.remove(at(16, 12))).toBe(true);
  expect(beautyAt(t, at(11))).toBe(1);
  expect(beautyAt(t, at(10))).toBe(2);
  t.undo();
  expect(beautyAt(t, at(11))).toBe(3);
});

test('a tree lost and grown again changes only its neighbours', () => {
  const map = structuredClone(SMALL);
  for (let i = 0; i < 4; i++) map.terrain[i] = TERRAIN.wood;
  const t = new Town(map, 'freePlay');
  expect(beautyAt(t, 0)).toBe(1);
  const w = { place: 3, left: 2, path: [3] } as Walker;
  woodmanArrives(t, w);
  expect(beautyAt(t, 0)).toBe(0);
  expect(beautyAt(t, map.size - 1)).toBe(0);
  t.state.tick = TREES.growsIn * MONTH;
  growTrees(t);
  expect(beautyAt(t, 0)).toBe(1);
});

test('a cart way, a pit, pigs and rubble each spoil once, and their removal heals the view', () => {
  const { t, at, conduit } = potter();
  expect(beautyDetails(t, at(10, 20))!.spoils).toEqual(['carts']);
  expect(beautyAt(t, at(10, 20))).toBe(-1);
  const pit = put(t, 'claypit', 5, 21);
  // The kiln of the potter smokes here already.
  expect(beautyAt(t, at(5, 21))).toBe(-4);
  pit.site = 0;
  const pigs = put(t, 'pigs', 11, 21);
  pigs.site = 0;
  conduit.work!.done = 0;
  t.rebuild();
  expect(beautyDetails(t, at(8, 21))!.spoils).toEqual(['smoke', 'pigs', 'pit', 'carts']);
  expect(beautyAt(t, at(8, 21))).toBe(-8);
  expect(beautyAt(t, at(34, 18))).toBe(-2);
  conduit.work!.done = 1;
  t.remove(at(11, 21));
  expect(beautyAt(t, at(8, 21))).toBe(-6);
  expect(beautyAt(t, at(34, 18))).toBe(0);
  t.undo();
  expect(beautyAt(t, at(8, 21))).toBe(-8);
  t.remove(at(16, 20));
  expect(beautyDetails(t, at(8, 21))!.spoils).not.toContain('carts');
});

test('a wall cuts smoke to one on its side only. A second kiln cannot double the smoke', () => {
  const { t, at } = potter();
  const kiln = put(t, 'kiln', 12, 18);
  const other = put(t, 'kiln', 10, 18);
  for (const k of [kiln, other]) Object.assign(k, { site: 0, fire: { ticksLeft: 300 } });
  t.rebuild();
  const smoke = (x: number, y = 18) => beautyDetails(t, at(x, y))!.spoils.includes('smoke');
  expect(beautyAt(t, at(12, 18))).toBe(-3);
  expect(smoke(15)).toBe(true);
  const a = at(13, 18),
    b = at(14, 18);
  const wall = placePiece(t, 'wall', b, a)!;
  expect(pieceAt(t, a, b)).toBe(wall);
  expect(pieceAt(t, b)).toBeUndefined();
  expect([smoke(14), smoke(15), smoke(15, 19), smoke(12, 16)]).toEqual([true, false, true, true]);
  expect(placePiece(t, 'paintedWall', a, b)).toBeNull();
  expect(removePieceAt(t, b, a)).toBe(true);
  expect(smoke(15)).toBe(true);
  t.undo();
  expect(smoke(15)).toBe(false);
  // Between two fires and in a pause too, like the clean air of a home. The word of a street does not come and go.
  t.pause(kiln.id, true);
  delete kiln.fire;
  expect(smoke(14)).toBe(true);
  t.remove(at(12, 18));
  t.remove(at(10, 18));
  expect(smoke(14)).toBe(false);
});

test('Pleasant paves the street and Fine changes only four pictures, without changing the saved street', () => {
  const { t, at } = potter();
  const street = at(13, 20);
  const well = put(t, 'well', 13, 19);
  expect(streetLevel(t, street)).toBe(0);
  placePiece(t, 'orchard', at(10, 15));
  placePiece(t, 'plane', at(13, 17));
  expect(streetLevel(t, street)).toBe(2);
  expect(pictureLevel(t, well)).toBe(0);
  for (const x of [13, 14, 15]) placePiece(t, 'cypress', at(x, 16));
  placePiece(t, 'pool', at(14, 17));
  placePiece(t, 'urn', at(15, 17));
  expect(beautyOf(t, well)).toBe(6);
  for (const kind of ['well', 'fountain', 'watch', 'shrine'] as const)
    expect(pictureLevel(t, { ...well, kind })).toBe(1);
  expect(pictureLevel(t, { ...well, kind: 'store' })).toBe(0);
  t.undo();
  expect(pictureLevel(t, well)).toBe(0);
  expect(t.state.roads[street]).toBe(1);
});

test('only new free play towns add a need, and only for Comfortable homes', () => {
  const { t, at } = potter();
  const home = put(t, 'plot', 10, 18);
  expect(missingNeeds(t, home, 2)).not.toContain('pleasant');
  expect(missingNeeds(t, home, 3)).toContain('pleasant');
  placePiece(t, 'orchard', at(10, 14));
  expect(missingNeeds(t, home, 3)).not.toContain('pleasant');
  t.undo();
  t.state.freePlay!.pleasant = false;
  expect(missingNeeds(t, home, 3)).not.toContain('pleasant');
  const story = valley();
  expect(missingNeeds(story, put(story, 'plot', 10, 18), 3)).not.toContain('pleasant');
  expect(placePiece(story, 'herbs', at(10, 14))).toBeNull();
});

test('a Decent home with every other need can rise and falls only after the usual bad months', () => {
  const t = valley('freePlay');
  settlers(t, 6);
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
  const fountain = put(t, 'fountain', 10, 19);
  const home = put(t, 'plot', 11, 18);
  Object.assign(home, { live: true, q: 2, floors: 2, cloth: 3, meals: ['bread', 'pork', 'bread'] });
  Object.assign(home.at, { water: fountain.id, shrine: 1, baths: 1 });
  Object.assign(home.got, { goods: 2, food: 2, watch: 2 });
  const judge = () => stepHome(t, home, SCHEDULE.judge + ((home.id * 7) % SCHEDULE.judgeSpread));
  expect(missingNeeds(t, home, 3)).toEqual(['pleasant']);
  judge();
  expect(home.q).toBe(2);
  placePiece(t, 'orchard', tileAt(t, 10, 14));
  judge();
  expect(home.q).toBe(3);
  t.undo();
  for (let i = 0; i < BAD_MONTHS - 1; i++) judge();
  expect(home.q).toBe(3);
  judge();
  expect(home.q).toBe(2);
});

test('five families together make a Splendid place without changing the map or the town on a query', () => {
  const { t, at } = potter();
  placePiece(t, 'orchard', at(6, 8));
  for (let x = 10; x < 14; x++)
    for (const [j, kind] of (['cypress', 'pool', 'urn'] as const).entries())
      expect(placePiece(t, kind, at(x, 8 + j))).toBeTruthy();
  placePiece(t, 'trophy', at(10, 11));
  const before = JSON.stringify(t.state);
  const details = beautyDetails(t, at(10));
  expect(details).toMatchObject({
    points: 10,
    word: 'Splendid',
    families: { garden: 3, street: 2, water: 2, stone: 2, memory: 1, sacred: 0 },
  });
  expect(JSON.stringify(t.state)).toBe(before);
  t.undo();
  expect(beautyWord(beautyAt(t, at(10)))).toBe('Fine');
});

test('a dry court on high ground cannot take water from one within the reach of the tower', () => {
  const map = structuredClone(SMALL);
  map.height[8] = 1;
  const t = new Town(map, 'freePlay');
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
  expect(placePiece(t, 'flowerRing', 7)).toBeNull();
  const high = placePiece(t, 'pool', 8)!;
  expect(gradeOf(t, high)).toBe(0);
  expect(gradeOf(t, placePiece(t, 'pool', 9)!)).toBe(1);
  expect(waterUsed(t)).toBe(1);
});
