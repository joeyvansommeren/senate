// Large maps and full towns in free play, for the tests of scale and for tools/scale.ts. The streets make cells of the
// same size: homes in the middle, workshops and fields around them, herds and woods outside, and landings on the river.
import { aqueductStages } from '../src/data/bigTown';
import { LOAD } from '../src/data/goods';
import { PEOPLE_PER_FLOOR } from '../src/data/homes';
import { softenSteps, waves } from '../src/data/maps/shape';
import { MODES } from '../src/data/modes';
import { TERRAIN, TREE } from '../src/data/terrain';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';

/** Steps from one street to the next one. A walk round a cell is 44 steps, so it is one round. */
const WIDE = 16;
const HIGH = 6;
const RIVER = 6;
/** Tiles between the last street and the river: room for a landing. */
const BANK = 3;
const FLOORS_PER_HOME = 3;
/** Above the first street, tiles from its corner: the spring, and the tower of the aqueduct. */
const SPRING = 9;
const TOWER = 3;
/** Eleven, but nine where there are baths. */
const HOMES_IN_CELL = 10;

type CellKind = 'homes' | 'work' | 'oaks' | 'meadow';
interface Cell {
  /** The corner where two streets meet. */
  x: number;
  y: number;
  kind: CellKind;
}
interface Wish {
  kind: Kind;
  x: number;
  y: number;
}

/** Large and small workplaces for so many floors. A cell of workplaces takes five large ones and seven small ones. */
function workFor(floors: number) {
  const some = (kind: Kind, floorsForOne: number): Kind[] =>
    new Array(Math.ceil(floors / floorsForOne)).fill(kind);
  const mixed = (lists: Kind[][]) => {
    const most = Math.max(...lists.map((list) => list.length));
    return Array.from({ length: most }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat();
  };
  return {
    large: mixed([some('granary', 60), some('store', 80), some('farm', 28), some('beans', 40)]),
    small: mixed([some('bakery', 60), some('kiln', 60), some('claypit', 120), some('weaver', 150)]),
    /** Cells of oaks have three pig huts and two foresters, cells of meadow three folds. */
    oaks: Math.ceil(floors / 300),
    meadow: Math.ceil(floors / 400),
    landings: Math.ceil(floors / 100),
  };
}

/** Null if so many people do not fit on a map of this size. */
export function bigTown(size: number, people: number): Town | null {
  const floors = people / PEOPLE_PER_FLOOR;
  const work = workFor(floors);
  const homes = Math.ceil(floors / FLOORS_PER_HOME);
  const homeCells = Math.ceil(homes / HOMES_IN_CELL);
  const workCells = Math.ceil(Math.max(work.large.length / 5, work.small.length / 7));
  const count = homeCells + workCells + work.oaks + work.meadow;

  const most = Math.floor((size - 22) / WIDE);
  const across = Math.min(most, Math.ceil(Math.sqrt((count * HIGH) / WIDE)) + 1);
  const down = Math.ceil(count / across);
  if (down * HIGH + 8 > size) return null;
  const left = Math.max(5, Math.floor((size - across * WIDE - RIVER - BANK) / 2));
  const top = Math.floor((size - down * HIGH) / 2);
  const right = left + across * WIDE;
  const river = right + BANK;

  // Homes in the middle, then workplaces, and the land around them.
  const cells: Cell[] = [];
  for (let row = 0; row < down; row++)
    for (let col = 0; col < across; col++)
      cells.push({ x: left + col * WIDE, y: top + row * HIGH, kind: 'homes' });
  const far = ({ x, y }: Cell) =>
    Math.hypot(x + WIDE / 2 - (left + right) / 2, y + HIGH / 2 - top - (down * HIGH) / 2);
  cells.sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x);
  cells.forEach((cell, i) => {
    if (i >= homeCells) cell.kind = 'work';
    if (i >= homeCells + workCells) cell.kind = i < count - work.meadow ? 'oaks' : 'meadow';
  });
  cells.length = count;

  const gateRow = top + Math.floor(down / 2) * HIGH;
  const map = drawMap(size, { left, top, right, bottom: top + down * HIGH, river, gateRow }, cells);
  const wishes = cells.flatMap((cell, i) => fill(cell, i, work));
  for (let i = 0; i < work.landings && i * 3 < down * HIGH - 3; i++)
    wishes.push({ kind: i === 2 ? 'quay' : 'landing', x: right + 1, y: top + i * 3 });
  return build(map, wishes, cells, { left, right, top, down }, floors);
}

