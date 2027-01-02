import { equal, match, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import { hunger } from './screenScenes';

declare const game: { town: Town; refresh(): void };

export async function checkTruth(page: Page) {
  const tab = (name: string) => page.click(`#tab-${name}`);
  const close = () => page.keyboard.press('Escape');
  const facts = page.locator('#subject .facts');
  for (const n of [2, 1, 0]) {
    await hunger(page, n);
    await tab('today');
    const text = await page.innerText('#subject-list');
    if (n === 2) match(text, /2 homes are hungry/i);
    if (n === 1) match(text, /home is hungry/i);
    if (!n) ok(!/hungry/i.test(text));
    for (const name of ['homes', 'food']) {
      await tab(name);
      equal(await facts.locator('b').first().innerText(), String(n));
    }
    // The mark stands there as well while the number in the top bar is red.
    const isRed = (await page.locator('#bar .stat[data-page=food] .warn').count()) > 0;
    equal(await page.getAttribute('#tab-food', 'data-waits'), String(n > 0 || isRed));
    await page.click('#subject-foot .report-link');
    equal(/hungry/i.test(await page.innerText('#ledger article')), n > 0);
    await close();
  }
  for (const [state, due] of [
    ['asked', 'Answer before 1 June'],
    ['taken', 'Deliver before 1 December'],
  ] as const) {
    const who = await page.evaluate((state) => {
      const order = game.town.state.freePlay!.order!;
      order.state = state;
      game.refresh();
      return order.partner;
    }, state);
    await tab('today');
    ok((await page.innerText('#subject-list')).replace(/\s+/g, ' ').includes(due));
    await tab('trade');
    const loads = await facts.locator('b').first().innerText();
    ok((await page.innerText('#subject-foot')).replace(/\s+/g, ' ').includes(due));
    await page.click('[data-do=italy]');
    ok((await page.innerText('#screen-italy')).includes(`On the way · ${loads}`));
    await page.click(`#screen-italy .landscape [data-partner=${who}]`);
    equal(await page.innerText('#screen-italy .wish p'), due);
    await close();
  }
}
