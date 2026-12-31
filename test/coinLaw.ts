// The law of the town's own coin, for law.ts. No gold and no blanks are in its rules, so there is nothing to weigh. Its story must
// hold: it is struck once, the work of the mint is never lost, and the shortage never lasts longer than its year.
import { COIN } from '../src/data/coin';
import { MONTH } from '../src/data/year';
import { coinFace, coinOf, isCoinShort } from '../src/sim/coin';
import type { Law } from './law';

interface Kept {
  tick: number;
  worked: number;
  /** Ticks in which nobody could change silver. */
  short: number;
  /** The coin that is out, as text. */
  out?: string;
}
export const COIN_STORY: Law<Kept> = {
  name: 'coin',
  when: 'tick',
  isFor: (t) => t.rules.coin && !!t.state.freePlay,
  begin: (t) => ({ tick: t.state.tick, worked: coinOf(t)?.worked ?? 0, short: 0 }),
  *wrong(t, kept) {
    const { tick, blds } = t.state;
    const coin = coinOf(t);
    const passed = tick - kept.tick;
    kept.tick = tick;
    const mints = blds.filter((b) => b.kind === 'mint').length;
    if (mints > 1) yield `${mints} mints`;
    if (mints && !coin?.picture) yield 'a mint without a picture for its coin';
    if (isCoinShort(t)) kept.short += passed;
    // The question comes some days after the first of the month, and ends with a month.
    if (kept.short > COIN.short * MONTH) yield `small coins were short for ${kept.short} ticks`;
    const face = coinFace(t);
    const out = face && JSON.stringify(face);
    if (kept.out && out !== kept.out) yield `the coin was ${kept.out} and is ${out}`;
    kept.out ??= out;
    const worked = coin?.worked ?? 0;
    if (kept.worked && !face) {
      if (worked < kept.worked) yield `the mint had worked ${kept.worked} ticks, and now ${worked}`;
    }
    if (!kept.out && worked > kept.worked + Math.max(1, passed))
      yield `the mint worked ${worked - kept.worked} ticks in ${passed}`;
    kept.worked = worked;
  },
};
