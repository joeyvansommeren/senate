// The temples of the eight gods on the page: the panelList, the find box, the panel and an offering, with the keyboard alone and in the
// smallest window.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; refresh(): void };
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
    if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
    await page.focus('#tools [data-group=gods]');
    await page.keyboard.press('Enter');
    equal(await focused(page), 'gods');
    equal(await page.locator('#subject-list [data-do=god]').count(), 8);
    equal(await page.locator('#subject-list [data-tool=temple]').count(), 0);
    const inside = await page.evaluate(() => {
      const { top, bottom } = document.getElementById('subject-list')!.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight;
    });
    ok(inside, 'the whole page is in the window, or scrolls inside it');
    // Each says what he gives, also one who cannot come yet, and so does the way to Ceres.
    const gifts = await page.locator('#subject-list [data-do=god] span').allInnerTexts();
    deepEqual(
      gifts.filter((text) => text.split('\n').length < 2),
      [],
    );
    ok(gifts.some((text) => text.includes('Partners pay 10% more')));
    ok((await page.locator('#subject-list [data-do=group]').innerText()).includes('10% more'));
    // Who cannot come says why, and a click does nothing.
    const quay = page.locator('#subject-list [data-tool=portunus]');
    equal(await quay.getAttribute('aria-disabled'), 'true');
    ok((await quay.innerText()).includes('quay'));
    await quay.focus();
    await page.keyboard.press('Enter');
    equal(await page.evaluate(() => game.tool), 'hand');
    await page.focus('#tab-gods');
    await page.keyboard.press('ArrowDown');
    equal(await focused(page), await page.locator('#tab-gods + button').getAttribute('data-key'));
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.focus('#subject-list [data-tool=vulcan]');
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
    equal(await page.locator('#subject-list [data-do=god]').count(), 9);
    await page.fill('#subject-list input', 'vulcan');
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
  'gods: the page and the panel say what each one gives, and the sign of the pictures covers no word':
    async () => {
      const page = await newTown();
      await prepare(page);
      const id = await page.evaluate(() => {
        const b = game.town.place('vulcan' as Kind, 14, 25)!;
        b.site = 0;
        b.work!.done = 1;
        game.town.rebuild();
        step();
        game.view.chosen = { bld: b.id };
        game.refresh();
        return b.id;
      });
      const panel = await page.locator('#info .power').innerText();
      ok(/% more pots/.test(panel) && panel.includes('From the roof on'), panel);
      await page.evaluate((temple) => {
        game.town.bld(temple)!.work!.done = 3;
        game.town.bld(temple)!.god!.whole = false;
        game.refresh();
      }, id);
      for (const [width, height] of [
        [1440, 900],
        [1180, 820],
        [900, 640],
      ]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => {
          game.view.chosen = {};
          game.refresh();
        });
        await page.keyboard.press('g');
        await page.keyboard.press('c');
        const rows = await page.locator('#ledger .temples tr').allInnerTexts();
        equal(rows.length, 9);
        ok(rows[0].includes('Vulcan') && rows[0].includes('8% more pots') && rows[0].includes('Half power'));
        // The sign with its longest words and its buttons, over the longest page.
        const covers = await page.evaluate(() => {
          const sign = document.getElementById('late')!;
          sign.hidden = false;
          sign.innerHTML =
            '<p>Some pictures did not arrive, so the town waits. Check your connection and try again.</p><div class="buttons"><button>Try again</button><button>Save</button></div>';
          document.body.style.setProperty('--sign', `${sign.offsetHeight + 24}px`);
          const [a, b] = [sign, document.getElementById('ledger')!].map((box) => box.getBoundingClientRect());
          const isOver = a.top < b.bottom && a.left < b.right && b.top < a.bottom && b.left < a.right;
          sign.hidden = true;
          return isOver;
        });
        equal(covers, false, `the sign at ${width}`);
        await page.keyboard.press('Escape');
      }
    },
});
