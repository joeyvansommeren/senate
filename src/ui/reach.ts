import { BUILDINGS } from '../data/buildings';
import { RETURN } from '../data/episodes/four';
import { sizeOf } from '../data/footprint';
import { TIPS } from '../data/text';
import { WALK_TIP } from '../data/text/shortWalk';
import { doorsAt, stepsAround } from '../sim/ground';
import { homesOn } from '../sim/rounds';
import { newShortWalks } from '../sim/shortWalk';
import { moreSteps } from '../sim/sundial';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';

/** The street band, the ticks over homes and the words beside the pointer. */
export function reachPreview(t: Town, kind: Kind, x: number, y: number, front = 0) {
  const reach = (BUILDINGS[kind].reach ?? 0) + moreSteps(t, { kind });
  const near = stepsAround(t, doorsAt(t, x, y, sizeOf({ kind, front })), reach);
  const homes = homesOn(t, [...near.keys()]);
  const words = TIPS.homesNear(homes.size, reach);
  const book = t.state.freePlay?.scenario;
  if (kind === 'fountain' && book?.id === RETURN && book.state === 'open') {
    const added = newShortWalks(t, near);
    return { near, homes: added, words: `${WALK_TIP(added.size)}. ${words}` };
  }
  return { near, homes, words };
}
