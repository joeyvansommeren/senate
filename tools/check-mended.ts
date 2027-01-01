// Repairs of the second code review that only a page can show: docs/review/48-code-panels.md.
import { equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; refresh(): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function act(name: string): void;
declare function topScreen(): string;

export const mendedChecks = (
  newTown: (options?: BrowserContextOptions) => Promise<Page>,
): Record<string, () => Promise<void>> => ({
  'mended: a tap beside a sheet closes it, and presses nothing of what lies under the finger': async () => {
    const page = await newTown({ viewport: { width: 1100, height: 720 }, hasTouch: true });
    const undo = await page.evaluate(() => {
      const { town } = freeTown();
      town.place('well', 12, 25);
      game.refresh();
      step();
      const { left, right, top, bottom } = document.querySelector('[data-do=undo]')!.getBoundingClientRect();
      act('settings');
      return { x: (left + right) / 2, y: (top + bottom) / 2 };
    });
    const wells = () => page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'well').length);
    const before = await wells();
    equal(await page.evaluate(() => topScreen()), 'screen-settings');
    await page.touchscreen.tap(undo.x, undo.y);
    equal(
      await page.evaluate(() => !document.querySelector('#screen-settings')),
      true,
      'the sheet is closed',
    );
    equal(await wells(), before, 'the well stands');
    // Without the sheet the same place is the button.
    await page.touchscreen.tap(undo.x, undo.y);
    equal(await wells(), before - 1);
    // A press that begins in the sheet and ends beside it closes nothing, and a mouse closes it as before.
    await page.evaluate(() => act('settings'));
    const [x, y] = await page.evaluate(() => {
      const { left, top } = document.querySelector('#screen-settings')!.getBoundingClientRect();
      return [left + 12, top + 12];
    });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(4, 400);
    await page.mouse.up();
    equal(await page.evaluate(() => topScreen()), 'screen-settings');
    await page.mouse.click(4, 400);
    equal(await page.evaluate(() => !document.querySelector('#screen-settings')), true);
  },
  'mended: the wheel and a turn during a drag leave the map under the hand': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      game.view.centre(game.town, 20, 24);
      step();
    });
    const where = () => page.evaluate(() => [game.view.world.x, game.view.world.y]);
    await page.mouse.move(600, 380);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(620, 390, { steps: 3 });
    for (const disturb of [() => page.mouse.wheel(0, -300), () => page.keyboard.press('e')]) {
      await disturb();
      await page.evaluate(() => step());
      const [x, y] = await where();
      await page.mouse.move(622, 391);
      const [a, b] = await where();
      ok(Math.abs(a - x) <= 3 && Math.abs(b - y) <= 3, `two pixels moved the map by ${a - x}, ${b - y}`);
      await page.mouse.move(620, 390);
    }
    await page.mouse.up({ button: 'right' });
  },
});
