// The rock in the land, the pit that grows in it, the yard beside a street, and the tree that lies until an ox comes.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { TREES } from '../src/data/land';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { PIT } from '../src/data/rockFields';
import { BANKS } from '../src/data/stone';
import { BUILDABLE, TERRAIN } from '../src/data/terrain';
import { MONTH, SCHEDULE } from '../src/data/year';
import { flow } from '../src/sim/goods';
import { canPave, placeProblem, tilesIn } from '../src/sim/ground';
import { gangOf, isAtCrane, looseBlocks, pitBank, reachOf, yardAtRest, yardLook } from '../src/sim/pit';
import {
  type Field,
  fieldAt,
  floorOf,
  isPit,
  nextTile,
  pitTile,
  plannedPit,
  rockFieldsOf,
  sidesOf,
  teethOf,
} from '../src/sim/pitLand';
import { quarryBank, stoneAhead, yearOfWork } from '../src/sim/quarry';
import { buildQuarry, fieldsNow, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { hasTrunk, isGrown, treeAtWork } from '../src/sim/trees';
import type { State } from '../src/sim/types';
import { waysOnFoot } from '../src/sim/ways';
import { isWhole } from '../src/sim/whole';
import { seenOn } from '../src/view/edge';
import { at, ROCKY, rockyVillage, withYard } from './pit-town';
import { SMALL, village } from './small-valley';
import { during, playWith } from './switches';

playWith({ pit: true, stone: true });

const run = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    t.step();
    t.news.length = 0;
  }
};
const copy = (t: Town) => JSON.parse(JSON.stringify(t.state)) as State;
const floorsOf = (t: Town) => Object.values(t.state.freePlay!.pit!.floors).reduce((a, b) => a + b, 0);

test('each field of rock lies level on open land beside a slope, has no square outline, and a second floor only if it is a real one', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const all = new Set<number>();
    expect(rockFieldsOf(map).length).toBeGreaterThanOrEqual(3);
    for (const { tiles, rock } of rockFieldsOf(map)) {
      const what = `${map.key} ${tiles[0] % map.size},${Math.floor(tiles[0] / map.size)}`;
      for (const tile of tiles) {
        expect(BUILDABLE.includes(map.terrain[tile]), what).toBeTrue();
        expect(map.height[tile], what).toBe(map.height[tiles[0]]);
        expect(map.start.includes(tile) || all.has(tile), what).toBeFalse();
        all.add(tile);
        // Not on the first building land.
        const steps = (one: number) =>
          Math.hypot(
            (one % map.size) - (tile % map.size),
            Math.floor(one / map.size) - Math.floor(tile / map.size),
          );
        expect(Math.min(...map.start.map(steps)), what).toBeGreaterThan(8);
        // Not under the paper at the edge of the map.
        const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
        expect(seenOn(t, x, y), what).toBe(1);
      }
      const near = tiles.flatMap((tile) =>
        [-3, 0, 3].flatMap((x) => [-3, 0, 3].map((y) => tile + x + y * map.size)),
      );
      expect(
        near.some(
          (tile) => map.height[tile] !== map.height[tiles[0]] || map.terrain[tile] === TERRAIN.mountain,
        ),
        what,
      ).toBeTrue();
      // The edge of a cliff curves into the tile beside it.
      const beside = tiles.flatMap((tile) =>
        [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => tile + x + y * map.size)),
      );
      expect(
        beside.every((tile) => !(map.height[tile] < map.height[tiles[0]])),
        what,
      ).toBeTrue();
      const [xs, ys] = [
        tiles.map((tile) => tile % map.size),
        tiles.map((tile) => Math.floor(tile / map.size)),
      ];
      const box = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
      expect(tiles.length / box, what).toBeLessThan(0.82);
      // No side of only one tile, and somewhere a real floor.
      const own = new Set(tiles);
      expect(
        teethOf(map, (tile) => own.has(tile), { tiles }),
        what,
      ).toBe(0);
      const isWide = (tile: number) =>
        [0, 1, 2].every((x) => [0, 1, 2].every((y) => own.has(tile + x + y * map.size)));
      expect(tiles.some(isWide), what).toBeTrue();
      const { deep, floors } = plannedPit(t, { id: tiles[0], rock, tiles }, new Set(tiles));
      // Three tiles wide in both directions, or none.
      expect(deep.size === 0 || deep.size >= 9, what).toBeTrue();
      // About as much stone as one bank gave before.
      expect(Math.abs((PIT.loads * floors) / BANKS[rock].loads - 1), what).toBeLessThan(0.27);
    }
  }
});

