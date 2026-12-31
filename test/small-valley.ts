// A small valley with everything that the rules of goods need: clay, wood, a ford, fields and the old conduit.
import { ALL_GOODS, GOODS } from '../src/data/goods';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { hasFields, reachOf, sowFields } from '../src/sim/fields';
import { onTheWay, stockOf } from '../src/sim/goods';
import { whyNot } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld, FieldCrop, Good, Kind, MapDef, Mode } from '../src/sim/types';
import { elbow } from './towns';

const SIZE = 44;
/** The main street runs from the gate along this row. */
export const MAIN = 20;
/** The street to the fields runs along this column, over the ford. */
export const SOUTH = 24;

function makeMap(): MapDef {
  const at = (x: number, y: number) => y * SIZE + x;
  const terrain = new Uint8Array(SIZE * SIZE);
  const fill = (x0: number, y0: number, x1: number, y1: number, ground: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) terrain[at(x, y)] = ground;
  };
  fill(3, 23, 7, 25, TERRAIN.clay);
  fill(14, 23, 20, 26, TERRAIN.wood);
  fill(0, 29, SIZE - 1, 31, TERRAIN.water);
  fill(SOUTH, 29, SOUTH, 31, TERRAIN.ford);
  fill(8, 32, SIZE - 2, SIZE - 2, TERRAIN.farmland);
  const start = [0, 1, 2].map((x) => at(x, MAIN));
  return {
    key: 'small',
    name: 'The small valley',
    size: SIZE,
    height: new Uint8Array(SIZE * SIZE),
    terrain,
    gate: start[0],
    start,
    tower: { x: 34, y: 17 },
    waterReach: 60,
    waterSupply: 0,
    comfortGoal: Number.POSITIVE_INFINITY,
    modes: ['story', 'freePlay'],
    fixed: [
      { kind: 'family', x: 3, y: 17 },
      { kind: 'conduit', x: 34, y: 18 },
    ],
    places: { gate: start[0] },
    springs: [
      { tile: at(12, 1), water: 44 },
      { tile: at(30, 1), water: 72 },
    ],
  };
}
export const SMALL = makeMap();

/** An empty valley with the main street and the street to the fields. The clock runs. */
export function valley(mode: Mode = 'story'): Town {
  const t = new Town(SMALL, mode);
  if (t.state.story) t.state.story.card = -1;
  t.state.money = 100000;
  t.pave(elbow(t, 3, MAIN, 40, MAIN));
  t.pave(elbow(t, SOUTH, MAIN, SOUTH, 42));
  return t;
}

/** The farm of a new town: a farmhouse at the same place, with this crop behind it. The row of the houses stays free. */
function putFarmhouse(t: Town, x: number, y: number, crop: FieldCrop): Bld {
  const problem = whyNot(t, 'farmhouse', x, y);
  if (problem) throw new Error(`farmhouse ${x},${y}: ${problem}`);
  const b = t.place('farmhouse', x, y)!;
  const { size } = t.map;
  sowFields(
    t,
    crop,
    reachOf(t, b.id).filter((tile) => Math.floor(tile / size) > y + 2),
  );
  return b;
}
/** "farm" and "beans" are of the kind that this town has. */
export function put(t: Town, kind: Kind, x: number, y: number): Bld {
  if (hasFields(t) && (kind === 'farm' || kind === 'beans'))
    return putFarmhouse(t, x, y, kind === 'farm' ? 'wheat' : 'beans');
  const problem = whyNot(t, kind, x, y);
  if (problem) throw new Error(`${kind} ${x},${y}: ${problem}`);
  return t.place(kind, x, y)!;
}
export function run(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) t.step();
}
export const runMonths = (t: Town, months: number) => run(t, months * MONTH);
/** Runs until the first day of this month, at least one tick. */
export function runTo(t: Town, month: number) {
  do t.step();
  while (today(t).month !== month || t.state.tick % MONTH !== 0);
}
export const familyOf = (t: Town) => t.state.blds.find((b) => b.kind === 'family')!;

