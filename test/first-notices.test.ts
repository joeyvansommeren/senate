import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { addNotice, paintNext } from '../src/sim/story/wall';
import { valley } from './small-valley';

test('one question a month, with room for a fire and the next question kept', () => {
  const t = valley('freePlay');
  const book = t.state.freePlay!;
  addNotice(t, book, 'important', 'order-asked-1', 'One');
  addNotice(t, book, 'important', 'council-asked-1', 'Two');
  paintNext(t, book);
  t.state.tick = MONTH - 1;
  paintNext(t, book);
  expect(book.wall.map((n) => n.text)).toEqual(['One']);
  addNotice(t, book, 'important', 'fire-smoke', 'Smoke');
  paintNext(t, book);
  expect(book.wall.at(-1)?.text).toBe('Smoke');
  t.state.tick = 2 * MONTH - 1;
  paintNext(t, book);
  expect(book.wall.at(-1)?.text).toBe('Two');
});
