// A village beside a field of rock, for the tests of the pit.
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import type { Bld, MapDef } from '../src/sim/types';
import { MAIN, SMALL, village } from './small-valley';

const SIZE = SMALL.size;
export const at = (x: number, y: number) => y * SIZE + x;
const ROWS = ['..####..', '.######.', '#######.', '.#######', '..#####.', '...##...'];
/** Sheep graze on and around the rock. */
const terrain = SMALL.terrain.slice();
for (let y = 0; y < 13; y++) for (let x = 31; x < SIZE; x++) terrain[at(x, y)] = TERRAIN.meadow;
export const ROCKY: MapDef = {
  ...SMALL,
  terrain,
  rockFields: [{ rock: 'tufa', x: 32, y: 2, rows: ROWS }],
};
/** Free hands, a store that takes stone, and a street that ends six tiles from the rock. */
export function rockyVillage(): Town {
  const t = new Town(ROCKY, structuredClone(village('freePlay').state));
  t.state.money = 1e5;
  t.state.tick = 24 * MONTH;
  t.state.freePlay!.trade.year += 2;
  for (const b of t.state.blds) b.site = 0;
  for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, floors: 4, q: 2 });
  t.pave(Array.from({ length: 12 }, (_, i) => at(28, MAIN - 1 - i)));
  t.rebuild(true);
  return t;
}
/** The yard stands at the end of that street. */
export function withYard(t = rockyVillage()): { t: Town; yard: Bld } {
  const yard = t.place('quarry', 29, 9)!;
  yard.site = 0;
  for (const store of t.listOf('store', ['store']))
    t.setOrder(store.id, 'stone', { kind: 'takes', loads: 8 });
  t.rebuild();
  return { t, yard };
}
