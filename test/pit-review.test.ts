// What a review of the pit found, one test for each. Two rules stand behind most of them. Nothing may stand, come back or lie
// on a tile that has opened, and no tile opens under something. And a way that disappears is a normal state, not an error.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { COMUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { BLOCK_WORK } from '../src/data/rockFields';
import { BANKS } from '../src/data/stone';
import { STONE } from '../src/data/text/stone';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { buildCrossing } from '../src/sim/crossings';
import { removeDitch } from '../src/sim/ditches';
import { clearFields } from '../src/sim/fields';
import { landYear } from '../src/sim/land';
import { leaveBlock, pitWork, rockLeft } from '../src/sim/pit';
import { fieldAt, floorOf, hasLostGround, isCovered, isPit, landAt, rockFieldsOf } from '../src/sim/pitLand';
import { quarryAt, quarryWait, stoneAhead } from '../src/sim/quarry';
import { proposeQuarry } from '../src/sim/quarryPlan';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { shapeOf } from '../src/view/height';
import { pitLandOf } from '../src/view/pitShape';
import { river } from './crossing-town';
import { at, ROCKY, withYard } from './pit-town';
import { during, playWith } from './switches';

playWith({ pit: true, stone: true });

const run = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    t.step();
    t.news.length = 0;
  }
};
const copy = (t: Town) => JSON.parse(JSON.stringify(t.state)) as State;
const whole = (t: Town) => isWhole(copy(t), t.map);
/** Puts floors into the land without a clock, as if the men had cut there. */
function opens(t: Town, tiles: number[]) {
  const pit = t.state.freePlay!.pit!;
  for (const tile of tiles) {
    pit.floors[tile] = 1;
    pit.since[tile] = t.month();
    pit.first[fieldAt(t.map, tile)!.id] ??= tile;
  }
  t.rebuild(true);
}
/** The ox cart is on its way home with a block. */
function returning() {
  const { t, yard } = withYard();
  const cart = () => t.state.walkers.find((w) => w.job === 'ox' && w.left === 1);
  for (let i = 0; i < 8 * MONTH && !cart(); i++) run(t, 1);
  expect(yard.dig!.cart).toBeTrue();
  return { t, yard, ox: cart()! };
}
/** Wells stand on every free tile round the rock: nobody comes to it any more. */
function closeIn(t: Town) {
  const well = t.state.blds.find((b) => b.kind === 'well')!;
  const S = t.map.size;
  for (const { tiles } of rockFieldsOf(t.map))
    for (const tile of tiles)
      for (const side of [tile - 1, tile + 1, tile - S, tile + S]) {
        if (tiles.includes(side) || t.buildingAt[side] || t.state.roads[side]) continue;
        const [x, y] = [side % S, Math.floor(side / S)];
        t.state.blds.push({ ...structuredClone(well), id: t.state.next++, x, y });
        t.buildingAt[side] = t.state.blds.at(-1)!.id;
      }
  t.rebuild();
}
/** A street up to the rock, so that something can stand on it. */
function streetToRock(t: Town) {
  t.pave([at(28, 7), at(28, 6), at(28, 5), at(28, 4), at(29, 4), at(30, 4), at(31, 4)]);
  return at(32, 4);
}

test('1: a ferry never carries the way to the rock, so its crew and the yard cannot wait for each other', () => {
  const { t: land, from, to } = river(5);
  // The yard stands on the bank of the gate, and the rock lies behind the water.
  const map = {
    ...land.map,
    rockFields: [{ rock: 'tufa' as const, x: 17, y: 17, rows: ['###', '###', '###'] }],
  };
  const t = new Town(map, 'freePlay');
  t.state.money = 1e6;
  const home = Object.assign(t.place('plot', 1, 17)!, { site: 0, live: true, floors: 2 });
  const ferry = buildCrossing(t, from, to, 'ferry')!;
  ferry.ticksLeft = 0;
  t.pave([to, to + 1]);
  t.rebuild(true);
  expect(ferry.staffed).toBeTrue();
  t.state.freePlay!.staffOrder = ['workshops', 'works', 'food', 'stores', 'services'];
  // A yard that promises rock behind a ferry would be the fault itself.
  expect(proposeQuarry(t, 8, 17)?.left ?? 0).toBe(0);
  const yard = t.place('quarry', 8, 17);
  if (yard) yard.site = 0;
  for (const floors of [1, 2, 3, 4]) {
    home.floors = floors;
    t.rebuild(true);
    run(t, 50);
  }
  expect(whole(t)).toBeTrue();
  expect(loadTown(saveTown(t)).town).toBeDefined();
});

