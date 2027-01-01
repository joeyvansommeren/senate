import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { FREE_MAPS } from '../src/data/maps';
import { SAGAS } from '../src/data/sagas';
import { SCENARIOS } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { freeSave, furtherSave } from '../src/ui/saveNames';
import { firstStreets } from '../test/players/free';
import { varied } from '../test/players/starts';

export const ITALY_SIZES = [
  [1440, 900],
  [1280, 720],
  [900, 640],
] as const;

/** Four first winters at each place. The three recent towns get pictures. All four must be in the list. */
export function townsInItaly() {
  const saves: Record<string, string> = {};
  for (const map of FREE_MAPS) {
    for (let i = 0; i < 4; i++) {
      const t = varied(new Town(map, 'freePlay'), i);
      firstStreets(t);
      const row = Math.floor(map.gate / map.size);
      const way = Math.sign(map.start[1] - map.gate);
      for (let x = 4; x < 20; x += 2) t.place('plot', (map.gate % map.size) + x * way, row + 1);
      t.state.freePlay!.names = { town: `Mmmmmmmmmm Mmmmmm${'abcd'[i]}` };
      t.state.tick = 10 * MONTH;
      const name = i ? furtherSave(map.key, String(i)) : freeSave(map.key);
      saves[`senate-save-${name}`] = saveTown(t, { town: name, revision: 1, waiting: [] });
    }
  }
  return saves;
}

export async function fullItaly(page: Page) {
  await page.evaluate((saves) => {
    for (const [key, text] of Object.entries(saves)) localStorage.setItem(key, text);
  }, townsInItaly());
  await page.click('#screen-title [data-do=places]');
  const land = page.locator('#screen-places');
  await land.locator('.town img').nth(11).waitFor({ timeout: 30000 });
  equal(await land.locator('.letter').count(), SCENARIOS.length + SAGAS.length);
  for (const { key } of FREE_MAPS) {
    const site = land.locator(`.site[data-key="${key}"]`);
    equal(await site.locator('.town').count(), 3);
    equal(await site.locator('.board small').textContent(), '4 towns');
    await site.locator('.board').click();
    equal(await land.locator('.towns li').count(), 4);
    await page.keyboard.press('Escape');
  }
  // Drawing the town in April must not change its age on the board or in the list.
  for (const name of await land.locator('.town .label').allTextContents())
    ok(name.includes('First year'), name);
  for (const [width, height] of ITALY_SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(450);
    const check = async () => {
      const bad = await land.evaluate((map) => {
        const things = [...map.querySelectorAll('.board, .on-land, .label, :scope > section')]
          .filter((one) => one.getClientRects().length)
          .map((one) => ({
            name: one.getAttribute('data-key') ?? one.className,
            ...one.getBoundingClientRect().toJSON(),
          }));
        return things.flatMap((a, i) => [
          ...(a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight ? [a.name] : []),
          ...things
            .slice(i + 1)
            .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
            .map((b) => [a.name, b.name]),
        ]);
      });
      deepEqual(bad, [], `${width} × ${height}`);
    };
    for (const item of await land.locator('.on-land').all()) {
      await item.hover();
      equal(await land.locator('.label:visible').count(), 1);
      await check();
    }
    await land.locator('.board[data-place=faesulae]').click();
    await page.waitForTimeout(260);
    await check();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(260);
  }
}
