// Two streets want one shaded square: the question, both places on the map, refusal, payment and the letter a year later.
import { equal, ok } from 'node:assert/strict';
import type { BrowserContext, Page } from 'playwright-core';
import { familyName } from '../src/data/families';
import { saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { streetAt } from '../src/sim/twoStreets';
import { streetTown } from '../test/two-streets-town';

// The page helpers are installed by check-page.
declare const game: { town: Town; setSpeed(speed: number): void; refresh(): void };
declare const turnPage: (page: string) => void;
declare function step(ms?: number): void;

interface Visitor {
  newVisitor(options?: { viewport: { width: number; height: number } }): Promise<BrowserContext>;
  open(visitor: BrowserContext): Promise<Page>;
  reload(page: Page): Promise<void>;
  goOn(page: Page): Promise<void>;
}
const SIZES = [
  { width: 1440, height: 900 },
  { width: 900, height: 640 },
];
const CARD = '#screen-council';

async function picture(page: Page, name: string) {
  const { SHOTS } = process.env;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/streets-${page.viewportSize()!.width}-${name}.png` });
}
/** The map glides to the place, and the page asks for each picture here. */
const arrive = (page: Page) =>
  page.evaluate(() => {
    for (let i = 0; i < 40; i++) step(50);
  });
/** The notice on the map says this. Others can stand before it, and he puts them away. */
async function hearNotice(page: Page, words: string) {
  const fold = page.locator('#guide .guide-fold[aria-expanded=false]');
  if (await fold.isVisible()) await fold.click();
  for (let i = 0; i < 6; i++) {
    if ((await page.locator('#notice').innerText()).includes(words)) return;
    await page.click('#notice [data-do=close-notice]');
    await page.evaluate(() => step());
  }
  ok(false, `the notice "${words}" is heard`);
}
async function openQuestion(page: Page) {
  await page.evaluate(() => turnPage('goals'));
  await page.locator('#ledger [data-do=council]').first().click();
}
/** The whole question stands in the window, without a scrollbar. */
const fits = (page: Page) =>
  page.locator(CARD).evaluate((root) => {
    const { left, right, bottom, top } = root.getBoundingClientRect();
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = root;
    const isInside = left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight + 1;
    if (isInside && scrollWidth <= clientWidth + 1 && scrollHeight <= clientHeight + 1) return '';
    return JSON.stringify({ left, right, top, bottom, scrollWidth, clientWidth, scrollHeight, clientHeight });
  });

export const twoStreetChecks = ({ newVisitor, open, reload, goOn }: Visitor) => {
  const townAsks = async (viewport: (typeof SIZES)[number]) => {
    const page = await open(await newVisitor({ viewport }));
    const town = streetTown();
    await page.evaluate(
      (text) => localStorage.setItem('senate-save-free-arretium-open', text),
      saveTown(town),
    );
    await reload(page);
    await goOn(page);
    const { asks } = town.state.freePlay!.council!;
    return { page, asks, streets: asks.map((ask) => streetAt(town, ask.place)!) };
  };
  return {
    'council two streets 1: the numbers stand side by side, both places can be seen, and no is an answer':
      async () => {
        for (const viewport of SIZES) {
          const { page, streets } = await townAsks(viewport);
          await openQuestion(page);
          const card = page.locator(CARD);
          equal(await card.locator('section').count(), 2);
          await picture(page, 'question');
          equal(await fits(page), '', 'both choices and the refusal fit without scrolling');
          for (const [i, street] of streets.entries()) {
            const section = card.locator('section').nth(i);
            const text = await section.innerText();
            ok(text.includes(`Give it to the ${familyName(street.family!)}`), text);
            equal(await section.locator('[data-of=people] b').innerText(), String(street.people));
            equal(await section.locator('[data-of=doors] b').innerText(), String(street.doors.length));
          }
          for (const i of [0, 1]) {
            await card.locator('[data-do=show-council]').nth(i).click();
            await arrive(page);
            equal(await page.locator(CARD).isVisible(), false);
            equal(await page.evaluate(() => game.town.state.freePlay!.council!.state), 'asked');
            await picture(page, `show-${i + 1}`);
            await openQuestion(page);
          }
          const coins = await page.evaluate(() => game.town.state.money);
          await card.locator('[data-do=refuse-council]').click();
          const after = await page.evaluate(() => {
            const { money, freePlay } = game.town.state;
            return { money, state: freePlay!.council!.state, waiting: !!freePlay!.twoStreets!.waiting };
          });
          equal(after.state, 'refused');
          equal(after.money, coins);
          equal(after.waiting, false);
          await picture(page, 'refused');
          await page.close();
        }
      },
    'council two streets 2: he pays for one, and after a reload the other street writes in a year':
      async () => {
        for (const viewport of SIZES) {
          const { page, asks, streets } = await townAsks(viewport);
          await openQuestion(page);
          const coins = await page.evaluate(() => game.town.state.money);
          await page.locator(`${CARD} [data-do=do-council]`).last().click();
          await arrive(page);
          await picture(page, 'paid');
          equal(await page.evaluate(() => game.town.state.money), coins - 80);
          equal(
            await page.evaluate(() => game.town.state.freePlay!.twoStreets!.waiting?.place),
            asks[0].place,
          );
          await page.evaluate(() => dispatchEvent(new Event('pagehide')));
          await reload(page);
          await goOn(page);
          const letter = await page.evaluate(() => {
            const { town } = game;
            const { month } = town.state.freePlay!.twoStreets!.waiting!;
            // Nothing else has to happen in this year, so it goes by at once. The last steps go by the clock of the page.
            Object.assign(town.state.freePlay!, { queue: [] });
            town.state.tick = (month + 12) * 840 - 2;
            town.state.money = 2000;
            game.setSpeed(4);
            for (let i = 0; i < 40 && town.state.freePlay!.twoStreets!.waiting; i++) step(200);
            game.setSpeed(0);
            step(200);
            const { queue, wall } = town.state.freePlay!;
            return [...queue, ...wall].find(({ key }) => key === 'street-return')?.text;
          });
          ok(letter?.includes(familyName(streets[0].family!)), letter);
          await hearNotice(page, 'The square went to the others');
          equal(await page.locator('#notice h2').count(), 0);
          equal(await page.locator('#notice .warn').count(), 0);
          await picture(page, 'letter');
          await page.close();
        }
      },
  };
};