/** Homes with people in them, far from the main street, so that there are workers at once. Nobody serves them. */
export function settlers(t: Town, homes: number, floors = 1): Bld[] {
  t.pave(elbow(t, 38, MAIN, 38, 2));
  t.pave(elbow(t, 32, 2, 38, 2));
  t.pave(elbow(t, 32, 2, 32, 16));
  const list: Bld[] = [];
  for (let y = 3; y < 16; y += 2)
    for (const x of [30, 33, 36, 39])
      if (list.length < homes && !whyNot(t, 'plot', x, y)) list.push(put(t, 'plot', x, y));
  if (list.length < homes) throw new Error('no room for all settlers');
  for (const b of list) Object.assign(b, { live: true, floors });
  t.rebuild();
  return list;
}
/** Runs months while these homes always have food from somewhere else. */
export function runFed(t: Town, homes: Bld[], months: number) {
  for (let i = 0; i < months * MONTH; i++) {
    if (i % MONTH === 0) for (const b of homes) b.got.food = 3;
    t.step();
  }
}
/** Finishes all building sites. */
export function finishSites(t: Town) {
  run(t, Math.max(0, ...t.state.blds.map((b) => b.site)));
}

/** The valley with a working village: homes, food, clay, wood, kilns, fields and a granary. */
export function village(mode: Mode = 'story'): Town {
  const t = valley(mode);
  t.pave(elbow(t, 8, 14, 22, 14));
  t.pave(elbow(t, 8, MAIN, 8, 14));
  t.pave(elbow(t, 22, MAIN, 22, 14));
  put(t, 'claypit', 5, 21);
  put(t, 'forester', 19, 21);
  put(t, 'store', 8, 21);
  put(t, 'kiln', 12, 21);
  put(t, 'kiln', 14, 21);
  put(t, 'granary', 25, 21);
  put(t, 'farm', 25, 33);
  put(t, 'farm', 21, 33);
  put(t, 'bakery', 28, 21);
  for (const x of [11, 17]) put(t, 'food', x, 19);
  put(t, 'goods', 13, 19);
  for (const [x, y] of [
    [10, 19],
    [16, 19],
    [21, 19],
    [10, 13],
    [15, 13],
    [21, 13],
    [9, 16],
    [21, 16],
  ])
    put(t, 'well', x, y);
  put(t, 'shrine', 15, 19);
  let homes = 0;
  for (let y = 11; y < MAIN; y++)
    for (let x = 6; x < 26 && homes < 30; x++)
      if (!whyNot(t, 'plot', x, y)) {
        put(t, 'plot', x, y);
        homes++;
      }
  return t;
}

/** All units of a good in the town. */
export const inTown = (t: Town, good: Good) => stockOf(t, good) + onTheWay(t, good);

/** Follows made and used over many months, because the town itself remembers only twelve. */
export class Books {
  private begin: Record<Good, number>;
  private closed = Object.fromEntries(ALL_GOODS.map((g) => [g, 0])) as Record<Good, number>;
  /** The town may be another one after a save. */
  constructor(
    public t: Town,
    private goods = GOODS,
  ) {
    this.begin = Object.fromEntries(
      goods.map((g) => [g, inTown(t, g) - this.thisMonth(g)]),
    ) as typeof this.begin;
  }
  private thisMonth(good: Good) {
    const row = this.t.state.flows[good];
    return row ? row.made[11] - row.used[11] : 0;
  }
  run(ticks: number) {
    for (let i = 0; i < ticks; i++) {
      if (this.t.state.tick % MONTH === 0) for (const g of this.goods) this.closed[g] += this.thisMonth(g);
      this.t.step();
    }
  }
  /** What is in the town and what should be there. */
  check(good: Good) {
    return {
      there: inTown(this.t, good),
      should: this.begin[good] + this.closed[good] + this.thisMonth(good),
    };
  }
}
