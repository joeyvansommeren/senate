// The coast is real (plan 38): kinds of water, who may stand where, and no ship over land.

import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { GUESTS, type Vessel } from '../src/data/posts';
import { WIDE_WATER } from '../src/data/shore';
import { DEEP, TERRAIN } from '../src/data/terrain';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { coastProblem, prepareCoast, searches } from '../src/sim/coast';
import { coastFronts, hasCoastTool, slideToWater } from '../src/sim/coastSites';
import { buildCrossing } from '../src/sim/crossingSites';
import { crossingOffers } from '../src/sim/crossings';
import { countMade } from '../src/sim/goods';
import { gapTo, inside, placeProblem, tileAt, tilesIn, whyNot, xyOf } from '../src/sim/ground';
import { fisheryAt } from '../src/sim/landing';
import { breakwaterOf, wayFromAnchor } from '../src/sim/offshore';
import { asksDues, duesAt, postStageDone } from '../src/sim/posts';
import { loadTown, saveTown } from '../src/sim/save';
import { findHomes } from '../src/sim/ships';
import { closedWater, isWharf, onMapOf, pilesOf, shoreSide, watersBefore } from '../src/sim/shoreSide';
import { hullProblem, orderHull } from '../src/sim/slip';
import { Town } from '../src/sim/town';
import { setTrade } from '../src/sim/trade';
import type { Bld, Kind, MapDef, Walker } from '../src/sim/types';
import { wayToEdge } from '../src/sim/water';
import { countWaters, hasWideWater, roomAt, waterAt } from '../src/sim/waters';
import { canSail, wayAlong } from '../src/sim/ways';
import { stagesOf } from '../src/sim/works';
import { LEVEL } from '../src/view/camera';
import { spriteName } from '../src/view/pictures';
import { portFloorAt, postCrew } from '../src/view/port';
import { quickEnough, watch } from './clock';
import { touches, view } from './hulls';

test('five kinds of water on a small map that one can read', () => {
  const rows = [
    'ssssssss........',
    'ssssssss..ww....',
    'ssssssss..ww....',
    'sssssssswwwww...',
    'sssssssswwwww...',
    'sssssssswwwww...',
    'ssssssss....ww..',
    'ssssssss....ww..',
    '............ww..',
    '..www.......ww..',
    '..www.......ww..',
    '..www...........',
    '................',
    'wwwwww..........',
    'wwwwww..........',
    '................',
  ];
  const size = rows.length;
  const signs: Record<string, number> = { s: TERRAIN.sea, w: TERRAIN.water, '.': TERRAIN.grass };
  const terrain = Uint8Array.from(rows.join(''), (sign) => signs[sign]);
  const map = { size, terrain, height: new Uint8Array(size * size) };
  const at = (x: number, y: number) => y * size + x;
  expect(waterAt(map, at(2, 2))).toBe('sea');
  expect(waterAt(map, at(9, 4))).toBe('river');
  expect(waterAt(map, at(10, 1))).toBe('stream');
  expect(waterAt(map, at(12, 9))).toBe('stream');
  // A pool, and a brook that leaves the map.
  expect(waterAt(map, at(3, 10))).toBe('closed');
  expect(waterAt(map, at(0, 13))).toBe('stream');
  expect(waterAt(map, at(0, 15))).toBeUndefined();
  expect(roomAt(map, at(3, 10))).toBe(3);
  expect(roomAt(map, at(0, 15))).toBe(0);
  // One step down in the river is a fall, and no boat goes over it.
  map.height.fill(1, at(0, 13), at(3, 13));
  map.height.fill(1, at(0, 14), at(3, 14));
  const fall = { ...map, terrain: terrain.slice() };
  expect(waterAt(fall, at(4, 13))).toBe('closed');
});

test('the water of the real maps', () => {
  const all = Object.fromEntries(
    FREE_MAPS.map((map) => [map.key, Object.values(countWaters(map)).join(' ')]),
  );
  // Closed, stream, river, large river, lake, sea.
  expect(all).toEqual({
    'arretium-open': '14 26 217 0 0 0',
    'river-mouth': '68 33 204 0 0 1028',
    comum: '104 7 134 0 1308 0',
    faesulae: '18 3 330 0 0 0',
  });
});

