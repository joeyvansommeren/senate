// The laws of the pit, for law.ts: nothing on a tile that has opened, no second floor without its ledge, exact books of stone,
// and no promise above what they can still give.

import { LOAD } from '../src/data/goods';
import { BLOCK_WORK, PIT } from '../src/data/rockFields';
import { BATH_STONE } from '../src/data/stone';
import { hasPits, sidesOf } from '../src/sim/pitLand';
import type { State } from '../src/sim/types';
import { type Law, Line } from './law';

export { PIT_PROMISE } from './pitSupply';

const HALF = BLOCK_WORK / PIT.loads;
/** Loads in blocks that are no goods yet. */
function inBlocks({ freePlay, blds }: State) {
  let loads = PIT.loads * (freePlay!.pit!.blocks?.length ?? 0);
  for (const { dig } of blds) {
    if (!dig) continue;
    loads += PIT.loads * (Number(dig.loose !== undefined) + Number(!!dig.cart));
    if (dig.block !== undefined) loads += PIT.loads - Math.floor(dig.block / HALF);
  }
  return loads;
}
// A receipt is the only stone that did not come out of a pit.
const supplied = ({ freePlay }: State) =>
  (freePlay!.seen.includes(BATH_STONE.receipt) ? BATH_STONE.loads : 0) +
  PIT.loads * Object.values(freePlay!.pit!.floors).reduce((sum, floors) => sum + floors, 0);

/** That two things never share a tile is a law of the land for all. This one knows the shape of the pit, and who walks there. */
export const PIT_SHAPE: Law = {
  name: 'pit',
  when: 'tick',
  isFor: hasPits,
  *wrong(t) {
    const { freePlay, walkers } = t.state;
    const { floors } = freePlay!.pit!;
    for (const w of walkers) {
      const tile = w.path.find((at, i) => i >= w.i && floors[at] !== undefined);
      if (tile !== undefined) yield `${w.job} ${w.id} has a route through the pit at ${tile}`;
    }
    for (const { tile, across } of freePlay!.pieces ?? [])
      if (across !== undefined && floors[tile] !== undefined && floors[across] !== undefined)
        yield `a wall stands in it at ${tile}`;
    const gangs = new Set<number>();
    for (const { id, dig } of t.listOf('quarry', ['quarry'])) {
      if (dig?.loose !== undefined && floors[dig.loose] !== undefined)
        yield `the block of yard ${id} lies in it`;
      if (dig?.tile === undefined) continue;
      if (gangs.has(dig.tile)) yield `two gangs at ${dig.tile}`;
      gangs.add(dig.tile);
    }
    for (const [key, floor] of Object.entries(floors)) {
      const tile = Number(key);
      if (floor > PIT.floors) yield `${floor} floors at ${tile}`;
      if (floor === PIT.floors && !sidesOf(t.map, tile).every((side) => floors[side] >= 1))
        yield `no ledge at ${tile}`;
    }
  },
};

/** The rock that was cut is there as a block, was made into loads, or is written down as lost. Never more, never less. */
export const PIT_BOOKS: Law<{ made: Line; first: number }> = {
  name: 'stone',
  when: 'tick',
  isFor: hasPits,
  begin: ({ state }) => ({
    made: new Line(state.tick, (s) => s.flows.stone?.made, state),
    first: supplied(state) - inBlocks(state) - (state.freePlay!.pit!.lost ?? 0),
  }),
  *wrong(t, { made, first }) {
    const { state } = t;
    const now = supplied(state) - inBlocks(state) - (state.freePlay!.pit!.lost ?? 0) - made.follow(t) / LOAD;
    if (Math.abs(now - first) > 1e-6) yield `the books miss ${now - first} loads`;
  },
};
