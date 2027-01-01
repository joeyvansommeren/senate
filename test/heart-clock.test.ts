// One act more must not move the whole town. It is a fault that a review found: docs/review/36.
import { expect, test } from 'bun:test';
import { FAESULAE } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { buildSites } from '../src/sim/buildSites';
import { tileAt, xyOf } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { followGuide } from './players/free';

const begin = () => new Town(FAESULAE, 'freePlay', 'stern');
function grow(t: Town, months: number) {
  const log = { tasks: [], built: [] };
  for (let i = 0; i < months * MONTH; i++) {
    followGuide(t, 2, log);
    t.step();
    t.news.length = 0;
  }
  return t;
}
const well = (t: Town): Bld => {
  t.pave([tileAt(t, ...xyOf(t, t.map.start.at(-1)!))]);
  return t.place('well', ...xyOf(t, buildSites(t, 'well').at(-1)!))!;
};
test('a well that is taken back at once leaves no trace', () => {
  const plain = begin();
  const other = begin();
  well(other);
  expect(other.undo()).toBe(true);
  expect(other.state.next).toBe(plain.state.next);
  expect(JSON.stringify(grow(other, 18).state)).toBe(JSON.stringify(grow(plain, 18).state));
});

test('after some time, or after something else took a number, Undo leaves the numbers alone', () => {
  const t = begin();
  const b = well(t);
  t.step();
  const { next } = t.state;
  t.undo();
  expect(t.bld(b.id)).toBeUndefined();
  expect(t.state.next).toBe(next);
  well(t);
  t.state.next++;
  const after = t.state.next;
  t.undo();
  expect(t.state.next).toBe(after);
});