/** Cuts a whole field without a clock, and looks at the pit after each floor. */
function cutAll(
  t: Town,
  field: Field,
  steps: (tile: number) => number | undefined,
  look: (tile: number) => void,
) {
  const { floors, first, since } = t.state.freePlay!.pit!;
  const open = new Set(field.tiles);
  for (let i = 0; i < 200; i++) {
    const tile = nextTile(t, field, open, steps, new Set());
    if (tile === undefined) return;
    floors[tile] = (floors[tile] ?? 0) + 1;
    since[tile] = 0;
    first[field.id] ??= tile;
    look(tile);
  }
  throw new Error('It never ends');
}
test('a pit begins beside the yard, stays one hole, leaves no pillar, and its second floor keeps a ledge', () => {
  for (const map of FREE_MAPS)
    for (const field of rockFieldsOf(map)) {
      const t = new Town(map, 'freePlay');
      // As if the yard stood south-west of it.
      const steps = (tile: number) => (tile % map.size) + map.size - Math.floor(tile / map.size);
      const cut = (tile: number) => floorOf(t, tile) ?? 0;
      let count = 0;
      let teeth = 0;
      cutAll(t, field, steps, (tile) => {
        if (!count) expect(steps(tile)).toBeLessThanOrEqual(Math.min(...field.tiles.map(steps)) + 1);
        else if (cut(tile) === 1) expect(sidesOf(map, tile).some((side) => cut(side) >= 1)).toBeTrue();
        // The second floor begins when the first one is whole, and never drops two floors at once.
        if (cut(tile) === 2) {
          expect(field.tiles.every((one) => cut(one) >= 1)).toBeTrue();
          expect(sidesOf(map, tile).every((side) => cut(side) >= 1)).toBeTrue();
        }
        count++;
        if (cut(tile) === 1) teeth += teethOf(map, (one) => cut(one) >= 1, field);
        const pillars = field.tiles.filter(
          (one) => !cut(one) && sidesOf(map, one).every((side) => cut(side) >= 1),
        );
        expect(pillars.length).toBeLessThanOrEqual(1);
      });
      // A row that is not finished has some. Never does the whole pit look like a saw.
      expect(teeth / field.tiles.length).toBeLessThan(3);
      expect(count).toBe(plannedPit(new Town(map, 'freePlay'), field, new Set(field.tiles)).floors);
      const { deep } = plannedPit(new Town(map, 'freePlay'), field, new Set(field.tiles));
      expect(field.tiles.filter((tile) => cut(tile) === 2).sort()).toEqual([...deep].sort());
    }
});

test('the picture hears of walls, corners, ladders and the age of each tile, and no wall is two floors high', () => {
  const t = new Town(VALLEY, 'freePlay');
  const [field] = rockFieldsOf(VALLEY);
  expect(pitTile(t, field.tiles[0])).toMatchObject({ floor: 'stone', rock: 'tufa' });
  const ladders = () => field.tiles.filter((tile) => pitTile(t, tile)!.ladder !== undefined);
  let begun = -1;
  cutAll(
    t,
    field,
    (tile) => tile,
    (last) => {
      if (begun < 0) begun = last;
      for (const tile of field.tiles) {
        const now = pitTile(t, tile)!;
        const floor = floorOf(t, tile) ?? 0;
        if (!floor) continue;
        sidesOf(VALLEY, tile).forEach((side, i) => {
          const beside = floorOf(t, side) ?? 0;
          expect(now.walls[i]).toBe(beside < floor);
          if (now.walls[i]) expect(floor - beside).toBe(1);
        });
        // A corner is only told where no side stands beside it.
        now.corners.forEach((is, i) => {
          if (is) expect(now.walls[i] || now.walls[(i + 3) % 4]).toBeFalse();
        });
      }
      expect(ladders()).toContain(begun);
    },
  );
  expect(ladders()).toHaveLength(2);
  t.state.tick = 30 * MONTH;
  expect(pitTile(t, field.tiles[0])!.age).toBe(30);
  t.state.freePlay!.pit!.floors[field.tiles[0]] = 0;
  expect(pitTile(t, field.tiles[0])!.floor).toBe('opened');
});

