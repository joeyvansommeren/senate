// Where the priest of a temple stands, and that he walks before its doors while the feast is on.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { GOD_IDS, GODS } from '../src/data/gods';
import { tileAt } from '../src/sim/ground';
import { SIDES } from '../src/view/camera';
import { priestOf } from '../src/view/priests';
import { godTown, raise } from './god-town';
import { MAIN } from './small-valley';
import { playWith } from './switches';

playWith({ gods: true });

test('one of them stands on the street before each open temple, and looks out', () => {
  const front = SIDES.findIndex(([, dy]) => dy < 0);
  for (const god of GOD_IDS) {
    const { t } = godTown();
    const b = raise(t, god, { x: 10 });
    const one = priestOf(t, b, front, 0, false)!;
    expect(one.pose, god).toMatch(
      ['minerva', 'venus', 'diana'].includes(god) ? /^Ppriestess_stand_[0-3]$/ : /^Ppriest_stand_[0-3]$/,
    );
    expect(Math.floor(one.y), god).toBe(MAIN);
    expect([one.dx, one.dy].join(), god).toBe(SIDES[front].join());
    // From a side without a street nobody comes, so nobody waits there.
    expect(priestOf(t, b, (front + 2) % 4, 0, false), god).toBeUndefined();
  }
});

test('in the feast he walks from one end of the doors to the other and back, without a jump', () => {
  const front = SIDES.findIndex(([, dy]) => dy < 0);
  const { t } = godTown();
  const b = raise(t, 'jupiter', { x: 10 });
  let last = priestOf(t, b, front, 0, true)!;
  const seen: number[] = [];
  for (let clock = 0; clock < 120000; clock += 50) {
    const now = priestOf(t, b, front, clock, true)!;
    expect(now.pose).toMatch(/^Ppriest_[0-7]$/);
    if (clock) expect(Math.abs(now.x - last.x)).toBeLessThan(0.2);
    seen.push(now.x);
    last = now;
  }
  expect(Math.min(...seen)).toBeGreaterThan(b.x);
  expect(Math.max(...seen)).toBeLessThan(b.x + GODS.jupiter.size);
  expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(BUILDINGS.jupiter.size / 2);
});

test('with a street before only a part of the temple he stays on that street', () => {
  const front = SIDES.findIndex(([, dy]) => dy < 0);
  const { t } = godTown();
  const b = raise(t, 'jupiter', { x: 10 });
  const all = [0, 1, 2, 3, 4];
  const places = [...all.map((one) => [one]), [0, 3], [1, 2, 4], [0, 1, 3, 4], all];
  for (const open of places) {
    for (const i of all) t.state.roads[tileAt(t, b.x + i, MAIN)] = open.includes(i) ? 1 : 0;
    t.rebuild(true);
    for (const walks of [false, true])
      for (let clock = 0; clock < 60000; clock += 500) {
        const one = priestOf(t, b, front, clock, walks)!;
        expect(open, `${open} at ${clock}`).toContain(Math.floor(one.x) - b.x);
      }
  }
});