// ---------- places ----------
const fresh = (map: MapDef) => {
  const t = new Town(map, 'freePlay');
  t.state.money = 1e6;
  return t;
};
function* placesOn(t: Town, kind: Kind) {
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++) {
      const why = placeProblem(t, kind, x, y);
      if (!why || why === 'street') yield { kind, x, y };
    }
}
const near = (t: Town, { x, y, kind }: { x: number; y: number; kind: Kind }, within: number) => {
  const { size } = BUILDINGS[kind];
  const tiles: number[] = [];
  for (let b = y - within; b < y + size + within; b++)
    for (let a = x - within; a < x + size + within; a++) if (inside(t, a, b)) tiles.push(tileAt(t, a, b));
  return tiles;
};

for (const map of FREE_MAPS)
  test(`${map.key}: every allowed place has the right water, and no town is without`, () => {
    const t = fresh(map);
    const ports = [...placesOn(t, 'port')];
    expect(ports.length).toBeGreaterThanOrEqual(8);
    expect([...placesOn(t, 'slip')].length).toBeGreaterThanOrEqual(5);
    for (const kind of ['quay', 'landing', 'weir'] as const)
      expect([...placesOn(t, kind)].length, kind).toBeGreaterThanOrEqual(8);
    const wide = hasWideWater(map);
    for (const b of ports) {
      const where = `port ${b.x},${b.y}`;
      const own = tilesIn(t, b.x, b.y, 4);
      const wet = own.filter((tile) => DEEP.includes(map.terrain[tile])).length;
      const before = watersBefore(t, b).map((tile) => waterAt(map, tile));
      if (wide) {
        expect(
          before.some((water) => WIDE_WATER.includes(water!)),
          where,
        ).toBe(true);
        expect(wet, where).toBeGreaterThanOrEqual(4);
        expect(wet, where).toBeLessThanOrEqual(12);
        expect(new Set([...own, ...watersBefore(t, b)].map((tile) => map.height[tile])).size, where).toBe(1);
      } else {
        expect(before.includes('river'), where).toBe(true);
        expect(wet, where).toBe(0);
      }
      expect(isWharf(t, b), where).toBe(!wide);
    }
    for (const kind of ['slip', 'quay', 'landing'] as const)
      for (const b of placesOn(t, kind)) {
        const best = near(t, b, kind === 'slip' ? 2 : 3).map((tile) => waterAt(map, tile));
        expect(
          best.some((water) => water === 'river' || water === 'lake' || water === 'sea'),
          `${kind} ${b.x},${b.y}`,
        ).toBe(true);
      }
  }, 30000);

test('who asks at the wrong water hears the first true reason', () => {
  const says = (key: string, kind: Kind, x: number, y: number) =>
    placeProblem(fresh(FREE_MAPS.find((map) => map.key === key)!), kind, x, y);
  expect(says('river-mouth', 'port', 44, 11)).toBe('portRiver');
  expect(says('river-mouth', 'port', 9, 43)).toBe('frontDry');
  expect(says('river-mouth', 'port', 4, 50)).toBe('backWet');
  expect(says('river-mouth', 'port', 7, 44)).toBe('street');
  expect(says('comum', 'port', 51, 44)).toBe('portNarrow');
  expect(says('comum', 'port', 60, 64)).toBe('highBank');
  // A spring and a tree are there too. But a tree can be felled, and a pool stays a pool.
  expect(says('faesulae', 'slip', 46, 1)).toBe('pool');
  expect(says('faesulae', 'slip', 47, 2)).toBe('pool');
  expect(says('arretium-open', 'slip', 51, 4)).toBe('pool');
  expect(says('river-mouth', 'port', 30, 30)).toBe('portRiver');
  expect(says('arretium-open', 'quay', 61, 4)).toBe('stream');
  expect(says('arretium-open', 'slip', 18, 32)).toBe('highBank');
  expect(says('arretium-open', 'quay', 61, 3)).toBe('stream');
});

