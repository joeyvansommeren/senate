// After bun run build, run bun tools/check-page.ts 'talk:' --at-once=1
import { equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import { ANSWERS, AT_HOME, CARTERS, FULL_STORE, GOODBYE } from '../src/data/text/answers';
import { STRANGER_CARD } from '../src/data/text/gods';
import { MONTH } from '../src/data/year';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

declare const game: { town: Town; view: View; setSpeed(speed: number): void; refresh(): void };
declare function freeTown(): typeof game;
declare function row(x: number, y: number, n: number): number[];
declare function step(ms?: number): void;
declare function artIsHere(): Promise<void>;

export function talkChecks(newTown: (options?: BrowserContextOptions) => Promise<Page>) {
  const checks: Record<string, () => Promise<void>> = {};
  for (const [width, height] of [
    [1440, 900],
    [1180, 820],
    [1024, 768],
    [900, 640],
  ]) {
    checks[`talk: a neighbour at ${width} × ${height}`] = async () => {
      const page = await newTown({ viewport: { width, height }, hasTouch: width !== 1440 });
      const [x, y, tile] = await page.evaluate(() => {
        const { town, view } = freeTown();
        const home = town.place('plot', 10, 25)!;
        Object.assign(home, { site: 0, live: true, floors: 2, hungry: 2 });
        town.rebuild();
        town.state.walkers = [
          { id: 9001, job: 'resident', bld: home.id, path: row(16, 24, 3), i: 0, t: 0, wait: 9000 },
        ];
        view.centre(town, 16, 24);
        step();
        step();
        const { box } = view.figures.get(9001)!;
        const { world } = view;
        return [
          world.x + box.x * world.scale.x,
          world.y + (box.y - 17) * world.scale.y,
          home.y * town.map.size + home.x,
        ];
      });
      const ask = async () => {
        await page.mouse.click(x, y, { button: 'right' });
        await page.evaluate(() => step());
      };
      await ask();
      const card = page.locator('#card.talking.open');
      await card.waitFor();
      const title = await card.locator('h1').innerText();
      ok(title.includes('·'), title);
      equal(await card.getAttribute('aria-labelledby'), 'card-name');
      equal(await card.getAttribute('aria-describedby'), 'card-quote');
      equal(await card.locator('[aria-live=polite] blockquote').count(), 1);
      const face = await card.locator('svg.face').innerHTML();
      const checkSize = async () => {
        const result = await page.evaluate(() => {
          const card = document.getElementById('card')!;
          const { left, right, top, bottom } = card.getBoundingClientRect();
          const { view } = game;
          const { box } = view.figures.get(9001)!;
          const { world } = view;
          const px = world.x + box.x * world.scale.x;
          const py = world.y + box.y * world.scale.y;
          const scale = world.scale.x;
          const controls = Array.from(card.querySelectorAll('button'), (b) => [
            b.offsetWidth,
            b.offsetHeight,
          ]).filter(([w, h]) => w || h);
          return {
            visible:
              left >= 0 &&
              top >= 0 &&
              right <= innerWidth &&
              bottom <= innerHeight &&
              card.scrollWidth <= card.clientWidth,
            clear:
              py + 4 * scale <= top ||
              py - 46 * scale >= bottom ||
              px - 16 * scale >= right ||
              px + 16 * scale <= left,
            controls,
            face: card.querySelector('svg.face')!.getBoundingClientRect().width,
          };
        });
        ok(result.visible && result.clear && result.face >= 110, JSON.stringify(result));
        for (const [w, h] of result.controls) ok(w >= 44 && h >= 44, JSON.stringify(result));
      };
      await checkSize();
      equal(await card.locator('.book-help').count(), 1);
      ok(await page.locator('#speaker-mark').isVisible());
      const rect = (await card.boundingBox())!;
      if (width === 900) {
        equal(rect.width, (await page.locator('#panel').boundingBox())!.width);
        ok(await card.locator('.back').isVisible());
      } else ok(rect.width <= 490 && rect.width >= 470);
      if (width >= 1180) ok(rect.x > x || rect.x + rect.width < x);
      await page.evaluate(async () => {
        await artIsHere();
        step();
        game.view.app.render();
      });
      if (process.env.TALK_SHOTS)
        await page.screenshot({ path: `/private/tmp/senate-talk-round2-${width}.png` });
      // Use the real face, footer, type and window to measure even the longest lines.
      const lines = [
        ...Object.values(ANSWERS).flatMap((r) => Object.values(r).flat()),
        ...Object.values(AT_HOME).flat(),
        ...Object.values(CARTERS),
        ...Object.values(FULL_STORE),
        ...Object.values(GOODBYE),
      ];
      const overflow = await page.evaluate((lines) => {
        const card = document.getElementById('card')!;
        const quote = document.getElementById('card-quote')!;
        const before = quote.textContent;
        const tooBig = lines.find((line) => {
          quote.textContent = `“${line}”`;
          return (
            card.scrollWidth > card.clientWidth ||
            (innerWidth <= 1000
              ? card.scrollHeight > card.clientHeight
              : card.offsetHeight > (innerHeight - 152) / 2)
          );
        });
        quote.textContent = before;
        return tooBig;
      }, lines);
      equal(overflow, undefined);
      // The clerk's longest lines are about those who visit a temple.
      const wide = await page.evaluate((facts) => {
        const card = document.getElementById('card')!;
        const fact = card.querySelector('footer span')!;
        const before = fact.textContent;
        const tooBig = facts.find((line) => {
          fact.textContent = line;
          return (
            card.scrollWidth > card.clientWidth ||
            (innerWidth <= 1000
              ? card.scrollHeight > card.clientHeight
              : card.offsetHeight > (innerHeight - 152) / 2)
          );
        });
        fact.textContent = before;
        return tooBig;
      }, Object.values(STRANGER_CARD));
      equal(wide, undefined);
      const said = new Set<string>();
      for (const action of ['first', 'again', 'Enter', 'Space']) {
        if (action === 'again') await ask();
        else if (action !== 'first') await page.keyboard.press(action);
        const line = await card.locator('blockquote').innerText();
        ok(/^“.+”$/.test(line) && !said.has(line), line);
        said.add(line);
        equal(await card.locator('h1').innerText(), title);
        equal(await card.locator('svg.face').innerHTML(), face);
        equal(await card.locator('footer span').innerText(), 'No food at home');
        await checkSize();
      }
      await page.keyboard.press('Escape');
      equal(await card.count(), 0);
      ok(await page.locator('#speaker-mark').isHidden());
      await ask();
      equal(await card.locator('blockquote').innerText(), [...said][0]);
      for (let turn = 1; turn <= 12; turn++) {
        await page.keyboard.press('Enter');
        equal(await card.locator('blockquote').innerText(), [...said][turn % 4]);
      }
      if (width === 900) {
        // A delivery makes the existing quote false even before the next monthly count.
        await page.evaluate(() => {
          game.town.bld(game.town.state.walkers[0].bld)!.got.food = 1;
          game.refresh();
        });
        ok((await card.locator('footer span').innerText()) !== 'No food at home');
        await page.keyboard.press('Escape');
        await page.evaluate((year) => {
          game.town.state.tick += year;
          game.town.bld(game.town.state.walkers[0].bld)!.got.food = 0;
          game.refresh();
        }, 12 * MONTH);
        await ask();
        equal(await card.locator('footer span').innerText(), 'No food at home');
        ok(said.has(await card.locator('blockquote').innerText()));
      }
      await page.evaluate(() => {
        const { view } = game;
        view.world.y += 165;
        step();
      });
      await checkSize();
      const show = card.getByRole('button', { name: 'Show me' });
      if (width === 1440) await show.click();
      else await show.tap();
      equal(await card.count(), 0);
      equal(await page.evaluate(() => game.view.markedTile), tile);
    };
  }
  checks['talk: a cart can cross the window at double size while the town runs'] = async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    const [x, y] = await page.evaluate(() => {
      const { town, view } = freeTown();
      const family = town.state.blds.find((b) => b.kind === 'family')!;
      town.state.walkers = [
        {
          id: 9002,
          job: 'cart',
          bld: family.id,
          path: row(16, 24, 7),
          i: 0,
          t: 0,
          wait: 0,
          carry: 'grain',
          units: 40,
        },
      ];
      view.centre(town, 16, 24);
      step();
      step();
      const { box } = view.figures.get(9002)!;
      return [view.world.x + box.x * view.world.scale.x, view.world.y + (box.y - 12) * view.world.scale.y];
    });
    await page.mouse.click(x, y, { button: 'right' });
    await page.evaluate(() => step());
    await page.locator('#card.talking.open').waitFor();
    const result = await page.evaluate(() => {
      const { view, town } = game;
      const { world } = view;
      const { box } = view.figures.get(9002)!;
      const start = town.state.tick;
      const oldX = box.x;
      game.setSpeed(1);
      world.scale.set(2);
      for (let y = 130; y <= 550; y += 10) {
        world.position.set(380 - 2 * box.x, y - 2 * box.y);
        step(50);
        const { left, right, top, bottom } = document.getElementById('card')!.getBoundingClientRect();
        const feet = world.y + 2 * box.y;
        const pin = document.getElementById('speaker-mark')!.getBoundingClientRect();
        if (
          Math.abs(pin.left + pin.width / 2 - (world.x + 2 * box.x)) > 1 ||
          Math.abs(pin.bottom - (feet - 104)) > 12
        )
          return { pin: pin.bottom, feet };
        const centre = world.x + 2 * box.x;
        if (
          top < 0 ||
          bottom > innerHeight ||
          (left < centre + 48 && right > centre - 48 && top < feet + 48 && bottom > feet - 104)
        )
          return { top, bottom, feet };
      }
      return town.state.tick > start && oldX !== box.x;
    });
    equal(result, true, JSON.stringify(result));
    await page.locator('#card [data-do=card-walk]').click();
    ok(await page.evaluate(() => !!game.view.follow));
    ok(await page.locator('#speaker-mark').isHidden());
  };
  checks['talk: what somebody said stays in this window, and the mark goes wherever the card goes'] =
    async () => {
      const page = await newTown({ viewport: { width: 900, height: 640 } });
      const [x, y] = await page.evaluate(() => {
        const { town, view } = freeTown();
        const temple = town.state.blds.find((b) => b.kind === 'family')!;
        town.state.walkers = [
          { id: 9004, job: 'merchant', bld: temple.id, path: row(16, 24, 3), i: 0, t: 0, wait: 9000 },
        ];
        view.centre(town, 16, 24);
        step();
        step();
        const { box } = view.figures.get(9004)!;
        return [view.world.x + box.x * view.world.scale.x, view.world.y + (box.y - 12) * view.world.scale.y];
      });
      await page.mouse.click(x, y, { button: 'right' });
      await page.evaluate(() => step());
      await page.locator('#card.talking.open').waitFor();
      equal(
        await page.evaluate(() => Object.keys(localStorage).filter((key) => /heard/.test(key)).length),
        0,
      );
      // The left click has the same voice, and goes on where the card stopped.
      const voice = Object.values(ANSWERS.merchant).flat();
      const onCard = (await page.locator('#card blockquote').innerText()).slice(1, -1);
      ok(voice.includes(onCard), onCard);
      await page.keyboard.press('Escape');
      await page.mouse.click(x, y);
      const onPanel = await page.locator('#info blockquote').innerText();
      ok(voice.includes(onPanel) && onPanel !== onCard, onPanel);
      // His news is over while the panel is open.
      await page.evaluate(() => {
        const { town } = game;
        town.state.freePlay!.fire = { month: town.month() - 99, id: town.state.blds[0].id };
        game.refresh();
      });
      const onFire = await page.locator('#info blockquote').innerText();
      ok(ANSWERS.merchant.fire.includes(onFire), onFire);
      await page.evaluate(() => {
        delete game.town.state.freePlay!.fire;
        game.refresh();
      });
      ok(!ANSWERS.merchant.fire.includes(await page.locator('#info blockquote').innerText()));
      await page.keyboard.press('Escape');
      await page.mouse.click(x, y, { button: 'right' });
      await page.evaluate(() => step());
      const mark = page.locator('#speaker-mark');
      ok(await mark.isVisible());
      // A fight puts all panels away, and its class is all that it gives the page.
      await page.evaluate(() => document.body.classList.add('fights'));
      ok(await page.locator('#card').isHidden());
      ok(await mark.isHidden(), 'the mark in a fight');
      await page.evaluate(() => document.body.classList.remove('fights'));
      // He goes home while he speaks.
      await page.evaluate(() => {
        game.town.state.walkers = [];
        step();
        game.refresh();
        step();
      });
      ok(!(await page.locator('#card.open').count()) && (await mark.isHidden()));
    };
  for (const action of ['home', 'round'] as const) {
    checks[`talk: the quiet card opens the right ${action}`] = async () => {
      const page = await newTown({ viewport: { width: 900, height: 640 }, hasTouch: true });
      const [x, y, target] = await page.evaluate((action) => {
        const { town, view } = freeTown();
        const b = town.place(action === 'round' ? 'watch' : 'plot', 10, 25)!;
        const beat = town.addBeat(row(14, 24, 4))!;
        b.site = 0;
        if (action === 'home') Object.assign(b, { live: true, floors: 2, family: 0 });
        town.rebuild();
        for (const item of town.state.blds) item.staffed = true;
        b.at.water = b.id;
        b.at.shrine = b.id;
        town.state.walkers = [
          {
            id: 9006,
            job: action === 'round' ? 'round' : 'resident',
            bld: b.id,
            beat: action === 'round' ? beat.id : undefined,
            path: row(16, 24, 3),
            i: 0,
            t: 0,
            wait: 9000,
          },
        ];
        view.centre(town, 16, 24);
        step();
        step();
        const { box } = view.figures.get(9006)!;
        return [
          view.world.x + box.x * view.world.scale.x,
          view.world.y + (box.y - 14) * view.world.scale.y,
          action === 'home' ? b.id : beat.id,
        ];
      }, action);
      await page.mouse.click(x, y, { button: 'right' });
      await page.evaluate(() => step());
      const button = page.locator(`#card [data-do=card-${action}]`);
      for (let i = 0; i < 12 && !(await button.count()); i++) await page.keyboard.press('Space');
      await button.tap({ timeout: 3000 });
      equal(
        await page.evaluate((a) => (a === 'home' ? game.view.chosen.bld : game.view.chosen.beat), action),
        target,
      );
      ok(await page.locator('#speaker-mark').isHidden());
    };
  }
  for (const pageName of ['money', 'food'] as const) {
    checks[`talk: follow a report to the ${pageName} page`] = async () => {
      const page = await newTown({ viewport: { width: 900, height: 640 }, hasTouch: true });
      const [x, y] = await page.evaluate((name) => {
        const { town, view } = freeTown();
        const home = town.place('plot', 10, 25)!;
        Object.assign(home, { site: 0, live: true, floors: 2 });
        const family = town.state.blds.find((b) => b.kind === 'family')!;
        town.rebuild();
        town.state.walkers = [
          { id: 9003, job: 'merchant', bld: family.id, path: row(16, 24, 3), i: 0, t: 0, wait: 9000 },
        ];
        if (name === 'food') {
          for (const b of town.state.blds) b.stock = {};
        } else {
          town.state.freePlay!.loans = { owe: { left: 87, months: 3, part: 29, missed: 0 } };
          home.at.water = family.id;
          for (const b of town.state.blds) b.staffed = true;
        }
        view.centre(town, 16, 24);
        step();
        step();
        const { box } = view.figures.get(9003)!;
        return [view.world.x + box.x * view.world.scale.x, view.world.y + (box.y - 12) * view.world.scale.y];
      }, pageName);
      await page.mouse.click(x, y, { button: 'right' });
      await page.evaluate(() => step());
      const fact = await page.locator('#card.talking.open footer span').innerText({ timeout: 3000 });
      ok(pageName === 'food' ? fact.includes('Food for') : fact.includes('87 coins'), fact);
      await page.locator('#card [data-do=card-show]').tap();
      equal(
        await page.locator('#ledger nav [aria-pressed=true]').getAttribute('data-page', { timeout: 3000 }),
        pageName,
      );
      ok(await page.locator('#speaker-mark').isHidden());
    };
  }
  return checks;
}
