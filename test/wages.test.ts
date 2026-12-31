// Free play: who works first, and wages for the time that was worked.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { WAGE } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { coinsOf } from '../src/sim/coins';
import { tileAt } from '../src/sim/ground';
import { filledJobs, paidHands, staffRows } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { familyOf, finishSites, MAIN, put, run, settlers, valley } from './small-valley';

const wagesOf = (t: Town) => -(coinsOf(t).find(([kind]) => kind === 'wages')?.[1] ?? 0);
/** Ten homes and a clay pit that works, on the first day of a month, just after the wages. */
function pitTown(mode: 'story' | 'freePlay') {
  const t = valley(mode);
  const homes = settlers(t, 10);
  t.pause(familyOf(t).id, true);
  const pit = put(t, 'claypit', 5, 21);
  finishSites(t);
  const live = (ticks: number) => {
    for (const home of homes) home.got.food = 3;
    // Somebody takes the clay away, so that the pit never waits for room.
    pit.stock = {};
    run(t, ticks);
  };
  live(MONTH - (t.state.tick % MONTH) + 1);
  delete t.state.coins;
  return { t, pit, live };
}
const PIT = BUILDINGS.claypit.jobs * WAGE;

test('a whole month of work costs the same in the story and in free play', () => {
  for (const mode of ['story', 'freePlay'] as const) {
    const { t, live } = pitTown(mode);
    live(MONTH);
    expect(wagesOf(t), mode).toBeCloseTo(PIT);
  }
});

test('in free play a pause on pay day saves nothing', () => {
  const { t, pit, live } = pitTown('freePlay');
  live(MONTH - 10);
  t.pause(pit.id, true);
  live(10);
  t.pause(pit.id, false);
  expect(wagesOf(t)).toBeCloseTo((PIT * (MONTH - 10)) / MONTH, 1);
  // Half a month of work is half a month of wages.
  delete t.state.coins;
  live(MONTH / 2);
  t.pause(pit.id, true);
  live(MONTH / 2);
  expect(wagesOf(t)).toBeCloseTo(PIT / 2, 0);
});

test('a workshop that waits pays nobody, but it keeps its people', () => {
  const t = valley('freePlay');
  settlers(t, 10);
  const kiln = put(t, 'kiln', 12, 21);
  const watch = put(t, 'watch', 14, 18);
  t.pause(familyOf(t).id, true);
  finishSites(t);
  run(t, 40);
  // The kiln has nothing to burn. The watch goes round.
  expect([kiln.staffed, watch.staffed]).toEqual([true, true]);
  expect(filledJobs(t)).toBe(18);
  expect(paidHands(t)).toBe(8);
  kiln.stock = { clay: 20, wood: 5 };
  run(t, 40);
  expect(paidHands(t)).toBe(18);
});

test('the player decides which group gets the last hands', () => {
  const t = valley('freePlay');
  const kiln = put(t, 'kiln', 12, 21);
  const shop = put(t, 'food', 11, 19);
  const watch = put(t, 'watch', 14, 18);
  t.pause(familyOf(t).id, true);
  settlers(t, 4);
  finishSites(t);
  run(t, 40);
  // Twelve hands: the shop takes three, and nine are not enough for a kiln.
  expect([shop.staffed, kiln.staffed, watch.staffed]).toEqual([true, false, true]);
  t.setStaffOrder(['workshops', 'food', 'stores', 'works', 'services']);
  expect([shop.staffed, kiln.staffed, watch.staffed]).toEqual([false, true, false]);
  const rows = staffRows(t);
  expect(rows[0]).toEqual({ group: 'workshops', jobs: 10, filled: 10 });
  expect(rows[1]).toEqual({ group: 'food', jobs: 3, filled: 0 });
});

test('in free play a workshop without a way to the gate makes nothing and pays nobody', () => {
  const { t, pit, live } = pitTown('freePlay');
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  kiln.stock = { clay: 20, wood: 5 };
  live(40);
  const { fire } = kiln;
  expect([pit.staffed, kiln.staffed, !!fire]).toEqual([true, true, true]);
  t.remove(tileAt(t, 3, MAIN));
  const { ticksLeft } = fire!;
  live(MONTH);
  expect(paidHands(t)).toBe(0);
  expect(pit.stock.clay ?? 0).toBe(0);
  // The firing waits. It is not lost.
  expect(kiln.fire!.ticksLeft).toBe(ticksLeft);
  t.pave([tileAt(t, 3, MAIN)]);
  live(MONTH);
  expect(pit.stock.clay).toBeGreaterThan(20);
  expect(kiln.fire?.ticksLeft ?? 0).toBeLessThan(ticksLeft);
});

test('in the episodes a cut street has never stopped the work, and that stays', () => {
  const { t, pit, live } = pitTown('story');
  t.remove(tileAt(t, 3, MAIN));
  live(MONTH);
  expect(pit.stock.clay).toBeGreaterThan(20);
});
