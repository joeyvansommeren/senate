// A small coast for free play: oaks in the west, meadow in the middle, fields, and a sea with two fish grounds.
import { GOODS } from '../src/data/goods';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { countUsed } from '../src/sim/goods';
import { whyNot } from '../src/sim/ground';
import { has } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { elbow } from './towns';

export const SIZE = 48;
export const at = (x: number, y: number) => y * SIZE + x;
/** The street runs from the gate along this row, and the bank of the sea is just below it. */
export const MAIN = 20;
export const BANK = MAIN + 1;
export const SEA = BANK + 2;

function makeMap(): MapDef {
  const terrain = new Uint8Array(SIZE * SIZE);
  const fill = (x0: number, y0: number, x1: number, y1: number, ground: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) terrain[at(x, y)] = ground;
  };
  // 36 oaks, 40 tiles of meadow and room for four fields.
  fill(4, 10, 9, 15, TERRAIN.wood);
  fill(16, 12, 23, 16, TERRAIN.meadow);
  fill(28, 14, 39, 19, TERRAIN.farmland);
  fill(0, SEA, SIZE - 1, SIZE - 1, TERRAIN.sea);
  fill(6, SEA + 4, 8, SEA + 5, TERRAIN.fish);
  const start = [0, 1, 2].map((x) => at(x, MAIN));
  return {
    key: 'coast',
    name: 'The small coast',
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
export const COAST = makeMap();

/** The coast with its street and enough workers. Free play begins on 1 March. */
export function coast(homes = 12): Town {
  const t = new Town(COAST);
  t.state.money = 100000;
  t.pave(elbow(t, 3, MAIN, 46, MAIN));
  t.pave(elbow(t, 42, MAIN, 42, 1));
  t.pause(1, true);
  for (let y = 1; homes > 0; y += 2)
    for (const x of [40, 43]) if (homes-- > 0) Object.assign(put(t, 'plot', x, y), { live: true, floors: 2 });
  t.rebuild();
  return t;
}
export function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const problem = whyNot(t, kind, x, y);
  if (problem) throw new Error(`${kind} ${x},${y}: ${problem}`);
  return t.place(kind, x, y)!;
}
/** The same, and finished at once. */
export function ready(t: Town, kind: Kind, x: number, y: number): Bld {
  const b = put(t, kind, x, y);
  b.site = 0;
  t.rebuild();
  return b;
}

/** People with food from somewhere else. */
export function feed(home: Bld) {
  Object.assign(home, { live: true, floors: 2, pantry: { grain: 6 } });
}
/** One tick in a town where homes have food from somewhere else. */
export function live(t: Town) {
  if (t.state.tick % MONTH === 0) for (const b of t.state.blds) if (b.kind === 'plot') feed(b);
  t.step();
}
/** Lives for some months and takes all goods away at the end of each one. Gives what each month brought. */
export function collect(t: Town, b: Bld, months: number, good = GOODS.find((g) => has(b, g))): number[] {
  const list: number[] = [];
  for (let month = 0; month < months; month++) {
    let sum = 0;
    for (let i = 0; i < MONTH; i++) {
      live(t);
      if (i % 100 !== 99 && i !== MONTH - 1) continue;
      for (const g of GOODS) {
        if (good && g !== good) continue;
        const units = has(b, g);
        if (!units) continue;
        sum += units;
        b.stock[g] = 0;
        countUsed(t, g, units);
      }
    }
    list.push(sum);
  }
  return list;
}
export const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
