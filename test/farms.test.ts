import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { BUSY_KILNS, FARM, HUNGRY_TOWN, LOAD } from '../src/data/goods';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { forecast, forecasting, handsBring, isForecastNew, lastForecast } from '../src/sim/farms';
import { floorsOfFields, foodLasts, LOOK_AHEAD, monthsFed } from '../src/sim/food';
import { foodMonths, waiting } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { filledJobs, jobsOf, trouble } from '../src/sim/staff';
import { merchantOf } from '../src/sim/story/merchant';
import { Town } from '../src/sim/town';
import {
  familyOf,
  finishSites,
  MAIN,
  put,
  run,
  runMonths,
  runTo,
  SOUTH,
  settlers,
  valley,
  village,
} from './small-valley';

/** A farm, a granary beside it, and people who eat elsewhere. */
function farmTown(floors: number, granaryY = 26) {
  const t = valley();
  const homes = settlers(t, 20, floors);
  t.pause(familyOf(t).id, true);
  const granary = put(t, 'granary', granaryY < 0 ? 8 : SOUTH + 1, granaryY < 0 ? MAIN - 3 : granaryY);
  const farm = put(t, 'farm', SOUTH + 1, 33);
  const until = (month: number) => {
    do {
      for (const b of homes) Object.assign(b.got, { food: 3 });
      run(t, MONTH);
    } while (today(t).month !== month);
  };
  return { t, granary, farm, until };
}
const madeThisYear = (t: Town) => t.state.flows.grain.made.reduce((a, b) => a + b, 0);

test('three staffed months and enough hands give a full field', () => {
  const { t, farm, until } = farmTown(1);
  until(7);
  expect(farm.crop!.grown).toBe(1);
  until(8);
  expect(farm.crop!.cut).toBe(1);
  expect(madeThisYear(t)).toBe(FARM.harvest);
  until(9);
  expect(farm.stock.grain).toBe(0);
  expect(jobsOf(t, farm)).toBe(0);
  expect(waiting(t, farm)).toContain('March');
  until(3);
  runMonths(t, 0.2);
  expect(farm.crop!.cut).toBe(0);
});

test('each month without workers costs one third of the field', () => {
  const { t, farm, until } = farmTown(1);
  t.pause(farm.id, true);
  until(5);
  t.pause(farm.id, false);
  until(8);
  expect(farm.crop!.grown).toBeCloseTo(2 / FARM.staffedMonths, 1);
  expect(madeThisYear(t)).toBeCloseTo((FARM.harvest * 2) / FARM.staffedMonths, -1);
});

test('a farm without extra hands loses half of the field on 1 August', () => {
  const { t, farm, until } = farmTown(1);
  until(6);
  // Nobody is free: the shops take all hands but those of the farm.
  const free = t.state.blds.filter((b) => b.live && b.kind === 'plot').length * 3 - filledJobs(t);
  for (const b of t.state.blds.filter((o) => o.kind === 'plot').slice(0, Math.floor(free / 3)))
    Object.assign(b, { floors: 0 });
  t.rebuild();
  expect(farm.staffed).toBe(true);
  expect(farm.crop!.hands).toBeLessThan(3);
  const homes = t.state.blds.filter((b) => b.kind === 'plot');
  for (let i = 0; i < 2 * MONTH; i++) {
    // Nobody moves in and no home grows while we look.
    for (const b of homes) Object.assign(b, { bad: 0, floors: Math.min(b.floors, 1) });
    farm.crop!.hands = 0;
    t.step();
  }
  expect(today(t).month).toBe(8);
  expect(farm.crop!.cut).toBeGreaterThanOrEqual(FARM.alone);
  expect(farm.crop!.cut).toBeLessThan(FARM.alone + 0.1);
  const before = madeThisYear(t);
  runMonths(t, 2);
  expect(madeThisYear(t)).toBe(before);
});

test('a far granary gets less harvest', () => {
  const near = farmTown(1);
  const far = farmTown(1, -1);
  // The family house is the only other place, and it is full.
  for (const { t } of [near, far]) familyOf(t).stock.grain = 15 * LOAD;
  runMonths(near.t, 0.5);
  runMonths(far.t, 0.5);
  expect(handsBring(near.t, near.farm)).toBe(1);
  expect(handsBring(far.t, far.farm)).toBeLessThan(1);
  near.until(8);
  far.until(8);
  expect(madeThisYear(far.t)).toBeLessThan(madeThisYear(near.t));
  expect(madeThisYear(far.t)).toBeGreaterThanOrEqual(FARM.harvest * FARM.alone);
});

