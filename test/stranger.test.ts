// Somebody whom nobody knows: he comes, stops at the work of the god, goes to the temple and is gone. He changes no number.
import { expect, test } from 'bun:test';
import { STRANGER_STAYS } from '../src/data/gods';
import { MONTH } from '../src/data/year';
import { doorsOf, tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { sendStranger } from '../src/sim/stranger';
import type { Town } from '../src/sim/town';
import { add, raise, savedGodTown } from './god-town';
import { playWith } from './switches';

playWith({ gods: true });

const Y = 25;
const strangers = (t: Town) => t.state.walkers.filter(({ job }) => job === 'stranger');
function visit() {
  const { t } = savedGodTown();
  const kiln = add(t, 'kiln', 20, Y);
  const temple = raise(t, 'vulcan', { x: 27, y: Y });
  sendStranger(t, temple);
  return { t, kiln, temple };
}

test('he comes, stops, goes in and is gone', () => {
  const { t, kiln, temple } = visit();
  // The same town, and nobody comes.
  const other = visit().t;
  other.state.walkers = [];
  const [he] = strangers(t);
  expect(he.path[0]).toBe(t.map.gate);
  const stops: number[] = [];
  let waited = 0;
  for (let i = 0; i < 2 * MONTH && strangers(t).length; i++) {
    t.step();
    other.step();
    if (he.wait) waited++;
    // On his last tick he has no tile any more.
    if (he.i < he.path.length) stops.push(he.path[he.i]);
  }
  expect(strangers(t)).toEqual([]);
  expect(stops.some((tile) => doorsOf(t, kiln).includes(tile))).toBe(true);
  expect(doorsOf(t, temple)).toContain(stops.at(-1)!);
  expect(waited).toBeGreaterThanOrEqual(STRANGER_STAYS - 1);
  expect(t.state.flows).toEqual(other.state.flows);
  expect(t.state.money).toBe(other.state.money);
});

test('a town that was saved while he was on his way goes on the same', () => {
  const { t } = visit();
  for (let i = 0; i < 200; i++) t.step();
  const twin = loadTown(saveTown(t)).town!;
  expect(strangers(twin)).toHaveLength(1);
  for (let i = 0; i < 900; i++) {
    t.step();
    twin.step();
  }
  expect(saveTown(twin)).toBe(saveTown(t));
  expect(strangers(twin)).toEqual([]);
});

test('when his street is cut, or his temple goes, he is gone without a word', () => {
  for (const at of [
    [12, 24],
    [27, Y],
  ]) {
    const { t } = visit();
    for (let i = 0; i < 20; i++) t.step();
    t.remove(tileAt(t, at[0], at[1]));
    for (let i = 0; i < 3; i++) t.step();
    expect(strangers(t)).toEqual([]);
  }
});

test('no way, no stranger', () => {
  const { t } = savedGodTown();
  const temple = raise(t, 'vulcan', { x: 40, y: 40 });
  sendStranger(t, temple);
  expect(strangers(t)).toEqual([]);
});
