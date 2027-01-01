// When is a quarry right? All towns stand in the table of docs/plan/07-round-1-living-land.md, from: bun tools/stone.ts
import { expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { PACES, type Trial } from './players/stone';

/** The fisher has the loud streets now. The wheat town of the river mouth lives behind its fields, and there a quarry brings
 * quiet but no coins within five years. Each pace plays in a process of its own, beside the others: twenty years a mayor would take too long one by one. */
/** Five years end within 300 coins of the price, so three paces were a throw of dice: of eleven, nine paid it back before the fish were
 * counted, and nine of ten after. */
const MORE_PACES = [150, 180];
async function play(pause: number): Promise<Trial> {
  const tool = resolve(import.meta.dir, '../tools/stone.ts');
  const run = Bun.spawn([process.execPath, tool, 'river-mouth', 'fish', String(pause)], { stderr: 'pipe' });
  const [out, trouble] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
  ]);
  if (await run.exited) throw new Error(trouble);
  return JSON.parse(out);
}

test('at the river mouth stone pays back when it makes loud streets quiet, and never when it is only sold', async () => {
  const middle = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
  const mayors = [...(await Promise.all(PACES.map(play))), ...(await Promise.all(MORE_PACES.map(play)))];
  const quiet = mayors.map((one) => one.quiet);
  // Not before three years, and in time to be seen.
  expect(middle(quiet.map(({ paid }) => paid || 99))).toBeGreaterThanOrEqual(36);
  expect(middle(quiet.map(({ paid }) => paid || 99))).toBeLessThanOrEqual(60);
  expect(middle(quiet.map((one) => one.with.comfortable - one.without.comfortable))).toBeGreaterThanOrEqual(
    5,
  );
  for (const { sell } of mayors) {
    expect(sell.paid).toBe(0);
    expect(sell.years[4]).toBeLessThan(0);
  }
}, 90000);