test('within half a year he sees the turf go, the block come loose, the ox fetch it, and a load leave the yard', () => {
  const { t, yard } = withYard();
  const steps = waysOnFoot(t, yard, 40);
  const seen: string[] = [];
  const moment = (what: string) => !seen.includes(what) && seen.push(what);
  const blocks = new Set<number>();
  for (let i = 0; i < 6 * MONTH; i++) {
    run(t, 1);
    const { dig } = yard;
    if (dig?.tile !== undefined) moment('turf');
    if (looseBlocks(t).length) moment('loose');
    const ox = t.state.walkers.find((w) => w.job === 'ox');
    if (ox) moment(ox.left === 3 ? 'crane' : ox.left === 1 ? 'home' : 'out');
    // He stops where the arm of the crane reaches him.
    if (ox?.left === 3) expect(isAtCrane(t, yard, ox.path.at(-1)!)).toBeTrue();
    // Until the crane has put it down, the block is on the cart.
    if (ox?.left === 3) expect([dig!.cart, yardLook(t, yard).block]).toEqual([true, 0]);
    const look = yardLook(t, yard);
    if (look.block) blocks.add(look.block);
    if (look.block) moment('dressed');
    if (flow(t, 'stone').made) moment('load');
    const gang = gangOf(t, yard);
    if (gang) moment(gang.does);
  }
  expect(seen).toEqual([
    'turf',
    'pick',
    'wedge',
    'lever',
    'loose',
    'out',
    'home',
    'crane',
    'dressed',
    'load',
  ]);
  // One great block, eighth by eighth.
  for (let i = 0; i < 2 * MONTH; i++) {
    run(t, 1);
    blocks.add(yardLook(t, yard).block);
  }
  expect([...blocks].slice(0, 8)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
  // It began where he looks first.
  const first = Object.values(t.state.freePlay!.pit!.first)[0];
  const near = (tile: number) => steps.get(tile)?.steps ?? Infinity;
  expect(near(first)).toBeLessThanOrEqual(Math.min(...rockFieldsOf(ROCKY)[0].tiles.map(near)) + 1);
});

test('nobody builds, paves, grazes or walks in a pit, and it stays when the yard is gone', () => {
  const { t, yard } = withYard();
  run(t, 14 * MONTH);
  const tiles = Object.keys(t.state.freePlay!.pit!.floors).map(Number);
  expect(tiles.length).toBeGreaterThanOrEqual(3);
  const [tile] = tiles;
  expect(canPave(t, tile)).toBeFalse();
  expect(t.pave([tile])).toBeFalse();
  expect(placeProblem(t, 'well', tile % ROCKY.size, Math.floor(tile / ROCKY.size))).toBe('pit');
  expect(waysOnFoot(t, yard, 60).has(tile)).toBeFalse();
  expect(t.remove(tile)).toBeFalse();
  const floors = structuredClone(t.state.freePlay!.pit!.floors);
  t.remove(at(yard.x, yard.y));
  run(t, MONTH);
  expect(t.state.freePlay!.pit!.floors).toEqual(floors);
  expect(isPit(t, tile)).toBeTrue();
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  // A new yard goes on where the old one stopped, and no block is there twice.
  const left = pitBank(t, { x: yard.x, y: yard.y })!.left;
  const again = t.place('quarry', yard.x, yard.y)!;
  expect(pitBank(t, again)!.left).toBe(left);
});

test('a great block that lies loose stays when its yard goes, and the next yard fetches it first', () => {
  const { t, yard } = withYard();
  const lies = () => looseBlocks(t)[0];
  for (let i = 0; i < 6 * MONTH && !lies(); i++) run(t, 1);
  const { tile } = lies();
  const { left } = pitBank(t, yard)!;
  t.remove(at(yard.x, yard.y));
  expect(looseBlocks(t)).toEqual([{ tile }]);
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  // Undo gives the block back to its yard, and it is there once.
  t.undo();
  expect(looseBlocks(t)).toEqual([{ tile, yard: yard.id }]);
  expect(pitBank(t, t.bld(yard.id)!)!.left).toBe(left);
  t.remove(at(yard.x, yard.y));
  run(t, 2 * MONTH);
  expect(looseBlocks(t)).toEqual([{ tile }]);
  const next = t.place('quarry', yard.x, yard.y)!;
  expect(pitBank(t, next)!.left).toBe(left);
  next.site = 0;
  t.rebuild();
  run(t, MONTH);
  expect(next.dig?.block).toBeGreaterThanOrEqual(0);
  expect(t.state.freePlay!.pit!.blocks).toBeUndefined();
  // Another yard took the block before Undo: then the old yard comes back without it.
  const other = withYard();
  for (let i = 0; i < 6 * MONTH && !looseBlocks(other.t).length; i++) run(other.t, 1);
  other.t.remove(at(other.yard.x, other.yard.y));
  delete other.t.state.freePlay!.pit!.blocks;
  other.t.undo();
  expect(looseBlocks(other.t)).toHaveLength(0);
});

test('a yard between two fields finishes one pit before it begins the next', () => {
  const [one] = ROCKY.rockFields!;
  const map = {
    ...ROCKY,
    rockFields: [one, { rock: 'tufa' as const, x: 24, y: 4, rows: ['###', '####', '.##'] }],
  };
  const { t, yard } = withYard(new Town(map, structuredClone(rockyVillage().state)));
  expect(reachOf(t, yard).fields).toHaveLength(2);
  run(t, 30 * MONTH);
  const begun = rockFieldsOf(map).filter(({ tiles }) => tiles.some((tile) => isPit(t, tile)));
  expect(begun).toHaveLength(1);
  expect(begun[0].tiles.filter((tile) => isPit(t, tile)).length).toBeGreaterThan(5);
});

test('a town is whole also in the moment when somebody built over the way of the ox cart', () => {
  const { t, yard } = withYard();
  for (let i = 0; i < 8 * MONTH && !yard.dig?.cart; i++) run(t, 1);
  expect(yard.dig!.cart).toBeTrue();
  t.state.walkers = t.state.walkers.filter((w) => w.job !== 'ox');
  const loaded = new Town(ROCKY, copy(t));
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  for (const one of [loaded, t]) run(one, MONTH);
  expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
});

test('who points at the rock is offered a yard beside it and not on it, and a store that they build counts', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    for (const { tiles, id } of rockFieldsOf(map)) {
      const yard = yardNear(t, tiles[Math.floor(tiles.length / 2)])!;
      const own = new Set(tiles);
      const hidden = tilesIn(t, yard.x, yard.y, 3).filter((tile) => own.has(tile));
      expect(hidden, `${map.key} ${id}`).toEqual([]);
      // And its street goes round the rock.
      expect(proposeQuarry(t, yard.x, yard.y)!.street.filter((tile) => fieldAt(map, tile))).toEqual([]);
      // Its roof does not stand before the first tiles, seen from where everybody begins to look.
      const yards = new Set(tilesIn(t, yard.x, yard.y, 3));
      const { ways, fields } = reachOf(t, yard);
      const field = fields.find((one) => one.field.id === id)!;
      const isBehind = (tile: number) => [1, 2, 3].some((i) => yards.has(tile + i * (map.size + 1)));
      const shown = field.field.tiles.filter((tile) => ways.has(tile) && !isBehind(tile));
      expect(shown.length / field.field.tiles.length, `${map.key} ${id}`).toBeGreaterThan(0.6);
    }
  }
  const { t, yard } = withYard();
  t.state.blds = t.state.blds.filter((b) => b.kind !== 'store' && b !== yard);
  t.rebuild();
  const plan = () => proposeQuarry(t, yard.x, yard.y)!;
  expect([plan().hasStore, plan().buildsStore]).toEqual([false, false]);
  const spot = spotFor(t, 'store', t.map.gate)!;
  const store = t.place('store', spot.tile % ROCKY.size, Math.floor(spot.tile / ROCKY.size));
  expect(store!.site).toBeGreaterThan(0);
  expect([plan().hasStore, plan().buildsStore]).toEqual([false, true]);
});

