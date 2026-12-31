import { expect, test } from 'bun:test';
import { NOT_FREE_ONE_IN, notFree } from '../src/data/notFree';
import { PEOPLE_PAGE } from '../src/data/text';

test('the page People counts in fives, and says nothing about a handful of huts', () => {
  expect(notFree(0)).toBe(0);
  expect(notFree(10)).toBe(0);
  expect(notFree(30)).toBe(5);
  expect(notFree(600)).toBe(600 / NOT_FREE_ONE_IN);
  expect(notFree(1230) % 5).toBe(0);
  expect(PEOPLE_PAGE.notFree(notFree(1000))).toContain('About 200 people here are not free');
});

test('no rule of the town knows the number', async () => {
  const files = [...new Bun.Glob('src/{sim,view}/**/*.ts').scanSync('.')];
  expect(files.length).toBeGreaterThan(100);
  for (const file of files) expect(await Bun.file(file).text(), file).not.toContain('notFree');
});
