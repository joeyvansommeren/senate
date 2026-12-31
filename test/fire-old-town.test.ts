// A town from before there was fire opens in a game that has it.
import { expect, test } from 'bun:test';
import { FIRE } from '../src/data/fire';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { fireDetails, stepFire } from '../src/sim/fire';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { settle } from './free-town';

/** A dense street after so many months, saved by a game without fire. */
function oldTown(months: number) {
  const t = new Town(VALLEY);
  for (const x of [17, 19, 21]) Object.assign(settle(t, 'plot', x, 26)!, { live: true, floors: 2, q: 1 });
  t.state.tick = months * MONTH;
  t.state.freePlay!.trade.year += Math.floor((months + 2) / 12);
  delete t.state.freePlay!.fireFrom;
  return t;
}

test('all roofs begin cool, and two more years are safe', () => {
  const old = oldTown(75);
  for (const b of old.state.blds) if (b.kind === 'plot') b.heat = 60;
  const { town } = loadTown(saveTown(old));
  const t = town!;
  expect(t.state.freePlay!.fireFrom).toBe(75 + FIRE.safeMonths);
  expect(t.state.blds.some((b) => b.heat)).toBe(false);
  for (let month = 76; month < 99; month++) {
    t.state.tick = month * MONTH;
    stepFire(t);
  }
  expect(t.state.blds.some((b) => b.heat)).toBe(false);
  // The next summers count.
  for (let month = 99; month < 140; month++) {
    t.state.tick = month * MONTH;
    stepFire(t);
  }
  const home = t.state.blds.find((b) => b.kind === 'plot')!;
  expect(fireDetails(t, home).heat).toBeGreaterThan(0);
});

test('it is safe only once: the month stays when the town is saved again', () => {
  const t = loadTown(saveTown(oldTown(75))).town!;
  t.state.tick += 5 * MONTH;
  const again = loadTown(saveTown(t)).town!;
  expect(again.state.freePlay!.fireFrom).toBe(75 + FIRE.safeMonths);
  expect(loadTown(saveTown(new Town(VALLEY))).town!.state.freePlay!.fireFrom).toBe(FIRE.safeMonths);
  expect(loadTown(saveTown(oldTown(4))).town!.state.freePlay!.fireFrom).toBe(4 + FIRE.safeMonths);
});

test('a broken month does not open', () => {
  const t = new Town(VALLEY);
  for (const fireFrom of [-1, 3, 30.5, 'now', null]) {
    Object.assign(t.state.freePlay!, { fireFrom });
    expect(loadTown(saveTown(t)).town, String(fireFrom)).toBeNull();
  }
});
