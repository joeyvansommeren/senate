import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { FREE_HUNGER } from '../src/data/text/freePlay';
import { MONTH } from '../src/data/year';
import { foldGrowth, growthFolded, visibleStep } from '../src/sim/guideFold';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';

const valley = (n: number) => varied(new Town(VALLEY, 'freePlay', 'calm'), n);
const task = (id: string) => ({ id, say: '', task: '', done: false });

test('the gardener folds growth before promotion and keeps the choice for this save alone', () => {
  const t = valley(1);
  const old = saveTown(t);
  foldGrowth(t, true);
  expect(JSON.parse(saveTown(t)).state).toEqual(JSON.parse(old).state);
  const copy = loadTown(saveTown(t)).town!;
  expect(growthFolded(copy)).toBe(true);
  expect(growthFolded(valley(2))).toBe(false);
  expect(growthFolded(loadTown(old).town!)).toBe(false);
  expect(growthFolded(loadTown(JSON.stringify({ ...JSON.parse(old), foldedGrowth: 'yes' })).town!)).toBe(
    false,
  );
  for (const [month, id] of [
    [24, 'conduit'],
    [25, 'corner'],
    [26, 'hands'],
  ] as const) {
    copy.state.tick = month * MONTH;
    const step = id === 'corner' ? { ...task(id), tool: 'fountain' as const } : task(id);
    expect(visibleStep(copy, step, false)).toBeNull();
  }
  expect(visibleStep(copy, task('trade'), false)?.id).toBe('trade');
  expect(visibleStep(copy, { ...task('corner'), tool: 'shrine' }, false)?.tool).toBe('shrine');
  foldGrowth(copy, false);
  expect(visibleStep(copy, task('plots'), false)?.id).toBe('plots');
});

test('folding keeps warnings, including a hunger task that asks for workers', () => {
  const t = valley(3);
  foldGrowth(t, true);
  for (const step of [
    ...['hunger', 'poor', 'debt', 'earn', 'cutOff'].map(task),
    { ...task('hands'), say: FREE_HUNGER.say },
  ])
    expect(visibleStep(t, step, true)).toBe(step);
  expect(visibleStep(t, task('rank-plots'), true)).toBeNull();
});
