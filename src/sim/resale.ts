// What the town bought and did not make. Mercury, a good name, a ship and all tolls are for the work of the town. Without this rule
// each of them paid twice for a load that only came and went, and somebody could live from buying and selling again. So the next
// loads of a good, as many as the town bought in the last twelve months, go at the plain price, less the coins that came in with them and one for loading them twice.
import { LOAD } from '../data/goods';
import { PRICES } from '../data/prices';
import { noteBought } from './counts';
import type { Town } from './town';
import type { BoughtLoads, BoughtUnits, Good } from './types';

const YEAR = 12;
const isStill = (month: number) => (one: BoughtUnits) => month < one.month + YEAR;

/** Units of this good that were bought and count in this month, and the coins that came in with them. */
export const unitsBought = (book: BoughtLoads | undefined, good: Good, month: number) =>
  (book?.[good] ?? []).filter(isStill(month)).reduce((sum, { units }) => sum + units, 0);
/** These came into the town. One line for each month, so the list stays short. */
export function countBought(book: BoughtLoads, good: Good, { month, units, coins }: BoughtUnits) {
  if (units <= 0) return;
  const list = book[good] ?? [];
  const same = list.find((one) => one.month === month);
  if (same) {
    same.units += units;
    same.coins += coins;
  } else list.push({ month, units, coins });
  book[good] = list.sort((a, b) => a.month - b.month);
}
/** The same for the town itself, in this month or in an earlier one. */
export function rememberBought(t: Town, good: Good, units: number, coins = 0, earlier?: number) {
  const month = earlier ?? t.month();
  const { trade } = t.state.freePlay!;
  trade.bought ??= {};
  const still = trade.bought[good]?.filter(isStill(t.month()));
  if (still) trade.bought[good] = still;
  countBought(trade.bought, good, { month, units, coins });
  // What a failed trip brings back was counted when it was bought.
  if (earlier === undefined) noteBought(t, good, units);
}
export const unitsOf = (lots: BoughtUnits[]) => lots.reduce((sum, { units }) => sum + units, 0);
export const coinsIn = (lots: BoughtUnits[]) => lots.reduce((sum, { coins }) => sum + coins, 0);
/** So many leave, the oldest first. Gives those of them that were bought, each with its own month: should the trip fail, they go back
 * as they were. */
export function takeBought(
  book: BoughtLoads | undefined,
  good: Good,
  units: number,
  month: number,
): BoughtUnits[] {
  const taken: BoughtUnits[] = [];
  const list = (book?.[good] ?? []).filter(isStill(month));
  for (let left = units; list.length && left > 1e-9; ) {
    const [one] = list;
    const some = Math.min(one.units, left);
    const coins = (one.coins * some) / one.units;
    taken.push({ month: one.month, units: some, coins });
    left -= some;
    one.units -= some;
    one.coins -= coins;
    if (one.units <= 1e-9) list.shift();
  }
  if (list.length) book![good] = list;
  else if (book) delete book[good];
  return taken;
}
/** The same, and they stay where they are. */
export const nextBought = (book: BoughtLoads | undefined, good: Good, units: number, month: number) =>
  book?.[good] ? takeBought({ [good]: book[good].map((one) => ({ ...one })) }, good, units, month) : [];
/** Coins that the town gets less for these, which it had bought: the extras of a load that nobody pays, the coins that came in with them,
 * and the work of loading them twice. */
export const keptBack = (lots: BoughtUnits[], extras: number) =>
  coinsIn(lots) + (unitsOf(lots) * (extras + PRICES.loadedTwice)) / LOAD;
