// Four rates, the books of the clerks, what families remember, and the day on which they leave.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { CLERKS, TAXES } from '../src/data/taxes';
import { MONTH } from '../src/data/year';
import { coinTotal } from '../src/sim/coins';
import { countFloors } from '../src/sim/homes';
import { monthlyTax } from '../src/sim/money';
import { loadTown, saveTown } from '../src/sim/save';
import {
  hasBooks,
  heavyDates,
  possibleTax,
  ratesNow,
  savesOnAll,
  savesOnRooms,
  setRate,
  strainAfter,
  taxesOf,
} from '../src/sim/taxes';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { during } from './switches';

/** Homes that nobody judges and a clerks' house whose hands are always there: only the taxes run. */
function town(level: 'calm' | 'roman' | 'stern' = 'roman', homes = 12, clerks = 1) {
  const t = new Town(VALLEY, 'freePlay', level);
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.state.freePlay!.card = -1;
  t.state.money = 5000;
  t.pave(Array.from({ length: 20 }, (_, i) => VALLEY.gate + dir * i));
  const add = (kind: Bld['kind'], tile: number, more: Partial<Bld>) => {
    const b = t.place(kind, tile % VALLEY.size, Math.floor(tile / VALLEY.size));
    if (b) Object.assign(b, { site: 0, ...more });
    return !!b;
  };
  let left = homes;
  for (let i = 2; left && i < 20; i += 2)
    for (const side of [VALLEY.size, -2 * VALLEY.size])
      if (
        left &&
        add('plot', VALLEY.gate + dir * i + side + (dir < 0 ? -1 : 0), { live: true, floors: 3, q: 2 })
      )
        left--;
  if (left) throw new Error(`No room for ${left} homes`);
  t.state.blds.push(
    ...Array.from({ length: clerks }, () => ({
      ...structuredClone(t.state.blds.at(-1)!),
      id: t.state.next++,
      kind: 'clerks' as const,
      live: true,
      floors: 0,
      x: 0,
      y: 0,
      staffed: true,
    })),
  );
  t.rebuild();
  for (const b of t.state.blds) b.staffed = true;
  return t;
}
/** To the first of the next month and through it. The homes always have what they need. */
function month(t: Town, months = 1) {
  for (let i = 0; i < months; i++) {
    t.state.tick = (t.month() + 1) * MONTH - 1;
    for (const b of t.state.blds) b.staffed = true;
    t.step();
    for (const b of t.state.blds) b.staffed = true;
    t.step();
  }
}

test('a rate counts from the next first of the month, for its own kind of home', () => {
  const t = town();
  const usual = t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0);
  expect(setRate(t, 'small', 'light')).toBe(true);
  month(t);
  expect(coinTotal(t, 'taxes')).toBeCloseTo(usual * 0.75, 6);
  expect(setRate(t, 'small', 'none')).toBe(true);
  month(t);
  expect(coinTotal(t, 'taxes')).toBeCloseTo(usual * 0.75, 6);
  expect(setRate(t, 'good', 'light')).toBe(true);
  expect(setRate(t, 'small', 'usual')).toBe(true);
  month(t);
  expect(coinTotal(t, 'taxes')).toBeCloseTo(usual * 1.75, 6);
});

test('a heavy tax needs the books, and without them it is the usual one', () => {
  const none = town('roman', 12, 0);
  expect(setRate(none, 'small', 'heavy')).toBe(false);
  const t = town();
  expect(countFloors(t)).toBeLessThan(CLERKS.floors);
  expect(setRate(t, 'small', 'heavy')).toBe(true);
  expect(ratesNow(t)!.small).toBe('heavy');
  t.pause(t.state.blds.find((b) => b.kind === 'clerks')!.id, true);
  expect(hasBooks(t)).toBe(false);
  expect(ratesNow(t)!.small).toBe('usual');
  month(t);
  expect(taxesOf(t)!.strain.small).toBe(0);
});

