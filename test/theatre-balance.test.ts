// A theatre is a joy that a small town can pay. All towns stand in docs/plan/11-round-3-the-land-gives.md, from:
// bun tools/theatre.ts
import { expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { PACES } from './players/stone';
import type { compareTheatre } from './players/theatre';

/** Each pace plays in a process of its own, beside the others. */
async function play(pause: number): Promise<ReturnType<typeof compareTheatre>> {
  const tool = resolve(import.meta.dir, '../tools/theatre.ts');
  const run = Bun.spawn([process.execPath, tool, 'river-mouth', 'wheat', String(pause)], { stderr: 'pipe' });
  const [out, trouble] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
  ]);
  if (await run.exited) throw new Error(trouble);
  return JSON.parse(out);
}

test('the poorest small town keeps most of its income with a slope and two shows a year that its street chooses', async () => {
  const middle = (list: number[]) => list.sort((a, b) => a - b)[1];
  const runs = await Promise.all(PACES.map(play));
  // Income is the change in the chest: the slope, the shows, the wages, and what guests buy.
  expect(middle(runs.map(({ percent }) => percent))).toBeGreaterThanOrEqual(85);
  expect(middle(runs.map(({ percent }) => percent))).toBeLessThanOrEqual(97);
  for (const run of runs) {
    expect(run.stages).toBe(1);
    expect(run.shows).toBeGreaterThanOrEqual(17);
    // Nobody chose anything for ten years, and still all three kinds came.
    expect(run.kinds).toBe(3);
    expect(run.with.glad).toBeGreaterThanOrEqual(run.with.homes / 2);
    // A joy, and never a condition: nobody leaves without it.
    expect(run.with.people).toBeGreaterThanOrEqual(run.without.people);
  }
}, 90000);
