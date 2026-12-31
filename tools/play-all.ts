// bun run build && bun tools/play-all.ts [word] [--places N]
// One fresh visitor per part. --places runs up to three visitors at once, never a smaller list.
// --list needs no browser. Nothing here changes the built page on disk.
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, CDPSession, Page } from 'playwright-core';
import { POET } from '../src/data/episodes/five';
import { scenarioOf } from '../src/data/scenarios';
import { MONTH, TICK_MS } from '../src/data/year';
import type { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { GAME_PAGE, openBrowser } from './browser';
import type { Choice } from './play-pilot';
import { difference, type Part, parts, walk, watchGuide } from './play-routes';
import type { PagePlayer } from './play-screen';
import { saveText } from './random-screen';

declare const player: PagePlayer;
declare const game: {
  town: Town;
  save: string;
  tool: string;
  setSpeed(speed: number): void;
  refresh(): void;
};
const viewport = { width: 900, height: 640 };
const limit = 240_000;
const action = (name: string) => `[data-do="${name}"]`;
const click = (page: Page, name: string, scope = '') => page.locator(`${scope} ${action(name)}`).click();
const current = (page: Page) => page.evaluate(() => JSON.stringify(game.town.state));
const state = (text: string): State => JSON.parse(text);
type Reading = ReturnType<PagePlayer['advance']>;

class Visit {
  page!: Page;
  contexts: BrowserContext[] = [];
  problems = new Map<string, string>();
  at = 'title';
  answers = 0;
  saves = 0;
  ranks = 0;
  quiet = 0;
  steps = 0;
  stepMs = 0;
  draws: number[] = [];
  memory: { month: number; heapMB: number; steps: number; stepMs: number; draws: number }[] = [];
  cdp?: CDPSession;
  constructor(readonly part: Part) {}

  bad(reason: string) {
    const line = reason.replace(/\s+/g, ' ').trim();
    if (!this.problems.has(line)) this.problems.set(line, this.at);
  }

  async inspect() {
    for (const issue of await this.page.evaluate(() => player.inspect())) this.bad(issue);
  }

  async failed() {
    // A recovery screen can replace a control while the click is waiting for it.
    const recovery = this.page.locator('#screen-recovery, [data-do=resume-town]');
    if (await recovery.count()) this.bad('Black box stopped the game');
    await this.picture('failure');
  }

  async open(context?: BrowserContext) {
    if (!context) {
      context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      this.contexts.push(context);
    }
    const page = await context.newPage();
    this.page = page;
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => this.bad(`page: ${error.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') this.bad(`console: ${m.text()}`);
    });
    page.on('crash', () => this.bad('Page crashed'));
    await page.goto(GAME_PAGE);
    await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 15000 });
    await page.evaluate(script);
    await page.locator('#screen-title h1').waitFor();
    await this.inspect();
    if (this.part.kind === 'long') this.cdp = await context.newCDPSession(page);
    return page;
  }

  async ready() {
    const { page } = this;
    await page.evaluate(() => {
      player.watch();
      game.setSpeed(0);
      player.draw();
    });
    await this.expandGuide();
    await this.inspect();
  }

  async expandGuide() {
    const fold = this.page.locator('#guide [data-do=fold-guide][aria-expanded=false]');
    if (await fold.isVisible()) await fold.click();
  }

  async cards() {
    const { page } = this;
    await page.locator('#screen-cards').waitFor();
    while (await page.locator('#screen-cards').isVisible()) {
      await this.inspect();
      await click(page, 'next-card', '#screen-cards');
    }
    await this.ready();
  }

  async italy() {
    const { page } = this;
    await click(page, 'places', '#screen-title');
    // The map's buttons come first. The land arrives later from a worker.
    await page.waitForFunction(() => {
      const land = document.querySelector<HTMLCanvasElement>('#screen-places canvas.land');
      return land && land.getContext('2d')!.getImageData(land.width / 2, land.height / 2, 1, 1).data[3] > 0;
    });
    await page.evaluate(() => player.draw());
    await this.inspect();
  }

  async resume(before: string, close: boolean) {
    let { page } = this;
    const slot = await page.evaluate(() => game.save);
    await page.evaluate(() => player.leave());
    if (close) {
      const context = page.context();
      // Navigate away first so Chromium delivers pagehide even on a forced tab close.
      await page.goto('about:blank');
      await page.close();
      page = await this.open(context);
    } else {
      await click(page, 'settings', '#bar');
      await this.inspect();
      await click(page, 'to-title', '#screen-settings');
      await this.italy();
      await click(page, 'close-screen', '#screen-places header');
    }
    const saved = await page.evaluate(saveText, slot);
    ok(saved, `No save in ${slot}`);
    this.compare(before, JSON.parse(saved).state, 'save');
    await click(page, 'continue', '#screen-title');
    await page.locator('#screen-title').waitFor({ state: 'detached' });
    equal(await page.evaluate(() => game.save), slot, 'Continue opened a different town');
    this.compare(before, state(await current(page)), 'Continue');
    this.saves++;
    await this.ready();
  }

  compare(before: string, after: State, where: string) {
    const issue = difference(state(before), after);
    if (issue) this.bad(`${where}: ${issue}`);
  }

  /** Open the exported file in an empty visitor. Continue cannot fall back to a local copy. */
  async fromFile() {
    const { page } = this;
    const before = await current(page);
    await click(page, 'settings', '#bar');
    await this.inspect();
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      click(page, 'keep-on-disk', '#screen-settings'),
    ]);
    const path = await file.path();
    await page.close();
    const fresh = await this.open();
    await click(fresh, 'settings', '#screen-title');
    const [picker] = await Promise.all([
      fresh.waitForEvent('filechooser'),
      click(fresh, 'choose-file', '#screen-settings'),
    ]);
    await picker.setFiles(path);
    await fresh.locator('#screen-disk').waitFor();
    await this.inspect();
    await click(fresh, 'open-from-file', '#screen-disk');
    await fresh.locator('#screen-title').waitFor({ state: 'detached' });
    this.compare(before, state(await current(fresh)), 'file');
    await this.ready();
  }

  async take(tool: string) {
    const { page } = this;
    const guide = page.locator('#guide');
    await this.expandGuide();
    await guide.locator(`[data-do=take][data-tool="${tool}"]`).waitFor();
    const show = guide.locator('[data-do=show-place]');
    if (await show.isVisible()) {
      await show.click();
      // Showing a place folds the guide again on a small screen.
      await this.expandGuide();
    }
    await guide.locator(`[data-do=take][data-tool="${tool}"]`).click();
    equal(await page.evaluate(() => game.tool), tool);
  }

  /** Only the camera and time are scripted in this minute. Build and undo with real mouse events. */
  async firstMinute() {
    this.at = 'first minute';
    const advance = async (tick: number) => {
      await this.page.evaluate((to) => {
        while (game.town.state.tick < to) {
          const was = game.town.state.tick;
          game.town.step();
          if (game.town.state.tick !== was + 1) throw Error('First minute stopped');
        }
        player.draw();
      }, tick);
      await this.inspect();
    };
    const build = async (x: number, y: number) => {
      const [point] = await this.page.evaluate((tile) => player.points([tile]), [x, y] as [number, number]);
      await this.page.mouse.click(point.x, point.y);
    };
    const road = async () => {
      await this.take('street');
      const [from, to] = await this.page.evaluate(
        (street) => player.points([street[0], street.at(-1)!]),
        walk.street,
      );
      const { mouse } = this.page;
      await mouse.move(from.x, from.y);
      await mouse.down();
      await mouse.move(to.x, to.y, { steps: 8 });
      await mouse.up();
      await advance(0);
    };
    const first = state(await current(this.page));
    equal(first.story?.episode, 1);
    equal(first.tick, 0);
    await this.page.keyboard.press('-');
    await road();
    ok(state(await current(this.page)).money < first.money, 'Street did not cost anything');
    await click(this.page, 'undo', '#plans');
    const undone = state(await current(this.page));
    deepStrictEqual(undone.roads, first.roads, 'Undo left a street');
    equal(undone.money, first.money, 'Undo did not refund the street');
    await road();
    await advance(100);
    await this.take('plot');
    for (const tile of walk.plots) await build(...tile);
    await advance(200);
    await this.take('well');
    await build(...walk.well);
    const minute = 60_000 / TICK_MS;
    await advance(minute / 2);
    await this.resume(await current(this.page), true);
    await this.take('food');
    await build(...walk.food);
    await advance(MONTH);
    await advance(minute);
    const after = state(await current(this.page));
    const homes = after.blds.filter((b) => b.kind === 'plot');
    equal(homes.length, 6);
    ok(
      homes.every((b) => b.at.water !== undefined),
      'A home cannot reach the well',
    );
    ok(
      after.blds.some((b) => b.kind === 'food' && !b.site && b.beats.length),
      'No food round',
    );
    equal(after.tick, minute);
    await this.fromFile();
    await advance(minute + 1);
    equal(state(await current(this.page)).tick, minute + 1);
  }

  async ledger(name: string) {
    await click(this.page, 'ledger', '#bar');
    await this.page.locator(`#ledger nav [data-page="${name}"]`).click();
    await this.page.locator(`#ledger article[data-key="${name}"]`).waitFor();
    await this.inspect();
  }

  async answer(choice: Choice) {
    const { page } = this;
    // Choosing to hire each winter is not a new question from the game.
    if (choice.kind !== 'potters') this.answers++;
    switch (choice.kind) {
      case 'land': {
        await this.expandGuide();
        if (choice.site) {
          await page.locator('#guide [data-do=take][data-tool=patron]').click();
          equal(await page.evaluate(() => game.tool), 'patron');
          ok(
            await page.evaluate(([x, y]) => {
              const house = game.town.place('patron', x, y);
              game.refresh();
              return !!house;
            }, choice.site),
          );
        } else await click(page, 'keep-land', '#guide');
        const patron = await page.evaluate(() => game.town.state.freePlay!.patron);
        ok(choice.site ? patron && 'house' in patron : !patron, 'The family still wants land');
        break;
      }
      case 'walk': {
        await this.expandGuide();
        const button = choice.pay ? 'pay-walk' : 'pass-walk';
        await page.locator(`#guide [data-do=${button}][data-id="${choice.id}"]`).click();
        const paid = await page.evaluate((id) => game.town.bld(id)?.portico !== undefined, choice.id);
        equal(paid, choice.pay, 'Wrong answer to the covered walk');
        const patron = await page.evaluate(() => game.town.state.freePlay!.patron);
        ok(patron && 'house' in patron && !patron.walk, 'The question about the walk is still open');
        break;
      }
      case 'potters':
        await this.ledger('people');
        await page.locator('#ledger [data-do=potters][data-hire=true]').click();
        ok(await page.evaluate(() => game.town.state.freePlay!.trust?.hired), 'Winter shift not hired');
        await click(page, 'close-ledger', '#ledger');
        break;
      case 'streets': {
        await this.ledger('town');
        await page.locator('#ledger [data-do=council]').first().click();
        await this.inspect();
        const offers = page.locator('#screen-council [data-do=do-council]');
        if (await offers.count()) {
          equal(await offers.count(), 2);
          await offers.last().click();
          ok(await page.evaluate(() => game.town.state.freePlay!.twoStreets?.waiting));
        } else {
          await click(page, 'refuse-council', '#screen-council');
          await click(page, 'close-ledger', '#ledger');
        }
        break;
      }
      case 'letter': {
        const { letter, answer } = choice;
        await page.locator(`#screen-letter p[data-key="${letter}"]`).waitFor();
        const button = answer ? `[data-answer="${answer}"]` : ':not([data-answer])';
        await page.locator(`#screen-letter [data-do=answer]${button}`).click();
        const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
        ok(letter in book.told && !book.letter, `Letter ${letter} was not read`);
        if (answer) ok(book.answers.includes(`${letter}/${answer}`), `Answer ${answer} was lost`);
        break;
      }
      case 'gift':
        await page.locator(`#guide [data-do=gift][data-way="${choice.way}"]`).click();
        break;
      case 'count-now':
        await this.expandGuide();
        await click(page, 'count-now', '#guide');
        ok(
          await page.evaluate(
            () => game.town.state.story?.ended || game.town.state.freePlay?.scenario?.state === 'won',
          ),
          'Count now did not finish the town',
        );
        break;
      case 'beam':
        await this.ledger('town');
        await page.locator(`#ledger .works [data-id="${choice.id}"] button`).click();
        await this.inspect();
        await page.locator('#info input[name=beam][value=families]').check();
        await click(page, 'start-stage', '#info');
        await click(page, 'close-info', '#info');
        break;
      case 'harvest': {
        await this.ledger('food');
        // The forecast runs in idle time. The switch is absent when both rows give the same result.
        await page.waitForFunction(() => game.town.state.story!.seen.includes('forecast'));
        const help = page.locator('#ledger input[name=harvest][value=help]');
        if (await help.count()) await help.check();
        await this.inspect();
        await click(page, 'close-ledger', '#ledger');
        break;
      }
      case 'order':
        await this.ledger('goods');
        await page.locator('#ledger [data-do=answer-order][data-take=yes]').click();
        await click(page, 'close-ledger', '#ledger');
        break;
      default:
        await this.ledger('money');
        await click(page, choice.kind, '#ledger');
        await click(page, 'close-ledger', '#ledger');
    }
    await this.inspect();
  }

  async year() {
    await this.ledger('town');
    await click(this.page, 'handbook', '#ledger >');
    await this.page.locator('#screen-handbook article h1').waitFor();
    await this.inspect();
    await click(this.page, 'book-close', '#screen-handbook');
    await click(this.page, 'close-ledger', '#ledger');
    // Italy is on the title. Going back there also exercises the save made by Settings.
    await this.resume(await current(this.page), false);
  }

  async picture(name: string) {
    await this.page.screenshot({ path: join(folder, `${this.part.name}-${name}.png`) });
  }

  async sample(month: number) {
    if (!this.cdp) return;
    const { usedSize } = await this.cdp.send('Runtime.getHeapUsage');
    // Keep the totals at each reading so a slow last year cannot hide in the mean.
    this.memory.push({
      month,
      heapMB: Math.round((usedSize / 1048576) * 10) / 10,
      steps: this.steps,
      stepMs: this.stepMs,
      draws: this.draws.length,
    });
  }

  async ending(read: Reading, name: string, counted: boolean) {
    const lost = this.part.kind === 'lost';
    const panel = lost ? '#screen-ruin' : '#screen-end';
    await this.picture(name);
    equal(read.ended, lost ? 'lost' : 'won', `Expected ${lost ? 'loss' : 'win'}, got ${read.ended}`);
    equal(read.screen, panel.slice(1), `${read.ended} without its ending`);
    const book = await this.page.evaluate(() => game.town.state.freePlay?.scenario?.id);
    if (book) equal(counted, !!this.part.plays?.[book]?.count, `Unexpected count date for ${book}`);
    const title = book ? scenarioOf(book)[lost ? 'lost' : 'won'].title : read.title;
    ok(title);
    equal(await this.page.locator(`${panel} h1`).innerText(), title);
    const mark = lost ? '.marks .lost' : 'aside svg.plate:not(.empty) .flame';
    ok(await this.page.locator(`${panel} ${mark}`).first().isVisible(), `Missing ${read.ended} marks`);
  }

  async play(name: string, months: number, saveAt: number, free = false) {
    const { part } = this;
    const lose = part.kind === 'lost';
    const start = 'start' in part ? part.start : 0;
    const first = await this.page.evaluate(() => game.town.state.tick);
    const watch = watchGuide();
    const begin = () =>
      this.page.evaluate(({ lose, start, plays }) => player.start(lose, start, plays), {
        lose,
        start,
        plays: part.plays,
      });
    await begin();
    await this.sample(0);
    let reopened = false;
    let counted = false;
    for (let month = 1; month <= months; month++) {
      this.at = `${name} month ${month}`;
      const until = first + month * MONTH;
      let visits = 0;
      for (;;) {
        const read = await this.page.evaluate((to) => player.advance(to), until);
        this.steps += read.steps;
        this.stepMs += read.ms;
        this.draws.push(read.drawing);
        for (const issue of read.issues) this.bad(issue);
        if (read.ended !== 'open') {
          if (free) throw Error(`Town ${read.ended} at tick ${read.tick}`);
          await this.ending(read, name, counted);
          ok(reopened, 'Ending reached before the save check');
          return;
        }
        if (read.screen === 'screen-end' && free) {
          await this.picture(`rank-${++this.ranks}`);
          ok(await this.page.locator('#screen-end .stone').isVisible(), 'Missing rank stone');
          await click(this.page, 'stay', '#screen-end');
        } else if (read.screen && read.screen !== 'screen-letter') throw Error(`Unexpected ${read.screen}`);
        if (read.choice) {
          if (++visits > 32) throw Error(`Decision stuck at tick ${read.tick}: ${read.choice.kind}`);
          await this.answer(read.choice);
          if (read.choice.kind === 'count-now') counted = true;
          continue;
        }
        equal(read.tick, until, 'Town stopped before the end of the month');
        const issue = watch.look(read.task, this.answers + this.ranks);
        this.quiet = Math.max(this.quiet, watch.longest());
        if (issue) this.bad(issue);
        if (read.screen === 'screen-letter') throw Error('Letter without a planned answer');
        break;
      }
      if (month % 12 === 0) await this.sample(month);
      if (free && part.kind === 'free' && month % 12 === 0) {
        await this.year();
        await begin();
      }
      if (month === saveAt) {
        await this.sample(month);
        await this.resume(await current(this.page), true);
        await begin();
        await this.sample(month);
        reopened = true;
      }
    }
    if (!free) throw Error(`No ending in ${months} months`);
    await this.picture('town');
    ok(reopened, 'No save check');
    const rank = await this.page.evaluate(() => game.town.state.freePlay?.rank ?? 0);
    ok(rank >= 1, 'No rank');
    equal(this.ranks, rank, 'Missing rank card');
  }

  async run() {
    const { part } = this;
    const page = await this.open();
    if (part.kind === 'first' || part.kind === 'episode') {
      await click(page, 'new-game', '#screen-title');
      await this.cards();
      if (part.kind === 'first') return this.firstMinute();
      for (const episode of part.road) {
        if (episode.after) {
          const previous = state(await current(this.page));
          const promises = await this.page.evaluate(() => player.promises());
          await this.page.evaluate(() => player.leave());
          await click(this.page, 'next-episode', '#screen-end');
          await this.cards();
          const next = state(await current(this.page));
          if ('moments' in episode) {
            equal(next.freePlay?.scenario?.id, episode.id);
            if (previous.story) {
              ok(promises.home, 'No home count to carry to the river');
              deepStrictEqual(
                next.freePlay.scenario.home,
                promises.home,
                'The next episode lost its promises',
              );
            } else if (episode.id === POET) {
              ok(promises.poet?.gate, 'No gate answer to carry to the poet');
              ok(promises.poet.cups, 'No cups answer to carry to the poet');
              equal(next.freePlay.scenario.river, undefined, 'The poet inherited the whole river yard');
              deepStrictEqual(
                next.freePlay.scenario.poet,
                promises.poet,
                'The poet lost the gate or the cups',
              );
            } else {
              ok(promises.river, 'No river agreement to carry home');
              deepStrictEqual(next.freePlay.scenario.river, promises.river, 'The next episode lost the yard');
            }
          } else {
            deepStrictEqual(next.story?.deeds, previous.story?.deeds, 'Lost deeds');
            deepStrictEqual(
              next.blds.map((b) => b.id),
              previous.blds.map((b) => b.id),
              'Lost buildings',
            );
            equal(
              next.money,
              Math.max(episode.start.coins, previous.money) - (previous.story?.debt?.coins ?? 0),
              'Wrong debt settlement',
            );
          }
        }
        if (!('moments' in episode))
          equal(await this.page.evaluate(() => game.town.state.story?.episode), episode.number);
        const months = 'moments' in episode ? episode.months : 72;
        const middle = 'moments' in episode ? Math.floor(months / 2) : episode.after ? 13 : 7;
        await this.play(`episode-${episode.number}`, months, middle);
      }
      return;
    }
    await this.italy();
    if ('map' in part) {
      await page.locator(`#screen-places .board[data-place="${part.map}"]`).click();
      await page.locator(`#screen-places [data-level="${part.level}"]`).click();
      await this.inspect();
      await click(page, 'free-fresh', '#screen-places');
      await this.cards();
      const town = state(await current(page));
      equal(town.map, part.map);
      equal(town.freePlay?.level ?? 'roman', part.level);
      return this.play(part.name, part.months, part.months / 2, true);
    }
    await page.locator(`#screen-places [data-do=letter][data-scenario="${part.id}"]`).click();
    await this.inspect();
    await click(page, 'begin-scenario', '#screen-places');
    await this.cards();
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.id), part.id);
    await this.play(part.id, part.months + 1, Math.floor(part.months / 2));
  }
}