test('no family leaves before the day that the panel names, and then a floor of fifty each month', () => {
  for (const level of ['roman', 'stern'] as const) {
    const t = town(level);
    const people = countFloors(t);
    const { rooms, leave } = heavyDates(t, 'small');
    expect([rooms - t.month(), leave! - t.month()]).toEqual([TAXES.noRooms, TAXES.leave + 1]);
    setRate(t, 'small', 'heavy');
    while (t.month() < rooms - 1) month(t);
    const [home] = t.state.blds.filter((b) => b.kind === 'plot');
    expect(savesOnRooms(t, home)).toBe(false);
    month(t);
    expect(savesOnRooms(t, home)).toBe(true);
    while (t.month() < leave! - 1) month(t);
    expect(savesOnAll(t, home)).toBe(true);
    // They eat nothing in this test, so only the tax can send them away.
    expect(countFloors(t)).toBe(people);
    t.state.walkers = [];
    month(t);
    expect(countFloors(t)).toBe(people - Math.ceil(people / TAXES.oneOf));
    expect(t.state.walkers.filter((w) => w.leaves)).toHaveLength(1);
    expect(t.state.blds.every((b) => b.kind !== 'plot' || b.floors > 0)).toBe(true);
    setRate(t, 'small', 'usual');
    const now = countFloors(t);
    month(t);
    expect(countFloors(t)).toBe(now);
  }
  const calm = town('calm');
  const people = countFloors(calm);
  expect(heavyDates(calm, 'small').leave).toBeUndefined();
  setRate(calm, 'small', 'heavy');
  month(calm, 20);
  expect(countFloors(calm)).toBe(people);
});

test('three usual months take one heavy month away, four on Stern, and a light year lasts', () => {
  const after = (t: Town, strain: number, rate: 'usual' | 'light' | 'none' | 'heavy', months: number) => {
    for (let i = 0; i < months; i++) strain = strainAfter(t, strain, rate);
    return strain;
  };
  expect(after(town(), 12, 'usual', 36)).toBe(0);
  expect(after(town(), 12, 'usual', 35)).toBeGreaterThan(0);
  expect(after(town('stern'), 12, 'usual', 48)).toBe(0);
  expect(after(town(), 0, 'light', 12)).toBe(-12);
  expect(after(town(), 0, 'none', 40)).toBe(TAXES.least);
  expect(after(town(), -12, 'usual', 12)).toBe(-12);
  expect(after(town(), 0, 'heavy', 100)).toBe(TAXES.most);
});

test('Undo gives the old rate back in the same month, and later no more', () => {
  const t = town();
  setRate(t, 'small', 'heavy');
  t.undo();
  expect(taxesOf(t)!.rate.small).toBe('usual');
  setRate(t, 'small', 'heavy');
  month(t);
  const before = t.state.money;
  t.undo();
  expect(taxesOf(t)!.rate.small).toBe('heavy');
  expect(t.state.money).toBeGreaterThanOrEqual(before);
});

test('the page counts what homes could pay with one step more, and names what most of them lack', () => {
  const t = town();
  const possible = possibleTax(t)!;
  expect(possible.homes).toBe(12);
  expect(possible.coins).toBe(36 * (t.rules.taxPerFloor[3] - t.rules.taxPerFloor[2]));
  expect(possible.lack.length).toBeGreaterThan(6);
  // At the rate that they pay. Without a tax there is nothing to win.
  for (const of of ['small', 'good'] as const) setRate(t, of, 'light');
  expect(possibleTax(t)!.coins).toBe(possible.coins * TAXES.part.light);
  for (const of of ['small', 'good'] as const) setRate(t, of, 'none');
  expect(possibleTax(t)).toBeUndefined();
});

test('a Decent home that becomes Comfortable pays by the rate of the better homes', () => {
  for (const [small, good] of [
    ['usual', 'none'],
    ['none', 'usual'],
    ['light', 'usual'],
  ] as const) {
    const t = town('roman', 1);
    setRate(t, 'small', small);
    setRate(t, 'good', good);
    const home = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
    home.q = 2;
    t.rebuild();
    const more = 12 * (monthlyTax(t, { ...home, q: 3 }) - monthlyTax(t, home));
    const promised = possibleTax(t)?.coins;
    if (more < 1) expect([small, good, promised]).toEqual([small, good, undefined]);
    else expect(promised).toBeCloseTo(more);
  }
});

test('a save keeps the rates, a wrong book is dropped, and a town from before has none', () => {
  const t = new Town(VALLEY, 'freePlay');
  taxesOf(t)!.strain.small = 4 + 1 / 3;
  setRate(t, 'good', 'light');
  expect(loadTown(saveTown(t)).town!.state.freePlay!.taxes).toEqual(taxesOf(t)!);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.taxes.rate.small = 'double';
  const opened = loadTown(JSON.stringify(save)).town!;
  expect(taxesOf(opened)).toBeUndefined();
  expect(setRate(opened, 'small', 'light')).toBe(false);
  during({ taxes: false }, () => expect(new Town(VALLEY, 'freePlay').state.freePlay!.taxes).toBeUndefined());
});