test('2: Undo brings nothing back that would stand in a pit, and he keeps the coins that it gave', () => {
  const { t } = withYard();
  const tile = streetToRock(t);
  const { money } = t.state;
  const well = t.place('well', 32, 4)!;
  well.site = 0;
  t.remove(tile);
  opens(t, [tile]);
  const after = t.state.money;
  // The well cannot come back. So Undo means the step before it: the well was placed, and its price returns.
  t.undo();
  expect(t.bld(well.id)).toBeUndefined();
  expect(whole(t)).toBeTrue();
  expect(isPit(t, tile)).toBeTrue();
  expect(t.state.money).toBeGreaterThanOrEqual(after);
  expect(t.state.money).toBeLessThanOrEqual(money + 20);
  while (t.undo()) expect(whole(t)).toBeTrue();
});

test('2: the same for a hedge, a stone street, a street and a ruin', () => {
  const { t } = withYard();
  const [first, second, third] = rockFieldsOf(ROCKY)[0].tiles;
  placePiece(t, 'cypress', first);
  t.remove(first);
  t.pave([second]);
  t.remove(second);
  opens(t, [first, second, third]);
  for (let i = 0; i < 6; i++) {
    t.undo();
    expect(whole(t)).toBeTrue();
    expect(t.state.roads[second]).toBe(0);
  }
});

test('2: the same for a field and a ditch, and no tile opens under them', () => {
  during({ water: true, fields: true }, () => {
    const t = new Town(VALLEY, 'freePlay');
    t.state.money = 1e5;
    const S = VALLEY.size;
    const [{ tiles }] = rockFieldsOf(VALLEY);
    // A field of nobody and a ditch, as the rules keep them.
    const own = new Set(tiles);
    const row = tiles.filter((tile) => own.has(tile + S) && own.has(tile + 2 * S)).slice(0, 3);
    const book = t.state.freePlay!;
    for (const tile of row) book.fields![tile] = { crop: 'wheat', farm: 0, grown: 0, made: 0 };
    const line = { tiles: row.map((tile) => tile + 2 * S) };
    book.irrigation = { ditches: [line as never], troughs: [] };
    t.rebuild(true);
    for (const tile of [...row, ...line.tiles]) expect(landAt(t, tile)).toBe('held');
    expect(clearFields(t, row)).toBeTrue();
    expect(removeDitch(t, line.tiles[0])).toBeTrue();
    for (const tile of [...row, ...line.tiles]) expect(landAt(t, tile)).toBe('free');
    opens(t, [row[0], line.tiles[1]]);
    while (t.undo()) {
      expect(Object.keys(book.fields!).map(Number)).not.toContain(row[0]);
      expect((book.irrigation?.ditches ?? []).flatMap((one) => one.tiles)).not.toContain(line.tiles[1]);
    }
    // The other two came back.
    expect(Object.keys(book.fields!)).toHaveLength(2);
    expect(book.irrigation?.ditches ?? []).toHaveLength(0);
  });
});

test('3: no tile opens beside a wall, so a wall never stands in the middle of a pit', () => {
  const { t } = withYard();
  t.listOf('store', ['store'])[0].stock.pottery = 100;
  const { tiles } = rockFieldsOf(ROCKY)[0];
  const own = new Set(tiles);
  const pairs = tiles.filter((tile) => own.has(tile + 1)).slice(4, 7);
  for (const tile of pairs) expect(placePiece(t, 'wall', tile, tile + 1)).not.toBeNull();
  run(t, 30 * MONTH);
  expect(tiles.some((tile) => (floorOf(t, tile) ?? 0) > 0)).toBeTrue();
  for (const tile of pairs) expect([isPit(t, tile), isPit(t, tile + 1)]).toEqual([false, false]);
  expect(whole(t)).toBeTrue();
});

