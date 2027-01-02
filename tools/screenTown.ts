// A real, replayable town. The pictures and the checks load it through the same save reader as a player.
import type { Page } from 'playwright-core';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { Steward, TRADES } from '../test/players/steward';
import { GAME_PAGE } from './browser';

declare const game: {
  open(key: string, fresh: boolean): void;
  town: Town;
  view: View;
  setSpeed(n: number): void;
  refresh(): void;
  isArtComing(): boolean;
};

export const sizes = [
  [1440, 900],
  [1180, 820],
  [1024, 768],
  [900, 640],
] as const;
export function grownSave() {
  const player = new Steward(VALLEY, TRADES.mixed, { people: 1020, pause: 140 });
  const { t } = player;
  for (let tick = 0; tick < MONTH * 12 * 20; tick++) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news = [];
    if (
      t.state.tick % 100 === 0 &&
      countPeople(t) >= 1000 &&
      (t.state.freePlay?.order?.state === 'asked' || t.month() > 180)
    )
      break;
  }
  const people = countPeople(t);
  if (people < 900 || people > 1200) throw Error(`The town has ${people} people`);
  console.log(`Review town, ${people} people in month ${t.month()}`);
  return saveTown(t);
}

export async function beginScreen(page: Page) {
  page.setDefaultTimeout(15000);
  await page.goto(GAME_PAGE);
  await page.waitForFunction('Boolean(window.game)');
  await page.locator('[data-do=new-game]').click();
  while (await page.locator('#screen-cards[open]').count())
    await page.locator('#screen-cards [data-do=next-card]').click();
  await page.evaluate(() => game.setSpeed(0));
  await ready(page);
}
export async function freeScreen(page: Page, save?: string) {
  await page.evaluate(
    ({ key, save }) => {
      if (save) localStorage.setItem(`senate-save-free-${key}`, save);
      game.open(key, !save);
      game.setSpeed(0);
      game.refresh();
    },
    { key: VALLEY.key, save },
  );
  await ready(page);
  if (save) {
    await page.evaluate(() => {
      const homes = game.town.state.blds.filter((b) => b.kind === 'plot' && b.live);
      if (!homes.length) throw Error('The review town did not open');
      const mean = (key: 'x' | 'y') => homes.reduce((sum, b) => sum + b[key], 0) / homes.length;
      const view = game.view;
      view.centre(game.town, mean('x'), mean('y'));
      view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
    });
  }
}
export async function ready(page: Page) {
  await page.waitForFunction(() => !game.isArtComing());
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The first pass can ask for temple sheets while the game is paused.
    game.refresh();
    await Promise.all(
      [...document.querySelectorAll<HTMLImageElement>('#subject-list img')].map((img) => img.decode()),
    );
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}