const args = process.argv.slice(2);
const index = args.indexOf('--places');
const places = index < 0 ? 1 : Number(args.splice(index, 2)[1]);
const list = args.includes('--list');
const words = args.filter((arg) => arg !== '--list');
if (words.length > 1 || words[0]?.startsWith('-') || !Number.isInteger(places) || places < 1 || places > 3)
  throw Error('Use bun tools/play-all.ts [word] [--places 1..3] [--list]');
const wanted = words[0]?.toLowerCase() ?? '';
const all = parts();
const exact = all.find(({ name }) => name.toLowerCase() === wanted);
const queue = exact ? [exact] : all.filter(({ name }) => name.toLowerCase().includes(wanted));
if (!queue.length) throw Error(`No part matches "${wanted}"`);
if (list) {
  console.log(queue.map(({ name }) => name).join('\n'));
  process.exit(0);
}

const bundle = await Bun.build({
  entrypoints: [join(import.meta.dir, 'play-screen.ts')],
  target: 'browser',
  format: 'iife',
});
if (!bundle.success) throw new AggregateError(bundle.logs, 'Could not prepare the players');
const script = await bundle.outputs[0].text();
const folder = await mkdtemp(join(tmpdir(), 'play-all-'));
console.log(`Pictures in ${folder}`);
let bad = 0;
const browser: Browser = await openBrowser();

