import { GRAIN_WITHDRAWN } from '../data/text/events';
import { MONTH } from '../data/year';
import type { Town } from '../sim/town';

/** The army is the only price change that can be withdrawn. A normal expiry comes months later.
 * Pair the cycle as well as the month, including the double hyphen of a year BCE. */
export function withdrawnPrice(t: Town) {
  const wall = t.state.freePlay?.wall;
  const end = wall?.find((n) => n.key.startsWith('news-army-') && n.key.endsWith('-ends'));
  if (!end) return;
  const month = Math.floor(end.tick / MONTH);
  const original = wall?.find(
    (n) => `${n.key}-ends` === end.key && n.tick <= end.tick && Math.floor(n.tick / MONTH) === month,
  );
  if (!original) return;
  return {
    original,
    end,
    words: GRAIN_WITHDRAWN.wall(end.text),
    reason: month === t.month() ? end.text : undefined,
  };
}
