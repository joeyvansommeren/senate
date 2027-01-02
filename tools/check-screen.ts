// bun run build && bun tools/check-screen.ts
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { openBrowser } from './browser';
import { checkTruth } from './check-screen-truth';
import { firstSaga } from './screenScenes';
import { beginScreen, freeScreen, grownSave, ready, sizes } from './screenTown';
import { visits } from './screenVisits';

declare const game: {
  town: Town;
  setSpeed(n: number): void;
  refresh(): void;
  tool: string;
  view: View;
  setTool(name: string): void;
};
const subjects = 'today homes water safety food work trade money gods gardens shows works'.split(' ');
const save = process.argv[2] ? await Bun.file(process.argv[2]).text() : grownSave();
const browser = await openBrowser();
const errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  const key = (name: string) => page.keyboard.press(name);
  const tabs = () =>
    page.locator('[role=tab]').evaluateAll((tabs) => tabs.map((b) => b.getAttribute('data-group')));
  const hand = () => page.evaluate(() => game.tool);
  const tab = (name: string) => page.locator(`#tab-${name}`).click();
  const layout = async (label: string) => {
    const wrong = await page.evaluate(() => {
      const issues: string[] = [];
      const box = (id: string) => document.getElementById(id)!;
      const rail = box('rail');
      const stats = box('bar').querySelector('.stats')!;
      if (stats.scrollWidth > stats.clientWidth + 1)
        issues.push(`clipped totals ${stats.scrollWidth}/${stats.clientWidth}`);
      if (box('plans').scrollWidth > box('plans').clientWidth + 1) issues.push('clipped bar');
      const subject = box('panel').dataset.subject!;
      if (
        innerHeight < 740 &&
        ['food', 'trade', 'gods', 'gardens'].includes(subject) &&
        !box('subject-list').querySelector('.order-detail')
      ) {
        const tray = box('subject-list').getBoundingClientRect();
        const visible = [...box('subject-list').querySelectorAll('[data-tool]')].filter(
          (el) => el.getBoundingClientRect().bottom <= tray.bottom + 0.1,
        );
        if (visible.length < 6) issues.push(`only ${visible.length} tools`);
      }
      if (rail.scrollHeight > rail.clientHeight + 1) issues.push('scrolling strip');
      if (box('panel').getBoundingClientRect().left < innerWidth * 0.6)
        issues.push('less than 60% for the map');
      if (box('plans').querySelectorAll('button').length !== 8) issues.push('incomplete bar');
      for (const el of document.querySelectorAll<HTMLElement>(
        '#tools *,#plans,#plans *,#guide .task,#guide footer button,#bar button',
      )) {
        if (!el.offsetWidth || el.closest('[hidden]')) continue;
        const r = el.getBoundingClientRect();
        const name = el.id || el.dataset.tool || el.dataset.do || el.className || el.tagName;
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && el.textContent)
          issues.push(`${name} width ${el.scrollWidth}/${el.clientWidth}`);
        if (el.matches('button,[role=tab]') && (r.width < 43.99 || r.height < 43.99))
          issues.push(`${name} small ${r.width}x${r.height}`);
        if (
          el.matches('#guide .task,#guide footer button,#plans button,[role=tab]') &&
          (r.bottom > innerHeight + 0.1 || r.top < 0 || r.right > innerWidth + 0.1 || r.left < 0)
        )
          issues.push(`${name} outside`);
        if (
          el.matches('#guide .task,#guide footer button') &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
          issues.push(`${name} hidden`);
      }
      return issues;
    });
    if (wrong.length) errors.push(`${label} ${wrong.join(', ')}`);
  };
  await beginScreen(page);
  deepEqual(await tabs(), ['today', 'story']);
  await layout('story');
  await freeScreen(page);
  deepEqual(await tabs(), ['today', 'homes', 'water']);
  await layout('new');
  await page.click('[data-do=all-subjects]');
  ok((await tabs()).includes('safety'));
  await freeScreen(page, save);
  if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
  deepEqual(await tabs(), subjects);
  await page.focus('#tab-today');
  await key('ArrowDown');
  await key('Enter');
  equal(await page.locator('#tab-homes').getAttribute('aria-selected'), 'true');
  await key('End');
  await key('Enter');
  equal(await page.locator('#tab-works').getAttribute('aria-selected'), 'true');
  await key('r');
  await ready(page);
  equal(await hand(), 'round');
  ok(await page.evaluate(() => game.view.drawing));
  await key('r');
  equal(await hand(), 'hand');
  await page.evaluate(() => game.setTool('greatArch'));
  await key('r');
  equal(await hand(), 'greatArch');
  await key('Escape');
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await ready(page);
    for (const name of subjects) {
      await tab(name);
      if (name === 'gods') {
        await ready(page);
        equal(await page.locator('#subject-list .god .face img').count(), 8);
      }
      await layout(`${width} ${name}`);
      equal(await page.locator('#panel').getAttribute('aria-labelledby'), `tab-${name}`);
      equal(await page.locator('#subject-foot .report-link').count(), name === 'gardens' ? 0 : 1);
      if (name === 'today') {
        equal(await page.locator('#subject-list [data-tool]').count(), 0);
        ok((await page.locator('#subject-list .promise').first().innerText()).includes('June'));
      } else {
        const n = await page.locator('.facts > *').count();
        ok(n >= 1 && n <= 5);
        if (width === 1440 && name !== 'gardens') {
          const link = page.locator('#subject-foot .report-link');
          const door = await link.getAttribute('aria-label');
          await link.click();
          equal(await page.locator('#ledger').getAttribute('aria-label'), door);
          equal(await page.locator('#ledger nav [aria-pressed=true] span').innerText(), door);
          equal(await page.locator('#ledger .report-facts').count(), 0);
          await key('Escape');
        }
      }
    }
    ok((await page.locator('#tabs [data-waits=true] .paint').count()) <= 3);
    equal(await page.isVisible('#small'), height >= 740);
    for (const [name, n] of [
      ['labour', '8'],
      ['meals', '9'],
      ['worship', '0'],
    ]) {
      await key(n);
      await ready(page);
      equal(await page.evaluate(() => game.view.lens), name);
      ok(await page.evaluate(() => game.view.layers.drinking.visible && game.view.layers.drinking.width > 0));
      ok(await page.isVisible('#legend li'));
      await key(n);
    }
    await tab('water');
    await page.evaluate(() => {
      game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === 'plot' && b.live)!.id };
      game.refresh();
    });
    ok(await page.isVisible('#info'));
    if (width === 900) {
      ok(!(await page.isVisible('#panel')));
      equal((await page.locator('#info').boundingBox())!.x, (await page.locator('#panel').boundingBox())!.x);
      await page.click('#info .back');
    } else await key('Escape');
    ok(await page.isVisible('#panel'));
    await page.click('[data-lens=drinking]');
    await ready(page);
    ok(await page.evaluate(() => game.view.layers.drinking.visible && game.view.layers.drinking.width > 0));
    equal(await page.locator('#legend li').count(), 4);
    await key('7');
    const left = (await page.locator('#panel').boundingBox())!.x;
    await page.click('#subject-list [data-tool=fountain]');
    equal(await hand(), 'fountain');
    for (const x of [Math.floor(left * 0.68), left - 3]) {
      const y = height / 2;
      await page.mouse.move(x, y);
      await ready(page);
      ok(
        await page.evaluate(
          ([x, y]) =>
            document.elementFromPoint(x, y) === game.view.app.canvas &&
            game.view.hints.ghost?.kind === 'fountain',
          [x, y],
        ),
        `${width} held at ${x}`,
      );
      equal((await page.locator('#panel').boundingBox())!.x, left);
    }
    await page.click('#subject-list [data-tool=well]');
    equal(await hand(), 'well');
    await key('p');
    ok(await page.locator('#panel').isHidden());
    ok(await page.locator('#rail').isVisible());
    await key('p');
    await key('Escape');
    await key('t');
    await layout(`${width} find`);
    await key('Escape');
    await visits(page);
    console.log('Checked', width, height);
  }
  await page.evaluate(() => game.setSpeed(1));
  await page.click('[data-do=italy]');
  const paused = await page.evaluate(() => game.town.state.tick);
  await page.waitForSelector('#screen-italy .land');
  await page.evaluate(async () => {
    for (let frame = 0; frame < 12; frame++) await new Promise(requestAnimationFrame);
  });
  equal(await page.evaluate(() => game.town.state.tick), paused);
  await page.evaluate(() => game.setSpeed(0));
  const who = await page.evaluate(() => game.town.state.freePlay!.order!.partner);
  await page.click(`#screen-italy .landscape [data-partner=${who}]`);
  ok(await page.isVisible('#screen-italy article dl'));
  await page.click('[data-do=italy-order]');
  ok(await page.isVisible('#ledger .year-order'));
  await key('Escape');
  await key('j');
  ok(await page.isVisible('#screen-italy'));
  await key('j');
  ok(!(await page.isVisible('#screen-italy')));
  for (const [word, result] of [
    ['tax', 'money'],
    ['wool', 'sheep'],
    ['bridge', 'street'],
  ]) {
    await key('t');
    await page.fill('#subject-list input', word);
    await key('Enter');
    if (word === 'tax') equal(await page.locator('#panel').getAttribute('data-subject'), result);
    else equal(await hand(), result);
    await key('Escape');
  }
  await tab('today');
  if (await page.isVisible('[data-do=more-trouble]')) {
    await page.click('[data-do=more-trouble]');
    equal(await page.getAttribute('[data-do=more-trouble]', 'aria-expanded'), 'true');
  }
  await tab('water');
  await page.click('[data-do=water-tour]');
  ok(await page.isVisible('#info .tour'));
  await key('Escape');
  // The two compact controls and their full pages must read the same orders.
  await tab('money');
  const rate = page.locator('#subject-list [data-change=tax-rate][value=light]').first();
  const of = await rate.getAttribute('data-class');
  await rate.check();
  await page.click('#subject-foot .report-link');
  ok(await page.locator(`#ledger [data-class="${of}"][value=light]`).isChecked());
  await key('Escape');
  await tab('trade');
  await page.click('[data-list=goods]');
  const good = page.locator('#subject-list [data-do=open-good]').first();
  await good.click();
  const partner = page.locator('#subject-list [data-change=trade]:enabled').first();
  const name = await partner.getAttribute('data-partner');
  const was = await partner.isChecked();
  await partner.click();
  await layout('orders');
  await page.click('#subject-foot .report-link');
  equal(await page.locator(`#ledger [data-change=trade][data-partner="${name}"]`).first().isChecked(), !was);
  await key('Escape');
  await tab('today');
  await page.locator('#subject-list .promise').first().click();
  ok(await page.locator('#ledger .year-order').first().isVisible());
  await key('Escape');
  await checkTruth(page);
  await firstSaga(page);
  const aim = page.locator('#subject-foot .aim');
  ok((await aim.innerText()).includes('Fish in a year'));
  ok((await aim.innerText()).includes('November'));
  ok(
    await aim.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth + 1 &&
        el.getBoundingClientRect().right <= document.getElementById('rail')!.getBoundingClientRect().left + 1,
    ),
  );
  deepEqual(errors, []);
} finally {
  await browser.close();
}
