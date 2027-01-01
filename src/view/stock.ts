// What lies in an open store or granary. The player reads it from afar: each place holds one good, a third, two thirds or
// all of it. A good keeps its places as long as it is there, so that nothing changes place by itself.
import { ALL_GOODS, LOAD } from '../data/goods';
import type { Bld, Good, Kind } from '../sim/types';

interface Shelves {
  /** Units of one place. */
  holds: number;
  places: number;
  /** Which places a good takes first. All others take the last list. */
  first: Partial<Record<Good, number[]>>;
  else: number[];
}
/** Clay and wood lie in the yard, and what must stay dry lies under the roof. */
const YARD = [3, 4, 5, 2, 1, 0];
const HALL = [0, 1, 2, 5, 4, 3];
const SHELVES: Partial<Record<Kind, Shelves>> = {
  store: {
    holds: 4 * LOAD,
    places: 6,
    // Blocks never lie under the roof: no cart gets them out again.
    first: {
      stone: [3, 4, 5],
      marble: [4, 5, 3],
      clay: YARD,
      wood: [...YARD.slice(0, 3).reverse(), 2, 1, 0],
    },
    else: HALL,
  },
  granary: { holds: 10 * LOAD, places: 3, first: {}, else: [0, 1, 2] },
};
export const isOpenHall = (kind: Kind) => kind in SHELVES;

export interface Pile {
  good: Good;
  /** 1 to 3: a third, two thirds, full. */
  size: number;
}
/** What the picture shows in each place of a store, by the number of the place. */
export type Places = (Pile | undefined)[];

/** A pile gets smaller only when this part of a place is gone too, so that it does not change with each cart. */
const SLACK = 0.06;
function sizeOf(share: number, old: number | undefined) {
  const size = share > 2 / 3 ? 3 : share > 1 / 3 ? 2 : 1;
  return old && size < old && share > (old - 1) / 3 - SLACK ? old : size;
}

/** Fills the places. "old" is what lay there in the last picture. */
export function placesOf(b: Bld, old: Places = []): Places {
  const { holds, places, first, else: others } = SHELVES[b.kind]!;
  const lies = ALL_GOODS.filter((good) => (b.stock[good] ?? 0) > 0);
  const units = (good: Good) => b.stock[good] ?? 0;
  const now: Places = Array.from({ length: places }, (_, i) =>
    old[i] && lies.includes(old[i].good) ? old[i] : undefined,
  );
  const own = (good: Good) => now.flatMap((pile, i) => (pile?.good === good ? [i] : []));
  const orderOf = (good: Good) => first[good] ?? others;
  /** Places that this good needs. The last one stays until it is well empty. */
  const wants = (good: Good, has: number) => {
    const need = Math.max(1, Math.ceil(units(good) / holds));
    return has > need && units(good) > (has - 1 - SLACK) * holds ? has : need;
  };
  for (const good of lies) {
    const has = own(good);
    has.sort((a, c) => orderOf(good).indexOf(a) - orderOf(good).indexOf(c));
    for (const i of has.slice(wants(good, has.length))) now[i] = undefined;
  }
  const take = (good: Good) => {
    const free = orderOf(good).find((i) => !now[i]);
    if (free !== undefined) now[free] = { good, size: 1 };
    return free !== undefined;
  };
  // First each good gets one place. If all are taken, the good with the most places gives its last one.
  for (const good of [...lies].sort((a, c) => units(c) - units(a))) {
    if (own(good).length || take(good)) continue;
    const richest = lies.reduce((a, c) => (own(c).length > own(a).length ? c : a));
    if (own(richest).length < 2) continue;
    now[own(richest).at(-1)!] = undefined;
    take(good);
  }
  for (const good of lies) while (own(good).length && own(good).length < wants(good, 0) && take(good));

  // The first places are full, and the last one holds the rest.
  for (const good of lies) {
    const mine = own(good).sort((a, c) => orderOf(good).indexOf(a) - orderOf(good).indexOf(c));
    mine.forEach((i, n) => {
      const share = Math.min(1, units(good) / holds - n);
      now[i] = { good, size: sizeOf(share, now[i]!.size) };
    });
  }
  return now;
}

/** Goods that found no place, because more goods lie here than there are places. */
export const withoutPlace = (b: Bld, places: Places): Pile[] =>
  ALL_GOODS.filter((good) => (b.stock[good] ?? 0) > 0 && !places.some((pile) => pile?.good === good)).map(
    (good) => ({
      good,
      size: sizeOf((b.stock[good] ?? 0) / SHELVES[b.kind]!.holds, undefined),
    }),
  );