test('oysters live in salt water, in the sea too', () => {
  const t = fresh(RIVER_MOUTH);
  const beds = (salt: boolean) => {
    const sites: Record<string, number> = {};
    for (let y = 0; y < t.map.size; y++)
      for (let x = 0; x < t.map.size; x++) {
        const ground = tileAt(t, x, y);
        const why = placeProblem(t, 'oysterbed', x, y) ?? 'good';
        if (waterAt(t.map, ground) && (why === 'notSalt') === !salt) sites[why] = (sites[why] ?? 0) + 1;
      }
    return sites;
  };
  expect(placeProblem(t, 'oysterbed', 33, 23)).toBe('notSalt');
  expect(beds(false).notSalt).toBeGreaterThan(50);
  // Without a hut that is the only thing that is missing.
  expect(beds(true).hut).toBeGreaterThan(100);
});

// ---------- ships ----------
const SENDS = { barge: 'pisae', coaster: 'puteoli', grainship: 'utica' } as const;
/** The way of such a vessel from here to the edge of the map. */
const wayOut = (t: Town, b: Bld, vessel: Vessel) =>
  vessel === 'grainship'
    ? wayFromAnchor(t, b)
    : wayToEdge(t, b, vessel === 'coaster' ? 'coaster' : undefined);
/** Puts it there, looks at each of these vessels on her way out and home, and takes it away again. */
function faultsAt(
  t: Town,
  { kind, x, y }: { kind: Kind; x: number; y: number },
  vessels: Vessel[],
  done = 5,
) {
  const b = {
    kind,
    x,
    y,
    id: 900,
    roomy: true,
    beats: [],
    stock: {},
    at: {},
    got: {},
    work: { done, got: {} },
  };
  t.state.blds.push(b as unknown as Bld);
  t.rebuild();
  view.fronts.clear();
  const bld = t.bld(900)!;
  spriteName(view, t, bld);
  const faults: string[] = [];
  for (const vessel of vessels) {
    const way = wayOut(t, bld, vessel);
    if (!way) {
      // Beside a narrow river a quay never sees a coaster.
      if (kind === 'port' || vessel === 'barge') faults.push(`${kind} ${x},${y}: no way for a ${vessel}`);
      continue;
    }
    for (const path of [way, [...way].reverse()]) {
      const w = {
        id: 1,
        job: 'barge',
        bld: 900,
        path,
        trip: { partner: SENDS[vessel], year: 1, stops: [], load: {} },
      };
      const fault = touches(t, w as unknown as Walker);
      if (fault) faults.push(`${kind} ${x},${y} ${path === way ? 'out' : 'home'}: ${fault}`);
    }
  }
  t.state.blds.pop();
  t.rebuild();
  return faults;
}
for (const map of FREE_MAPS)
  test(`${map.key}: no hull ever lies over land, a pier or a wall, at no port and at no quay`, () => {
    const t = fresh(map);
    const sent = GUESTS[map.key]
      .filter(({ post }) => post === 'port')
      .map(({ partner }) => PARTNER_DEFS[partner].vessel ?? 'barge');
    const wrong = [
      ...[...placesOn(t, 'port')].flatMap((b) => faultsAt(t, b, [...new Set<Vessel>(['barge', ...sent])])),
      ...[...placesOn(t, 'quay')].flatMap((b) => faultsAt(t, b, ['barge', 'coaster'])),
    ];
    expect(wrong).toEqual([]);
  }, 60000);

test('no fishing boat lies over land either', () => {
  for (const map of FREE_MAPS) {
    const t = fresh(map);
    for (const { x, y } of [...placesOn(t, 'landing')]) {
      const b = { kind: 'landing', x, y, id: 900, beats: [], stock: {}, at: {}, got: {} } as unknown as Bld;
      const fishery = fisheryAt(t, b);
      if (!fishery) continue;
      const out = wayAlong(fishery.ground.ways, fishery.berth).reverse();
      for (const path of [out, [...out].reverse()])
        expect(
          touches(t, { id: 1, job: 'boat', bld: 900, path } as Walker),
          `${map.key} ${x},${y}`,
        ).toBeUndefined();
    }
  }
}, 60000);

