import { COIN } from '../data/coin';
import { MONTH, SCHEDULE } from '../data/year';
import type { Town } from './town';

// The last column is still open. Petronius asks after the first tax bill, so only later bills count.
export const lastBill = (t: Town) => t.month() - Number(t.state.tick % MONTH < SCHEDULE.taxes);
function receiptsSince(t: Town, month: number) {
  const count = Math.max(0, lastBill(t) - month);
  return (t.state.coins?.taxes ?? []).slice(-count - 1, -1).reduce((sum, paid) => sum + paid, 0);
}

// Undo can restore the shortage, but not take back the full bills paid while coins were halved.
// Only that exception needs a note beside the save. The town itself never reads it.
const fullBills = new WeakMap<Town, number>();
export const bronzeNote = (t: Town) =>
  t.state.freePlay?.coin?.state === 'short' ? fullBills.get(t) : undefined;
export function readBronzeNote(t: Town, amount: unknown) {
  const coin = t.state.freePlay?.coin;
  if (
    coin?.state === 'short' &&
    typeof amount === 'number' &&
    amount > 0 &&
    amount <= receiptsSince(t, coin.since)
  )
    fullBills.set(t, amount);
}
export function keepFullBills(t: Town, from: number) {
  const paid = receiptsSince(t, from);
  if (paid) fullBills.set(t, (fullBills.get(t) ?? 0) + paid);
}

/** Work back from the actual receipts. Population and quality can change between bills. */
export function taxMissed(t: Town) {
  const coin = t.state.freePlay?.coin;
  if (!t.rules.coin || coin?.state !== 'short' || t.month() - coin.since >= COIN.short) return;
  const reduced = Math.max(0, receiptsSince(t, coin.since) - (bronzeNote(t) ?? 0));
  return Math.round((reduced * (1 - COIN.taxes)) / COIN.taxes);
}