test('when the stores are full the men rest, and the sign writer says once what helps', () => {
  const { t, yard } = withYard();
  const said = () => {
    const { queue, wall } = t.state.freePlay!;
    return [...queue, ...wall].filter(({ key }) => key === 'stoneFull');
  };
  // Nobody takes a second load, so the yard keeps two and the chisel waits.
  for (const store of t.listOf('store', ['store']))
    t.setOrder(store.id, 'stone', { kind: 'takes', loads: 1 });
  let still = -1;
  let first = -1;
  let rests = false;
  for (let month = 0; month < 30 && first < 0; month++) {
    run(t, MONTH);
    if (yardAtRest(t) && still < 0) still = month;
    if (said().length) first = month;
    rests ||= yardLook(t, yard).rests;
  }
  expect(still).toBeGreaterThan(3);
  expect(first).toBeGreaterThanOrEqual(still);
  expect(said()[0].text).toContain('sell some');
  expect(said()[0].place).toBe(at(yard.x, yard.y));
  // The gang at the rock goes on until its next block has no place either.
  for (let month = 0; month < 12; month++) {
    run(t, MONTH);
    rests ||= yardLook(t, yard).rests;
  }
  expect(rests).toBeTrue();
  expect(t.state.freePlay!.seen.filter((key) => key === 'stoneFull')).toHaveLength(1);
  // He paused it himself, so nobody has to tell him.
  t.pause(yard.id, true);
  expect(yardAtRest(t)).toBeUndefined();
  expect(yardLook(t, yard).rests).toBeFalse();
});

