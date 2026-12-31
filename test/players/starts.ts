// The same rules from many starts: use it to see what is chance. One start tells little, and one alone can lean far to one side.
import { textHash } from '../../src/data/hash';
import type { Town } from '../../src/sim/town';

/** Call it before the first tick. "start" is a number from 0 on, and with 0 the town is the one that all other tests play.
 * Two things differ then, as between two real games: the first new house gets another number, so ties fall another way, and the
 * town has its own years of news and weather.
 *
 * Until 29 December 2026 only the numbers changed, and at tick 5000, when the first streets and homes stood already. So all towns of
 * a test shared one start and the same news. At Comum the same rule had a fire in 5 of 25 towns from one such start, and in 25
 * of 25 from another. */
export function varied(t: Town, start: number): Town {
  if (t.state.tick) throw new Error('This town has begun already');
  t.state.next += start;
  if (start && t.state.freePlay) t.state.freePlay.start = textHash(`start ${start}`);
  return t;
}
/** So many starts, the first one as the game itself begins. */
export const starts = (many: number) => Array.from({ length: many }, (_, i) => i);
export const middleOf = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