test('the grain ship lies clear of the pier and of the breakwater', () => {
  const t = fresh(RIVER_MOUTH);
  for (const b of [...placesOn(t, 'port')]) {
    const port = { ...b, id: 7, roomy: true, work: { done: 5 } } as unknown as Bld;
    t.state.blds.push(port);
    t.rebuild();
    const [ax, ay] = xyOf(t, wayFromAnchor(t, port)![0]);
    const side = shoreSide(t, port)!;
    const wall = breakwaterOf(t, port).map((at) => onMapOf(port, side, at));
    const pier = pilesOf(t, port).map((tile) => xyOf(t, tile).map((n) => n + 0.5) as [number, number]);
    const isNear = ([x, y]: readonly [number, number], half: number) =>
      Math.max(Math.abs(x - ax - 0.5), Math.abs(y - ay - 0.5)) < 1.8 + half;
    expect(pier.some((at) => isNear(at, 0.5)) || wall.some((at) => isNear(at, 1)), `${b.x},${b.y}`).toBe(
      false,
    );
    t.state.blds.pop();
    t.rebuild();
  }
});

test('a port in the water is saved and opened in each stage, and closes the water below it', () => {
  const t = fresh(RIVER_MOUTH);
  t.state.freePlay!.card = -1;
  const [x, y] = [15, 34];
  t.pave(gapTo(t, new Set(tilesIn(t, x, y, 4)))!);
  const port = t.place('port', x, y)!;
  port.site = 0;
  const feet = tilesIn(t, x, y, 4).filter((tile) => DEEP.includes(t.map.terrain[tile]));
  expect(closedWater(t).size).toBe(6 + feet.length);
  for (let done = 0; done <= 5; done++) {
    port.work!.done = done;
    if (done) postStageDone(t, port);
    const { town } = loadTown(saveTown(t));
    expect(town, `stage ${done}`).not.toBeNull();
    expect(saveTown(town!)).toBe(saveTown(t));
    for (let i = 0; i < 2 * MONTH; i++) town!.step();
  }
});

test('the tool finds good water near the pointer, and not farther than two tiles', () => {
  const t = fresh(RIVER_MOUTH);
  const fronts = coastFronts(t, 'port');
  expect(fronts.length).toBeGreaterThan(50);
  for (const tile of fronts.flat()) expect(['sea', 'river']).toContain(waterAt(t.map, tile)!);
  // On the beach two tiles behind a good place, and far from the water.
  expect(slideToWater(t, 'port', 7, 44)).toMatchObject({ x: 7, y: 44 });
  const near = slideToWater(t, 'port', 9, 43)!;
  expect(Math.max(Math.abs(near.x - 9), Math.abs(near.y - 43))).toBeLessThanOrEqual(2);
  expect(slideToWater(t, 'port', 44, 11)).toBeUndefined();
  expect(hasCoastTool(t, 'quay')).toBe(false);
  for (const map of FREE_MAPS) {
    const began = watch();
    coastFronts(fresh(map), 'slip');
    quickEnough(began(), 1500, map.key);
  }
});

