// The wood that others burn does not come to the work that waits for it: docs/review/49-code-stories.md, 2.

import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { STAGE_HELP } from '../src/data/text/story';
import { MONTH } from '../src/data/year';
import { lookOf } from '../src/sim/rankActs';
import { stage } from '../src/sim/story/advice';
import { sceneOf } from '../src/sim/story/facts';
import type { Town } from '../src/sim/town';
import { build, greatTown, withChannel } from './great-town';

/** A temple that waits for three loads of wood, one woodman at work, and so many units that others burn in a month. */
function waiting(burnt: number) {
  const { t, near, store } = greatTown({ homes: 20 });
  const temple = build(t, 'temple', near);
  const forester = build(t, 'forester', near);
  t.state.tick = 20 * MONTH;
  Object.assign(temple.work!, { done: 2, running: true, ticksLeft: 4 * MONTH, got: { wood: 2 * LOAD } });
  store.stock = {};
  t.rebuild(true);
  for (const b of t.state.blds) b.staffed = b.kind !== 'plot';
  forester.staffed = true;
  t.state.flows.wood.made.fill(20);
  t.state.flows.wood.used.fill(burnt);
  // What came to this very work was used too, and nobody burnt it.
  t.state.flows.wood.used[11] += 2 * LOAD;
  return { t, temple };
}
const says = (t: Town) => stage(sceneOf(t), 'temple', 5, '', '');

test('wood is on its way only if the town does not burn all of it', () => {
  const calm = waiting(0);
  expect(says(calm.t).task).toContain(STAGE_HELP.carts());
  const busy = waiting(20);
  expect(says(busy.t).task).not.toContain(STAGE_HELP.carts());
  expect(says(busy.t)).toMatchObject({ tool: 'forester' });
});

// The review of Codex on mended2, 3.
test('loads that came more than a year ago say nothing about who burns the wood now', () => {
  const { t, temple } = waiting(20);
  t.state.flows.wood.used.fill(20);
  Object.assign(temple.work!, { got: { wood: 4 * LOAD }, came: { wood: t.month() - 13 } });
  expect(says(t).task).not.toContain(STAGE_HELP.carts());
  // All that came last month was used last month, and no other month paid for it.
  const now = waiting(0);
  Object.assign(now.temple.work!, { came: { wood: now.t.month() } });
  expect(says(now.t).task).toContain(STAGE_HELP.carts());
});

test('a home near cold baths needs wood and no second baths', () => {
  const { t, near } = greatTown({ homes: 4 });
  withChannel(t, near);
  const baths = build(t, 'baths', near);
  const forester = build(t, 'forester', near);
  for (const b of t.state.blds) b.staffed = b.kind !== 'plot';
  Object.assign(t.state.freePlay!, { rank: 3, fuel: true });
  baths.heatedUntil = 0;
  forester.stock = {};
  t.state.flows.wood.used.fill(20);
  t.rebuild(true);
  for (const b of t.state.blds) b.staffed = b.kind !== 'plot';
  // All of them can walk there.
  for (const b of t.state.blds) if (b.kind === 'plot') b.at = { ...b.at, baths: baths.id };
  const look = lookOf({ ...sceneOf(t), book: t.state.freePlay! }, 'baths');
  expect(look.task).toContain('no wood');
  expect(look.tool).toBe('forester');
});
