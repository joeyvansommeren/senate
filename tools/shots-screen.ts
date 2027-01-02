// bun run build && bun tools/shots-screen.ts [directory]
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { openBrowser } from './browser';
import { firstSaga, hunger, scenes } from './screenScenes';
import { beginScreen, freeScreen, grownSave, ready, sizes } from './screenTown';
import { visits } from './screenVisits';

declare const game: { town: Town; view: View; refresh(): void };
const folder = resolve(process.argv[2] ?? '/private/tmp/senate-screen-shots');
await mkdir(folder, { recursive: true });
const save = process.argv[3] ? await Bun.file(process.argv[3]).text() : grownSave();
const browser = await openBrowser();
try {
  const errors: string[] = [];
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
    const shot = async (name: string) => {
      await ready(page);
      await page.screenshot({ path: resolve(folder, `${width}x${height}-${name}.png`) });
    };
    await beginScreen(page);
    await shot('story');
    await freeScreen(page);
    await shot('new-town');
    await freeScreen(page, save);
    if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
    const tab = (name: string) => page.locator(`#tab-${name}`).click();
    const names = await page
      .locator('#tabs [data-group]')
      .evaluateAll((tabs) => tabs.map((t) => t.getAttribute('data-group')!));
    if (names.length !== 12) throw Error(`Missing subjects: ${names}`);
    for (const name of names) {
      await tab(name);
      await shot(name);
    }
    const key = (name: string) => page.keyboard.press(name);
    await page.click('[data-do=italy]');
    await page.waitForSelector('#screen-italy .land');
    await shot('italy');
    const who = await page.evaluate(() => game.town.state.freePlay?.order?.partner);
    await page
      .locator(`#screen-italy .landscape [data-partner${who ? `=${who}` : ''}]`)
      .first()
      .click();
    await shot('italy-partner');
    await key('Escape');
    for (const name of ['today', 'water', 'safety', 'gods', 'works', 'trade', 'money', 'food', 'homes']) {
      await tab(name);
      await page.click('#subject-foot .report-link');
      await shot(`page-${name}`);
      await key('Escape');
    }
    await tab('trade');
    await page.click('[data-list=goods]');
    await shot('trade-goods');
    for (const [name, n] of [
      ['work', '8'],
      ['food', '9'],
      ['gods', '0'],
    ]) {
      await tab(name);
      await key(n);
      await shot(`view-${name}`);
      await key(n);
    }
    await page.evaluate(() => {
      game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === 'plot' && b.live)!.id };
      game.refresh();
    });
    await shot('home');
    await key('Escape');
    await tab('water');
    await page.locator('[data-lens=drinking]').click();
    await shot('drinking-water');
    await page.keyboard.press('7');
    await page.locator('#subject-list [data-tool=fountain]').click();
    await page.mouse.move(Math.floor((width - 350) * 0.56), Math.floor(height * 0.53));
    await shot('held-fountain');
    await page.keyboard.press('p');
    await shot('folded');
    await key('p');
    await key('Escape');
    await tab('today');
    await visits(page, shot);
    await scenes(page, shot);
    await page
      .locator('#tab-safety')
      .screenshot({ path: resolve(folder, `${width}x${height}-tab-mark.png`) });
    await hunger(page, 2);
    await tab('today');
    await shot('hunger');
    await firstSaga(page);
    await shot('saga');
    await page.close();
  }
  if (errors.length) throw Error(errors.join('\n'));
  console.log(folder);
} finally {
  await browser.close();
}
