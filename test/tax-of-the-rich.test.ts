// The tax of the great houses: the table of data/elite.ts is their usual one, and more than a year of heavy tax counts as a bad month.
import { expect, test } from 'bun:test';
import { ELITE, ELITE_LEVELS } from '../src/data/elite';
import { TAXES } from '../src/data/taxes';
import { TAX_WORDS } from '../src/data/text/money';
import { MONTH } from '../src/data/year';
import { familyArrives, houseGoal, liveLevel, missingAt, stepElite } from '../src/sim/elite';
import { firstCause } from '../src/sim/eliteCause';
import { supplyElite } from '../src/sim/eliteTable';
import { monthlyTax } from '../src/sim/money';
import {
  heavyDates,
  homesOfClass,
  peopleOfClass,
  setRate,
  stepTaxes,
  taxClassOf,
  taxesOf,
  usualTax,
} from '../src/sim/taxes';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { judgeTick, put, richTown } from './elite-town';
import { during, OLD_MONEY } from './switches';

/** A lavish house with a clerk, and with everything that it asks for. */
function rich() {
  const { t, plot } = richTown();
  familyArrives(t, plot);
  plot.house!.level = 4;
  const clerks = put(t, 'clerks', 30, 30);
  // Hands for him too, or the gardens lose their gardener.
  Object.assign(put(t, 'plot', 34, 30), { live: true, q: 1, floors: 8 });
  t.rebuild();
  clerks.staffed = true;
  return { t, plot, clerks };
}
/** The first of the next month, and then the day on which the house looks at its month. */
function month(t: Town, b: Bld) {
  t.state.tick = (t.month() + 1) * MONTH;
  b.stock = { pottery: 5, cloth: 5, wine: 10, oil: 5 };
  Object.assign(b.house!, {
    left: { pottery: 5, cloth: 5, wine: 10, oil: 5 },
    ate: { grain: t.month(), beans: t.month(), pork: t.month(), fish: t.month() },
  });
  for (const o of t.state.blds) if (o.kind === 'baths') o.heatedUntil = t.state.tick + MONTH;
  t.state.blds.find((o) => o.kind === 'theatre')!.theatre!.past![0].tick = t.state.tick;
  stepTaxes(t);
  t.state.tick += judgeTick(b);
  stepElite(t, b, judgeTick(b));
}

test('they are a kind of their own, and their usual tax is the one of their table', () => {
  const { t, plot } = rich();
  expect(taxClassOf(plot)).toBe('great');
  expect(homesOfClass(t, 'great')).toEqual([plot]);
  expect(homesOfClass(t, 'good')).not.toContain(plot);
  for (const level of [1, 2, 3, 4] as const) {
    plot.house!.level = level;
    const { tax, people } = ELITE_LEVELS[level];
    expect(monthlyTax(t, plot)).toBe(tax);
    expect(usualTax(t, [plot])).toBe(12 * tax);
    expect(peopleOfClass(t, 'great')).toBe(people);
  }
  for (const [rate, part] of [
    ['light', 0.75],
    ['none', 0],
    ['heavy', 1.25],
  ] as const) {
    setRate(t, 'great', rate);
    expect(monthlyTax(t, plot)).toBe(48 * part);
  }
  // Without his tablet nobody counts their tiles.
  t.pause(t.state.blds.find((b) => b.kind === 'clerks')!.id, true);
  expect(monthlyTax(t, plot)).toBe(48);
  plot.house!.shut = t.month();
  expect(homesOfClass(t, 'great')).toEqual([]);
  expect(monthlyTax(t, plot)).toBe(0);
});

test('a heavy tax holds them back, and they shut rooms in the month that the page names', () => {
  const { t, plot } = rich();
  const { rooms, leave } = heavyDates(t, 'great');
  expect([rooms - t.month(), leave! - t.month()]).toEqual([TAXES.noRooms, TAXES.leave + ELITE.down]);
  setRate(t, 'great', 'heavy');
  while (t.month() < leave! - 1) {
    month(t, plot);
    expect(liveLevel(plot)).toBe(4);
  }
  expect(plot.house!.bad).toBe(ELITE.down - 1);
  expect(missingAt(t, plot, 4)).toEqual(['tax']);
  expect(firstCause(t, plot, houseGoal(t, plot))!.page).toBe('money');
  month(t, plot);
  expect(liveLevel(plot)).toBe(3);
  // The usual tax, and the next month is a good one.
  setRate(t, 'great', 'usual');
  month(t, plot);
  expect(missingAt(t, plot, 3)).toEqual([]);
  // They still remember it, so they build nothing yet.
  for (let i = 0; i < ELITE.up + 1; i++) month(t, plot);
  expect(liveLevel(plot)).toBe(3);
  while (taxesOf(t)!.strain.great >= TAXES.noRooms) month(t, plot);
  for (let i = 0; i < ELITE.up; i++) month(t, plot);
  expect(liveLevel(plot)).toBe(4);
});

test('while they save, the servant fetches nothing for new rooms, and the panel does not say that he does', () => {
  const { t, plot } = rich();
  plot.house!.level = 2;
  plot.stock = { pottery: 2, cloth: 2, wine: 2 };
  Object.assign(plot.house!, {
    left: { pottery: 3, cloth: 3, wine: 3 },
    ate: { grain: t.month(), beans: t.month(), pork: t.month() },
  });
  const said = () => firstCause(t, plot, houseGoal(t, plot))!.text;
  const fetches = () => {
    t.state.walkers = [];
    supplyElite(t, plot);
    return t.state.walkers.filter(({ carry }) => carry === 'pottery' || carry === 'oil').length;
  };
  expect(houseGoal(t, plot)).toMatchObject({ level: 3, falls: false });
  expect(said()).toBe('The servant fetches plates from the store');
  expect(fetches()).toBe(2);
  taxesOf(t)!.strain.great = TAXES.noRooms;
  expect(fetches()).toBe(0);
  expect(`${said()}.`).toBe(TAX_WORDS.homeRooms);
  // What keeps the rooms that they have still comes.
  delete plot.house!.left.pottery;
  plot.stock = {};
  expect(said()).toBe('The servant fetches plates from the store');
  expect(fetches()).toBe(1);
});

test('on Calm they stay, and where taxes stand still nothing changes', () => {
  const { t, plot } = rich();
  Object.assign(t.state.freePlay!, { level: 'calm' });
  setRate(t, 'great', 'heavy');
  expect(heavyDates(t, 'great').leave).toBeUndefined();
  for (let i = 0; i < 20; i++) month(t, plot);
  expect(liveLevel(plot)).toBe(4);
  during(OLD_MONEY, () => {
    const old = rich();
    expect(taxesOf(old.t)).toBeUndefined();
    expect(monthlyTax(old.t, old.plot)).toBe(48);
  });
});
