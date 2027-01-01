// The great circus grows round the finished circus: the races go on in all the years, and people without work find it below the seats.
import { expect, test } from 'bun:test';
import { RACES } from '../src/data/circus';
import { LOAD } from '../src/data/goods';
import { BELOW_STANDS, GIANT_RACES, GREAT } from '../src/data/greatWorks';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { giantSpot } from '../src/sim/giants';
import { isFinished, whyNotGiant } from '../src/sim/greatWorks';
import { paidByGuests, priceOfRaces, raceGuests, raceStalls } from '../src/sim/races';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { closeWork, newWorkYear } from '../src/sim/trust';
import type { Good } from '../src/sim/types';
import { giantTown, wholeGiant } from './giant-town';
import { build } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const GOODS: Good[] = ['stone', 'brick', 'wood', 'bronze', 'marble'];
const { stages } = GREAT.greatCircus;
function supply(t: Town, id: number) {
  const b = t.bld(id)!;
  const stage = b.work!.running ? stages[b.work!.done] : undefined;
  for (const good of GOODS) if (stage?.goods[good]) b.work!.got[good] = stage.goods[good]!;
  for (const home of t.state.blds)
    if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
  for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 30 * LOAD;
}

test('after any turn it grows round the same middle line, and back', () => {
  const at = { kind: 'circus' as const, x: 20, y: 30 };
  const middle = (front: number) => {
    const { x, y } = giantSpot({ ...at, front });
    const turned = front % 2;
    const own = [20 + (turned ? 6 : 3), 30 + (turned ? 3 : 6)];
    return [own[0] - x - (turned ? 12 : 4.5), own[1] - y - (turned ? 4.5 : 12)];
  };
  expect([0, 1, 2, 3].map(middle)).toEqual([
    [-0.5, 0],
    [0, -0.5],
    [0.5, 0],
    [0, 0.5],
  ]);
});

test('all 12 stages, with a save in each of them, and races in every year', () => {
  const { t, b, near } = giantTown('circus');
  const shop = build(t, 'goods', near);
  const open = (town: Town) => {
    supply(town, b.id);
    Object.assign(town.bld(shop.id)!, { staffed: true });
    town.bld(shop.id)!.stock.pottery = 1200;
  };
  expect(whyNotGiant(t, b)).toBe('');
  expect(t.grow(b.id)).toBe('');
  const years = new Set<number>();
  let [asked, first, last] = [0, 0, 0];
  for (const [i, stage] of stages.entries()) {
    if (i) expect(t.startStage(b.id, undefined, stage.asks && BELOW_STANDS[asked++ % 3]), stage.id).toBe('');
    let ticks = 0;
    while (b.work!.done === i && ticks++ < 30 * MONTH) {
      open(t);
      t.step();
      t.news.length = 0;
      if (b.races?.last?.tick === t.state.tick) {
        years.add(today(t).year);
        first ||= today(t).year;
        last = today(t).year;
      }
      if (ticks === MONTH) {
        const text = saveTown(t);
        const { town } = loadTown(text);
        expect(town, `${stage.id} does not open`).toBeTruthy();
        expect(JSON.parse(saveTown(town!)).state).toEqual(JSON.parse(text).state);
        expect(compareFuture(t, 100)?.wrong, stage.id).toBeUndefined();
      }
    }
    expect(b.work!.done, stage.id).toBe(i + 1);
    expect(loadTown(saveTown(t)).town, stage.id).toBeTruthy();
  }
  expect(isFinished(b)).toBe(true);
  expect(b.work!.quarters).toEqual(['stalls', 'party', 'meals', 'stalls']);
  expect(years.size).toBeGreaterThan(2);
  expect(years.size).toBe(Math.abs(last - first) + 1);
  expect(b.races!.last!.sales).toBeGreaterThan(0);
  expect([raceGuests(b), raceStalls(b), paidByGuests(t)]).toEqual([
    GIANT_RACES.guests + GIANT_RACES.meals,
    2 * GIANT_RACES.stalls + GIANT_RACES.table,
    GIANT_RACES.party,
  ]);
  expect(priceOfRaces(b)).toBe(GIANT_RACES.price);
  // Everybody has a seat and remembers the day as long as in the finished small one.
  const homes = t.state.blds.filter(({ kind, live }) => kind === 'plot' && live);
  expect(homes.length).toBeGreaterThan(50);
  const until = b.races!.last!.tick + RACES.joy.seat * MONTH;
  expect(new Set(homes.map(({ raceUntil }) => raceUntil))).toEqual(new Set([until]));
}, 120000);

