// The two questions of the family that has done well: land beside a street, and a share in a covered walk.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; refresh(): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;

const picture = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
/** In a small window the sign is folded, and its title says what is asked. */
const unfold = async (page: Page, title: string) => {
  await page.waitForFunction(
    (words) => document.querySelector('#guide')?.textContent?.includes(words),
    title,
  );
  const fold = page.locator('#guide [data-do=fold-guide]');
  if ((await fold.getAttribute('aria-expanded')) === 'false') {
    ok(
      (await fold.innerText()).includes(title),
      `the folded sign says what is asked, not ${await fold.innerText()}`,
    );
    await fold.click();
  }
};
/** Each button of the question lies inside the window. */
const inSight = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#guide button')].every((button) => {
      const { top, bottom, left, right, height } = button.getBoundingClientRect();
      return !height || (top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth);
    }),
  );

export const patronChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'patron: the family asks for land, the player chooses it, and a year later he pays his part of a walk':
    async () => {
      const page = await newTown();
      const home = await page.evaluate(() => {
        const { town } = freeTown();
        const homes = [4, 6, 8, 10, 12, 16, 20].map((x) => town.place('plot', x, 25)!).filter(Boolean);
        for (const one of homes) {
          Object.assign(one, { live: true, site: 0, floors: 2 });
          one.got.food = 1;
        }
        Object.assign(homes[0], { family: 0, q: 3 });
        const book = town.state.freePlay!;
        book.rank = book.rankSeen = 3;
        book.queue = [];
        book.patron = { family: 0, home: homes[0].id };
        town.rebuild();
        step();
        game.refresh();
        return homes[0].id;
      });
      await unfold(page, 'A house for the');
      await page.waitForSelector('[data-do=keep-land]');
      ok(await inSight(page), 'the land question is in sight');
      await picture(page, 'patron-land');
      await page.click('[data-do=take][data-tool=patron]');
      equal(await page.evaluate(() => game.tool), 'patron');
      const house = await page.evaluate(() => {
        const { town } = game;
        for (let y = 1; y < town.map.size - 5; y++)
          for (let x = 1; x < town.map.size - 5; x++) {
            const b = town.place('patron' as Kind, x, y);
            if (b) return b.id;
          }
      });
      ok(house, 'the family finds land');
      const kind = await page.evaluate((id) => {
        const { town } = game;
        town.bld(id)!.site = 0;
        const book = town.state.freePlay!;
        const patron = book.patron as { suppliedUntil: number; again: number; walk?: number };
        patron.suppliedUntil = town.month() + 12;
        for (const b of town.state.blds)
          if (b.kind === 'shrine' || b.kind === 'fountain') patron.walk ??= b.id;
        for (let x = 26; x > 0 && patron.walk === undefined; x--)
          for (const y of [25, 23, 22]) {
            const shrine: Bld | false | null = patron.walk === undefined && town.place('shrine', x, y);
            if (shrine) {
              shrine.site = 0;
              patron.walk = shrine.id;
            }
          }
        book.queue = [];
        town.state.money = 5000;
        town.rebuild();
        step();
        game.refresh();
        return town.bld(patron.walk)?.kind;
      }, house);
      ok(kind, 'there is a place for a walk');
      await unfold(page, 'A covered walk at the');
      await page.waitForSelector('[data-do=pay-walk]');
      ok(await inSight(page), 'the walk question is in sight');
      await page.click('[data-do=show-building]');
      await picture(page, 'patron-walk');
      if (await page.locator('[data-do=walk-homes]').isEnabled()) {
        await page.click('[data-do=walk-homes]');
        await picture(page, 'patron-homes');
        const before = await page.evaluate(() => game.town.state.money);
        await page.click('[data-do=pay-walk]');
        ok((await page.evaluate(() => game.town.state.money)) < before, 'the town pays its part');
        await page.evaluate(() => step());
        await picture(page, 'patron-built');
      } else ok(await page.locator('[data-do=pay-walk]').isDisabled(), 'nobody pays for nothing');
      equal(await page.locator('[data-do=pay-walk]').isVisible(), false);
      deepEqual(await page.evaluate((id) => game.town.bld(id)?.live, home), true);
    },
});
