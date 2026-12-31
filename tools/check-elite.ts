// A rich house in the real page: the plot from the list of tools, the one reason that holds it back with its button, and the gift.
import { equal, match, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: {
  town: Town;
  view: View;
  tool: string;
  setTool(tool: string): void;
  refresh(): void;
};
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;

const picture = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
const panel = (page: Page) => page.locator('#info').innerText();
/** Changes the house, and gives the page one step to say it. */
const change = (page: Page, id: number, what: Partial<Bld['house'] & object>) =>
  page.evaluate(
    ([bld, more]) => {
      const { town, view } = game;
      Object.assign(town.bld(bld)!, { site: 0, change: 0 });
      Object.assign(town.bld(bld)!.house!, more);
      town.rebuild();
      view.chosen = { bld };
      step();
      game.refresh();
    },
    [id, what] as const,
  );

export const eliteChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'rich houses: the plot says what it waits for, the panel offers the tool, and a gift comes with three answers':
    async () => {
      const page = await newTown();
      const id = await page.evaluate(() => {
        const { town } = freeTown();
        const book = town.state.freePlay!;
        for (const x of [12, 14, 16, 18, 20]) {
          const home = town.place('plot', x, 22);
          if (home) Object.assign(home, { live: true, floors: 3, q: 2 });
        }
        book.rank = book.rankSeen = 2;
        book.queue = [];
        town.rebuild();
        game.setTool('elite');
        if (game.tool !== 'elite') throw new Error('The tool is not in the list');
        const house = town.place('elite' as Kind, 12, 25);
        game.setTool('hand');
        return house!.id;
      });
      await change(page, id, {});
      match(await panel(page), /Domus plot/);
      match(await panel(page), /No open well or fountain within 16 steps/);
      await picture(page, 'elite-plot');
      await page.click('#info [data-do=take]');
      equal(
        await page.evaluate(() => ['well', 'fountain'].includes(game.tool)),
        true,
        'the button gives the tool',
      );
      await page.evaluate((bld) => {
        const { town } = game;
        const house = town.bld(bld)!;
        const month = town.month();
        house.family = 12;
        Object.assign(house.house!, { level: 3, left: { pottery: 3, cloth: 3, wine: 3 } });
        house.house!.ate = { grain: month, fish: month, pork: month };
        town.state.freePlay!.elite = { walks: [], ask: { house: bld, month } };
        town.state.freePlay!.queue = [];
        game.setTool('hand');
      }, id);
      await change(page, id, { bad: 1 });
      const text = await panel(page);
      match(text, /House of the Umbricii/);
      match(text, /Great domus\. 30 people, no hands\./);
      match(text, /months until they give up rooms/);
      match(text, /are not free\. The family owns them\./);
      await picture(page, 'elite-house');
      const fold = page.locator('#guide [data-do=fold-guide]');
      if ((await fold.getAttribute('aria-expanded')) === 'false' && (await fold.isVisible()))
        await fold.click();
      await page.waitForSelector('#guide [data-gift=coins]');
      ok(
        await page.evaluate(() =>
          [...document.querySelectorAll('#guide [data-gift]')].every((button) => {
            const { top, bottom, left, right } = button.getBoundingClientRect();
            return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
          }),
        ),
        'each answer is in sight',
      );
      await picture(page, 'elite-gift');
      const before = await page.evaluate(() => game.town.state.money);
      await page.click('#guide [data-gift=coins]');
      equal(await page.evaluate(() => game.town.state.money), before + 120);
      await page.evaluate(() => {
        step();
        game.refresh();
      });
      equal(await page.locator('#guide [data-gift=coins]').isVisible(), false);
      await change(page, id, { level: 1, shut: 0 });
      match(await panel(page), /The keeper has the key/);
      await picture(page, 'elite-shut');
    },
});
