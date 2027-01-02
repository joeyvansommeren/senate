// The subjects at the edge of the screen in the page itself: what stays when a town opens again, what Escape leaves alone, where the
// keyboard goes, and that a long evening costs no memory.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

declare const game: {
  town: Town;
  view: View;
  setTool(tool: string): void;
  refresh(): void;
  open(map: string, fresh: boolean): void;
};
declare function freeTown(): typeof game;
declare function step(ms?: number): void;

const tabs = (page: Page) =>
  page.locator('#tabs [role=tab]').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.group));
const focused = (page: Page) =>
  page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);

export const subjectChecks = (
  newTown: () => Promise<Page>,
  again: (page: Page) => Promise<void>,
): Record<string, () => Promise<void>> => ({
  'subject 1: all subjects stay for the town in which he asked, also after a reload, and the save knows nothing of it':
    async () => {
      const page = await newTown();
      await page.evaluate(() => {
        freeTown();
        game.refresh();
      });
      deepEqual(await tabs(page), ['today', 'homes', 'water']);
      await page.click('[data-do=all-subjects]');
      const all = await tabs(page);
      ok(all.length >= 9, all.join());
      equal(await focused(page), 'tab-today');
      await again(page);
      deepEqual(await tabs(page), all);
      ok(
        await page.evaluate(() =>
          Object.entries({ ...localStorage })
            .filter(([key]) => /save/.test(key))
            .every(([, text]) => !text.includes('allSubjects')),
        ),
      );
      // Another town begins with its own first three.
      await page.evaluate(() => {
        game.open('comum', true);
        game.refresh();
      });
      deepEqual(await tabs(page), ['today', 'homes', 'water']);
    },
  'subject 2: a fire is the first trouble of Today, with its family and the way there, and a hot roof is the next one':
    async () => {
      const page = await newTown();
      const home = await page.evaluate(() => {
        const { town } = freeTown();
        const plots = [10, 12, 14].map((x) => town.place('plot', x, 25)!);
        for (const [i, b] of plots.entries())
          Object.assign(b, { site: 0, live: true, floors: 2, q: 1, hungry: 2, family: i });
        town.rebuild();
        Object.assign(town.state.freePlay!, { start: 7 });
        plots[1].heat = 1e6;
        town.state.freePlay!.fire = { month: town.month() - 99, id: plots[0].id };
        town.state.money = -5;
        game.refresh();
        return plots[0].id;
      });
      const rows = page.locator('#subject-list [data-key=today] h3:text-is("Trouble") ~ button.item');
      const [first, second, third] = await rows.allInnerTexts();
      ok(/burns.*Perennii/.test(first.replace(/\s+/g, ' ')), first);
      ok(/hot roof/i.test(second), second);
      ok(/hungry/.test(third), third);
      equal(await page.getAttribute('#tab-safety', 'data-waits').catch(() => 'true'), 'true');
      await rows.first().click();
      equal(await page.evaluate(() => game.view.chosen.bld), home);
    },
  'subject 3: Escape takes one thing at a time, and a folded panel stays folded': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      game.setTool('plot');
      step();
    });
    const isFolded = () => page.locator('#panel').isHidden();
    const subject = () => page.locator('#tabs [aria-selected=true]').getAttribute('data-group');
    equal(await subject(), 'homes');
    await page.keyboard.press('p');
    ok(await isFolded());
    await page.keyboard.press('Escape');
    deepEqual(
      [await page.evaluate(() => (game as unknown as { tool: string }).tool), await subject()],
      ['hand', 'homes'],
    );
    ok(await isFolded());
    await page.keyboard.press('Escape');
    equal(await subject(), 'today');
    ok(await isFolded(), 'the panel opened by itself');
    await page.keyboard.press('p');
    // A search, a plan and a page of the ledger each need one Escape.
    await page.keyboard.press('1');
    await page.keyboard.press('l');
    ok(await page.isVisible('#ledger'));
    await page.keyboard.press('Escape');
    deepEqual(
      [await page.isVisible('#ledger'), await page.evaluate(() => game.view.lens)],
      [false, 'rounds'],
    );
    await page.keyboard.press('Escape');
    equal(await page.evaluate(() => game.view.lens), 'none');
  },
  'subject 4: a hundred changes of the subject and ten towns leave nothing behind': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      game.refresh();
    });
    await page.click('[data-do=all-subjects]');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const count = async () => {
      // What a town began to fetch or to paint ends in this time.
      await page.waitForTimeout(1500);
      await cdp.send('HeapProfiler.collectGarbage');
      await cdp.send('HeapProfiler.collectGarbage');
      const { metrics } = await cdp.send('Performance.getMetrics');
      const of = (name: string) => metrics.find((one) => one.name === name)!.value;
      return { nodes: of('Nodes'), listeners: of('JSEventListeners'), heap: of('JSHeapUsedSize') / 1e6 };
    };
    const walk = (times: number) =>
      page.evaluate((times) => {
        for (let i = 0; i < times; i++) {
          const all = document.querySelectorAll<HTMLElement>('#tabs [role=tab]');
          all[i % all.length].click();
          step(300);
        }
      }, times);
    await walk(24);
    const first = await count();
    await walk(100);
    const later = await count();
    ok(later.nodes < first.nodes + 400, JSON.stringify({ first, later }));
    ok(later.listeners <= first.listeners + 25, JSON.stringify({ first, later }));
    const towns = (times: number) =>
      page.evaluate(async (times) => {
        for (let i = 0; i < times; i++) {
          game.open(['arretium-open', 'comum', 'river-mouth'][i % 3], true);
          for (let k = 0; k < 4; k++) step(300);
          await new Promise((done) => setTimeout(done, 50));
        }
      }, times);
    await towns(9);
    const before = await count();
    await towns(9);
    const after = await count();
    ok(after.nodes < before.nodes + 600, JSON.stringify({ before, after }));
    ok(after.listeners <= before.listeners + 25, JSON.stringify({ before, after }));
    ok(after.heap < before.heap + 25, JSON.stringify({ before, after }));
    console.log(`      ${JSON.stringify({ first, later, before, after })}`);
  },
});
