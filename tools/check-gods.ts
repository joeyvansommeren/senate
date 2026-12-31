// The temples of the eight gods on the page: the drawer, the find box, the panel and an offering, with the keyboard alone and in the
// smallest window.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';

// The page helpers are installed by check-page.
declare const game: { town: Town; tool: string; refresh(): void };
declare function freeTown(): { town: Town };
declare function step(ms?: number): void;

/** A Municipium with two kilns and grain, pork and fish enough for a gift. */
const prepare = (page: Page) =>
  page.evaluate(() => {
    const { town } = freeTown();
    const book = town.state.freePlay!;
    book.rank = book.rankSeen = 4;
    for (const x of [18, 20, 22, 24, 26])
      Object.assign(town.place('plot', x, 25)!, { live: true, floors: 3, hungry: -3 });
    for (const [kind, x] of [
      ['kiln', 5],
      ['granary', 8],
    ] as [Kind, number][])
      Object.assign(town.place(kind, x, 25)!, { site: 0, staffed: true, stock: { fish: 60 } });
    town.rebuild();
    step();
    game.refresh();
  });
const focused = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.key ?? '');

export const godChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'gods: the page of the temples, by keyboard, in the smallest window': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 900, height: 640 });
    await prepare(page);
    await page.focus('#tools [data-group=town]');
    await page.keyboard.press('Enter');
    equal(await page.locator('#drawer [data-tool=vulcan]').count(), 0, 'the gods have a page of their own');
    await page.focus('#drawer [data-do=gods-page]');
    await page.keyboard.press('Enter');
    equal(await focused(page), 'back');
    equal(await page.locator('#drawer [data-do=god]').count(), 9);
    const inside = await page.evaluate(() => {
      const { top, bottom } = document.getElementById('drawer')!.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight;
    });
    ok(inside, 'the whole page is in the window, or scrolls inside it');
    // Who cannot come says why, and a click does nothing.
    const quay = page.locator('#drawer [data-tool=portunus]');
    equal(await quay.getAttribute('aria-disabled'), 'true');
    ok((await quay.innerText()).includes('quay'));
    await quay.focus();
    await page.keyboard.press('Enter');
    equal(await page.evaluate(() => game.tool), 'hand');
    await page.focus('#drawer [data-do=gods-back]');
    await page.keyboard.press('Enter');
    equal(await focused(page), 'temples');
    await page.focus('#drawer [data-do=gods-page]');
    await page.keyboard.press('Enter');
    await page.focus('#drawer [data-tool=vulcan]');
    await page.keyboard.press('Enter');
    equal(await page.evaluate(() => game.tool), 'vulcan');
  },
  'gods: the find box knows them all, and one who stands gets a visit': async () => {
    const page = await newTown();
    await prepare(page);
    const id = await page.evaluate(() => {
      const b = game.town.place('vulcan' as Kind, 14, 25)!;
      b.site = 0;
      b.work!.done = 4;
      b.god = { whole: true, opened: game.town.month() };
      game.town.state.tick = 24 * 840 + 300;
      game.town.rebuild();
      step();
      return b.id;
    });
    await page.keyboard.press('t');
    await page.keyboard.type('gods');
    equal(await page.locator('#drawer [data-do=god]').count(), 9);
    await page.fill('#drawer input', 'vulcan');
    await page.keyboard.press('Enter');
    equal(await page.evaluate(() => game.tool), 'hand');
    ok((await page.locator('#info').innerText()).includes('Vulcan'));
    const coins = await page.evaluate(() => game.town.state.money);
    await page.click('#info [data-do=give-offering]');
    const after = await page.evaluate((temple) => {
      const { money, freePlay } = game.town.state;
      return { money, god: freePlay!.gods?.favour?.god, isThere: !!game.town.bld(temple) };
    }, id);
    deepEqual(after, { money: coins - 60, god: 'vulcan', isThere: true });
    equal(await page.locator('#info [data-do=give-offering]').count(), 0);
  },
});
