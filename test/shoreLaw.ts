// What must always be true of the water and of what lives in it, in the form of the laws of the town.
import { IN_WATER, OYSTERS, STOCK } from '../src/data/shore';
import { TERRAIN } from '../src/data/terrain';
import { tilesOf } from '../src/sim/ground';
import { closesWater } from '../src/sim/shoreSide';
import type { Law } from './law';

/** No ground has less than nothing or more than it can hold, and what stands in the water stands in no other water. */
export const WATER: Law = {
  name: 'the water',
  when: 'step',
  isFor: (t) => !!t.state.freePlay?.shore,
  *wrong(t) {
    for (const [tile, units] of Object.entries(t.state.freePlay!.shore!.stock)) {
      const full = t.map.terrain[Number(tile)] === TERRAIN.fish ? STOCK.fish : STOCK.shells;
      if (!(units >= 0 && units <= full)) yield `${units} in a ground for ${full}`;
    }
    const taken = new Set<number>();
    for (const b of t.listOf('all in the water', IN_WATER)) {
      const water = closesWater(t, b);
      if (!tilesOf(t, b).every((tile) => water.includes(tile))) yield `${b.kind} stands beside its own water`;
      if (water.some((tile) => taken.has(tile))) yield `two things in the water at ${b.x},${b.y}`;
      for (const tile of water) taken.add(tile);
      if ((b.grown ?? 0) > OYSTERS.months) yield `an oyster bed of ${b.grown} months`;
    }
  },
};
