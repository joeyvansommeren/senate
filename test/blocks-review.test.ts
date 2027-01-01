// What a strict reader found in blocks and districts. Each test failed before its repair.
import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { DISTRICT } from '../src/data/text/blocks';
import { isPleasant } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { councilOf, stepCouncil } from '../src/sim/council';
import { buildBeds, buildFountains, proposeBeds, proposeFountains } from '../src/sim/districtPlans';
import { districtReport, districtsOf, nameDistrict } from '../src/sim/districts';
import { tilesOf } from '../src/sim/ground';
import { homesOn } from '../src/sim/rounds';
import type { Bld } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { potter } from './beauty-town';
import { Steward, TRADES } from './players/steward';
import { put } from './small-valley';

/** Three homes, a well and a food shop on a street that leads to the gate. */
function street() {
  const { t, at, store } = potter();
  Object.defineProperty(t, 'rules', { value: { ...MODES.freePlay, blocks: true } });
  t.pave(Array.from({ length: 29 }, (_, i) => at(3 + i, 16)));
  t.pave([at(9, 17), at(9, 18), at(9, 19)]);
  const homes = [12, 14, 18].map((x) =>
    Object.assign(put(t, 'plot', x, 14), { live: true, q: 2, floors: 3, site: 0 }),
  );
  const well = Object.assign(put(t, 'well', 16, 15), { site: 0 });
  const shop = Object.assign(put(t, 'food', 17, 15), { site: 0 });
  t.state.beats = [];
  t.rebuild();
  return { t, at, store, homes, shop, well };
}
/** The whole block, and a free place beside it on the same street. */
const FRAME = [12, 14, 19, 16] as const;
const BESIDE = [20, 14] as const;

test('a shop whose round goes out of the frame walks a round of its own in the copy', () => {
  const { t, at } = street();
  const long = Array.from({ length: 18 }, (_, i) => at(12 + i, 16));
  expect(t.addBeat([...long, ...long.slice(1, -1).reverse()])).toBeTruthy();
  const plan = proposeBlock(
    t,
    frameBlock(t, at(FRAME[0], FRAME[1]), at(FRAME[2], FRAME[3]))!,
    at(...BESIDE),
  )!;
  expect(plan.reach.food).toBe(3);
  expect(buildBlock(t, plan)).toBe(true);
  const shop = t.state.blds.filter((b) => b.kind === 'food').at(-1)!;
  const passed = homesOn(
    t,
    shop.beats.flatMap((id) => t.state.beats.find((b) => b.id === id)!.tiles),
  );
  expect(t.state.blds.slice(-5).filter((b) => b.kind === 'plot' && passed.has(b.id))).toHaveLength(3);
  t.undo();
  expect(t.state.beats).toHaveLength(1);
});

test('homes that no street joins to the gate are a warning: no family finds them', () => {
  const { t, at } = street();
  const block = frameBlock(t, at(FRAME[0], FRAME[1]), at(FRAME[2], FRAME[3]))!;
  expect(proposeBlock(t, block, at(20, 3))!.lost).toHaveLength(3);
  expect(proposeBlock(t, block, at(...BESIDE))!.lost).toHaveLength(0);
});

test('time that passes between the look and the click changes nothing that is built, so the click counts', () => {
  const { t, at, homes } = street();
  // Two homes without a well, so near that the old well has room for one of them, until its own homes grow.
  const plan = proposeBlock(t, frameBlock(t, at(12, 14), at(15, 16))!, at(...BESIDE))!;
  expect(plan.reach.water).toBe(1);
  for (const home of homes) home.floors = 4;
  t.state.money += 7;
  t.rebuild();
  expect(buildBlock(t, plan)).toBe(true);
});

/** Everything but Pleasant surroundings. */
function content(home: Bld) {
  Object.assign(home.got, { food: 3, goods: 3, yard: 3, watch: 3 });
  Object.assign(home, { cloth: 9, meals: ['bread', 'fish', 'bread'] });
  home.at.baths = home.at.shrine = home.at.water;
}
function district(t: ReturnType<typeof street>['t']) {
  const tiles = Array.from({ length: t.map.size ** 2 }, (_, i) => i).filter((i) => i % t.map.size < 25);
  expect(nameDistrict(t, 'Velabrus', tiles)).toBe('');
  return districtsOf(t)[0];
}

