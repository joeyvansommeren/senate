import { expect, test } from 'bun:test';
import { mapOf } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { isSnowNear, snowNow } from '../src/sim/weather';

test('snow is near for a month before it falls and until the last of it is gone, and never in another month', () => {
  const t = new Town(mapOf('comum'), 'freePlay');
  const step = MONTH / 20;
  const days = Array.from({ length: 20 * 12 * 12 }, (_, i) => {
    t.state.tick = i * step;
    return { lies: snowNow(t) > 0, near: isSnowNear(t) };
  });
  expect(days.some(({ lies }) => lies)).toBe(true);
  const liesWithin = (from: number, count: number) => days.slice(from, from + count).some(({ lies }) => lies);
  for (const [i, { near }] of days.slice(0, -23).entries()) {
    if (liesWithin(i, 20)) expect(near, `${i}`).toBe(true);
    if (!liesWithin(i, 23)) expect(near, `${i}`).toBe(false);
  }
});