test('hands walk to the field, and sacks come back to the granary', () => {
  const { t, farm, granary, until } = farmTown(1);
  until(6);
  runMonths(t, 1);
  const hands = t.state.walkers.filter((w) => w.job === 'hand');
  expect(hands.some((w) => w.place === farm.id && !w.carry)).toBe(true);
  expect(hands.some((w) => w.carry === 'grain' && w.units && w.place === granary.id)).toBe(true);
  expect(granary.stock.grain).toBeGreaterThan(0);
});

test('hands go to the fields in the fixed order, and a firing waits', () => {
  const t = village();
  runTo(t, 3);
  runTo(t, 6);
  run(t, 60);
  const kilns = t.state.blds.filter((b) => b.kind === 'kiln');
  const forester = t.state.blds.find((b) => b.kind === 'forester')!;
  const farms = t.state.blds.filter((b) => b.kind === 'farm');
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  /** Takes people away until so many hands are free or missing, and shares the work again. */
  const withFree = (free: number) => {
    t.state.policy.harvest = 'work';
    for (const b of homes) b.floors = 40;
    t.rebuild();
    const jobs = t.state.blds.reduce((sum, b) => sum + (b.staffed ? jobsOf(t, b) : 0), 0);
    for (const b of homes) b.floors = 0;
    homes[0].floors = Math.ceil((jobs + free) / 3);
    t.state.policy.harvest = 'help';
    t.rebuild();
  };
  // Two farms, and two kilns that can lend their workers.
  const wanted = 2 * FARM.extraHands;
  const { jobs } = BUILDINGS.kiln;
  withFree(wanted);
  expect(farms.map((b) => b.crop!.hands)).toEqual([FARM.extraHands, FARM.extraHands]);
  expect(kilns.every((b) => b.staffed)).toBe(true);

  kilns[1].fire = { ticksLeft: 500 };
  withFree(wanted - jobs);
  expect(kilns.map((b) => b.staffed)).toEqual([true, false]);
  expect(trouble(t, kilns[1])).toContain('fields');
  expect(farms.map((b) => b.crop!.hands)).toEqual([FARM.extraHands, FARM.extraHands]);
  run(t, 20);
  expect(kilns[1].fire.ticksLeft).toBe(500);

  withFree(wanted - 2 * jobs);
  expect(kilns.some((b) => b.staffed)).toBe(false);
  expect(familyOf(t).staffed).toBe(true);
  expect(forester.staffed).toBe(true);

  for (const b of kilns) t.pause(b.id, true);
  t.pause(familyOf(t).id, true);
  withFree(0);
  expect(forester.staffed).toBe(false);
  expect(
    t.state.blds.filter((b) => ['claypit', 'food', 'farm'].includes(b.kind)).every((b) => b.staffed),
  ).toBe(true);
  t.setPolicy({ harvest: 'work' });
  t.rebuild();
  expect(forester.staffed).toBe(true);
});

test('the forecast is right within 1 month of food', () => {
  for (const harvest of ['help', 'work'] as const) {
    const t = village();
    t.startEpisode(2);
    t.state.story!.card = -1;
    t.setPolicy({ harvest });
    t.state.story!.order = { units: 6 * LOAD, sent: 0, due: 7 };
    runTo(t, 6);
    const before = JSON.stringify(t.state);
    const promise = forecast(t)[harvest];
    expect(JSON.stringify(t.state)).toBe(before);
    runTo(t, 10);
    const delivered = t.state.story!.delivered / LOAD;
    runTo(t, 12);
    expect(Math.abs(foodMonths(t) - promise.months)).toBeLessThan(1);
    expect(promise.grain).toBeGreaterThan(0);
    expect(promise.pisae).toBe(Math.min(6, delivered));
  }
});

test('a forecast of an empty town is a number', () => {
  const t = valley();
  const { help, work } = forecast(t);
  expect([help.grain, work.pisae]).toEqual([0, 0]);
  expect(help.months).toBe(99);
  finishSites(t);
});