test('4 and 5: the yard goes, or its way, while the ox is on his way home: the block never lies in the pit', () => {
  for (const isClosed of [true, false]) {
    const { t, yard } = returning();
    if (isClosed) closeIn(t);
    // The panel still has something to say.
    expect(() => [landYear(t, yard), quarryWait(t, yard), pitWork(t, yard)]).not.toThrow();
    expect(() => stoneAhead(t, yard, 12)).not.toThrow();
    run(t, 40);
    expect(whole(t)).toBeTrue();
    t.remove(at(yard.x, yard.y));
    expect(whole(t)).toBeTrue();
    const { blocks = [], floors } = t.state.freePlay!.pit!;
    expect(blocks.filter((tile) => floors[tile] !== undefined || t.buildingAt[tile])).toEqual([]);
    // There was a free tile beside the pit, so the block is not lost.
    if (!isClosed) expect(blocks).toHaveLength(1);
    run(t, 40);
    expect(loadTown(saveTown(t)).town).toBeDefined();
    void leaveBlock;
  }
});

test('5: when every way is closed the yard works at the block that it has, and then says why it stops', () => {
  const { t, yard } = returning();
  closeIn(t);
  run(t, 8 * MONTH);
  expect(yard.dig!.cart).toBeUndefined();
  expect(quarryWait(t, yard).text).toBe(STONE.noWay);
  expect(whole(t)).toBeTrue();
});

test('third look 2: a tile that opens changes the ways at once, so a town that is opened again lives on as the same one', () => {
  const { t, yard } = withYard();
  for (let i = 0; i < 20 && yard.dig?.tile === undefined; i++) run(t, 1);
  const { revision } = t;
  const loaded = new Town(ROCKY, copy(t));
  run(loaded, 3 * MONTH);
  run(t, 3 * MONTH);
  expect(t.revision).toBeGreaterThan(revision);
  expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
});

/** The block was rolled aside, and the ox brings it: no block is buried, and none is lost. */
function getsItsBlock(t: Town, b: Bld) {
  const covered = () => (t.state.freePlay!.pit!.blocks ?? []).some((tile) => !!t.buildingAt[tile]);
  expect(covered()).toBeFalse();
  for (let i = 0; i < 2 * MONTH && b.dig?.block === undefined; i++) {
    b.staffed = true;
    run(t, 1);
  }
  expect(b.dig!.block).toBeDefined();
  expect(whole(t)).toBeTrue();
}
test('third look 3: a yard that comes back by Undo buries no block', () => {
  const { t, yard } = returning();
  // No open land is left, so the block can only lie on a street.
  const well = t.state.blds.find((b) => b.kind === 'well')!;
  for (let tile = 0; tile < t.map.size ** 2; tile++)
    if (landAt(t, tile) === 'free' && !t.state.roads[tile])
      t.state.blds.push({
        ...structuredClone(well),
        id: t.state.next++,
        x: tile % t.map.size,
        y: Math.floor(tile / t.map.size),
      });
  t.rebuild();
  t.remove(at(yard.x, yard.y));
  expect(t.state.freePlay!.pit!.blocks).toHaveLength(1);
  t.undo();
  getsItsBlock(t, t.bld(yard.id)!);
});

test('third look 3: a new yard on the ground where a block lies rolls it aside and fetches it', () => {
  const { t, yard } = withYard();
  t.remove(at(yard.x, yard.y));
  t.state.freePlay!.pit!.blocks = [at(yard.x + 1, yard.y + 1)];
  const next = t.place('quarry', yard.x, yard.y)!;
  next.site = 0;
  t.rebuild();
  getsItsBlock(t, next);
});