async function visit(part: Part) {
  const started = performance.now();
  const run = new Visit(part);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run.run(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Four minute limit')), limit);
      }),
    ]);
  } catch (error) {
    run.bad(String(error));
    if (run.page && !run.page.isClosed() && performance.now() - started < limit - 8000)
      await run.failed().catch((e) => run.bad(`Failure picture: ${e}`));
  } finally {
    clearTimeout(timer);
    for (const context of run.contexts) await context.close().catch((e) => run.bad(`Closing visitor: ${e}`));
  }
  const elapsed = performance.now() - started;
  if (elapsed >= limit) run.bad('Four minute limit');
  let detail = `${run.saves} resumes, ${run.answers} answers, ${run.ranks} ranks, quiet ${run.quiet} months`;
  if (run.memory.length) {
    const { memory, steps, stepMs, draws } = run;
    await Bun.write(join(folder, 'long.json'), JSON.stringify({ memory, steps, stepMs, draws }));
    const heap = memory.map(({ heapMB }) => heapMB);
    const sorted = [...draws].sort((a, b) => a - b);
    detail += `, heap ${heap[0]}..${heap.at(-1)} MB (peak ${Math.max(...heap)}), ${steps} steps mean ${(stepMs / steps).toFixed(4)} ms, ${draws.length} draws p95 ${sorted[Math.floor(sorted.length * 0.95)]?.toFixed(2)} ms`;
  }
  for (const [why, at] of run.problems) console.error(`  ${part.name} / ${at}: ${why}`);
  if (run.problems.size) bad++;
  console.log(
    `${run.problems.size ? 'BAD' : 'good'}  ${(elapsed / 1000).toFixed(1)} s  ${part.name}  ${detail}`,
  );
}

async function worker() {
  for (let next = queue.shift(); next; next = queue.shift()) await visit(next);
}
try {
  await Promise.all(Array.from({ length: places }, worker));
} finally {
  await browser.close();
}
console.log(`${bad} bad`);
process.exitCode = bad ? 1 : 0;
