import { MONTH, SCHEDULE } from '../src/data/year';
import type { Town } from '../src/sim/town';

/** Time passes between two moves. Check every tick, including the last one. */
export function playTicks(t: Town, ticks: number, stack: unknown[], afterTick: () => void) {
  const { state } = t;
  const free = state.freePlay!;
  for (let i = 0; i < ticks && !free.scenario?.letter && !free.ruined; i++) {
    const gift = free.restartGift?.year;
    const before = state.coins?.forgiven?.at(-1) ?? 0;
    t.step();
    afterTick();
    // Check relief from the accounts, independently of canUndo. On pay day the entry
    // moves one column to the left when the town closes the month.
    const book = state.coins?.forgiven;
    const paid = state.tick % MONTH === SCHEDULE.taxes;
    const forgiven = (book?.at(-1) ?? 0) + (paid ? (book?.at(-2) ?? 0) : 0);
    if (forgiven > before || free.restartGift?.year !== gift) stack.length = 0;
  }
}
