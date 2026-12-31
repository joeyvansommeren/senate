import { expect, test } from 'bun:test';
import { LAND_KINDS, OFFERS } from '../src/data/freePlay';
import { LOAD } from '../src/data/goods';
import { COMUM, FAESULAE, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { ROCK_FIELDS } from '../src/data/rockFields';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { lowGround } from '../src/sim/flood';
import { gapTo, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { isHill, layPress, plantsOf } from '../src/sim/groves';
import { yieldAt } from '../src/sim/land';
import { newStreetFor } from '../src/sim/nearPlaces';
import { fieldAt, landAt } from '../src/sim/pitLand';
import { loadTown, saveTown } from '../src/sim/save';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { GuideStep } from '../src/sim/types';
import { compareFuture, TownLaw } from './law';
import { NEIGHBOURS } from './placeLaw';
import { followGuide, playFree } from './players/free';
import { varied } from './players/starts';

test('adding Faesulae preserves the three free maps and their rock fields', () => {
  // Recorded before adding the fourth map, at 47d3cbbc. Include the markers and named places.
  const hashes = [VALLEY, RIVER_MOUTH, COMUM].map((map) =>
    Bun.hash.crc32(JSON.stringify([map, ROCK_FIELDS[map.key]])),
  );
  expect(hashes).toEqual([2372670083, 3034572467, 2544403138]);
});

test('faesulae: new free towns keep the work year, two streets and contracts across a save', () => {
  for (const level of ['calm', 'roman', 'stern'] as const) {
    const town = new Town(FAESULAE, 'freePlay', level);
    const copy = loadTown(saveTown(town)).town!;
    expect(copy.map.key).toBe(FAESULAE.key);
    for (const key of ['trust', 'twoStreets', 'contracts'] as const) {
      expect(town.rules[key]).toBe(true);
      expect(town.state.freePlay![key]).toBeDefined();
      expect(copy.state.freePlay![key]).toEqual(town.state.freePlay![key]);
    }
    // The rich houses took the place of the one patron.
    expect(town.rules.elite).toBe(true);
    expect(town.state.freePlay!.patron).toBeUndefined();
  }
});

for (const [offer, { tool }] of OFFERS[FAESULAE.key].entries())
  test(`faesulae: the guide actually starts with ${tool} and the town reopens`, () => {
    const t = varied(new Town(FAESULAE, 'freePlay'), offer);
    const log = playFree(t, 4, offer);
    expect(log.built.find((kind) => LAND_KINDS.includes(kind))).toBe(tool);
    expect(compareFuture(t, 50)).toBeUndefined();
  });

function until(t: Town, wanted: (step: GuideStep) => boolean) {
  const log = { tasks: [], built: [] };
  while (t.state.tick < 7 * MONTH) {
    if (t.state.tick % 100 === 0) {
      const step = guide(t);
      if (step && wanted(step)) return step;
      followGuide(t, 0, log);
    }
    t.step();
  }
  throw new Error(JSON.stringify(guide(t)));
}

test('faesulae: before the first street and the conduit the guide explains the slope and the lake', () => {
  const t = varied(new Town(FAESULAE, 'freePlay'), 2);
  expect(guide(t)?.say).toContain('uphill');
  expect(until(t, (step) => step.id === 'conduit').say).toContain('high lake');
});

test('faesulae: a street one tile too long takes the only pit off the list, also after loading', () => {
  const t = varied(new Town(FAESULAE, 'freePlay'), 1);
  const first = until(t, (step) => step.id === 'land');
  const pit = first.offers!.find(({ tool }) => tool === 'claypit')!;
  expect(t.pave(newStreetFor(t, 'claypit', pit.place)!)).toBe(true);
  const last = tileAt(t, 6, 23);
  expect(t.pave([last])).toBe(true);
  const blocked = guide(t)!;
  expect(blocked.offers!.map(({ tool }) => tool)).toEqual(['sheep', 'pigs']);
  expect(blocked.task).not.toContain('clay');
  expect(guide(loadTown(saveTown(t)).town!)).toEqual(blocked);
  expect(t.undo()).toBe(true);
  expect(guide(t)!.offers).toContainEqual({ tool: 'claypit', place: pit.place });
});

test('faesulae: the stalled tower points to the bank and removing one tile gives a working pit', () => {
  const t = varied(new Town(FAESULAE, 'freePlay'), 1);
  const first = until(t, (step) => step.id === 'land');
  const pit = first.offers!.find(({ tool }) => tool === 'claypit')!;
  const last = tileAt(t, 6, 23);
  expect(t.pave([...newStreetFor(t, 'claypit', pit.place)!, last])).toBe(true);
  const stuck = until(
    t,
    (step) => step.id === 'conduit' && (step.tool === 'claypit' || step.place === t.map.places.clay),
  );
  expect(stuck.place).toBe(t.map.places.clay!);
  expect(stuck.tool).toBeUndefined();
  expect(stuck.task).toContain('Make room');
  expect(t.remove(last)).toBe(true);
  // A new home took the east side. We can still build at the marker on the west.
  const open = guide(t)!;
  expect(open.tool).toBe('claypit');
  expect(t.place('claypit', ...xyOf(t, open.place!))).toBeTruthy();
  const tower = t.state.blds.find((b) => b.kind === 'conduit')!;
  playFree(t, 8);
  expect(tower.work!.got.clay).toBe(2 * LOAD);
  // The timber arrives later than the clay. The tower takes another two months to mend.
  playFree(t, 4);
  expect(tower.work!.done).toBe(2);
});

test('faesulae: a press on the spur plants vines where the quarry could dig', () => {
  const t = new Town(FAESULAE, 'freePlay');
  t.pave(Array.from({ length: 15 }, (_, j) => (28 + j) * FAESULAE.size + 10));
  const press = layPress(t, 'winePress', 11, 41)!;
  const shared = plantsOf(t, press.id).filter(
    (tile) => isHill(t, tile) && fieldAt(t.map, tile)?.rock === 'sandstone',
  );
  expect(shared.length).toBeGreaterThan(0);
  expect(shared.every((tile) => landAt(t, tile) === 'held')).toBe(true);
  expect(t.undo()).toBe(true);
  expect(shared.every((tile) => landAt(t, tile) === 'free')).toBe(true);
});

test('faesulae: reaching the first good field costs pasture or eight extra street tiles', () => {
  const t = varied(new Town(FAESULAE, 'freePlay'), 3);
  const { terrain } = t.map;
  const field = new Set(tilesIn(t, 27, 31, 5));
  expect([...field].every((tile) => terrain[tile] === TERRAIN.farmland)).toBe(true);
  const meadow = new Set([...terrain.keys()].filter((tile) => terrain[tile] === TERRAIN.meadow));
  const short = gapTo(t, field)!;
  const round = gapTo(t, field, meadow)!;
  expect(short).toHaveLength(27);
  expect(short.filter((tile) => meadow.has(tile))).toHaveLength(13);
  expect(round).toHaveLength(35);
  expect(round.some((tile) => meadow.has(tile))).toBe(false);
  const money = t.state.money;
  // Both roads serve the same fold near the kiln. At the edge of its reach every tile matters.
  for (const [road, price, wool] of [
    [short, 54, 112],
    [round, 70, 120],
  ] as const) {
    expect(t.pave(road)).toBe(true);
    expect(t.state.money).toBe(money - price);
    expect(placeProblem(t, 'sheep', 9, 29)).toBeUndefined();
    expect(yieldAt(t, 'sheep', 9, 29)?.units).toBe(wool);
    expect(t.undo()).toBe(true);
    expect(t.state.money).toBe(money);
  }
  expect(gapTo(t, new Set(tilesIn(t, 6, 22, 2)))).toHaveLength(8);
  expect(gapTo(t, new Set(tilesIn(t, 30, 51, 2)))).toHaveLength(50);
});

test('faesulae: the river reaches the lower fields and leaves the first meadow and springs alone', () => {
  const { size, terrain } = FAESULAE;
  const low = [...lowGround(FAESULAE)];
  expect(low.every((tile) => Math.floor(tile / size) >= 49)).toBe(true);
  expect(low.filter((tile) => terrain[tile] === TERRAIN.farmland)).toHaveLength(27);
});

test('faesulae: the book admits Pisae and Cortona, and catches a third neighbour', () => {
  const t = new Town(FAESULAE, 'freePlay');
  const law = new TownLaw(t, [NEIGHBOURS]);
  expect(Object.keys(t.state.freePlay!.trade.orders)).toEqual(['pisae', 'cortona']);
  expect(law.check(true)).toEqual([]);
  t.state.freePlay!.trade.orders.clavenna = {};
  expect(law.check(true)).toEqual(['neighbours: the trading book names the wrong neighbours']);
});