test('a block that waits beside the pit is not behind the roof of its yard, if there is another place', () => {
  const { t, yard } = withYard();
  let seen = 0;
  for (let i = 0; i < 24 * MONTH; i++) {
    run(t, 1);
    const { loose } = yard.dig ?? {};
    if (loose === undefined) continue;
    seen++;
    const [x, y] = [loose % ROCKY.size, Math.floor(loose / ROCKY.size)];
    // One side of the map at most.
    const sides = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].filter(([dx, dy]) =>
      [1, 2, 3].some((k) => t.buildingAt[(y + dy * k) * ROCKY.size + x + dx * k] === yard.id),
    );
    expect(sides.length, `${x},${y}`).toBeLessThanOrEqual(1);
  }
  expect(seen).toBeGreaterThan(20);
});

test('a cart that is lost puts its block down beside the one that lies there already', () => {
  const { t, yard } = withYard();
  const cartHome = () => t.state.walkers.find((w) => w.job === 'ox' && w.left === 1);
  for (let i = 0; i < 8 * MONTH && !cartHome(); i++) run(t, 1);
  const [rim] = reachOf(t, yard).ways.keys();
  Object.assign(yard.dig!, { loose: rim });
  const { left } = pitBank(t, yard)!;
  t.state.walkers = t.state.walkers.filter((w) => w.job !== 'ox');
  run(t, 1);
  expect(yard.dig!.cart).toBeUndefined();
  expect(looseBlocks(t)).toHaveLength(2);
  expect(new Set(looseBlocks(t).map(({ tile }) => tile)).size).toBe(2);
  expect(pitBank(t, yard)!.left).toBe(left);
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  // The yard fetches both.
  run(t, 6 * MONTH);
  expect(t.state.freePlay!.pit!.blocks).toBeUndefined();
});

test('streets and houses on the rock keep it, and a bare field says so', () => {
  const { t, yard } = withYard();
  const [field] = rockFieldsOf(ROCKY);
  const all = pitBank(t, yard)!.left;
  const row = field.tiles.filter((tile) => Math.floor(tile / ROCKY.size) === 4);
  expect(t.pave(row)).toBeTrue();
  expect(pitBank(t, yard)!.left).toBeLessThan(all - 2 * row.length);
  t.undo();
  expect(pitBank(t, yard)!.left).toBe(all);
  const { floors, since, first } = t.state.freePlay!.pit!;
  const { deep } = plannedPit(t, field, new Set(field.tiles));
  for (const tile of field.tiles) [floors[tile], since[tile]] = [deep.has(tile) ? 2 : 1, 0];
  first[field.id] = field.tiles[0];
  t.rebuild();
  expect(quarryBank(t, yard)!.left).toBe(0);
  expect(placeProblem(t, 'quarry', 26, 5)).toBe('spent');
  expect(fieldsNow(t)).toHaveLength(0);
  run(t, MONTH);
  expect(yard.staffed).toBeFalse();
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
});

