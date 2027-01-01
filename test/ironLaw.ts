// What must always be true of the ore and of those who work it, in the form of the laws of the town.
import { pieceAt } from '../src/sim/beautyLayout';
import { isField } from '../src/sim/fieldLand';
import { oreLeft, orePlaces, rockTiles } from '../src/sim/ironworks';
import type { Law } from './law';

/** Nothing stands on black rock, no place gives more than it has, and nobody shares one. */
export const ORE: Law = {
  name: 'iron',
  when: 'step',
  isFor: (t) => !!t.state.freePlay?.iron,
  *wrong(t) {
    for (const tile of rockTiles(t).keys())
      if (t.state.roads[tile] || pieceAt(t, tile) || isField(t, tile) || t.bld(t.buildingAt[tile]))
        yield `something lies on the ore at ${tile}`;
    for (const place of orePlaces(t)) {
      const left = oreLeft(t, place);
      if (!(left >= 0) || (place.kind === 'beach' && left > place.units)) yield `${left} ore at ${place.id}`;
    }
    const works = t.listOf('ironworks', ['ironworks']);
    if (new Set(works.map(({ ore }) => ore)).size < works.length) yield 'two yards at one place';
    if (works.some(({ ore }) => !ore)) yield 'a yard without ore';
  },
};
