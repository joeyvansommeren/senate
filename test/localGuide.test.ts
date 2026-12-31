import { expect, test } from 'bun:test';
import { scenarioOf } from '../src/data/scenarios';
import { bookOf } from '../src/sim/scenario';
import { measurePace } from './players/localPace';
import { localReader } from './players/localReader';
import { LOCAL_PLANS } from './players/localStories';

function read(id: string) {
  const { town, report, first, end, gap, letters } = measurePace(id, localReader(id), 0);
  expect(report?.isWon, report?.say).toBe(true);
  expect(bookOf(town)!.hungryMonths).toBe(0);
  expect(first).toBeDefined();
  expect(gap, `Letters in months ${letters}`).toBeLessThanOrEqual(5);
  const def = scenarioOf(id);
  if (def.earlyCount) {
    expect(end).toBeLessThan(def.months);
    expect(end - first!).toBeGreaterThanOrEqual(def.earlyCount);
  } else expect(end).toBe(def.months);
  return town;
}

test('Two hems needs only three bookings and two new plots on the existing round', () => {
  expect(bookOf(read('two-hems'))!.result).toMatchObject({ shows: 9, settledHomes: 12 });
});

test('the two trade orders in the Comum guide suffice without gold', () => {
  expect(bookOf(read('the-white-oar'))!.result!.washed).toBe(0);
});

test('the wedding guide fits six windows under the presses and counts early', () => {
  const book = bookOf(read('the-wedding-ladder'))!;
  expect(book.result!.lampHomes).toBe(6);
  expect(book.result!.oilStored).toBeGreaterThanOrEqual(2);
  expect(book.result!.wineStored).toBeGreaterThanOrEqual(2);
  expect(book.told.rehearsal).toBe(23);
});

test('the island guide feeds two new homes after selling the opening surplus', () => {
  const town = read('the-island-cart');
  expect(town.state.freePlay!.crossings?.[0]?.kind).toBe('timberHigh');
  const book = bookOf(town)!;
  expect(book.result!.islandHomes).toBe(2);
  expect(book.result!.months).toBeGreaterThan(18);
});

test('a payment at the very tick of the monthly look counts that month', () => {
  const id = 'the-island-cart';
  const bridge = LOCAL_PLANS[id].find((plan) => plan.name === 'bridge')!;
  const { first, end, report } = measurePace(id, bridge, 12);
  expect(report?.isWon).toBe(true);
  expect(first).toBe(18);
  expect(end).toBe(21);
});

test('the Doorstones guide calls for enough plots before it asks for ten paved doors', () => {
  const town = read('the-doorstones');
  const book = bookOf(town)!;
  expect(book.result!.settledHomes).toBe(14);
  expect(book.told.turn).toBeUndefined();
  expect(book.ends).toBe(24);
  const last = town.state.freePlay!.wall.find(({ key }) => key === 'food');
  expect(last?.text).toContain('14 of 14');
});

test('the first bench in the Comum supper guide reaches enough families on its own', () => {
  const town = read('the-empty-chair');
  expect(town.state.freePlay!.pieces!.filter((piece) => piece.kind === 'bench')).toHaveLength(1);
  expect(bookOf(town)!.result!.beerTables).toBeGreaterThanOrEqual(4);
});
