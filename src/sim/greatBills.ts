// A town that was saved in the middle of a great work opens in every later version, and stands where it stood. Three rules see to that,
// and test/great-saves.test.ts watches them:
// 1. The save knows nothing of the pictures. It knows the stage and how much of its work is done, and the picture follows from that share.
//    So the artist may draw more parts, or fewer.
// 2. The save knows what the running stage asked when it began. If a later version asks something else, the share stays and the rest is
//    counted anew here.
// 3. Stages have names that never change, and none of them goes or changes its place. A new one comes at the end.
import { ALL_GOODS, LOAD } from '../data/goods';
import { GREAT, isGreat } from '../data/greatWorks';
import { countUsed } from './goods';
import { billOf } from './greatWorks';
import { giveBack } from './places';
import type { Town } from './town';
import type { Bld, Good, State, Stock } from './types';

type Bill = NonNullable<NonNullable<Bld['work']>['bill']>;
const isSound = (bill: unknown): bill is Bill => {
  const { stage, ticks, pieces, loads } = (bill ?? {}) as Record<string, unknown>;
  return (
    typeof stage === 'string' &&
    [ticks, pieces].every((n) => Number.isInteger(n) && (n as number) > 0) &&
    Array.isArray(loads) &&
    loads.every((good) => ALL_GOODS.includes(good))
  );
};
/** Units in the pieces that somebody has begun: those are built in, and no cart brings them back. One tick more or less is rounding. */
function builtIn({ ticks, pieces, loads }: Bill, ticksLeft: number): Stock {
  const begun = Math.ceil(((ticks - ticksLeft - 1) / ticks) * pieces);
  const units: Stock = {};
  for (const good of loads.slice(0, Math.max(0, begun))) units[good] = (units[good] ?? 0) + LOAD;
  return units;
}

/** Goods that lie at a site and that its new bill does not ask. */
export type Surplus = [good: Good, units: number][];
/** Gives each running stage of an older version the bill of this one. A piece that stands is paid, also when it would be of another
 * stuff now. What lies there and is not built in yet stays for the pieces to come, and the rest goes to the stores: see giveSurplus().
 * What makes no sense stays as it is: isWhole() refuses it. */
export function renewBills(state: State): Surplus {
  const surplus: Surplus = [];
  for (const b of Array.isArray(state?.blds) ? state.blds : []) {
    if (!b || !isGreat(b.kind) || !b.work) continue;
    // It was finished, and now it has one stage more.
    if (b.work.done < GREAT[b.kind].stages.length) {
      delete b.work.ready;
      delete b.work.inUse;
    }
    if (!b.work.running || !isSound(b.work.bill)) continue;
    const { work } = b;
    const bill = work.bill!;
    const stage = GREAT[b.kind].stages[work.done];
    if (stage?.id !== bill.stage) continue;
    if (work.hands && work.hands > stage.hands) work.hands = stage.hands;
    if (!stage.master) delete work.master;
    else work.master ??= { here: true };
    const now = billOf(stage);
    if (JSON.stringify(now) === JSON.stringify(bill)) continue;
    const before = builtIn(bill, work.ticksLeft);
    work.ticksLeft = Math.max(1, Math.round((work.ticksLeft / bill.ticks) * now.ticks));
    // Nobody pays twice for what he has: rather a part of a piece for nothing.
    if (work.paid) work.paid = Math.min(now.pieces, Math.ceil((work.paid / bill.pieces) * now.pieces));
    const stands = builtIn(now, work.ticksLeft);
    const got: Stock = {};
    for (const good of ALL_GOODS) {
      const lies = Math.max(0, (work.got?.[good] ?? 0) - (before[good] ?? 0));
      const units = Math.min(stage.goods[good] ?? 0, (stands[good] ?? 0) + lies);
      if (units) got[good] = units;
      const over = lies - Math.max(0, units - (stands[good] ?? 0));
      if (over) surplus.push([good, over]);
    }
    work.got = got;
    work.bill = now;
  }
  return surplus;
}
/** Brings it to stores with room. */
export function giveSurplus(t: Town, surplus: Surplus) {
  for (const [good, units] of surplus) countUsed(t, good, giveBack(t, good, units) - units);
}
