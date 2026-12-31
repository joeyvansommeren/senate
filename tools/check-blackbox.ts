import { deepEqual, equal, ok } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { playReport } from './replay';
import { loadReplay, retryInPage } from './replay-page';

// The page helpers are installed by check-page. Faults belong only to this page, never to the build.
declare const game: { town: Town; view: View; setSpeed(n: number): void; refresh(): void };
declare function step(ms?: number): void;
declare function act(name: string): void;
declare function freeTown(): typeof game;

export function blackBoxChecks(
  newTown: () => Promise<Page>,
  fileFrom: (page: Page, button: string, where?: string) => Promise<string>,
  freshPage: () => Promise<Page>,
) {
  const checks: Record<string, () => Promise<void>> = {};
  for (const task of ['step', 'draw', 'refresh'] as const) {
    checks[`blackbox: ${task} stops once, protects the town and gives a replay from both buttons`] =
      async () => {
        const page = await newTown();
        const last = await page.evaluate((where) => {
          const { town, view } = game;
          const good = JSON.stringify(town.state);
          const before = localStorage.getItem('senate-save-game');
          game.setSpeed(1);
          let calls = 0;
          const fail = () => {
            calls++;
            town.state.money = -987654;
            town.state.tick++;
            throw new RangeError('Outside words');
          };
          if (where === 'step') town.step = fail;
          if (where === 'draw') {
            game.setSpeed(0);
            const draw = view.draw;
            view.draw = () => {
              view.draw = draw;
              fail();
            };
          }
          if (where === 'refresh') {
            const get = document.getElementById.bind(document);
            document.getElementById = (id) => {
              if (id === 'bar') {
                document.getElementById = get;
                fail();
              }
              return get(id);
            };
            game.refresh();
          }
          for (let i = 0; i < 8; i++) step();
          window.dispatchEvent(new Event('pagehide'));
          return {
            good,
            calls,
            after: JSON.stringify(game.town.state),
            unchanged: before === localStorage.getItem('senate-save-game'),
          };
        }, task);
        equal(last.calls, 1);
        equal(last.after, last.good);
        ok(last.unchanged);
        deepEqual(await page.locator('#screen-recovery button').allTextContents(), [
          'Go on',
          'Save a report',
        ]);
        const file = readFileSync(await fileFrom(page, 'save-report', '#screen-recovery '), 'utf8');
        ok(Buffer.byteLength(file) <= 300000 && !file.includes('Outside words'));
        const { report, town } = playReport(file);
        equal(report.fault?.task, task);
        equal(report.fault?.error, 'RangeError');
        ok(report.fault?.stack?.length);
        ok(report.commit.match(/^[a-f0-9]{12}$/));
        equal(town.state.tick, JSON.parse(last.good).tick + Number(task === 'step'));
        await page.waitForFunction(
          () => !!JSON.parse(localStorage.getItem('senate-blackbox') ?? 'null')?.fault,
        );
        ok(
          await page.evaluate(
            () => 2 * (localStorage.getItem('senate-blackbox')!.length + 'senate-blackbox'.length) <= 500000,
          ),
        );
        await page.click('[data-do=resume-town]');
        const tick = await page.evaluate(() => {
          game.setSpeed(1);
          step();
          return game.town.state.tick;
        });
        ok(tick > report.tick);
        if (task !== 'step') {
          const second = await freshPage();
          await loadReplay(second, town);
          await second.evaluate((where) => {
            const fail = () => {
              throw new RangeError('Outside words');
            };
            if (where === 'draw') game.view.draw = fail;
            else {
              const get = document.getElementById.bind(document);
              document.getElementById = (id) => {
                if (id === 'bar') {
                  document.getElementById = get;
                  fail();
                }
                return get(id);
              };
            }
          }, task);
          const again = await retryInPage(second, report);
          equal(again?.task, task);
          equal(again?.tick, report.tick);
          equal(again?.error, 'RangeError');
        }
        const later = readFileSync(await fileFrom(page, 'save-report'), 'utf8');
        equal(playReport(later).report.fault?.task, task);
      };
  }
  checks['blackbox: a refused worker still gives a readable file and the town keeps playing'] = async () => {
    const page = await newTown();
    const refuse = () => {
      // Fail at construction, before a worker can send either a picture or an error event.
      Object.defineProperty(window, 'Worker', {
        configurable: true,
        value: class {
          constructor() {
            throw new ReferenceError('Outside words');
          }
        },
      });
    };
    await page.evaluate(refuse);
    const tick = await page.evaluate(() => {
      game.setSpeed(1);
      step();
      game.setSpeed(0);
      window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('Outside words') }));
      window.dispatchEvent(
        new PromiseRejectionEvent('unhandledrejection', {
          promise: Promise.resolve(),
          reason: new Error('Outside words'),
        }),
      );
      return game.town.state.tick;
    });
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('senate-blackbox') ?? 'null')?.fault?.task === 'worker',
    );
    const text = readFileSync(await fileFrom(page, 'save-report'), 'utf8');
    const { report, town } = playReport(text);
    equal(report.fault?.tick, tick);
    equal(report.fault?.error, 'ReferenceError');
    for (const task of ['window', 'unhandledrejection', 'worker'])
      ok(report.events.some((e) => e.task === task && e.stack?.length));
    ok(!text.includes('Outside words'));
    const second = await freshPage();
    await loadReplay(second, town);
    await second.evaluate(refuse);
    const again = await retryInPage(second, report);
    equal(again?.task, 'worker');
    equal(again?.error, 'ReferenceError');
    ok(
      (await page.evaluate(() => {
        game.setSpeed(1);
        step();
        return game.town.state.tick;
      })) > tick,
    );
  };
  checks['blackbox: a report from the page has no name that the player typed'] = async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      Object.assign(town.state.freePlay!, { names: { town: 'Zebulonia', family: 'Quixotus' } });
      game.setSpeed(1);
      for (let i = 0; i < 40; i++) step();
    });
    const text = readFileSync(await fileFrom(page, 'save-report'), 'utf8');
    const { town } = playReport(text);
    for (const name of ['Zebulonia', 'Quixotus']) {
      ok(!text.includes(name), name);
      ok(!JSON.stringify(town.state).includes(name), `${name} in the replay`);
    }
  };
  checks['blackbox: the third draw fault leaves the clock stopped without a third question'] = async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const shown: boolean[] = [];
      const { view } = game;
      let calls = 0;
      const draw = view.draw;
      view.draw = () => {
        calls++;
        throw Error();
      };
      for (let i = 0; i < 3; i++) {
        step();
        shown.push(!!document.getElementById('screen-recovery'));
        if (i < 2) act('resume-town');
      }
      for (let i = 0; i < 9; i++) step();
      view.draw = draw;
      game.setSpeed(1);
      step();
      return { shown, calls, tick: game.town.state.tick };
    });
    deepEqual(seen.shown, [true, true, false]);
    equal(seen.calls, 3);
    ok(seen.tick > 0);
  };
  return checks;
}