/** What stands in a cell. */
function fill({ x, y, kind }: Cell, i: number, work: ReturnType<typeof workFor>): Wish[] {
  const at = (name: Kind, dx: number, dy: number): Wish => ({ kind: name, x: x + dx, y: y + dy });
  if (kind === 'work') {
    const large = work.large.splice(0, 5).map((name, k) => at(name, 1 + k * 3, 1));
    return [...large, ...work.small.splice(0, 7).map((name, k) => at(name, 1 + k * 2, 4))];
  }
  if (kind === 'oaks')
    return [
      at('pigs', 1, 1),
      at('forester', 5, 1),
      at('pigs', 9, 1),
      at('forester', 14, 1),
      at('pigs', 7, 4),
    ];
  if (kind === 'meadow') return [at('sheep', 1, 1), at('sheep', 8, 4), at('sheep', 14, 1)];
  const all = [
    // The street above these is also the street below the next cell, so each street has all services near.
    at('food', 7, 1),
    at('fountain', 8, 1),
    at('goods', 9, 1),
    at('shrine', 8, 5),
    at('well', 7, 5),
    at('watch', 14, 4),
  ];
  const upper = [1, 3, 5, 10, 12, 14];
  // One cell in three has baths in the place of two homes.
  const hasBaths = i % 3 === 0;
  if (hasBaths) all.push(at('baths', 10, 1));
  for (const dx of upper) if (!hasBaths || dx < 10 || dx > 12) all.push(at('plot', dx, 1));
  for (const dx of [1, 3, 5, 10, 12]) all.push(at('plot', dx, 4));
  return all;
}

interface Layout {
  left: number;
  top: number;
  right: number;
  bottom: number;
  river: number;
  gateRow: number;
}

/** Hills, woods and meadows around a flat town on a river. */
function drawMap(size: number, { left, top, right, bottom, river, gateRow }: Layout, cells: Cell[]): MapDef {
  const tiles = size * size;
  const height = new Uint8Array(tiles);
  const terrain = new Uint8Array(tiles);
  const trees = new Uint8Array(tiles);
  const at = (x: number, y: number) => y * size + x;
  const plant = (x: number, y: number, kind: number) => {
    terrain[at(x, y)] = TERRAIN.wood;
    trees[at(x, y)] = kind;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (x >= river && x < river + RIVER) {
        const isShoal = x === river + 2 && y % 8 === 3;
        terrain[at(x, y)] = isShoal ? TERRAIN.fish : TERRAIN.water;
        continue;
      }
      const isTown = x > left - 4 && x < river && y > top - 4 && y < bottom + 4;
      if (isTown || Math.abs(y - gateRow) < 3) continue;
      height[at(x, y)] = Math.max(0, Math.floor(1.6 + 2.6 * waves(x, y, 22, 3)));
      const wood = waves(x, y, 9, 5);
      if (wood > 0.25) plant(x, y, wood > 0.5 ? TREE.oak : TREE.other);
      else if (waves(x, y, 12, 8) > 0.35) terrain[at(x, y)] = TERRAIN.meadow;
      else if (waves(x, y, 6, 9) > 0.7) terrain[at(x, y)] = TERRAIN.rock;
    }
  softenSteps(height, size);
  for (const { x, y, kind } of cells)
    for (let j = y + 1; j < y + HIGH; j++)
      for (let i = x + 1; i < x + WIDE; i++) {
        if (kind === 'oaks') plant(i, j, TREE.oak);
        if (kind === 'meadow') terrain[at(i, j)] = TERRAIN.meadow;
      }
  const start = [0, 1, 2].map((x) => at(x, gateRow));
  return {
    key: `big-${size}-${cells.length}`,
    name: `A map of ${size} tiles`,
    size,
    height,
    terrain,
    trees,
    gate: start[0],
    start,
    tower: { x: left - 3, y: top - 3 },
    waterReach: size * 2,
    waterSupply: 0,
    // The tower of the old channel has water for a small town only. So this one drinks from an aqueduct too.
    springs: [{ tile: at(left + SPRING, top - 3), water: 4000 }],
    modes: ['freePlay'],
    fixed: [
      { kind: 'family', x: left - 3, y: gateRow + 1 },
      { kind: 'conduit', x: left - 3, y: top - 3 },
    ],
    places: { gate: start[0], family: at(left - 3, gateRow + 1), placeA: at((left + right) >> 1, gateRow) },
    quays: [at(right + 1, top + 6)],
    comfortGoal: Number.POSITIVE_INFINITY,
  };
}