test('Undo gives back the land that nobody cut, and never a street or a house over a pit', () => {
  const { t, yard } = withYard();
  const [field] = rockFieldsOf(ROCKY);
  const first = field.tiles.find((tile) => reachOf(t, yard).ways.has(tile))!;
  t.pave([first]);
  t.remove(first);
  run(t, 10 * MONTH);
  expect(floorsOf(t)).toBeGreaterThan(0);
  for (let i = 0; i < 6; i++) t.undo();
  for (const tile of Object.keys(t.state.freePlay!.pit!.floors).map(Number))
    expect(t.state.roads[tile]).toBe(0);
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  // The yard comes back with Undo after some months, and works on.
  const other = withYard();
  run(other.t, 5 * MONTH);
  other.t.remove(at(other.yard.x, other.yard.y));
  run(other.t, 2 * MONTH);
  other.t.undo();
  const made = flow(other.t, 'stone').made;
  run(other.t, 4 * MONTH);
  expect(flow(other.t, 'stone').made).toBeGreaterThan(made);
  expect(isWhole(copy(other.t), ROCKY)).toBeTrue();
});

test('the save opens at every change of the pit and in between, and goes on as the same town', () => {
  const { t } = withYard();
  // From the first cut to the second block.
  let last = '';
  let changes = 0;
  for (let i = 0; i < 9 * MONTH; i++) {
    run(t, 1);
    const { tile, loose, cart, block } = t.listOf('quarry', ['quarry'])[0].dig ?? {};
    const ox = t.state.walkers.find((w) => w.job === 'ox')?.left ?? 0;
    const now = [tile, loose, cart, block === undefined, ox].join();
    if (now === last && i % 40) continue;
    if (now !== last) changes++;
    last = now;
    const state = copy(t);
    if (!isWhole(state, ROCKY)) throw new Error(`Tick ${i}: ${now}`);
    if (i % 840) continue;
    const loaded = new Town(ROCKY, state);
    const same = new Town(ROCKY, copy(t));
    run(loaded, 60);
    run(same, 60);
    expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(same.state));
  }
  expect(changes).toBeGreaterThan(8);
  // What no town can have closes the save.
  const wrong = (change: (state: State) => void) => {
    const state = copy(t);
    change(state);
    return isWhole(state, ROCKY);
  };
  const pit = (s: State) => s.freePlay!.pit!;
  const [tile] = Object.keys(pit(t.state).floors).map(Number);
  expect(wrong((s) => (pit(s).floors[tile] = 3))).toBeFalse();
  expect(wrong((s) => (pit(s).floors[at(2, 2)] = 1))).toBeFalse();
  expect(wrong((s) => (s.roads[tile] = 1))).toBeFalse();
  expect(wrong((s) => (s.freePlay!.cut = { [tile]: 1 }))).toBeFalse();
  expect(wrong((s) => delete s.freePlay!.pit)).toBeFalse();
});

test('a town from before keeps its quarries and never gets a pit, with the switch on or off', () => {
  const old = during({ pit: false }, () => new Town(VALLEY, 'freePlay'));
  old.state.money = 5000;
  expect(old.state.freePlay!.pit).toBeUndefined();
  const loaded = loadTown(saveTown(old)).town!;
  expect(loaded.state.freePlay!.pit).toBeUndefined();
  const yard = yardNear(loaded, rockFieldsOf(VALLEY)[0].tiles[0]);
  expect(yard && quarryBank(loaded, yard)!.loads).toBe(yard && BANKS.tufa.loads);
  expect(pitTile(loaded, rockFieldsOf(VALLEY)[0].tiles[0])).toBeUndefined();
  const fresh = new Town(VALLEY, 'freePlay');
  expect(fresh.state.freePlay!.pit).toEqual({ floors: {}, since: {}, first: {} });
  expect(during({ pit: false }, () => loadTown(saveTown(fresh)).town?.state.freePlay?.pit)).toBeDefined();
});

