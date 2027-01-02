// After December of 1 BCE comes January of 1 CE. Inside, the years go on as one row of numbers, so everything that counts them counts right.
import { expect, test } from 'bun:test';
import { mapOf } from '../src/data/maps';
import { dateName, LAND, MONTH_NAMES, yearName } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { annalDate } from '../src/sim/annals';
import { today } from '../src/sim/calendar';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

const nameNow = (t: Town) => {
  const { month, year } = today(t);
  return dateName(MONTH_NAMES[month - 1], year);
};

test('no year has the number 0, and each month of an old town has its own name', () => {
  expect([-2, -1, 0, 1].map(yearName)).toEqual(['2 BCE', '1 BCE', '1 CE', '2 CE']);
  const t = new Town(mapOf('arretium-open'), 'freePlay');
  const names = new Set<string>();
  for (let month = 0; month < 30 * 12; month++) {
    t.state.tick = month * MONTH;
    names.add(nameNow(t));
  }
  expect(names.size).toBe(30 * 12);
  t.state.tick = (26 * 12 + 9) * MONTH;
  expect(nameNow(t)).toBe('December, 1 BCE');
  t.state.tick += MONTH;
  expect(nameNow(t)).toBe('January, 1 CE');
  expect(yearName(annalDate(t.month()).year)).toBe('1 CE');
  expect(LAND.youngTrees(3, 0)).toContain('March 1 CE');
});

test('a town from before this change keeps its date, and years between two dates stay as many as they were', () => {
  const t = new Town(mapOf('arretium-open'), 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.tick = (27 * 12 + 4) * MONTH;
  t.state.freePlay!.trade.year = today(t).year;
  const again = loadTown(saveTown(t), console.error).town!;
  expect(today(again)).toEqual(today(t));
  expect(today(again).year - annalDate(0).year).toBe(27);
});
