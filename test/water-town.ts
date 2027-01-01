// A small harbour for the tests of ships, ports and the shore: a street, a wide bank, a sea to the south, and a river that runs down to it
// in the west. Everything finds its place, so nothing here is about the ground.
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { countMade } from '../src/sim/goods';
import { whyNot } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld, Good, Kind, MapDef } from '../src/sim/types';
import { feed } from './small-coast';
import { elbow } from './towns';

export const SIZE = 56;
export const at = (x: number, y: number) => y * SIZE + x;
export const MAIN = 20;
/** A second street, one row above the bank of the yards. */
export const SHORE = 26;
/** The first row of the sea. */
export const SEA = 31;

function makeMap(): MapDef {
  const terrain = new Uint8Array(SIZE * SIZE);
  const fill = (x0: number, y0: number, x1: number, y1: number, ground: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) terrain[at(x, y)] = ground;
  };
  fill(0, SEA, SIZE - 1, SIZE - 1, TERRAIN.sea);
  fill(12, SEA + 5, 15, SEA + 7, TERRAIN.fish);
  fill(40, SHORE + 1, 55, SEA - 1, TERRAIN.sand);
  const start = [0, 1, 2].map((x) => at(x, MAIN));
  return {
    key: 'harbour',
    name: 'The small harbour',
    size: SIZE,
    height: new Uint8Array(SIZE * SIZE),
    terrain,
    gate: start[0],
    start,
    tower: { x: 44, y: 2 },
    waterReach: 60,
    waterSupply: 0,
    comfortGoal: Number.POSITIVE_INFINITY,
    modes: ['freePlay'],
    fixed: [{ kind: 'family', x: 1, y: 17 }],
    places: { gate: start[0] },
  };
}
export const HARBOUR = makeMap();

/** The same land with the name of the river mouth, so that its guests know the way. */
export const GUEST_HARBOUR: MapDef = { ...HARBOUR, key: 'river-mouth' };

/** A town with its two streets, and people who live from somewhere else. Two of them work for each floor. */
export function harbour(homes = 24, map = HARBOUR): Town {
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 100000;
  t.pave(elbow(t, 3, MAIN, 54, MAIN));
  t.pave(elbow(t, 10, MAIN, 10, SHORE));
  t.pave(elbow(t, 10, SHORE, 54, SHORE));
  t.pause(1, true);
  for (let y = 18; homes > 0; y -= 3) {
    if (y < 18) t.pave(elbow(t, 8, y + 2, 54, y + 2));
    for (let x = 8; x < 54 && homes > 0; x += 2, homes--) feed(put(t, 'plot', x, y));
  }
  t.pave(elbow(t, 54, 1, 54, MAIN));
  t.rebuild();
  t.clearUndo();
  return t;
}
export function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const problem = whyNot(t, kind, x, y);
  if (problem) throw new Error(`${kind} ${x},${y}: ${problem}`);
  return t.place(kind, x, y)!;
}
/** The same, and finished at once. A street leads down to what stands lower on the bank. */
export function ready(t: Town, kind: Kind, x: number, y: number, stock: Bld['stock'] = {}): Bld {
  if (y > SHORE + 1) t.pave(elbow(t, x, SHORE + 1, x, y - 1));
  const b = put(t, kind, x, y);
  b.site = 0;
  for (const [good, units] of Object.entries(stock) as [Good, number][]) {
    b.stock[good] = units;
    countMade(t, good, units);
  }
  t.rebuild();
  return b;
}
/** So many months, or until something is true. The homes always have food from somewhere else. Gives the ticks that passed. */
export function live(t: Town, months: number, until?: () => boolean): number {
  const all = Math.round(months * MONTH);
  for (let i = 0; i < all; i++) {
    if (t.state.tick % MONTH === 0) for (const b of t.state.blds) if (b.kind === 'plot') feed(b);
    t.step();
    if (until?.()) return i + 1;
  }
  return all;
}
