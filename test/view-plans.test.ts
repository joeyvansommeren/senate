import { expect, test } from 'bun:test';
import type { Walker } from '../src/sim/types';
import { glideTime } from '../src/view/camera';
import { tripAlpha } from '../src/view/plans';
import type { View } from '../src/view/view';

test('camera time follows screen distance with a smooth start and end', () => {
  expect([0, 291, 300, 301, 355, 410, 465, 518, 520, 2000].map(glideTime)).toEqual([
    750, 750, 750, 750, 805, 925, 1045, 1100, 1100, 1100,
  ]);
});

test('the plan keeps its own trips, a chosen person and a followed person clear', () => {
  const view = { lens: 'busy', chosen: {} } as View;
  const alpha = (job: Walker['job'], id = 1, stays?: number) => tripAlpha(view, { id, job, stays } as Walker);
  expect([alpha('cart'), alpha('merchant'), alpha('resident'), alpha('boat')]).toEqual([1, 1, 0.25, 0.25]);
  view.lens = 'errands';
  expect([alpha('resident'), alpha('resident', 1, 20), alpha('cart'), alpha('round')]).toEqual([
    1, 0.25, 0.25, 0.25,
  ]);
  view.chosen.walker = 2;
  view.follow = { walker: 3, at: [0, 0], seen: 0 };
  expect([1, 2, 3].map((id) => alpha('cart', id))).toEqual([0.25, 1, 1]);
  view.lens = 'rounds';
  expect([alpha('round'), alpha('barge'), alpha('resident', 2)]).toEqual([1, 0.25, 1]);
  view.lens = 'none';
  expect(alpha('resident')).toBe(1);
});