test('fourth look: who builds on a block rolls it aside, with a yard and without one', () => {
  const { t, yard } = withYard();
  const loose = () => yard.dig?.loose;
  for (let i = 0; i < 8 * MONTH && loose() === undefined; i++) run(t, 1);
  const first = loose()!;
  const put = (tile: number) => {
    const well = structuredClone(t.state.blds.find((b) => b.kind === 'well')!);
    t.state.blds.push({
      ...well,
      id: t.state.next++,
      x: tile % t.map.size,
      y: Math.floor(tile / t.map.size),
    });
    t.rebuild();
  };
  put(first);
  expect(loose()).not.toBe(first);
  expect(t.buildingAt[loose()!]).toBe(0);
  t.remove(at(yard.x, yard.y));
  const [left] = t.state.freePlay!.pit!.blocks!;
  put(left);
  const [now] = t.state.freePlay!.pit!.blocks!;
  expect(now).not.toBe(left);
  expect(t.buildingAt[now]).toBe(0);
});

test('a tree or a garden from the list rolls a block aside too', () => {
  const { t, yard } = withYard();
  for (let i = 0; i < 8 * MONTH && yard.dig?.loose === undefined; i++) run(t, 1);
  t.remove(at(yard.x, yard.y));
  const [left] = t.state.freePlay!.pit!.blocks!;
  expect(placePiece(t, 'cypress', left)).toBeTruthy();
  const [now] = t.state.freePlay!.pit!.blocks!;
  expect(now).not.toBe(left);
  expect(isCovered(t, now)).toBeFalse();
});

test('fourth look: rock that fields and walls shut in is no stone of anybody', () => {
  const { t, yard } = withYard();
  const [{ tiles }] = rockFieldsOf(ROCKY);
  const inner = tiles.find((tile) =>
    [1, -1, t.map.size, -t.map.size].every((by) => tiles.includes(tile + by)),
  )!;
  const before = quarryAt(t, yard.x, yard.y)!.left;
  const well = structuredClone(t.state.blds.find((b) => b.kind === 'well')!);
  for (const by of [1, -1, t.map.size, -t.map.size]) {
    const tile = inner + by;
    t.state.blds.push({
      ...well,
      id: t.state.next++,
      x: tile % t.map.size,
      y: Math.floor(tile / t.map.size),
    });
  }
  t.rebuild();
  expect(landAt(t, inner)).not.toBe('opened');
  const after = quarryAt(t, yard.x, yard.y)!.left;
  expect(after).toBeLessThan(before);
  expect(rockLeft(t, yard)).not.toContain(inner);
});

test('third look 4: the last tile is promised once, also when two yards had nearly finished it', () => {
  const { t, yard } = withYard();
  const second = t.place('quarry', 25, 9)!;
  second.site = 0;
  const { tiles } = rockFieldsOf(ROCKY)[0];
  const [last] = tiles.filter((tile) => !isPit(t, tile));
  opens(
    t,
    tiles.filter((tile) => tile !== last),
  );
  for (const b of [yard, second]) b.dig = { cut: BLOCK_WORK };
  const floors = quarryAt(t, yard.x, yard.y)!.left / 2;
  const ahead = (b: Bld) => stoneAhead(t, b, 240).reduce((sum, units) => sum + units, 0) / LOAD;
  expect(ahead(yard) + ahead(second)).toBeLessThanOrEqual(2 * floors);
});

test('third look 5: Undo brings no aqueduct back whose arches would stand in the pit', () => {
  const tower = { kind: 'aqueduct' as const, x: 1, y: 1, line: [rockFieldsOf(ROCKY)[0].tiles[3]] };
  const { t } = withYard();
  expect(hasLostGround(t, tower)).toBeFalse();
  opens(t, tower.line);
  expect(hasLostGround(t, tower)).toBeTrue();
});