test('before he pays he hears which rock, how many years, which homes, and what the street costs', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    t.state.money = 5000;
    let plans = 0;
    for (const { tiles } of rockFieldsOf(map)) {
      const yard = yardNear(t, tiles[0]) ?? yardNear(t, tiles.at(-1)!);
      const plan = yard && proposeQuarry(t, yard.x, yard.y);
      if (!plan || plan.problem) continue;
      plans++;
      expect(plan.stone.length).toBeGreaterThan(3);
      expect(plan.left / plan.yearly).toBeCloseTo(plan.years);
      expect(plan.years).toBeGreaterThan(3);
      const b = buildQuarry(t, plan)!;
      expect(b).toBeTruthy();
      expect(quarryBank(t, b)!.left).toBe(plan.left);
      expect([...reachOf(t, b).fields.flatMap(({ open }) => [...open])].sort()).toEqual(
        [...plan.stone].sort(),
      );
      t.undo();
      expect(t.state.blds.some(({ kind }) => kind === 'quarry')).toBeFalse();
    }
    expect(plans, map.key).toBeGreaterThanOrEqual(2);
  }
  const t = rockyVillage();
  const home = t.place('plot', 26, 8)!;
  Object.assign(home, { site: 0, live: true, floors: 2, q: 2 });
  t.rebuild();
  expect(proposeQuarry(t, 29, 9)!.dusty).toContain(home.id);
});

test('in five years a pit gives what a bank of the same rock and the same hands gives, within a tenth', () => {
  const { t, yard } = withYard();
  let hands = 0;
  let made = 0;
  for (let month = 0; month < 60; month++) {
    for (let i = 0; i < MONTH; i++) {
      t.step();
      t.news.length = 0;
      yard.staffed = true;
      hands += BUILDINGS.quarry.jobs + (yard.helpers ?? 0);
    }
    made += (t.state.flows.stone?.made.at(-1) ?? 0) / LOAD;
    for (const store of t.listOf('store', ['store'])) store.stock.stone = 0;
  }
  const before = (hands * BANKS.tufa.perYear) / yearOfWork;
  expect(before).toBeGreaterThan(20);
  expect(made / before).toBeGreaterThan(0.9);
  expect(made / before).toBeLessThan(1.1);
}, 30000);

test('the forecast of the next year is what the yard then gives', () => {
  const { t, yard } = withYard();
  run(t, 7 * MONTH);
  const hands = () => BUILDINGS.quarry.jobs + (yard.helpers ?? 0);
  expect(hands()).toBeGreaterThanOrEqual(4);
  const told = stoneAhead(t, yard, 12).reduce((a, b) => a + b, 0);
  let made = 0;
  for (let month = 0; month < 12; month++) {
    for (const store of t.listOf('store', ['store'])) store.stock.stone = 0;
    const before = flow(t, 'stone').made;
    run(t, MONTH);
    made += Math.max(0, flow(t, 'stone').made - before);
  }
  expect(Math.abs(told - made)).toBeLessThanOrEqual(40);
});

test('a felled tree falls, lies and is trimmed, and a forester brings as much wood in ten years as before', () => {
  const make = () => {
    const t = new Town(ROCKY, structuredClone(village('freePlay').state));
    // Only the wood, and the stores where it goes.
    t.state.blds = t.state.blds.filter((b) => ['forester', 'store', 'family', 'conduit'].includes(b.kind));
    for (const b of t.state.blds) b.site = 0;
    t.state.walkers = [];
    t.state.money = 1e6;
    t.rebuild();
    return t;
  };
  const now = make();
  const old = make();
  delete old.state.freePlay!.pit;
  const wood = [0, 0];
  const days: number[][] = [[], []];
  const seen = new Set<string>();
  for (let month = 0; month < 120; month++)
    for (const [i, t] of [now, old].entries()) {
      for (let tick = 0; tick < MONTH; tick++) {
        for (const b of t.state.blds)
          if (b.stock.wood) {
            days[i].push(month * MONTH + tick);
            b.stock.wood = 0;
          }
        t.step();
        t.news.length = 0;
        if (month < 6 && !i)
          for (const w of t.state.walkers) {
            const tree = treeAtWork(w);
            if (tree) seen.add(tree.does);
          }
        for (const b of t.state.blds) if (b.kind === 'forester') b.staffed = true;
      }
      wood[i] += t.state.flows.wood.made.at(-1)!;
    }
  expect([...seen]).toEqual(['fells', 'falls', 'trims']);
  expect(wood[1]).toBeGreaterThan(TREES.wood * 10);
  // To the unit. As long as trees stand there, each load also comes at the same time, within one step of the work on the land.
  expect(wood[0]).toBe(wood[1]);
  expect(days[0]).toHaveLength(days[1].length);
  for (const [i, day] of days[0].slice(0, 24).entries())
    expect(Math.abs(day - days[1][i])).toBeLessThanOrEqual(SCHEDULE.fieldEvery);
});