/** Puts everything into the state at once: to build it one by one would take minutes. */
function build(
  map: MapDef,
  wishes: Wish[],
  cells: Cell[],
  { left, right, top, down }: { left: number; right: number; top: number; down: number },
  floors: number,
): Town {
  const { state } = new Town(map, 'freePlay');
  // It has farms and bean fields, so it is from before the farmhouses.
  delete state.freePlay!.fields;
  delete state.freePlay!.barley;
  // This fixture was founded before the quay and gate visits were available.
  delete state.freePlay!.visits;
  const at = (x: number, y: number) => y * map.size + x;
  const gateRow = Math.floor(map.gate / map.size);
  for (let x = 0; x <= left; x++) state.roads[at(x, gateRow)] = 3;
  for (let y = top; y <= top + down * HIGH; y++)
    for (let x = left; x <= right; x += WIDE) state.roads[at(x, y)] = 3;
  for (let y = top; y <= top + down * HIGH; y += HIGH)
    for (let x = left; x <= right; x++) state.roads[at(x, y)] = 3;

  state.money = 1_000_000;
  state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  let toHouse = floors;
  for (const { kind, x, y } of wishes) {
    const b = finished(state.next++, kind, x, y);
    if (kind === 'plot' && toHouse > 0) {
      moveIn(b, Math.min(FLOORS_PER_HOME, toHouse));
      toHouse -= b.floors;
    }
    if (kind === 'granary') b.stock = { grain: 10 * LOAD, bread: 6 * LOAD, beans: 3 * LOAD, pork: 2 * LOAD };
    if (kind === 'store') b.stock = { clay: 60, wood: 60, pottery: 80, wool: 40, cloth: 60 };
    state.blds.push(b);
  }
  if (MODES.freePlay.bigTown) {
    const aqueduct = finished(state.next++, 'aqueduct', left + TOWER, top - 3);
    // From the spring to the tile beside the tower, which is two tiles wide.
    aqueduct.line = Array.from({ length: SPRING - TOWER - 1 }, (_, i) => at(left + SPRING - i, top - 3));
    aqueduct.work = {
      ...{ done: aqueductStages(aqueduct.line.length).length, running: false, ticksLeft: 0, got: {} },
      answer: 'streets',
    };
    state.blds.push(aqueduct);
  }
  for (const { x, y, kind } of cells) {
    if (kind !== 'homes') continue;
    const tiles: number[] = [];
    for (let i = 0; i < WIDE; i++) tiles.push(at(x + i, y));
    for (let i = 0; i < HIGH; i++) tiles.push(at(x + WIDE, y + i));
    for (let i = WIDE; i > 0; i--) tiles.push(at(x + i, y + HIGH));
    for (let i = HIGH; i > 0; i--) tiles.push(at(x, y + i));
    state.beats.push({ id: state.next++, tiles, broken: false });
  }
  const town = new Town(map, state);
  town.rebuild(true);
  return town;
}

function finished(id: number, kind: Kind, x: number, y: number): Bld {
  const b: Bld = {
    ...{ id, kind, x, y, live: kind !== 'plot', q: 0, floors: 0, bad: 0 },
    got: { food: 0, bread: 0, goods: 0, yard: 0, watch: 0 },
    ...{
      at: {},
      staffed: false,
      beats: [],
      site: 0,
      paused: false,
      stock: {},
      calm: 0,
      hungry: 0,
      change: 0,
    },
  };
  if (kind === 'farm') b.crop = { grown: 0, cut: 0, hands: 0 };
  return b;
}
/** A Decent family that has lived here for some time. */
function moveIn(home: Bld, floors: number) {
  Object.assign(home, { live: true, q: 2, floors, calm: 4, cloth: 6, meals: ['bread', 'beans', 'bread'] });
  Object.assign(home.got, { food: 2, bread: 0, goods: 3, watch: 3 });
  home.pantry = { bread: 2 * floors, beans: floors };
}
