// The law of the gold sand. Whatever leaves the sand is dust or coins, and new sand comes only with the flood in March. It does not
// ask the rules how much a winter brings: it adds up what is there.
import { GOLD, GOLD_BANKS } from '../src/data/gold';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { goldOf, hasGold } from '../src/sim/gold';
import { neighbours, tilesIn } from '../src/sim/ground';
import type { Town } from '../src/sim/town';
import { type Law, Line } from './law';

interface Kept {
  tick: number;
  sand: number[];
  /** Coins that left the sand, less the dust and the coins that came of them. */
  open: number;
  paid: Line;
  before: number;
  dust: number;
}
const banksOf = (t: Town) => GOLD_BANKS[t.map.key];
const sandOf = (t: Town) => banksOf(t).map(({ sand }, i) => goldOf(t)!.sand[i] ?? sand);

export const GOLD_SAND: Law<Kept> = {
  name: 'gold',
  when: 'tick',
  isFor: hasGold,
  begin: (t) => ({
    tick: t.state.tick,
    sand: sandOf(t),
    open: 0,
    paid: new Line(t.state.tick, (s) => s.coins?.gold, t.state),
    before: 0,
    dust: goldOf(t)!.dust ?? 0,
  }),
  *wrong(t, kept) {
    const { tick, blds } = t.state;
    const { month } = today(t);
    const sand = sandOf(t);
    const dust = goldOf(t)!.dust ?? 0;
    const isTime = tick > kept.tick;
    kept.tick = tick;
    const huts = blds.filter((b) => b.kind === 'goldWasher');
    if (huts.length > 1) yield `${huts.length} huts of gold washers`;
    const [hut] = huts;
    for (const [i, now] of sand.entries()) {
      const more = now - kept.sand[i];
      if (now < 0 || now > banksOf(t)[i].sand) yield `${now} coins in the sand of stretch ${i}`;
      if (more && !isTime) yield `the sand of stretch ${i} changed, and no time went by`;
      const isFlood = month === 3 && tick % MONTH === SCHEDULE.taxes;
      if (more > 0 && (!isFlood || more > GOLD.flood + 1e-6)) yield `${more} coins came into stretch ${i}`;
      if (more < 0) {
        if (!hut) yield `stretch ${i} lost gold and nobody washes`;
        if (!GOLD.months.includes(month)) yield `somebody washed in month ${month}`;
        kept.open -= more;
      }
    }
    kept.sand = sand;
    const paid = kept.paid.follow(t);
    kept.open -= paid - kept.before + dust - kept.dust;
    Object.assign(kept, { before: paid, dust });
    if (Math.abs(kept.open) > 1e-4) yield `${kept.open} coins of gold went nowhere`;
    if (!hut) return;
    if ((hut.helpers ?? 0) > GOLD.hands) yield `${hut.helpers} people wash gold`;
    if (hut.helpers && (hut.site || hut.paused)) yield 'people wash gold at a hut that rests';
    const beside = tilesIn(t, hut.x, hut.y, 2).flatMap((tile) => neighbours(t, tile));
    const at = banksOf(t).filter(({ rows: [from, to], column }) =>
      beside.some((tile) => {
        const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
        return y >= from && y <= to && Math.abs(x - column) <= 6;
      }),
    );
    if (!at.length) yield 'the hut of the gold washers stands far from the sand';
    // One of the two has to give way, whichever came first.
    for (const { spoils = [] } of at.slice(0, 1))
      if (blds.some((b) => b.kind === 'aqueduct' && spoils.includes(b.line![0])))
        yield 'an aqueduct drinks the brown water';
  },
};