test('6: no rock lies near a spring, so a pit never takes the place of an aqueduct', () => {
  for (const map of FREE_MAPS)
    for (const { tile } of map.springs ?? [])
      for (const rock of rockFieldsOf(map).flatMap(({ tiles }) => tiles)) {
        const [x, y] = [
          (rock % map.size) - (tile % map.size),
          Math.floor(rock / map.size) - Math.floor(tile / map.size),
        ];
        expect(Math.max(Math.abs(x), Math.abs(y)), `${map.key} ${rock}`).toBeGreaterThan(3);
      }
});

test('7: in a town of the older quarry the card still misses a store that is not finished', () => {
  const look = (pit: boolean) =>
    during({ pit }, () => {
      const t = new Town(VALLEY, 'freePlay');
      t.state.money = 1e5;
      t.pave(Array.from({ length: 12 }, (_, i) => VALLEY.gate + i));
      expect(t.place('store', 3, 25)!.site).toBeGreaterThan(0);
      for (let i = 0; i < VALLEY.size ** 2; i++) {
        const plan = proposeQuarry(t, i % VALLEY.size, Math.floor(i / VALLEY.size));
        if (plan && !plan.problem) return [plan.hasStore, plan.buildsStore];
      }
      throw new Error('No place');
    });
  expect(look(false)).toEqual([false, false]);
  // In a new town the card says that it is a building site, and not that there is none.
  expect(look(true)).toEqual([false, true]);
});

test('8: two yards at one field do not promise the same stone twice', () => {
  const { t, yard } = withYard();
  const { tiles } = rockFieldsOf(ROCKY)[0];
  const second = t.place('quarry', 25, 9)!;
  second.site = 0;
  // Only two tiles are left to cut.
  const left = tiles.filter((tile) => !isPit(t, tile)).slice(0, 2);
  opens(
    t,
    tiles.filter((tile) => !left.includes(tile)),
  );
  const floors = quarryAt(t, yard.x, yard.y)!.left / 2;
  const ahead = (b: Bld) => stoneAhead(t, b, 240).reduce((sum, units) => sum + units, 0) / LOAD;
  expect(quarryAt(t, second.x, second.y)!.left / 2).toBe(floors);
  expect(ahead(yard) + ahead(second)).toBeLessThanOrEqual(2 * floors);
  expect(ahead(yard) + ahead(second)).toBeGreaterThan(0);
});

test('9: two kinds of rock in reach: each gives its own loads in its own time', () => {
  const rows = ['###', '###', '###'];
  const map = {
    ...ROCKY,
    rockFields: [
      { rock: 'limestone' as const, x: 33, y: 2, rows },
      { rock: 'marble' as const, x: 33, y: 8, rows },
    ],
  };
  const t = new Town(map, structuredClone(withYard().t.state));
  t.state.blds = t.state.blds.filter((b) => b.kind !== 'quarry');
  t.rebuild(true);
  const plan = proposeQuarry(t, 29, 9)!;
  expect(plan.left).toBe(36);
  expect(plan.rocks.map(({ rock, left }) => [rock, left])).toEqual(
    expect.arrayContaining([
      ['limestone', 18],
      ['marble', 18],
    ]),
  );
  const { yearly, rock } = plan;
  const rate = yearly / BANKS[rock].perYear;
  expect(plan.years).toBeCloseTo(18 / (BANKS.limestone.perYear * rate) + 18 / (BANKS.marble.perYear * rate));
});

test('10: who asks for the height of the ground does not count the rock again', () => {
  const t = new Town(COMUM, 'freePlay');
  const land = pitLandOf(t);
  shapeOf(t);
  let asked = 0;
  const { since } = t.state.freePlay!.pit!;
  t.state.freePlay!.pit!.since = new Proxy(since, {
    get(all, tile) {
      asked++;
      return Reflect.get(all, tile);
    },
  });
  for (let i = 0; i < 100; i++) shapeOf(t);
  expect(asked).toBe(0);
  // A new month and a new layout are seen at once.
  t.state.tick += MONTH;
  shapeOf(t);
  expect(asked).toBeGreaterThan(0);
  expect(pitLandOf(t)).toBe(land);
});