test('the offered yard stands at the edge of the rock for who points near it, and where he points for who points farther away', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const rock = fieldsNow(t).flatMap(({ tiles }) => tiles);
    const gap = (x: number, y: number) =>
      Math.min(...rock.map((one) => Math.hypot((one % map.size) - x, Math.floor(one / map.size) - y)));
    let near = 0;
    let far = 0;
    for (let tile = 0; tile < map.size ** 2; tile += 5) {
      const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
      const from = gap(x, y);
      if (from > 11) continue;
      const yard = yardNear(t, tile);
      if (!yard) continue;
      const away = gap(yard.x + 1, yard.y + 1);
      if (from <= 3) {
        // The middle of the yard is one tile and a half inside its own edge.
        near += Number(away <= 4.5);
        expect(away, `${map.key} ${x},${y}`).toBeLessThanOrEqual(8);
      } else if (from > 8) {
        far++;
        expect(Math.hypot(yard.x + 1 - x, yard.y + 1 - y)).toBeLessThanOrEqual(6);
      }
    }
    expect(near).toBeGreaterThan(20);
    expect(far).toBeGreaterThan(5);
  }
}, 30000);

test('without a quarry a town with the new rule lives tick for tick as one with the older rule', () => {
  const make = (hasPit: boolean) => {
    const t = new Town(SMALL, structuredClone(village('freePlay').state));
    if (hasPit) t.state.freePlay!.pit = { floors: {}, since: {}, first: {} };
    else delete t.state.freePlay!.pit;
    t.rebuild();
    return t;
  };
  const [now, old] = [make(true), make(false)];
  const look = ({ state }: Town) =>
    JSON.stringify([state.money, state.blds.map((b) => [b.id, b.stock, b.staffed, b.live, b.q, b.floors])]);
  for (let i = 0; i < 30 * MONTH; i++) {
    for (const t of [now, old]) run(t, 1);
    if (look(now) !== look(old)) throw new Error(`They part at tick ${i}`);
  }
}, 20000);

test('a tree that fell stays down when the hut goes while he trims it, and the save opens in that moment', () => {
  const t = rockyVillage();
  const trims = () => t.state.walkers.map((w) => treeAtWork(w)).find((one) => one?.does === 'trims');
  for (let i = 0; i < 4 * MONTH && !trims(); i++) run(t, 1);
  const { tree, woodman } = trims()!;
  expect(isGrown(t, tree)).toBeFalse();
  const loaded = new Town(ROCKY, copy(t));
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
  run(loaded, TREES.trimming + 5);
  expect(loaded.state.walkers.some((w) => w.id === woodman && hasTrunk(loaded, w))).toBeTrue();
  const hut = t.bld(t.state.walkers.find((w) => w.id === woodman)!.bld)!;
  t.remove(at(hut.x, hut.y));
  run(t, 10);
  expect(isGrown(t, tree)).toBeFalse();
  expect(isWhole(copy(t), ROCKY)).toBeTrue();
});

test('each part of the pit can be loaded first', async () => {
  // All test files share one process, and any of them may come first.
  for (const part of ['pit', 'pitLand', 'wholePit', 'quarry', 'quarryPlan', 'trees', 'whole']) {
    const run = Bun.spawn([process.execPath, '-e', `await import('./src/sim/${part}')`], {
      cwd: `${import.meta.dir}/..`,
      stderr: 'pipe',
    });
    expect(`${part}${await new Response(run.stderr).text()}`).toBe(part);
  }
});
