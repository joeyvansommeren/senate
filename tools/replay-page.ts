// Use a new, offline browser context. Never import a report into the player's game.
import type { Page } from 'playwright-core';
import { REPORT_KEY, type Report } from '../src/blackbox/report';
import { saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { placeOf } from '../src/ui/saveNames';
import type { View } from '../src/view/view';
import { GAME_PAGE, openBrowser } from './browser';

declare const game: {
  town: Town;
  view: View;
  frame(now: number): void;
  setSpeed(speed: number): void;
  refresh(): void;
};

export async function loadReplay(page: Page, town: Town) {
  await page.addInitScript(
    ({ name, save }) => {
      localStorage.setItem(`senate-save-${name}`, save);
      localStorage.setItem('senate-last-save', name);
    },
    { name: placeOf(town), save: saveTown(town) },
  );
  await page.goto(GAME_PAGE);
  await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 15000 });
  const tick = await page.evaluate(() => {
    game.view.app.stop();
    const button = document.querySelector<HTMLButtonElement>('[data-do=continue]');
    if (!button || button.disabled) throw Error('The saved town did not pass the opening checks');
    button.click();
    game.setSpeed(0);
    return game.town.state.tick;
  });
  if (tick !== town.state.tick) throw Error('The page opened a different tick');
}

export async function retryInPage(page: Page, { fault, tick }: Report) {
  if (!fault) throw Error('This report has no fault');
  await page.evaluate((task) => {
    if (task === 'refresh') game.refresh();
    else if (task === 'save' || task === 'storage') window.dispatchEvent(new Event('pagehide'));
    else {
      game.frame(performance.now() + 300);
      if (!document.getElementById('screen-recovery')) game.view.app.render();
    }
  }, fault.task);
  // A worker can finish after the frame. Wait for the report, not a particular dialog.
  const result = await page
    .waitForFunction(
      ({ key, tick, task, error }) => {
        const report: Report | null = JSON.parse(localStorage.getItem(key) ?? 'null');
        return report?.events.find(
          (event) => event.tick === tick && event.task === task && event.error === error,
        );
      },
      { key: REPORT_KEY, tick, task: fault.task, error: fault.error },
      { timeout: 4000 },
    )
    .catch((error) => {
      if (error.name !== 'TimeoutError') throw error;
    });
  return result?.jsonValue();
}

export async function replayPage(town: Town, report: Report) {
  const browser = await openBrowser();
  try {
    const [width, height] = report.window;
    const valid = (n: number) => Number.isInteger(n) && n > 0 && n <= 8192;
    const page = await browser.newPage({
      offline: true,
      viewport: valid(width) && valid(height) ? { width, height } : undefined,
    });
    await loadReplay(page, town);
    return await retryInPage(page, report);
  } finally {
    await browser.close();
  }
}
