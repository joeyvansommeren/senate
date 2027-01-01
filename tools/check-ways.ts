// Every way back or on from the last page of an episode: this episode again, back to the saved month, the next episode, a free copy, and
// the whole saga again. Each of them must first ask what a save is, and not only where it lies. So one save is spoilt in each way that
// Codex found (docs/review/46, second look), every button is pressed, and all saves of the browser are compared byte for byte.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { BrowserContext, Page } from 'playwright-core';
import { mapOf } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { beginSaga, goOn, sagaOf } from '../src/sim/saga';
import { saveTown } from '../src/sim/save';
import { bookOf, letterNow } from '../src/sim/scenario';
import { Town } from '../src/sim/town';

declare const act: (name: string) => void;
declare const step: (ms?: number) => void;
declare const topScreen: () => string;
declare const game: { town: Town; setSpeed(speed: number): void };

const MAIN = 'scenario-saga-the-rivers';
const [HOME, JANUARY, START, FREE] = [MAIN, `january-${MAIN}`, `start-${MAIN}`, 'free-river-mouth'];
const key = (name: string) => `senate-save-${name}`;
type Saves = Record<string, string>;

/** A saga that lost its second episode, its first day and a month on the way, and two towns that have nothing to do with it. */
function savesOf(): { now: Saves; first: Saves; last: Saves } {
  const live = (t: Town, months: number) => {
    for (let i = 0; i < months * MONTH; ) {
      const letter = letterNow(t);
      if (letter) t.answerLetter(letter.choices.at(-1)?.id);
      else {
        t.step();
        i++;
      }
    }
  };
  const read = (t: Town) => {
    while (t.state.freePlay!.card >= 0) t.nextCard();
    return t;
  };
  const text = (t: Town, revision: number, town = 'mine') => saveTown(t, { town, revision, waiting: [] });
  const over = (t: Town, state: 'won' | 'lost') =>
    Object.assign(bookOf(t)!, {
      state,
      letter: null,
      result: { months: t.month() - sagaOf(t)!.began, people: 60, coins: 5 },
    });
  const t = beginSaga('the-rivers');
  const first: Saves = { [START]: text(t, 1) };
  read(t);
  live(t, 10);
  first[JANUARY] = text(t, 3);
  live(t, 2);
  over(t, 'won');
  first[HOME] = text(t, 4);
  goOn(t);
  const now: Saves = { [START]: text(t, 5) };
  read(t);
  live(t, 10);
  now[JANUARY] = text(t, 6);
  live(t, 3);
  over(t, 'lost');
  now[HOME] = text(t, 7);
  const free = new Town(mapOf('river-mouth'), 'freePlay');
  free.state.money = 5678;
  read(free);
  now[FREE] = text(free, 1, 'free');
  // The third one is lost with a debt, so only the free copy and the two ways back are left.
  goOn(t, { withScar: true });
  const last: Saves = { [START]: text(t, 8), [FREE]: now[FREE]! };
  read(t);
  live(t, 10);
  last[JANUARY] = text(t, 9);
  live(t, 1);
  over(t, 'lost');
  t.state.money = -1500;
  last[HOME] = text(t, 10);
  return { now, first, last };
}
/** What lies in place of the first day, or of January. */
const spoilt = (
  what: string,
  good: string,
  { first, now }: ReturnType<typeof savesOf>,
  name: string,
): string | undefined => {
  const change = (how: (save: { state: Town['state']; town: string }) => void) => {
    const save = JSON.parse(good);
    how(save);
    return JSON.stringify(save);
  };
  switch (what) {
    case 'damaged':
      return good.slice(0, 5000);
    case 'missing':
      return undefined;
    case 'older':
      return first[name];
    case 'foreign':
      return now[FREE];
    case 'of another game':
      return change((save) => {
        save.town = 'theirs';
      });
    case 'without its saga':
      return change(({ state }) => {
        state.freePlay!.saga!.book.id = 'the-rivers/99';
      });
    default:
      return good;
  }
};

