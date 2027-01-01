// The basilica: builders offer their prices there, so a part of what the town paid for building comes back on the last day of the year.
import { expect, test } from 'bun:test';
import { FORUM, GREAT } from '../src/data/greatWorks';
import { REFUND } from '../src/data/rules';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { coinTotal } from '../src/sim/coins';
import { bidsSaved } from '../src/sim/forum';
import { placeProblem } from '../src/sim/ground';
import { paymentsAhead } from '../src/sim/payments';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
function bidTown(done: number) {
  const all = greatTown({ homes: 40 });
  const { t, near } = all;
  const b = build(t, 'forum', near);
  b.work!.done = done;
  if (done === GREAT.forum.stages.length) b.work!.answer = 'work';
  t.rebuild(true);
  while (today(t).month !== 1) live(t, 1);
  live(t, 1);
  return { ...all, b };
}
/** A free place beside a street. */
function placeFor(t: ReturnType<typeof bidTown>['t']): [number, number] {
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++) if (!placeProblem(t, 'store', x, y)) return [x, y];
  throw new Error('no place');
}
const paid = (b: Bld, t: ReturnType<typeof bidTown>['t']) => bidsSaved(t, b);

const isClose = (t: Town) => today(t).month === 1 && t.state.tick % MONTH === SCHEDULE.taxes;
/** The moment before the books of the year close. */
const untilEve = (t: Town) => {
  do live(t, 1 / MONTH);
  while (!(today(t).month === 1 && t.state.tick % MONTH === SCHEDULE.taxes - 1));
};
const tick = (t: Town) => live(t, 1 / MONTH);

test('a tenth of what was built comes back when the books close, and Undo takes its part back before and after that', () => {
  const { t, b } = bidTown(5);
  const before = paid(b, t);
  const { money } = t.state;
  const store = t.place('store', ...placeFor(t))!;
  const cost = money - t.state.money;
  expect(cost).toBeGreaterThan(0);
  expect(paid(b, t)).toBe(before + cost / 10);
  t.undo();
  expect(t.bld(store.id)).toBeUndefined();
  expect(paid(b, t)).toBe(before);
  untilEve(t);
  // Two towns from here: one buys a store in the last moment and takes it back in the new year, the other never thinks of it.
  const other = loadTown(saveTown(t)).town!;
  t.place('store', ...placeFor(t));
  const due = paid(b, t);
  tick(t);
  tick(other);
  expect(isClose(t)).toBe(true);
  expect(due).toBeGreaterThanOrEqual(cost / 10);
  expect(t.state.freePlay!.bids!.paid * 0.1).toBeCloseTo(due, 0);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  t.undo();
  // The store stood there for one payday, and that is all that it has cost.
  expect(coinTotal(t, 'rewards')).toBe(coinTotal(other, 'rewards'));
  expect(Math.abs(t.state.money - other.state.money)).toBeLessThanOrEqual(1);
  expect(paid(b, t)).toBe(paid(other.bld(b.id)!, other));
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('what is bought a tick before the books close and a tick after it earns its part once', () => {
  const { t, b } = bidTown(5);
  untilEve(t);
  const last = paid(b, t);
  const { money } = t.state;
  t.place('store', ...placeFor(t));
  const cost = money - t.state.money;
  expect(paid(b, t)).toBe(last + cost / 10);
  const rewards = () => coinTotal(t, 'rewards');
  const had = rewards();
  tick(t);
  expect(rewards() - had).toBe(last + cost / 10);
  expect(paid(b, t)).toBe(0);
  t.place('store', ...placeFor(t));
  expect(paid(b, t)).toBe(cost / 10);
  untilEve(t);
  const year = paid(b, t);
  expect(year).toBeGreaterThanOrEqual(cost / 10);
  // A purchase of two years ago owes nothing any more. So late it gives what removing gives.
  tick(t);
  untilEve(t);
  tick(t);
  const now = t.state.money;
  t.undo();
  expect(t.state.money - now).toBe(cost * REFUND);
});

test('before its hall stands nothing comes back, and before its opening half of it', () => {
  for (const [done, part] of FORUM.share.entries()) {
    const { t, b } = bidTown(done);
    t.state.coins!.building = [0, 0, 0, 0, 0, 0, 0, 0, 0, -5000, -1000, -200];
    t.state.coins!.works = new Array(12).fill(0);
    // It is the first moment of February, so the last line of the book is January. What was paid before is settled.
    expect(today(t).month).toBe(2);
    expect(bidsSaved(t, b)).toBe(Math.round(200 * part));
    expect(paymentsAhead(t, 12).map(({ coins }) => coins)).toEqual(part ? [Math.round(200 * part)] : []);
  }
});
