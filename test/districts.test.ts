import { expect, test } from 'bun:test';
import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { QUARTERS } from '../src/data/districts';
import { FIRE } from '../src/data/fire';
import { MODES } from '../src/data/modes';
import { DISTRICT } from '../src/data/text/blocks';
import { beautyOf } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { buildBeds, buildFountains, proposeBeds, proposeFountains } from '../src/sim/districtPlans';
import {
  districtReport,
  districtsOf,
  nameDistrict,
  nextName,
  removeDistrict,
  suggestDistrict,
} from '../src/sim/districts';
import { tilesIn, tilesOf } from '../src/sim/ground';
import { buildAgain, burnDown, clearRuin } from '../src/sim/ruins';
import { potter } from './beauty-town';
import { put } from './small-valley';

function town() {
  const { t, at, conduit } = potter();
  Object.defineProperty(t, 'rules', { value: { ...MODES.freePlay, blocks: true } });
  return { t, at, conduit };
}

test('choose a unique Roman name, or give your own. Undo gives the tiles back', () => {
  const { t } = town();
  expect(nameDistrict(t, 'Via Lata', [0, 0, 1])).toBe('');
  expect(nameDistrict(t, 'VIA  LATA', [2])).toBe(DISTRICT.used);
  expect(nameDistrict(t, 'Neighbour', [1, 2])).toBe(DISTRICT.ground);
  expect(nextName(t)).toBe(QUARTERS[1]);
  expect(t.undo()).toBe(true);
  expect(t.state.freePlay!.districts).toBeUndefined();
  for (const [i, name] of QUARTERS.entries()) {
    expect(nextName(t)).toBe(name);
    expect(nameDistrict(t, name, [i])).toBe('');
  }
  expect(nextName(t)).toBe('');
  expect(nameDistrict(t, 'De Markt', [34])).toBe('');
});

test('a shared well suggests a quarter. Count pantries, warm roofs, qualities, beauty and the common need there', () => {
  const { t } = town();
  const well = put(t, 'well', 12, 19);
  well.site = 0;
  const pair = [put(t, 'plot', 10, 18), put(t, 'plot', 13, 18)];
  for (const [i, b] of pair.entries()) {
    Object.assign(b, { live: true, q: i, floors: i + 1, pantry: { grain: 3 }, heat: i * FIRE.warm });
  }
  t.rebuild();
  const tiles = suggestDistrict(t);
  expect([...pair, well].flatMap((b) => tilesOf(t, b)).every((i) => tiles.includes(i))).toBe(true);
  expect(nameDistrict(t, nextName(t), tiles)).toBe('');
  const district = districtsOf(t)[0];
  expect(suggestDistrict(t)).toHaveLength(0);
  expect(districtReport(t, district)).toMatchObject({
    people: 30,
    quality: [1, 1, 0, 0, 0],
    food: 2,
    warm: 1,
    most: ['food', 2],
    beauty: 'Plain',
  });
});

test('a food round can join two homes without a well, but cannot take named ground', () => {
  const { t, at } = town();
  const shop = put(t, 'food', 12, 19);
  const homes = [put(t, 'plot', 10, 18), put(t, 'plot', 13, 18)];
  t.state.beats = [];
  const street = [10, 11, 12, 13, 14].map((x) => at(x, 20));
  t.addBeat([...street, ...street.slice(1, -1).reverse()]);
  const tiles = suggestDistrict(t);
  expect([shop, ...homes].flatMap((b) => tilesOf(t, b)).every((i) => tiles.includes(i))).toBe(true);
  expect(nameDistrict(t, 'West', tilesOf(t, homes[0]))).toBe('');
  expect(suggestDistrict(t)).toEqual([]);
});

test('fountains share the supply, respect an existing basin and reverse together', () => {
  const { t, at, conduit } = town();
  const wells = [7, 17, 27].map((x) => Object.assign(put(t, 'well', x, 19), { site: 0 }));
  // One Plain home beside each, and a well that nobody needs.
  const homes = [8, 18, 28].map((x) => Object.assign(put(t, 'plot', x, 18), { live: true, q: 1, floors: 2 }));
  const spare = Object.assign(put(t, 'well', 9, 21), { site: 0 });
  t.rebuild();
  expect(placePiece(t, 'pool', at(12, 18))).toBeTruthy();
  nameDistrict(
    t,
    'Quay',
    [...wells, ...homes, spare].flatMap((b) => tilesOf(t, b)),
  );
  const d = districtsOf(t)[0];
  const before = t.state.money;
  const plan = proposeFountains(t, d)!;
  expect(plan.ids).toEqual(wells.slice(0, 2).map((b) => b.id));
  expect(plan).toMatchObject({ homes: 2, all: 3 });
  expect(plan.coins).toBe(2 * (BUILDINGS.fountain.cost - BUILDINGS.well.cost));
  conduit.work!.done = 0;
  expect(buildFountains(t, plan)).toBe(false);
  conduit.work!.done = 2;
  t.state.money = t.creditLimit;
  expect(buildFountains(t, plan)).toBe(false);
  t.state.money = before;
  expect(buildFountains(t, plan)).toBe(true);
  expect(t.state.money).toBe(before - plan.coins);
  const kindAt = (x: number) => t.bld(t.buildingAt[at(x, 19)])?.kind;
  expect([7, 17, 27].map(kindAt)).toEqual(['fountain', 'fountain', 'well']);
  expect(t.bld(spare.id)?.kind).toBe('well');
  t.undo();
  expect(t.state.money).toBe(before);
  expect([7, 17, 27].map(kindAt)).toEqual(['well', 'well', 'well']);
});