test('better wells are an answer to the council, which asked for a fountain, and Undo asks again', () => {
  const { t, homes, well } = street();
  Object.assign(t.state.freePlay!, { rank: COUNCIL.rank });
  stepCouncil(t);
  const council = councilOf(t)!;
  Object.assign(council, {
    state: 'asked',
    from: t.state.next,
    asks: [{ member: 'avillius', work: 'fountain', nth: 0, place: well.y * t.map.size + well.x + 4 }],
  });
  expect(buildFountains(t, proposeFountains(t, district(t))!)).toBe(true);
  stepCouncil(t);
  expect(council.state).toBe('taken');
  // The homes drink from it at once: nobody is without water for a day.
  expect(homes.map((home) => t.bld(t.bld(home.id)?.at.water)?.kind)).toEqual(Array(3).fill('fountain'));
  t.undo();
  stepCouncil(t);
  expect(council.state).toBe('asked');
  expect(t.bld(well.id)?.kind).toBe('well');
});

test('no bed is sold that leaves its home as Plain as before', () => {
  const { t, at, homes, well } = street();
  well.kind = 'fountain';
  homes.forEach(content);
  const plan = proposeBeds(t, district(t))!;
  // One bed is not enough for this home, so nobody pays for it.
  expect(plan).toMatchObject({ pieces: [], coins: 0, homes: 0, all: 1, problem: DISTRICT.noRoom });
  // With two other beautiful things in sight it is.
  expect(placePiece(t, 'plane', at(20, 15))).toBeTruthy();
  expect(placePiece(t, 'urn', at(17, 14))).toBeTruthy();
  const next = proposeBeds(t, plan.district)!;
  expect(next).toMatchObject({ homes: 1, problem: '' });
  expect(buildBeds(t, next)).toBe(true);
  expect(isPleasant(t, homes[2])).toBe(true);
});

test('nobody has to become Handsome, so that is not what a district misses', () => {
  const { t, at, homes, well } = street();
  const [, , home] = homes;
  well.kind = 'fountain';
  t.state.freePlay!.pleasant = false;
  content(home);
  home.q = 3;
  expect(nameDistrict(t, 'Velabrus', [at(home.x, home.y)])).toBe('');
  expect(districtReport(t, districtsOf(t)[0])).toMatchObject({ quality: [0, 0, 0, 1, 0], most: undefined });
});

test('any frame, any turn, any place in a real town on hills and a river: it builds what it says, and Undo is whole', () => {
  // A town of the test player in its third year, with walls, gardens and a bridge.
  for (const map of FREE_MAPS.slice(0, 2)) {
    const player = new Steward(map, TRADES.mixed, {}, 'roman');
    const { t } = player;
    while (t.month() < 40) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      t.step();
      t.news.length = 0;
    }
    // The rules of a town that knows salt or iron inherit from others, and a spread would lose all of those.
    Object.defineProperty(t, 'rules', { value: Object.create(t.rules, { blocks: { value: true } }) });
    t.state.money = 20000;
    let seed = 7;
    const random = (most: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % most;
    };
    const { size } = t.map;
    const homes = t.state.blds.filter((b) => b.kind === 'plot');
    let built = 0;
    for (let i = 0; i < 150; i++) {
      const { x, y } = homes[random(homes.length)];
      const from = Math.max(0, y - random(8)) * size + Math.max(0, x - random(8));
      const to = Math.min(size - 1, y + random(9)) * size + Math.min(size - 1, x + random(9));
      const block = frameBlock(t, from, to)!;
      const at = random(size) * size + random(size);
      const plan = proposeBlock(t, block, i % 3 ? at : from + 3 * (size + 1), random(4))!;
      const count = plan.buildings.length;
      if (plan.problem) continue;
      const { money, blds, roads, beats } = t.state;
      const before = JSON.stringify([blds.map((b) => b.id), roads, beats, t.state.freePlay!.pieces ?? []]);
      expect(buildBlock(t, plan)).toBe(true);
      built++;
      expect(money - t.state.money).toBeCloseTo(plan.cost.coins, 6);
      const fresh = t.state.blds.slice(-count || t.state.blds.length);
      // Each tile has one building, no street and nothing below it that is water.
      for (const b of fresh) for (const tile of tilesOf(t, b)) expect(t.buildingAt[tile]).toBe(b.id);
      for (const b of fresh) expect(tilesOf(t, b).some((tile) => t.state.roads[tile])).toBe(false);
      expect(isWhole(t.state, t.map)).toBe(true);
      t.undo();
      expect(t.state.money).toBeCloseTo(money, 6);
      const now = t.state;
      expect(
        JSON.stringify([now.blds.map((b) => b.id), now.roads, now.beats, now.freePlay!.pieces ?? []]) ===
          before,
      ).toBe(true);
    }
    expect(built).toBeGreaterThan(30);
  }
}, 60000);