test('a field that nobody cut begins again in March', () => {
  const { t, farm, until } = farmTown(1);
  until(6);
  expect(farm.crop!.grown).toBeGreaterThan(0.9);
  t.pause(farm.id, true);
  until(6);
  t.pause(farm.id, false);
  until(8);
  expect(madeThisYear(t)).toBeLessThan((FARM.harvest / FARM.staffedMonths) * 1.1);
});

test('farms without a street to a granary get nothing from extra hands', () => {
  const { t, farm } = farmTown(1);
  runMonths(t, 0.5);
  expect(handsBring(t, farm)).toBe(1);
  t.remove(tileAt(t, SOUTH, 30));
  expect(handsBring(t, farm)).toBe(0);
});

test('the forecast follows the harvest while it is cut', () => {
  const t = village();
  t.startEpisode(2);
  t.state.story!.card = -1;
  runTo(t, 6);
  forecast(t);
  t.setPolicy({ harvest: 'work' });
  run(t, MONTH - 20);
  // The small valley is not in the list of maps, so the state is copied by hand.
  const loaded = new Town(t.map, structuredClone(t.state));
  expect(forecast(t)).toEqual(forecast(loaded));
});

test('the forecast of the other choice is new each time that the fields are cut', () => {
  const t = village();
  t.startEpisode(2);
  t.state.story!.card = -1;
  runTo(t, 7);
  t.setPolicy({ harvest: 'help' });
  for (let i = 0; i < 5; i++) {
    forecast(t);
    expect(isForecastNew(t)).toBe(true);
    run(t, SCHEDULE.fieldEvery);
    expect(isForecastNew(t)).toBe(false);
  }
  expect(forecast(t)).toEqual(forecast(new Town(t.map, structuredClone(t.state))));
  // In small steps it is the same, and the town goes on in between.
  t.revision++;
  const moment = new Town(t.map, structuredClone(t.state));
  for (const _ of forecasting(t)) t.state.money--;
  expect(lastForecast(t)).toEqual(forecast(moment));
});

test('if the workshops go on, nobody helps in the fields and the kilns burn twice as fast', () => {
  const t = village();
  runTo(t, 3);
  runTo(t, 6);
  const [kiln] = t.state.blds.filter((b) => b.kind === 'kiln');
  const farms = t.state.blds.filter((b) => b.kind === 'farm');
  const burnt = (harvest: 'help' | 'work') => {
    t.setPolicy({ harvest });
    t.rebuild();
    kiln.staffed = true;
    kiln.fire = { ticksLeft: 500 };
    run(t, 10);
    return 500 - kiln.fire!.ticksLeft;
  };
  expect(burnt('work')).toBe(10 * BUSY_KILNS);
  expect(farms.map((b) => b.crop!.hands)).toEqual([0, 0]);
  expect(burnt('help')).toBe(10);
  expect(farms.some((b) => b.crop!.hands > 0)).toBe(true);
});

test('a town without fields grows on bought grain only if the coins of today pay a year of it', () => {
  const { t, granary, farm } = farmTown(1);
  t.pause(farm.id, true);
  t.setPolicy({ buyBelow: 3 });
  familyOf(t).stock.grain = 0;
  granary.stock.grain = 55;
  const { grainPrice, grainLoads } = merchantOf(t);
  // More than his usual cart, less than the larger one for a hungry town.
  const floors = grainLoads * LOAD + 8;
  const aYear = ((floors * 12) / LOAD) * grainPrice;
  t.state.money = 1.2 * aYear;
  expect(foodLasts(t, floors)).toBe(true);
  t.state.money = 0.7 * aYear;
  expect(foodLasts(t, floors)).toBe(false);
  // Nobody can carry so much.
  t.state.money = 100000;
  expect(foodLasts(t, 4 * HUNGRY_TOWN.loads * LOAD)).toBe(false);
});

test('the look ahead finds a town that eats more than its fields give', () => {
  const { t, granary } = farmTown(1);
  runMonths(t, 0.5);
  const floors = floorsOfFields(t);
  expect(floors).toBeGreaterThan(15);
  t.setPolicy({ buyBelow: 0 });
  familyOf(t).stock.grain = 0;
  granary.stock.grain = 10 * floors;
  expect(monthsFed(t, Math.floor(floors))).toBe(LOOK_AHEAD);
  expect(monthsFed(t, floors * 2)).toBeLessThan(12);
});
