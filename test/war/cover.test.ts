import { expect, test } from 'bun:test';
import { MONTH } from '../../src/data/year';
import { fightOf, finishFight } from '../../src/sim/war/battle';
import { coverOf } from '../../src/view/war/cover';
import { live, readyTown, untilFight } from './war-town';

test('grass lies over the ground of a fight until a season after it, and nowhere before', () => {
  const t = readyTown(32);
  expect(coverOf(t)).toBeUndefined();
  untilFight(t);
  const { x, y, wide, deep } = fightOf(t)!;
  const part = coverOf(t)!;
  expect([part.x < x, part.y < y, part.x + part.wide > x + wide, part.y + part.deep > y + deep]).toEqual(
    new Array(4).fill(true),
  );
  finishFight(t);
  t.revision++;
  expect(coverOf(t)).toEqual(part);
  const { tick } = t.state;
  live(t, 1);
  t.revision++;
  expect(t.state.tick).toBe(tick + MONTH);
  expect(coverOf(t)).toEqual(part);
  live(t, 3);
  t.revision++;
  expect(coverOf(t)).toBeUndefined();
});
