// Who builds a great work on a slope cuts the hill away first. While the work stands the picture sees that from its plot: see view/height.ts.
// When the work is given up the ground stays as they left it, for everybody who builds there later.
import { isGreat } from '../data/greatWorks';
import { groundOf } from './clearing';
import { lowestUnder } from './greatGround';
import { isStaked } from './greatWorks';
import { tilesOf } from './ground';
import type { Town } from './town';
import type { Bld, State } from './types';

/** The work is gone, and the cut in the hill is not. */
export function leaveCut(t: Town, b: Bld) {
  if (!isGreat(b.kind) || isStaked(b)) return;
  const low = lowestUnder(t.map, b);
  const high = tilesOf(t, b).filter((tile) => t.map.height[tile] > low);
  if (high.length)
    setCuts(t, { ...t.state.levelled, ...Object.fromEntries(high.map((tile) => [tile, low])) });
}
/** "levelled" as it was before: the work stands again. */
export function setCuts(t: Town, levelled: State['levelled']) {
  if (levelled) t.state.levelled = levelled;
  else delete t.state.levelled;
  t.map = groundOf(t.map, t.state);
}