test('a river town has a wharf of three stages, and an older one keeps what it paid for', () => {
  const t = fresh(FREE_MAPS.find(({ key }) => key === 'faesulae')!);
  const [b] = placesOn(t, 'port');
  t.pave(gapTo(t, new Set(tilesIn(t, b.x, b.y, 4)))!);
  const wharf = t.place('port', b.x, b.y)!;
  wharf.site = 0;
  expect(isWharf(t, wharf)).toBe(true);
  // Only the stage closes the river.
  expect(closedWater(t).size).toBe(2);
  expect(stagesOf(t, wharf)).toHaveLength(3);
  expect(t.startStage(wharf.id)).toBe('');
  wharf.work!.running = false;
  wharf.work!.done = 3;
  expect(t.startStage(wharf.id)).not.toBe('');
  // From before plan 38: the crane stands, and the office is being built.
  Object.assign(wharf.work!, { done: 3, running: true });
  expect(stagesOf(t, wharf).map(({ id }) => id)).toEqual([
    'portPier',
    'portStore',
    'portCrane',
    'portOffice',
  ]);
  Object.assign(wharf.work!, { done: 4, running: false });
  expect(stagesOf(t, wharf)).toHaveLength(4);
  expect(whyNot(t, 'port', b.x, b.y)).toBe('The town has a wharf already');
  // One that stood here before keeps its piles, and its scales stand in the office.
  delete wharf.roomy;
  t.revision++;
  expect(closedWater(t).size).toBe(6);
  Object.assign(wharf.work!, { done: 3, running: false });
  expect(asksDues(t, wharf)).toBe(false);
  expect(stagesOf(t, wharf)).toHaveLength(4);
  wharf.work!.done = 4;
  expect(asksDues(t, wharf)).toBe(true);
  wharf.roomy = true;
  wharf.work!.done = 3;
  expect(asksDues(t, wharf)).toBe(true);
});

// ---------- a large river ----------
/** Land with a river from edge to edge, as the Rhine or the Rhone, and a narrow one that runs into it. With "sea" it ends in the sea. */
function riverLand(wide: number, sea = false): MapDef {
  const size = 72;
  const terrain = new Uint8Array(size * size);
  const fill = (x0: number, y0: number, x1: number, y1: number, ground: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) terrain[y * size + x] = ground;
  };
  fill(0, 30, size - 1, 29 + wide, TERRAIN.water);
  fill(50, 0, 53, 29, TERRAIN.water);
  if (sea) fill(0, 0, 9, size - 1, TERRAIN.sea);
  const start = [0, 1, 2].map((i) => size - 1 - i + 20 * size);
  return {
    ...RIVER_MOUTH,
    size,
    terrain,
    height: new Uint8Array(size * size),
    gate: start[0],
    start,
    trees: undefined,
    fixed: [{ kind: 'family', x: 60, y: 14 }],
  } as MapDef;
}

test('a large river is a kind of its own, and it ends where the salt water begins', () => {
  const at = (map: MapDef, x: number, y: number) => waterAt(map, y * map.size + x);
  const rhine = riverLand(8);
  expect(at(rhine, 30, 33)).toBe('wideRiver');
  expect(at(rhine, 51, 10)).toBe('river');
  expect(at(riverLand(5), 30, 32)).toBe('river');
  const mouth = riverLand(8, true);
  expect([at(mouth, 4, 33), at(mouth, 12, 33), at(mouth, 30, 33)]).toEqual(['sea', 'sea', 'wideRiver']);
  // The same water, closed at one end, is a long lake.
  const lake = riverLand(8);
  for (let y = 30; y < 38; y++) for (let x = 60; x < 72; x++) lake.terrain[y * lake.size + x] = TERRAIN.grass;
  for (let y = 0; y < 30; y++) for (let x = 50; x < 54; x++) lake.terrain[y * lake.size + x] = TERRAIN.grass;
  const long = { ...lake, terrain: lake.terrain.slice() };
  expect(at(long, 30, 33)).toBe('lake');
});

test('a port stands half in a large river, and ships come and go', () => {
  const t = fresh(riverLand(8));
  const ports = [...placesOn(t, 'port')];
  expect(ports.length).toBeGreaterThan(40);
  expect(placeProblem(t, 'port', 46, 8)).toBe('portWide');
  expect(placeProblem(fresh(riverLand(8, true)), 'port', 46, 8)).toBe('portBoth');
  for (const b of ports) {
    const wet = tilesIn(t, b.x, b.y, 4).filter((tile) => DEEP.includes(t.map.terrain[tile])).length;
    expect(wet).toBeGreaterThanOrEqual(4);
    const port = { ...b, id: 7, roomy: true, work: { done: 4 } } as unknown as Bld;
    t.state.blds.push(port);
    t.rebuild();
    const where = `port ${b.x},${b.y}`;
    expect(isWharf(t, port), where).toBe(false);
    // In a current a wall would only catch sand.
    expect(breakwaterOf(t, port), where).toEqual([]);
    expect(
      stagesOf(t, port).map(({ id }) => id),
      where,
    ).not.toContain('portWall');
    t.state.blds.pop();
    t.rebuild();
    expect(faultsAt(t, b, ['barge', 'coaster', 'grainship'], 4)).toEqual([]);
  }
}, 60000);

