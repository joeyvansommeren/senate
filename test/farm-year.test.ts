// The twelve months that the player sees.
import { expect, test } from 'bun:test';
import { yearOf } from '../src/sim/fieldWork';
import { monthsOfCrop, monthsOfFarm } from '../src/ui/farmYear';

const letters = (months: string[]) =>
  months.map((look) => ({ idle: '.', work: 'w', reap: 'R' })[look]).join('');
test('the months of a crop, and how a second one fills the year', () => {
  expect(letters(monthsOfCrop('wheat'))).toBe('..wwwRR.....');
  expect(letters(monthsOfCrop('beans'))).toBe('wwwwR.....ww');
  expect(letters(monthsOfCrop('vegetables'))).toBe('..wwwwwwwww.');
  expect(letters(monthsOfFarm(yearOf({ wheat: 20 })))).toBe('..wwwRR.....');
  expect(letters(monthsOfFarm(yearOf({ wheat: 14, millet: 13, beans: 13 })))).not.toContain('....');
});