test('one bed per home missing only Pleasant, with a real effect, a price and one undo', () => {
  const { t, at } = town();
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  t.pave(Array.from({ length: 10 }, (_, i) => at(8 + i, 12)));
  const homes = [8, 10, 12].map((x) => put(t, 'plot', x, 10));
  const water = put(t, 'fountain', 14, 11),
    shrine = put(t, 'shrine', 15, 11),
    baths = put(t, 'baths', 9, 13);
  // Cold baths would be one thing more that they miss.
  baths.heatedUntil = t.state.tick + 1;
  for (const home of homes) {
    Object.assign(home, {
      live: true,
      floors: 2,
      q: 2,
      at: { water: water.id, shrine: shrine.id, baths: baths.id },
      cloth: 5,
      meals: ['bread', 'beans', 'bread'],
    });
    Object.assign(home.got, { goods: 2, food: 2, watch: 2 });
  }
  homes[2].got.watch = 0;
  expect(placePiece(t, 'urn', at(9, 9))).toBeTruthy();
  expect(placePiece(t, 'trough', at(10, 9))).toBeTruthy();
  expect(beautyOf(t, homes[0])).toBe(2);
  nameDistrict(t, 'Roses', tilesIn(t, 7, 8, 7));
  const district = districtsOf(t)[0];
  const before = JSON.stringify(t.state);
  const plan = proposeBeds(t, district)!;
  expect(JSON.stringify(t.state)).toBe(before);
  // One bed stands between the two, so nobody pays for a second one.
  expect(plan.pieces).toHaveLength(1);
  expect(plan.coins).toBe(PIECES.herbs.coins);
  expect(plan).toMatchObject({ homes: 2, all: 2 });
  homes[0].got.food = 0;
  expect(buildBeds(t, plan)).toBe(false);
  homes[0].got.food = 2;
  expect(buildBeds(t, plan)).toBe(true);
  expect(beautyOf(t, homes[0])).toBe(3);
  t.undo();
  expect(beautyOf(t, homes[0])).toBe(2);
  expect(piecesOf(t)).toHaveLength(2);
});

test('a district gets another name or other ground, or goes, and each of them is one Undo', () => {
  const { t } = town();
  nameDistrict(t, 'Velabrus', [1, 2]);
  nameDistrict(t, 'Tuscus', [3]);
  const [first] = districtsOf(t);
  expect(nameDistrict(t, 'TUSCUS', first.tiles, first)).toBe(DISTRICT.used);
  expect(nameDistrict(t, 'Velabrus', [1, 3], first)).toBe(DISTRICT.ground);
  expect(nameDistrict(t, 'velabrus', [1, 2, 4], first)).toBe('');
  expect(districtsOf(t)).toEqual([
    { name: 'velabrus', tiles: [1, 2, 4] },
    { name: 'Tuscus', tiles: [3] },
  ]);
  removeDistrict(t, districtsOf(t)[0]);
  expect(districtsOf(t).map(({ name }) => name)).toEqual(['Tuscus']);
  t.undo();
  t.undo();
  expect(districtsOf(t)[0]).toEqual({ name: 'Velabrus', tiles: [1, 2] });
});

test('homes that burn or go leave the ground and its name, and the numbers stay whole', () => {
  const { t, at } = town();
  const home = Object.assign(put(t, 'plot', 10, 18), { live: true, floors: 2, q: 1 });
  nameDistrict(t, 'Velabrus', tilesOf(t, home));
  t.remove(at(10, 18));
  expect(districtReport(t, districtsOf(t)[0])).toMatchObject({ people: 0, food: null, beauty: null });
  expect(proposeFountains(t, districtsOf(t)[0])?.ids).toEqual([]);
  expect(proposeBeds(t, districtsOf(t)[0])?.pieces).toEqual([]);
  t.undo();
  expect(districtReport(t, districtsOf(t)[0]).people).toBe(20);
});

test('a family belongs to its district through a fire and rebuilding, until the ruin is cleared', () => {
  const { t, at } = town();
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, { live: true, floors: 3, site: 0 });
  nameDistrict(t, 'Olives', tilesOf(t, home));
  const report = () => districtReport(t, districtsOf(t)[0]);
  burnDown(t, home);
  expect(report()).toMatchObject({ people: 30, tents: 30, fire: at(10, 18) });
  const site = buildAgain(t, home.id)!;
  expect(site).toBeTruthy();
  expect(report()).toMatchObject({ people: 30, tents: 30, fire: at(10, 18) });
  site.site = 0;
  expect(report()).toMatchObject({ people: 30, tents: 0, fire: undefined });
  t.undo();
  clearRuin(t, home.id);
  expect(report().people).toBe(0);
});