test('a yard at a large river builds a coaster, and one at a narrow river does not', () => {
  const t = fresh(riverLand(8));
  t.state.freePlay!.card = -1;
  const ready = (kind: Kind, x: number, y: number) => {
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
    t.pave(gap!);
    const b = t.place(kind, x, y)!;
    b.site = 0;
    b.staffed = true;
    return b;
  };
  const wide = ready('slip', 58, 26);
  const narrow = ready('slip', 54, 4);
  ready('quay', 66, 28);
  t.rebuild();
  for (const b of t.state.blds) if (b.kind !== 'family') b.staffed = true;
  expect(hullProblem(t, wide, 'coaster')).toBe('');
  expect(hullProblem(t, narrow, 'coaster')).toContain('wide river');
  expect(hullProblem(t, narrow, 'barge')).toBe('');
});

test('a sale that a bridge cuts off gives its dues back', () => {
  const t = fresh(riverLand(4));
  t.state.freePlay!.card = -1;
  const [x, y] = [58, 26];
  t.pave(gapTo(t, new Set(tilesIn(t, x, y, 4)))!);
  const wharf = t.place('port', x, y)!;
  Object.assign(wharf, { site: 0, staffed: true });
  wharf.work!.done = 3;
  // The ends of a bridge, and wood for it.
  const [up, down] = [tileAt(t, 69, 29), tileAt(t, 69, 34)];
  t.pave(gapTo(t, new Set([up]))!);
  t.pave([up]);
  const gap = gapTo(t, new Set(tilesIn(t, 64, 22, BUILDINGS.store.size)))!;
  t.pave(gap);
  const store = t.place('store', 64, 22)!;
  Object.assign(store, { site: 0, stock: { wood: 10 * LOAD } });
  countMade(t, 'wood', 10 * LOAD);
  wharf.stock.pottery = 4 * LOAD;
  countMade(t, 'pottery', 4 * LOAD);
  setTrade(t, 'pisae', 'pottery', { kind: 'sell', loads: 0 });
  t.rebuild();
  const loaded = () => t.state.walkers.find(({ trip }) => trip?.load.pottery);
  let money = 0;
  for (let i = 0; i < 4 * MONTH && !loaded(); i++) {
    wharf.staffed = true;
    money = t.state.money;
    t.step();
  }
  const w = loaded()!;
  const units = w.trip!.load.pottery!;
  const dues = (units * duesAt(t, wharf)) / LOAD;
  expect(dues).toBeGreaterThan(0);
  expect(t.state.money).toBeCloseTo(money + dues);
  const sold = t.state.freePlay!.trade.done.pisae.sold.pottery;
  for (let i = 0; i < 20; i++) t.step();
  store.staffed = true;
  t.revision++;
  const before = t.state.money;
  const why = crossingOffers(t, up, down).find(({ kind }) => kind === 'timberLow')?.why;
  expect(why ?? '').toBe('');
  expect(buildCrossing(t, up, down, 'timberLow')).not.toBeNull();
  const spent = before - t.state.money - dues;
  t.undo();
  expect(loaded()).toBeUndefined();
  expect(spent).toBeGreaterThan(0);
  // The bridge is free again, and nobody paid for a load that stayed.
  expect(t.state.money).toBeCloseTo(before - dues);
  expect(wharf.stock.pottery).toBe(4 * LOAD);
  expect(t.state.freePlay!.trade.done.pisae.sold.pottery).toBe((sold ?? 0) - units);
});

