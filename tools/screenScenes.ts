import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import { newWarBook } from '../src/sim/war/book';
import type { View } from '../src/view/view';
import { GAME_PAGE } from './browser';
import { ready } from './screenTown';

declare const game: { town: Town; view: View; refresh(): void; setSpeed(n: number): void };
export async function firstSaga(page: Page) {
  await page.goto(GAME_PAGE);
  await page.waitForFunction('!!window.game');
  await page.click('[data-do=places]');
  await page
    .locator('[data-do=letter][data-scenario=saga-the-rivers]')
    .evaluate((b: HTMLElement) => b.click());
  await page.click('[data-do=begin-scenario][data-scenario=saga-the-rivers]');
  while (await page.locator('#screen-cards[open]').count())
    await page.click('#screen-cards [data-do=next-card]');
  await page.evaluate(() => game.setSpeed(0));
  await ready(page);
}
// Stress the same occupied streets with different needs, without writing any town file.
export async function scenes(page: Page, shot: (name: string) => Promise<void>) {
  await page.click('#tab-money');
  const balance = await page.evaluate(() => {
    const { state } = game.town;
    const before = state.money;
    state.money = -427;
    game.refresh();
    return before;
  });
  await shot('debt');
  await page.evaluate((balance) => {
    const { town, view } = game;
    town.state.money = balance;
    const home = town.state.blds.find((b) => b.kind === 'plot' && b.live)!;
    town.rules.fire = true;
    home.heat = 100;
    town.state.freePlay!.fire = { id: home.id, month: town.month() - 6 };
    town.rebuild();
    view.centre(town, home.x, home.y);
    view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
    game.refresh();
  }, balance);
  await page.click('#tab-safety');
  await shot('fire');
  await page.evaluate(
    (war) => {
      const { town } = game;
      const free = town.state.freePlay!;
      const roof = town.bld(free.fire?.id);
      if (roof) roof.heat = 0;
      delete free.fire;
      town.rebuild();
      free.war = war;
      free.war.coming = {
        who: 'road',
        seed: 77,
        men: 16,
        told: 0,
        due: town.month(),
        aim: town.state.blds.find((b) => b.kind === 'granary')!.id,
      };
      game.refresh();
    },
    newWarBook('raids', 0),
  );
  await shot('raid');
}

// A seller has just passed one hungry home. The other has to wait for the next round.
export async function hunger(page: Page, count: number) {
  await page.evaluate((n) => {
    const homes = game.town.state.blds.filter((b) => b.kind === 'plot' && b.live);
    for (const [i, home] of homes.entries()) {
      home.hungry = i < 2 ? 1 : 0;
      home.got.food = i < n ? 0 : 1;
    }
    game.refresh();
  }, count);
}