test('the houses of the colours have work from one race day to the next, and only if the races were held', () => {
  const { t, b } = wholeGiant('circus', BELOW_STANDS.indexOf('party'));
  const all = 4 * GIANT_RACES.party;
  const untilMonth = (month: number, each = () => {}) => {
    do {
      each();
      t.step();
      t.news.length = 0;
    } while (today(t).month !== month || t.state.tick % MONTH !== 0);
  };
  // No race yet, so no guest has paid anybody.
  expect(paidByGuests(t)).toBe(0);
  /** The month that ended just now: how much of it was without pay, as a part of what it would be without the houses. */
  const unpaid: number[] = [];
  const houses: number[] = [];
  const month = (name: number) => {
    untilMonth(name);
    const year = newWorkYear();
    t.state.freePlay!.pay.workerTicks = 0;
    expect(closeWork(t, year)).toBe(0);
    unpaid.push(year.unpaid);
    houses.push(paidByGuests(t));
  };
  t.state.money = 60000;
  for (const name of [11, 12, 1, 10]) month(name);
  // The races of this November were held, and it counts from its own month on.
  expect(houses).toEqual([0, all, all, all]);
  expect(unpaid[0]).toBe(1);
  for (const part of unpaid.slice(1)) expect(part).toBeLessThan(1);
  // Said the day before: the houses keep this November, and have nothing after it. Nobody has paid for races.
  untilMonth(11, () => {});
  t.holdRaces(b.id, false);
  expect(paidByGuests(t)).toBe(all);
  const spent = b.races!.last!.tick;
  month(12);
  expect(b.races!.last!.tick).toBe(spent);
  expect(unpaid.at(-1)).toBeLessThan(1);
  expect(houses.at(-1)).toBe(0);
  month(1);
  expect(unpaid.at(-1)).toBe(1);
}, 60000);

test('without coins, or without a street, there are no races and then no work', () => {
  for (const lacks of ['coins', 'street'] as const) {
    const { t, b } = wholeGiant('circus', BELOW_STANDS.indexOf('party'));
    b.races = { last: { tick: t.state.tick - (t.state.tick % MONTH) - 12 * MONTH, won: 'red', homes: 1 } };
    while (today(t).month !== RACES.month || t.state.tick % MONTH !== RACES.start - 2) {
      t.step();
      t.news.length = 0;
    }
    b.races = { last: { tick: t.state.tick + 2 - 12 * MONTH, won: 'red', homes: 1 } };
    expect(paidByGuests(t)).toBe(4 * GIANT_RACES.party);
    if (lacks === 'coins') t.state.money = t.creditLimit + 10;
    else {
      t.state.roads.fill(0);
      t.rebuild(true);
    }
    const before = b.races!.last!.tick;
    for (let i = 0; i < 4; i++) t.step();
    expect(b.races!.last!.tick).toBe(before);
    expect(paidByGuests(t)).toBe(4 * GIANT_RACES.party);
    t.state.tick += MONTH;
    expect(paidByGuests(t)).toBe(0);
  }
}, 60000);

test('the houses never make more paid hours than there are people', () => {
  const { t, b } = wholeGiant('circus', BELOW_STANDS.indexOf('party'));
  b.races = { last: { tick: t.state.tick, won: 'red', homes: 1 } };
  t.state.tick += 2 * MONTH;
  t.state.freePlay!.pay.workerTicks = 1e9;
  const year = newWorkYear();
  closeWork(t, year);
  expect(year.unpaid).toBe(0);
});

test('a house of a colour that is ready just before payday counts for its hours, and not for the month', () => {
  const unpaidWith = (ready: number) => {
    const { t, b } = wholeGiant('circus', BELOW_STANDS.indexOf('stalls'));
    while (t.state.tick % MONTH !== SCHEDULE.taxes) t.step();
    b.races = { last: { tick: t.state.tick - 2 * MONTH, won: 'red', homes: 1 } };
    for (let i = 0; i < MONTH - 1; i++) {
      if (i === ready) b.work!.quarters!.fill('party');
      t.step();
    }
    t.state.freePlay!.pay.workerTicks = 0;
    const year = newWorkYear();
    closeWork(t, year);
    return 1 - year.unpaid;
  };
  const [never, last, half, whole] = [MONTH, MONTH - 2, MONTH / 2, 0].map(unpaidWith);
  expect(never).toBeCloseTo(0);
  expect(whole).toBeGreaterThan(0.01);
  expect(last).toBeLessThan(whole / 100);
  expect(half / whole).toBeCloseTo(0.5, 1);
  // Half a month is in the save, and no word is a number of hours.
  const { t, b } = wholeGiant('circus', BELOW_STANDS.indexOf('party'));
  b.races = { last: { tick: t.state.tick, won: 'red', homes: 1 } };
  for (let i = 0; i < 30; i++) t.step();
  b.races = undefined;
  const { pay } = t.state.freePlay!;
  expect(pay.guestTicks).toBeGreaterThan(0);
  expect(loadTown(saveTown(t)).town?.state.freePlay?.pay).toEqual(pay);
  Object.assign(pay, { guestTicks: 'many' });
  expect(loadTown(saveTown(t)).town).toBeNull();
}, 60000);