/** A high bridge that is ready, without its price. No ship with a mast passes below it. */
function bridgeAt(t: Town, column: number, rows: [number, number]) {
  const book = t.state.freePlay!;
  const [from, to] = rows.map((y) => tileAt(t, column, y));
  const ends = { closed: false, laid: [], month: 0, carts: 0, people: 0 };
  const bridge = { id: t.state.next++, kind: 'timberHigh', from, to, ticksLeft: 0, staffed: false, ...ends };
  book.crossings = [...(book.crossings ?? []), bridge] as typeof book.crossings;
  t.rebuild(true);
}
const without = (t: Town) => {
  t.state.freePlay!.crossings = [];
  t.rebuild(true);
};

test('a yard between two bridges takes no coins for a coaster, and builds a barge', () => {
  const t = fresh(riverLand(8));
  const ready = (kind: Kind, x: number, y: number) => {
    t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)))!);
    const b = t.place(kind, x, y)!;
    b.site = 0;
    return b;
  };
  const yard = ready('slip', 58, 26);
  ready('quay', 66, 28);
  for (const b of t.state.blds) b.staffed = true;
  expect(hullProblem(t, yard, 'coaster')).toBe('');
  bridgeAt(t, 56, [29, 38]);
  bridgeAt(t, 63, [29, 38]);
  for (const b of t.state.blds) b.staffed = true;
  const { money } = t.state;
  expect(orderHull(t, yard.id, 'coaster')).not.toBe('');
  expect(t.state.money).toBe(money);
  expect(hullProblem(t, yard, 'barge')).toBe('');
  // Nor does one that was built before the bridges fly over them.
  const ship = { id: t.state.next++, kind: 'coaster' as const, since: 0, home: yard.id };
  t.state.freePlay!.ships = [ship];
  findHomes(t);
  expect(ship.home).toBe(yard.id);
  without(t);
  for (const b of t.state.blds) b.staffed = true;
  findHomes(t);
  expect(ship.home).toBe(t.listOf('quay', ['quay'])[0].id);
  t.state.freePlay!.ships = [];
  expect(hullProblem(t, yard, 'coaster')).toBe('');
});

test('the coast is searched once, and not for a pointer, a month or an order', () => {
  const t = fresh(riverLand(8));
  const before = searches.count;
  const first = coastFronts(t, 'port').length;
  expect(searches.count).toBe(before + 1);
  for (let x = 4; x < 48; x++) slideToWater(t, 'port', x, 26);
  for (let i = 0; i < MONTH + 1; i++) t.step();
  setTrade(t, 'pisae', 'pottery', { kind: 'sell', loads: 2 });
  expect(coastFronts(t, 'port')).toHaveLength(first);
  slideToWater(t, 'port', 20, 26);
  expect(searches.count).toBe(before + 1);
  // A bridge changes the ways, so now he looks again.
  bridgeAt(t, 20, [29, 38]);
  bridgeAt(t, 44, [29, 38]);
  expect(coastFronts(t, 'port').length).toBeLessThan(first);
  expect(searches.count).toBe(before + 2);
});

test('no port where the grain ship can never come', () => {
  const t = fresh(riverLand(8));
  expect(placeProblem(t, 'port', 30, 28)).toBe('street');
  // Only the narrow river in the north is open now. A coaster passes there, and a grain ship does not.
  bridgeAt(t, 20, [29, 38]);
  bridgeAt(t, 62, [29, 38]);
  expect(placeProblem(t, 'port', 30, 28)).toBe('noShipWay');
  t.state.freePlay!.crossings!.pop();
  t.state.freePlay!.crossings = [...t.state.freePlay!.crossings!];
  t.rebuild(true);
  expect(placeProblem(t, 'port', 30, 28)).toBe('street');
});