export function wayChecks(tools: {
  newVisitor(options?: object): Promise<BrowserContext>;
  open(context: BrowserContext): Promise<Page>;
}) {
  const all = savesOf();
  const look = (page: Page) =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.entries(localStorage).filter(
          ([name]) => name.startsWith('senate-save-') || name.startsWith('senate-set-'),
        ),
      ),
    );
  /** A browser with these saves, at the page that the loss shows. */
  async function atLoss(saves: Record<string, string | undefined>, context?: BrowserContext) {
    const visitor = context ?? (await tools.newVisitor());
    if (!context)
      await visitor.addInitScript(
        (texts) => {
          if (localStorage.getItem('senate-filled')) return;
          localStorage.setItem('senate-filled', '1');
          for (const [name, text] of Object.entries(texts))
            if (text) localStorage.setItem(name, text as string);
          localStorage.setItem('senate-last-save', 'scenario-saga-the-rivers');
        },
        Object.fromEntries(Object.entries(saves).map(([name, text]) => [key(name), text])),
      );
    const page = await tools.open(visitor);
    await page.evaluate(() => {
      act('continue');
      step();
      step();
    });
    return page;
  }
  const buttons = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#screen-ruin [data-do]')].map((one) => [
        one.dataset.do!,
        one.textContent!,
      ]),
    );
  const press = (page: Page, name: string) =>
    page.evaluate((what) => {
      (document.querySelector(`#screen-ruin [data-do=${what}]`) as HTMLElement).click();
      step();
      // "Yes, take its place."
      if (topScreen() === 'screen-fresh') act('lose-town');
      step();
    }, name);
  const townNow = (page: Page) =>
    page.evaluate(() => {
      const { saga } = game.town.state.freePlay!;
      return {
        episode: saga?.book.id,
        state: saga?.book.state,
        month: saga ? game.town.month() - saga.began : -1,
        coins: game.town.state.money,
      };
    });
  const mine = [HOME, JANUARY, START].map(key);
  /** Everything that does not belong to this saga is as it was. */
  const othersStay = (before: Saves, after: Saves, why: string) => {
    for (const [name, text] of Object.entries(before))
      if (!mine.includes(name)) ok(after[name] === text, `${why}: ${name} was changed`);
  };

  async function everyFault(place: string) {
    const FAULTS = [
      'nothing',
      'damaged',
      'missing',
      'older',
      'foreign',
      'of another game',
      'without its saga',
    ];
    for (const fault of FAULTS) {
      const saves = { ...all.now, [place]: spoilt(fault, all.now[place]!, all, place) };
      const why = `${place === START ? 'first day' : 'January'} ${fault}`;
      const names = (await buttons(await atLoss(saves))).map(([name]) => name!);
      // A way that is not there has no button.
      const isGood = fault === 'nothing';
      equal(names.includes('restart-episode'), place !== START || isGood, `${why}: this episode again`);
      equal(names.includes('to-january'), place !== JANUARY || isGood, `${why}: back to the saved month`);
      for (const name of names) {
        const page = await atLoss(saves);
        const before = await look(page);
        await press(page, name);
        const after = await look(page);
        othersStay(before, after, `${why}, ${name}`);
        const now = await townNow(page);
        const wanted = {
          'restart-episode': { episode: 'the-rivers/2', state: 'open', month: 0 },
          'to-january': { episode: 'the-rivers/2', state: 'open', month: 10 },
          'next-episode': { episode: 'the-rivers/3', state: 'open', month: 0 },
          'fresh-after-ruin': { episode: 'the-rivers/1', state: 'open', month: 0 },
        }[name]!;
        deepEqual({ ...now, coins: 0 }, { ...wanted, coins: 0 }, `${why}, ${name}`);
        await page.context().close();
      }
    }
  }

  return {
    'ways 1: no button goes to another town or another episode, whatever lies as the first day': () =>
      everyFault(START),
    'ways 2: no button goes to another town or another episode, whatever lies as January': () =>
      everyFault(JANUARY),
    'ways 3: the free copy leaves the debt and takes an empty place, and every other save stays as it was':
      async () => {
        const page = await atLoss(all.last);
        const names = await buttons(page);
        deepEqual(names.map(([name]) => name).sort(), ['play-free', 'restart-episode', 'to-january']);
        ok(
          names.some(([, words]) => words!.includes('The chest begins at 0 coins')),
          names.join(),
        );
        const before = await look(page);
        await press(page, 'play-free');
        const after = await look(page);
        // His own save may be written once more on the way: the same town, a number higher.
        for (const [name, text] of Object.entries(before))
          if (name === key(HOME)) equal(JSON.parse(after[name]!).state.freePlay.saga.book.id, 'the-rivers/3');
          else ok(after[name] === text, `${name} was changed`);
        const fresh = Object.keys(after).filter((name) => !(name in before));
        ok(
          fresh.length > 0 && fresh.every((name) => /(free|january|rank)-river-mouth\.\w+$/.test(name)),
          fresh.join(),
        );
        const now = await townNow(page);
        equal(now.episode, undefined);
        // It lives already, and has paid its first wages.
        ok(now.coins <= 0 && now.coins > -50, `${now.coins} coins`);
      },
    'ways: a save that changes while the page is open is asked again at the click, and nothing is written':
      async () => {
        for (const [name, place] of [
          ['restart-episode', START],
          ['to-january', JANUARY],
          ['restart-episode', HOME],
          ['to-january', HOME],
          ['next-episode', HOME],
          ['fresh-after-ruin', HOME],
        ] as const) {
          const saves = name === 'fresh-after-ruin' ? { ...all.now, [START]: undefined } : all.now;
          const page = await atLoss(saves);
          const other = { ...JSON.parse(all.first[place]!), revision: 99 };
          await page.evaluate(
            ([where, text]) => localStorage.setItem(where!, text!),
            [key(place), JSON.stringify(other)],
          );
          const before = await look(page);
          await page.evaluate((what) => {
            (document.querySelector(`#screen-ruin [data-do=${what}]`) as HTMLElement | null)?.click();
          }, name);
          deepEqual(
            Object.keys(await look(page)).sort(),
            Object.keys(before).sort(),
            `${name} after ${place}`,
          );
          ok(
            JSON.stringify(await look(page)) === JSON.stringify(before),
            `${name} after ${place}: a save was written`,
          );
          equal((await townNow(page)).state, 'lost', `${name} after ${place}: the town on the screen`);
          await page.context().close();
        }
      },
    'ways: a browser that refused the first day or January offers no way to the episode before': async () => {
      for (const refused of [START, JANUARY]) {
        const visitor = await tools.newVisitor();
        const won = { ...all.first, [FREE]: all.now[FREE] };
        await visitor.addInitScript(
          ([texts, full]) => {
            const real = Storage.prototype.setItem;
            if (!localStorage.getItem('senate-filled')) {
              localStorage.setItem('senate-filled', '1');
              for (const [name, text] of Object.entries(texts as Record<string, string>))
                localStorage.setItem(name, text);
              localStorage.setItem('senate-last-save', 'scenario-saga-the-rivers');
            }
            Storage.prototype.setItem = function (name, text) {
              if (name === full) throw new DOMException('Full', 'QuotaExceededError');
              real.call(this, name, text);
            };
          },
          [
            Object.fromEntries(Object.entries(won).map(([name, text]) => [key(name), text])),
            key(refused),
          ] as const,
        );
        const page = await atLoss({}, visitor);
        await page.evaluate(() => {
          act('next-episode');
          step();
          while (topScreen() === 'screen-cards') act('next-card');
          game.setSpeed(0);
          const { saga } = game.town.state.freePlay!;
          Object.assign(saga!.book, {
            state: 'lost',
            letter: null,
            result: { months: 1, people: 60, coins: 5 },
          });
          step();
          step();
        });
        equal((await townNow(page)).episode, 'the-rivers/2');
        const names = (await buttons(page)).map(([name]) => name);
        ok(
          !names.includes(refused === START ? 'restart-episode' : 'to-january'),
          `${refused}: ${names.join()}`,
        );
      }
    },
    'ways 5: a read that the browser refuses is no empty place for a free copy': async () => {
      for (const times of [1, 3]) {
        const visitor = await filled(await tools.newVisitor(), all.last);
        await visitor.addInitScript((name) => {
          const real = Storage.prototype.getItem;
          Object.assign(window, { refuse: 0 });
          Storage.prototype.getItem = function (one) {
            const page = window as unknown as { refuse: number };
            if (one === name && page.refuse > 0) {
              page.refuse--;
              throw new DOMException('Refused', 'SecurityError');
            }
            return real.call(this, one);
          };
        }, key(FREE));
        const page = await atLoss(all.last, visitor);
        const before = await look(page);
        await page.evaluate((n) => Object.assign(window, { refuse: n }), times);
        await press(page, 'play-free');
        await page.evaluate(() => Object.assign(window, { refuse: 0 }));
        const after = await look(page);
        ok(after[key(FREE)] === before[key(FREE)], `${times}: free Pisae was changed`);
        equal((await townNow(page)).episode, undefined);
        await page.close();
      }
    },
    'ways 6: a town that could not be saved writes no first day either, and a good save says nothing':
      async () => {
        const visitor = await filled(await tools.newVisitor(), all.now);
        await visitor.addInitScript((name) => {
          const real = Storage.prototype.setItem;
          Storage.prototype.setItem = function (one, text) {
            if (one === name && (window as unknown as { full?: boolean }).full)
              throw new DOMException('Full', 'QuotaExceededError');
            real.call(this, one, text);
          };
        }, key(HOME));
        const page = await atLoss(all.now, visitor);
        const before = await look(page);
        await page.evaluate(() => {
          Object.assign(window, { full: true });
          act('next-episode');
          step();
        });
        // The question before a town goes that cannot be saved.
        await page.evaluate(() => {
          step();
          if (topScreen() !== 'screen-cards')
            document.querySelector<HTMLElement>('dialog [data-do=lose-town]')?.click();
          step();
        });
        const after = await look(page);
        for (const name of [HOME, JANUARY, START])
          ok(after[key(name)] === before[key(name)], `${name} was changed`);
        await page.close();
        // The same browser with room again: the town is there, and nothing warns.
        const again = await atLoss(all.now, visitor);
        equal((await townNow(again)).episode, 'the-rivers/2');
        equal(
          (await buttons(again)).some(([name]) => name === 'restart-episode'),
          true,
        );
        await press(again, 'restart-episode');
        await again.evaluate(() => {
          while (topScreen() === 'screen-cards') act('next-card');
          for (let i = 0; i < 4; i++) step();
        });
        equal(await again.locator('#notice .unsaved').count(), 0);
      },
    'ways 7: the title goes back only to the same game and the same story, and says to which episode':
      async () => {
        const broken = (text: string) => text.replace('"tick":', '"tick":"x","was":');
        const story = saveTown(new Town(mapOf('arretium')), { town: 'old', revision: 1, waiting: [] });
        const other = JSON.stringify({ ...JSON.parse(story), town: 'another' });
        for (const [last, saves, words] of [
          [
            HOME,
            { [HOME]: broken(all.now[HOME]!), [JANUARY]: all.now[JANUARY]! },
            'The water moves the door',
          ],
          [HOME, { [HOME]: broken(all.now[HOME]!), [JANUARY]: all.first[JANUARY]! }, 'The boat came home'],
          [
            HOME,
            {
              [HOME]: broken(all.now[HOME]!),
              [JANUARY]: spoilt('without its saga', all.now[JANUARY]!, all, JANUARY)!,
            },
            '',
          ],
          [HOME, { [HOME]: broken(all.now[HOME]!), [JANUARY]: all.now[FREE]! }, ''],
          [FREE, { [FREE]: broken(all.now[FREE]!), 'january-river-mouth': all.now[FREE]! }, 'Back to'],
          [FREE, { [FREE]: broken(all.now[FREE]!), 'january-river-mouth': all.now[HOME]! }, ''],
          ['game', { game: broken(story), january: story }, 'Back to'],
          ['game', { game: broken(story), january: other }, ''],
        ] as [string, Saves, string][]) {
          const visitor = await filled(await tools.newVisitor(), saves, last);
          const page = await tools.open(visitor);
          await page.evaluate(() => step());
          const button = page.locator('#screen-title [data-do=back-to-january]');
          equal(await button.count(), words ? 1 : 0, `${last}: ${words || 'no way back'}`);
          if (words) {
            ok((await button.first().innerText()).includes(words), await button.first().innerText());
            const before = await look(page);
            await button.first().click();
            await page.waitForFunction(() => topScreen() !== 'screen-title');
            const after = await look(page);
            // What did not open was put aside, and is still there to the letter.
            ok(
              await page.evaluate((text) => Object.values(localStorage).includes(text), before[key(last)]!),
              `${last}: the damaged text`,
            );
            ok(!!after[key(last)]);
          }
          await visitor.close();
        }
      },
    'ways 4: after another window went on, the page of the loss leads to that town or to the title':
      async () => {
        for (const way of ['play-here', 'escape', 'button']) {
          const visitor = await filled(await tools.newVisitor(), all.now);
          const first = await atLoss(all.now, visitor);
          const second = await tools.open(visitor);
          await second.evaluate(() => {
            act('continue');
            step();
            step();
            act('next-episode');
            step();
          });
          await second.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/3');
          await second.evaluate(() => dispatchEvent(new Event('pagehide')));
          await second.close();
          const before = await look(first);
          await first.bringToFront();
          await first.evaluate(() => {
            step();
            step();
          });
          // A real mouse and a real key: what lies under the page cannot be reached.
          if (way === 'escape') await first.keyboard.press('Escape');
          else await first.click(`#screen-ruin [data-do=${way === 'button' ? 'leave-loss' : way}]`);
          await first.waitForTimeout(600);
          await first.evaluate(() => step());
          if (way === 'play-here') equal((await townNow(first)).episode, 'the-rivers/3');
          else equal(await first.evaluate(() => topScreen()), 'screen-title', way);
          const after = await look(first);
          ok(
            after[key(FREE)] === before[key(FREE)] && after[key(START)] === before[key(START)],
            `${way}: a save was changed`,
          );
        }
      },
    'ways 8: a lost free town that is removed or deleted in another window leaves the page of the loss by the title':
      async () => {
        const two = `${FREE}.two`;
        for (const goes of ['removed', 'deleted'])
          for (const way of ['escape', 'button']) {
            const visitor = await filled(await tools.newVisitor(), { [two]: all.now[FREE]! }, two);
            const first = await tools.open(visitor);
            await first.evaluate(() => {
              act('continue');
              step();
              game.town.state.money = -1100;
              game.setSpeed(4);
              for (let i = 0; i < 20 && topScreen() !== 'screen-ruin'; i++) step();
              dispatchEvent(new Event('pagehide'));
            });
            equal(await first.evaluate(() => topScreen()), 'screen-ruin');
            // Here the town is his, so the page keeps him before he chose.
            equal(await first.locator('#screen-ruin [data-do=leave-loss]').count(), 0);
            const second = await tools.open(visitor);
            await second.evaluate(() => act('places'));
            await second.click('.board[data-place="river-mouth"]');
            await second.click('#screen-places [data-do=remove-town]');
            await second.waitForSelector('#screen-fresh');
            await second.evaluate(() => act('lose-town'));
            await second.waitForFunction(() =>
              Object.keys(localStorage).some((one) => one.includes('gone-')),
            );
            if (goes === 'deleted') {
              await second.keyboard.press('Escape');
              await second.keyboard.press('Escape');
              await second.evaluate(() => act('settings'));
              await second.evaluate(() => act('show-aside'));
              await second.waitForSelector('#screen-disk');
              await second.evaluate(() => act('delete-town'));
              await second.waitForSelector('#screen-fresh');
              await second.evaluate(() => act('lose-town'));
              await second.waitForFunction(
                (name) => !Object.keys(localStorage).some((one) => one.includes(name)),
                two,
              );
            }
            const before = await look(first);
            await first.bringToFront();
            await first.evaluate(() => {
              step();
              step();
            });
            ok((await first.innerText('#screen-ruin')).includes('You removed this town'), goes);
            deepEqual(
              await first.evaluate(() =>
                [...document.querySelectorAll<HTMLElement>('#screen-ruin [data-do]')].map(
                  (one) => one.dataset.do,
                ),
              ),
              ['leave-loss'],
            );
            if (way === 'escape') await first.keyboard.press('Escape');
            else await first.click('#screen-ruin [data-do=leave-loss]');
            await first.waitForFunction(() => topScreen() === 'screen-title');
            await first.evaluate(() => step());
            deepEqual(await look(first), before, `${goes}, ${way}: a save was changed`);
            await visitor.close();
          }
      },
    'ways 9: the red button is the way from which he can still win, and after January nothing says that the town is not saved':
      async () => {
        const main = (page: Page) => page.locator('#screen-ruin button.main').getAttribute('data-do');
        let early = await atLoss(all.now);
        equal(await main(early), 'to-january');
        equal(await early.locator('#screen-ruin button.main').count(), 1);
        for (let i = 0; i < 3; i++) {
          await early.evaluate(() => {
            act('to-january');
            for (let j = 0; j < 40; j++) step();
          });
          equal(await early.evaluate(() => topScreen()), '');
          ok(!(await early.innerText('#notice')).includes('not saved'), 'after January');
          equal(JSON.parse((await look(early))[key(HOME)]!).state.freePlay.saga.book.state, 'open');
          // The same browser after a reload.
          const visitor = early.context();
          await early.close({ runBeforeUnload: true });
          early = await tools.open(visitor);
          await early.evaluate(() => {
            act('continue');
            for (let j = 0; j < 40; j++) step();
          });
          ok(!(await early.innerText('#notice')).includes('not saved'), 'after a reload');
          await early.evaluate(() => {
            game.town.state.freePlay!.saga!.book.state = 'lost';
            game.town.state.freePlay!.saga!.book.result = { months: 12 };
            step();
            step();
          });
        }
        // In this one the count comes two months after January, and there is no port.
        const late = JSON.parse(all.now[JANUARY]!);
        late.state.freePlay.saga.book.ends = 12;
        const page = await atLoss({ ...all.now, [JANUARY]: JSON.stringify(late) });
        equal(await main(page), 'restart-episode');
        equal(await page.locator('#screen-ruin button.main').count(), 1);
        ok(
          (await page.innerText('#screen-ruin [data-do=to-january]')).includes(
            'Only 2 months before the count',
          ),
        );
        if (process.env.SAGA_SHOTS) await page.screenshot({ path: `${process.env.SAGA_SHOTS}/late.png` });
      },
    'ways: another window goes on, and this one goes nowhere': async () => {
      for (const name of ['restart-episode', 'to-january', 'next-episode']) {
        const visitor = await tools.newVisitor();
        const first = await atLoss(all.now, await filled(visitor, all.now));
        const second = await tools.open(visitor);
        await second.evaluate(() => {
          act('continue');
          step();
        });
        // The second one takes the town, and goes through the door.
        await second.evaluate(() => act('play-here')).catch(() => {});
        await second.waitForTimeout(500);
        await second.evaluate(() => {
          step();
          step();
          act('next-episode');
          step();
          dispatchEvent(new Event('pagehide'));
        });
        await second.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/3');
        await second.evaluate(() => dispatchEvent(new Event('pagehide')));
        const before = await look(second);
        await first.evaluate((what) => {
          step();
          (document.querySelector(`#screen-ruin [data-do=${what}]`) as HTMLElement | null)?.click();
          step();
        }, name);
        await first.waitForTimeout(500);
        await first.evaluate(() => {
          step();
          if (topScreen() === 'screen-fresh') act('lose-town');
          step();
        });
        const after = await look(first);
        ok(after[key(FREE)] === before[key(FREE)], `${name}: free Pisae was changed`);
        equal(
          JSON.parse(after[key(HOME)]!).state.freePlay.saga.book.id,
          'the-rivers/3',
          `${name}: the town of the other window`,
        );
        equal(
          JSON.parse(after[key(START)]!).state.freePlay.saga.book.id,
          'the-rivers/3',
          `${name}: its first day`,
        );
        ok((await townNow(first)).episode === 'the-rivers/2', `${name}: this window`);
      }
    },
  };
  async function filled(visitor: BrowserContext, saves: Saves, last = MAIN) {
    await visitor.addInitScript(
      ([texts, lastSave]) => {
        if (localStorage.getItem('senate-filled')) return;
        localStorage.setItem('senate-filled', '1');
        for (const [name, text] of Object.entries(texts)) localStorage.setItem(name, text);
        localStorage.setItem('senate-last-save', lastSave);
      },
      [Object.fromEntries(Object.entries(saves).map(([name, text]) => [key(name), text])), last] as const,
    );
    return visitor;
  }
}
