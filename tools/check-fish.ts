// The landing in the hand: the water with fish, the nearest good bank when a place is refused, and the button at the edge.
import { equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; setTool(tool: string): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function at(x: number, y: number): [number, number];

export const fishChecks = (
  newTown: (options?: BrowserContextOptions) => Promise<Page>,
): Record<string, () => Promise<void>> => ({
  'landing 1: the water with fish is pale and has a line round it, only while the landing is in the hand':
    async () => {
      const page = await newTown();
      await page.evaluate(() => {
        const { town, view } = freeTown();
        const fish = town.map.terrain.indexOf(13);
        view.centre(town, fish % town.map.size, Math.floor(fish / town.map.size));
        step();
      });
      const look = (tool: string) =>
        page.evaluate((tool) => {
          game.setTool(tool);
          step();
          step();
          const { ground, layers } = game.view;
          const beds = ground.blocks.flatMap(({ moving }) => moving.flatMap(({ bed }) => bed ?? []));
          return {
            beds: beds.length,
            pale: beds.filter(({ visible }) => visible).length,
            lines: layers.lines.context.instructions.length,
          };
        }, tool);
      const empty = await look('hand');
      ok(empty.beds > 0, 'there is fish on the screen');
      equal(empty.pale, 0);
      const landing = await look('landing');
      equal(landing.pale, landing.beds);
      ok(landing.lines > empty.lines, 'a line goes round the fish');
      equal((await look('well')).pale, 0);
      const back = await look('hand');
      equal(back.pale, 0);
      equal(back.lines, empty.lines);
    },
  'landing 2: a wrong place names the nearest good bank, and the button at the edge goes there': async () => {
    const page = await newTown();
    const [x, y] = await page.evaluate(() => {
      const { town, view } = freeTown();
      view.centre(town, 12, 28);
      game.setTool('landing');
      step();
      return at(12, 28);
    });
    await page.mouse.move(x, y);
    await page.evaluate(() => step());
    const tip = () => page.evaluate(() => document.getElementById('tip')!.textContent ?? '');
    ok(
      /^Needs a bank beside deep water\. A good bank is \d+ tiles away$/.test((await tip()).trim()),
      await tip(),
    );
    ok(await page.evaluate(() => (game.view.hints.better?.length ?? 0) > 0), 'the bank is marked');
    const way = page.locator('#rock-way');
    ok(await way.isVisible(), 'no good bank is in sight');
    ok(/^A good bank, \d+ tiles away$/.test((await way.innerText()).trim()), await way.innerText());
    await way.click();
    await page.evaluate(() => {
      for (let i = 0; i < 12; i++) step();
    });
    equal(await way.isVisible(), false, 'a good bank is in sight now');
    equal(await page.evaluate(() => game.tool), 'landing');
  },
});