test('nothing is built in the water below a yard, and no yard where something stands in it', () => {
  const place = (t: Town, kind: Kind, x: number, y: number) => {
    if (placeProblem(t, kind, x, y) === 'street')
      t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)))!);
    const b = t.place(kind, x, y);
    if (b) b.site = 0;
    return b;
  };
  const yardFirst = fresh(RIVER_MOUTH);
  expect(place(yardFirst, 'slip', 16, 10)).not.toBeNull();
  expect(place(yardFirst, 'shorehut', 13, 6)).not.toBeNull();
  const taken = watersBefore(yardFirst, { kind: 'slip', x: 16, y: 10 });
  expect(tilesIn(yardFirst, 18, 14, 2).some((tile) => taken.includes(tile))).toBe(true);
  expect(placeProblem(yardFirst, 'oysterbed', 18, 14)).toBe('launch');
  // Boats still pass there.
  for (const tile of taken) expect(canSail(yardFirst, tile)).toBe(true);
  const bedFirst = fresh(RIVER_MOUTH);
  place(bedFirst, 'shorehut', 13, 6);
  expect(place(bedFirst, 'oysterbed', 18, 14)).not.toBeNull();
  // The street to the hut may lie there too, so only the water is asked.
  expect(coastProblem(bedFirst, { kind: 'slip', x: 16, y: 10 })).toBe('shore');
});

test('a wharf that would stand in the water asks for dry ground', () => {
  for (const [key, x, y] of [
    ['arretium-open', 37, 35],
    ['faesulae', 33, 52],
  ] as const) {
    const t = fresh(FREE_MAPS.find((map) => map.key === key)!);
    const spots = [0, -1].flatMap((dx) => [0, -1].map((dy) => [x + dx, y + dy] as const));
    const wet = spots.filter(([a, b]) => placeProblem(t, 'port', a, b) === 'terrain');
    expect(wet.length, key).toBeGreaterThan(0);
    for (const [a, b] of wet) expect(whyNot(t, 'port', a, b), key).toBe('A wharf stands on dry ground');
  }
});

test('below a high bank the porter goes over the stairs, and not through the air', () => {
  const t = fresh(FREE_MAPS.find(({ key }) => key === 'arretium-open')!);
  const b = {
    kind: 'port',
    x: 18,
    y: 32,
    id: 900,
    beats: [],
    stock: {},
    at: {},
    got: {},
    work: { done: 3, got: {} },
  };
  const wharf = { ...b, roomy: true, staffed: true } as unknown as Bld;
  t.state.blds.push(wharf);
  t.rebuild();
  t.state.walkers.push({ id: 901, job: 'barge', bld: 900, path: [1], i: 0, t: 0, wait: 50 } as Walker);
  const crew = postCrew(t, wharf).filter(({ to }) => to);
  expect(crew).toHaveLength(1);
  const [{ at, to }] = crew;
  const heights = Array.from({ length: 9 }, (_, i) => {
    const part = i / 8;
    return portFloorAt(t, wharf, [at[0] + (to![0] - at[0]) * part, at[1] + (to![1] - at[1]) * part])!;
  });
  const bank = t.map.height[tileAt(t, 18, 32)] * LEVEL;
  // From the top of the bank to the boards, always down, and never more than a step of the stairs at once.
  expect(heights[0]).toBe(bank);
  expect(heights[8]).toBeLessThan(bank - LEVEL + 10);
  for (let i = 1; i < 9; i++) {
    expect(heights[i]).toBeLessThanOrEqual(heights[i - 1]);
    expect(heights[i - 1] - heights[i]).toBeLessThan(LEVEL / 4);
  }
});

test('the coast can be searched in pieces, and gives the same places', () => {
  const t = fresh(FREE_MAPS.find(({ key }) => key === 'comum')!);
  let pieces = 1;
  // Without any time it still does one piece at each call, so this does not depend on how fast the machine is.
  while (!prepareCoast(t, ['port', 'slip'], 0)) pieces++;
  expect(pieces).toBeGreaterThan(2);
  const before = searches.count;
  const places = (kind: Kind) => coastFronts(t, kind).length;
  expect([places('port'), places('slip')]).toEqual([
    [...placesOn(t, 'port')].length,
    [...placesOn(t, 'slip')].length,
  ]);
  expect(searches.count).toBe(before);
});
