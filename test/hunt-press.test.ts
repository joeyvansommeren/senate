import { expect, test } from 'bun:test';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { flow, stockOf } from '../src/sim/goods';
import { plantGrove, restOfPress } from '../src/sim/groves';
import { coast, MAIN, ready } from './small-coast';
import { run } from './small-valley';

test('Undo of the first planting leaves the harvested jars to open in April', () => {
  const t = coast();
  const press = ready(t, 'winePress', 12, MAIN - 3);
  const plants = restOfPress(t, press.id);
  expect(plantGrove(t, 'vine', plants)).toBe(true);
  // September of the second year. The harvest goes into closed jars.
  t.state.tick = 18 * MONTH;
  t.rebuild();
  run(t, 2 * MONTH);
  const jars = press.press!.jars;
  expect(jars).toBeGreaterThan(0);
  expect(t.undo()).toBe(true);
  expect(t.state.freePlay!.groves).toBeUndefined();
  expect(press.press!.jars).toBe(jars);
  t.state.tick = 25 * MONTH;
  expect(today(t).month).toBe(4);
  run(t, SCHEDULE.fieldAt + 1);
  expect(press.press!.jars).toBe(0);
  expect(stockOf(t, 'wine')).toBe(jars);
  expect(flow(t, 'wine').made).toBe(jars);
  t.state.tick += 12 * MONTH - SCHEDULE.fieldAt - 1;
  run(t, SCHEDULE.fieldAt + 1);
  expect(stockOf(t, 'wine')).toBe(jars);
});
