// Repairs of the second code review that only a page can show: docs/review/48-code-panels.md.
import { equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; refresh(): void; setTool(tool: string): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function at(x: number, y: number): [number, number];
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
  'mended: a press beside a sheet that was broken off closes nothing later, when a key presses a button':
    async () => {
      const page = await newTown();
      await page.evaluate(() => {
        act('settings');
        const box = document.querySelector('#screen-settings')!;
        const pen = { pointerId: 7, pointerType: 'pen', clientX: 4, clientY: 400, bubbles: true };
        box.dispatchEvent(new PointerEvent('pointerdown', pen));
        box.dispatchEvent(new PointerEvent('pointercancel', pen));
        box
          .querySelector<HTMLElement>(
            'input[type=checkbox], input[type=radio], button:not([data-do=close-screen])',
          )!
          .focus();
      });
      await page.keyboard.press('Space');
      equal(
        await page.evaluate(() => !!document.querySelector('#screen-settings')),
        true,
        'after a broken press',
      );
      // Also when the pen only slipped away: the click of a key is never beside the sheet.
      await page.evaluate(() => {
        const box = document.querySelector('#screen-settings')!;
        const pen = { pointerId: 7, pointerType: 'pen', clientX: 4, clientY: 400, bubbles: true };
        box.dispatchEvent(new PointerEvent('pointerdown', pen));
      });
      await page.keyboard.press('Space');
      equal(
        await page.evaluate(() => !!document.querySelector('#screen-settings')),
        true,
        'after a lost one',
      );
    },
  'mended: two fingers with a tool in the hand only look closer, and one finger still works': async () => {
    const page = await newTown({ viewport: { width: 1100, height: 720 }, hasTouch: true });
    const spots = await page.evaluate(() => {
      freeTown();
      game.view.centre(game.town, 14, 24);
      step();
      game.setTool('remove');
      return { street: at(14, 24), aside: at(18, 24), free: at(12, 27), next: at(16, 27) };
    });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const state = () =>
      page.evaluate(() => ({
        roads: game.town.state.roads.filter(Boolean).length,
        blds: game.town.state.blds.length,
        scale: game.view.world.scale.x,
      }));
    const pinch = async (from: [number, number]) => {
      const other: [number, number] = [from[0] + 90, from[1] + 20];
      await touch('touchStart', from);
      await touch('touchStart', from, other);
      await touch('touchMove', from, [other[0] + 60, other[1]]);
      await touch('touchEnd');
      await page.waitForTimeout(250);
    };
    const first = await state();
    await pinch(spots.street);
    const second = await state();
    ok(second.scale > first.scale * 1.2, 'the map came closer');
    equal(second.roads, first.roads, 'the street lies there');
    // One finger: a tap only marks the tile, the button takes it, and a row of plots is built when the finger goes up.
    const again = await page.evaluate(() => {
      game.view.centre(game.town, 14, 24);
      step();
      return at(14, 24);
    });
    await touch('touchStart', again);
    await touch('touchEnd');
    await page.evaluate(() => step());
    equal((await state()).roads, first.roads, 'a tap asks');
    await page.locator('#shade .main').tap();
    equal((await state()).roads, first.roads - 1, 'the second one removes');
    const row = await page.evaluate(() => {
      game.setTool('plot');
      game.view.centre(game.town, 8, 25);
      step();
      return [at(5, 25), at(7, 25), at(9, 25)];
    });
    await touch('touchStart', row[0]);
    await touch('touchMove', row[1]);
    await touch('touchMove', row[2]);
    await page.waitForTimeout(100);
    equal((await state()).blds, first.blds, 'the finger is still down');
    await touch('touchEnd');
    ok((await state()).blds >= first.blds + 2, 'a stroke');
    // A finger that rests builds nothing, however long it stays.
    const held = (await state()).blds;
    const last = await page.evaluate(() => {
      game.view.centre(game.town, 20, 25);
      step();
      return at(20, 25);
    });
    await touch('touchStart', last);
    await page.waitForTimeout(300);
    await touch('touchEnd');
    equal((await state()).blds, held, 'a finger that waits');
  },
  'mended: a key does one thing: no plan with a zoom, and no map behind the ledger': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      step();
    });
    const key = (init: { key: string; code: string }) =>
      page.evaluate((how) => {
        const before = { scale: game.view.world.scale.x, lens: game.view.lens, y: game.view.world.y };
        window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...how }));
        return {
          before,
          now: { scale: game.view.world.scale.x, lens: game.view.lens, y: game.view.world.y },
        };
      }, init);
    // French: the sign minus is on the key 6. Without NumLock the number 2 of the pad is an arrow.
    const minus = await key({ key: '-', code: 'Digit6' });
    ok(minus.now.scale < minus.before.scale, 'it zooms');
    equal(minus.now.lens, minus.before.lens);
    const pad = await key({ key: 'ArrowDown', code: 'Numpad2' });
    ok(pad.now.y !== pad.before.y, 'the map moves');
    equal(pad.now.lens, pad.before.lens);
    // The first row of a French keyboard still opens the plans.
    const plan = await key({ key: '&', code: 'Digit1' });
    ok(plan.now.lens !== plan.before.lens, 'a plan opens');
    await page.evaluate(() => act('ledger'));
    const behind = await page.evaluate(() => {
      const y = game.view.world.y;
      const button = document.querySelector<HTMLElement>('#ledger [data-page]')!;
      button.focus();
      button.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }),
      );
      return [y, game.view.world.y];
    });
    equal(behind[1], behind[0], 'the town behind the ledger');
  },
  'mended: each button on the map of Italy has a name, also for who cannot see it': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      act('settings');
      act('to-title');
      act('places');
    });
    const heard = await page.locator('#screen-places').ariaSnapshot();
    const without = heard.split('\n').filter((line) => /^\s*- button(?! ")/.test(line));
    ok(heard.includes('- button "'), heard.slice(0, 200));
    equal(without.join(), '');
  },
  'mended: on a finer screen the town becomes sharp at once, and stays as large': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      step();
    });
    const look = () =>
      page.evaluate(() => [game.view.app.renderer.resolution, game.view.world.scale.x] as const);
    const [coarse, size] = await look();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1100,
      height: 720,
      deviceScaleFactor: 2,
      mobile: false,
    });
    // A page hears of its new screen with its next picture.
    await cdp.send('Page.captureScreenshot');
    await page.waitForTimeout(100);
    equal(await page.evaluate(() => devicePixelRatio), 2);
    const [fine, now] = await look();
    equal(fine, 2, `the drawing had ${coarse} pixels for one of the page`);
    equal(now, size);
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
