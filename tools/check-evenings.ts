// Run with bun run check-page evening --at-once=1. The clock moves only when a check asks.
import { equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

declare const game: { town: Town; view: View; open(map: string, fresh?: boolean): void; refresh(): void };
declare function freeTown(): typeof game;
declare function row(x: number, y: number, count: number): number[];
declare function step(ms?: number): void;
declare function act(name: string): void;
declare function turnPage(name: string): void;

type Check = (page: Page) => Promise<void>;
const views: Record<string, Check> = {};

export function eveningChecks(start: () => Promise<Page>) {
  return Object.fromEntries(
    Object.entries(views).map(([name, check]) => [`evening ${name}`, async () => check(await start())]),
  );
}

/** With PICTURES=<folder> each view leaves its picture there. SIZE=1440x900 looks at it in another window. */
const { PICTURES, SIZE = '900x640' } = process.env;
export const [width, height] = SIZE.split('x').map(Number);
let pictures = 0;
async function fits(page: Page, selector: string) {
  if (PICTURES) await page.screenshot({ path: `${PICTURES}/${SIZE}-${++pictures}.png` });
  const panel = page.locator(selector);
  await panel.waitFor({ state: 'visible' });
  ok(
    await panel.evaluate((box) => {
      const rect = box.getBoundingClientRect();
      return (
        rect.left >= 0 &&
        rect.top >= 0 &&
        rect.right <= innerWidth &&
        rect.bottom <= innerHeight &&
        box.scrollWidth <= box.clientWidth + 1 &&
        box.scrollHeight <= box.clientHeight + 1
      );
    }),
    await panel.innerText(),
  );
}

/** In a large window the guide is always open. */
async function openGuide(page: Page) {
  const button = page.locator('#guide .guide-fold:visible');
  if ((await button.count()) && (await button.getAttribute('aria-expanded')) === 'false')
    await button.click();
}

views['1 cart limit'] = async (page) => {
  const end = await page.evaluate(() => {
    const { town, view } = freeTown();
    town.pave([...row(17, 25, 1), ...row(2, 26, 16).reverse(), ...row(2, 27, 1), ...row(2, 28, 16)]);
    const shop = town.place('food', 17, 29)!;
    shop.site = 0;
    for (const x of [14, 12, 10, 8])
      Object.assign(town.place('plot', x, 29)!, { floors: 3, live: true, site: 0 });
    town.rebuild();
    view.chosen = { bld: shop.id };
    game.refresh();
    step();
    return row(11, 24, 1)[0];
  });
  const button = page.locator('#info [data-do=show-place]');
  ok((await page.locator('#info .state').innerText()).includes('43 tiles'));
  equal((await button.innerText()).trim(), '3 too far');
  await fits(page, '#info .state');
  // A long list of goods can scroll. Its first remedy must be visible without scrolling.
  ok(
    await button.evaluate(
      (b) => b.getBoundingClientRect().bottom <= b.closest('#info')!.getBoundingClientRect().bottom,
    ),
  );
  await button.click();
  equal(await page.evaluate(() => game.view.markedTile), end);
  ok(await page.evaluate(() => game.view.marks.labels.includes('Carts reach this far')));
};
views['2 hungry door'] = async (page) => {
  const id = await page.evaluate(() => {
    const { town, view } = freeTown();
    const home = town.place('plot', 12, 25)!;
    Object.assign(home, { site: 0, live: true, floors: 2, hungry: 2 });
    const shop = town.place('food', 15, 25)!;
    Object.assign(shop, { site: 0, stock: { grain: 2, fish: 3 } });
    town.rebuild();
    view.chosen = { bld: home.id };
    game.refresh();
    step();
    return shop.id;
  });
  const text = await page.locator('#info .cause').innerText();
  ok(text.includes('Food shop') && text.includes('5 units'), text);
  await fits(page, '#info');
  await page.click(`#info [data-do=show-building][data-id="${id}"]`);
  equal(await page.evaluate(() => game.view.chosen.bld), id);
  const place = await page.evaluate((id) => {
    const { town } = game;
    const missed = town.place('plot', 28, 25)!;
    Object.assign(missed, { site: 0, live: true, floors: 2, hungry: 1 });
    town.state.freePlay!.seen.push('step-decent');
    town.bld(id)!.stock = {};
    town.setAuto(false);
    for (const beat of [...town.state.beats]) town.dropBeat(beat.id);
    town.addBeat([...row(10, 24, 8), ...row(11, 24, 6).reverse()]);
    town.rebuild();
    game.refresh();
    return missed.y * town.map.size + missed.x;
  }, id);
  await openGuide(page);
  await page.click('#guide [data-do=show-place]');
  equal(await page.evaluate(() => game.view.markedTile), place);
};
views['3 no room'] = async (page) => {
  await page.evaluate(() => {
    const { town } = freeTown();
    for (const x of [10, 12, 14])
      Object.assign(town.place('plot', x, 25)!, { live: true, site: 0, floors: 1, q: 1 });
    town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
    town.state.freePlay!.seen.push('step-decent');
    town.map.terrain.fill(14); // No buildable tile left in this visitor's valley.
    town.rebuild();
  });
  await openGuide(page);
  for (const act of ['fountain', 'shrine']) {
    await page.evaluate((act) => {
      game.town.state.freePlay!.corner = { act, month: 0 };
      game.refresh();
    }, act);
    const task = await page.locator('#guide .task').textContent();
    // No ground is left, so he names the house that makes room.
    ok(task?.includes(act) && task.includes('Remove this home'), task ?? '');
    await fits(page, '#guide');
  }
};
views['4 wages and taxes'] = async (page) => {
  const tile = await page.evaluate(() => {
    const { town } = freeTown();
    const store = town.place('store', 10, 21)!;
    Object.assign(store, { site: 0, stock: { clay: 160 } });
    // The only pit rests when the clay of a whole year lies in the store.
    town.state.tick = 13 * 840;
    town.state.flows.clay = { made: [40], used: [40] };
    town.pave(Array.from({ length: 6 }, (_, i) => (23 - i) * town.map.size + 4));
    const pit = town.place('claypit', 5, 18)!;
    pit.site = 0;
    town.rebuild();
    pit.staffed = true;
    town.state.freePlay!.trade.orders.pisae.pottery = { kind: 'sell', loads: 1 };
    store.staffed = true;
    town.state.freePlay!.seen.push('step-decent');
    town.state.money = -499;
    game.refresh();
    return pit.y * town.map.size + pit.x;
  });
  await openGuide(page);
  const task = await page.locator('#guide .task').innerText();
  ok(task.includes('8 coins') && task.includes('month'), task);
  await fits(page, '#guide');
  await page.click('#guide [data-do=show-place]');
  equal(await page.evaluate(() => game.view.markedTile), tile);
};
views['5 smoke before planting'] = async (page) => {
  await page.evaluate(() => {
    const { town } = freeTown();
    const home = town.place('plot', 12, 25)!;
    Object.assign(home, { site: 0, live: true, floors: 1 });
    town.rebuild();
    const free = town.state.freePlay!;
    free.fire = { id: home.id, month: 0 };
    const add = (key: string, kind: 'hint' | 'important', text: string) => {
      free.wall.push({ key, kind, tick: 0, text, place: home.y * town.map.size + home.x });
      town.news.push({ what: 'notice', id: 0, key });
      step();
    };
    add('gardens', 'hint', 'Plant here.');
    add('fire-smell', 'important', 'Smoke.');
  });
  const words = await page.locator('#notice').innerText();
  ok(!words.includes('Plant here') && words.includes('80 coins') && words.includes('BCE'), words);
  await fits(page, '#notice .box');
  await page.evaluate(() => {
    game.town.state.freePlay!.fire = undefined;
    act('close-notice');
    step();
  });
  ok((await page.locator('#notice').innerText()).includes('Plant here.'));
};
views['6 withdrawn grain price'] = async (page) => {
  await page.evaluate(() => {
    const { town } = freeTown();
    const free = town.state.freePlay!;
    town.place('granary', 20, 25)!.site = 0;
    town.state.tick = 23960;
    free.wall.push(
      { key: 'news-army--25', kind: 'news', tick: 23540, text: 'Grain may cost 35 coins.' },
      {
        key: 'news-army--25-ends',
        kind: 'news',
        tick: 23960,
        text: 'Grain costs 30 coins a load here. The soldiers buy theirs in another town.',
      },
    );
    game.refresh();
  });
  await page.keyboard.press('d');
  const text = await page.locator('#screen-wall .painted').innerText();
  equal(text.match(/30 coins/g)?.length, 1);
  ok(text.includes('another town') && !text.includes('35 coins'), text);
  await page.keyboard.press('Escape');
  await page.evaluate(() => turnPage('goods'));
  const reason = page.locator('#ledger .withdrawn');
  ok((await reason.innerText()).includes('another town'));
  await fits(page, '#ledger');
};
views['7 fifth home'] = async (page) => {
  const id = await page.evaluate(() => {
    const { town } = freeTown();
    const homes = [8, 10, 12, 14].map((x) => town.place('plot', x, 25)!);
    for (const home of homes) Object.assign(home, { site: 0, live: true, q: 3, floors: 1 });
    const near = homes[3];
    Object.assign(near, { q: 2, family: 3 });
    town.state.freePlay!.rank = town.state.freePlay!.rankSeen = 3;
    town.rebuild();
    turnPage('goals');
    return near.id;
  });
  const label = await page.locator('#ledger [data-step=homes]').innerText();
  ok(label.includes('Annii') && label.includes('Needs water') && label.includes('3 of 5'), label);
  await fits(page, '#ledger');
  await page.click('#ledger .rank [data-do=show-building]');
  equal(await page.evaluate(() => game.view.chosen.bld), id);
  await fits(page, '#info');
};
views['8 missing tax'] = async (page) => {
  await page.evaluate(() => {
    const { town } = freeTown();
    town.state.freePlay!.coin = { state: 'short', since: 0 };
    town.state.tick = 2 * 840 + 1;
    town.state.coins = { taxes: [...Array(9).fill(0), 95, 95, 0] };
    turnPage('goals');
  });
  await page.click('#ledger [data-do=coin]');
  const cost = await page.locator('#screen-coin .dim').innerText();
  ok(cost.includes('10 coins') && cost.includes('10 months'), cost);
  await fits(page, '#screen-coin');
  await page.click('#screen-coin [data-do=wait-coin]');
  await page.evaluate(() => {
    game.town.state.tick = 12 * 840 + 640;
    game.town.state.freePlay!.coin = { state: 'passed', since: 12 };
    game.refresh();
  });
  await page.click('#ledger [data-do=coin]');
  equal(await page.locator('#screen-coin .dim').count(), 0);
};
views['9 quiet garden'] = async (page) => {
  await page.evaluate(() => {
    freeTown();
    game.refresh();
  });
  const open = async () => {
    await openGuide(page);
  };
  await open();
  const fold = page.locator('#guide [data-do=fold-rank]');
  await fold.click();
  equal(await page.locator('#guide .writer').count(), 0);
  await page.evaluate(() => {
    dispatchEvent(new Event('pagehide'));
    game.open('arretium-open');
    step();
  });
  await open();
  equal(await fold.getAttribute('aria-expanded'), 'false');
  await page.evaluate(() => {
    const { town } = game;
    const home = town.place('plot', 12, 25)!;
    Object.assign(home, { site: 0, live: true, floors: 2, hungry: 1 });
    town.state.freePlay!.fire = { id: home.id, month: 0 };
    town.state.money = -1;
    game.refresh();
  });
  const alert = await page.locator('#guide .warnings').innerText();
  for (const word of ['Fire', 'Hunger', 'Debt']) ok(alert.includes(word), alert);
  await fits(page, '#guide');
  const folded = page.locator('#guide .guide-fold:visible');
  if (!(await folded.count())) return;
  await folded.click();
  ok((await folded.innerText()).includes(alert));
};
views['order without a store'] = async (page) => {
  await page.evaluate(() => {
    game.open('comum', true);
    const { town } = game;
    town.state.tick = 48 * 840 + 200;
    const free = town.state.freePlay!;
    free.trade.year = -23;
    free.order = { partner: 'mediolanum', good: 'fish', units: 20, sent: 0, due: 57, state: 'asked' };
    free.queue = [];
    game.refresh();
    turnPage('goods');
  });
  const order = page.locator('#ledger .year-order').first();
  const answers = order.locator('[data-do=answer-order]');
  equal(await answers.count(), 3);
  equal(await page.locator('#guide [data-do=answer-order]').count(), 0);
  await answers.last().click();
  equal(await answers.count(), 2);
  const lines = await order.locator('p').allTextContents();
  ok(lines.length <= 4 && lines.some((line) => line.includes('1 June')), lines.join(' '));
  ok((await order.locator('p.warn').innerText()).includes('Fish is our food too.'));
};
views['10 failing bed'] = async (page) => {
  const tile = await page.evaluate(() => {
    const { town } = freeTown();
    const free = town.state.freePlay!;
    free.pieces = Array.from({ length: 48 }, (_, i) => ({
      id: i + 1,
      kind: 'roses',
      tile: (20 + Math.floor(i / 12)) * town.map.size + 10 + (i % 12),
      ...(i < 35 && { tended: 0 }),
    }));
    town.rebuild();
    game.refresh();
    step();
    return free.pieces[35].tile;
  });
  if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
  await page.click('[data-group=gardens]');
  const button = page.locator('#subject-list [data-do=visit-garden]');
  const label = await page.locator('#subject-list [data-key=garden-visit]').innerText();
  ok(label.includes('35 of 48') && label.includes('No gardener'), label);
  await fits(page, '#subject-list [data-key=garden-visit]');
  await button.click();
  equal(await page.evaluate(() => game.view.chosen.piece), 36);
  equal(await page.evaluate(() => game.view.markedTile), tile);
  ok((await page.locator('#info').innerText()).includes('No gardener has time'));
  await fits(page, '#info');
};
views['supper before and after a shortcut'] = async (page) => {
  const shop = await page.evaluate(() => {
    const { town, view } = freeTown();
    town.pave([...row(17, 25, 1), ...row(2, 26, 16).reverse(), ...row(2, 27, 1), ...row(2, 28, 16)]);
    const shop = town.place('food', 17, 29)!;
    shop.site = 0;
    for (const x of [14, 12, 10, 8]) {
      const door = town.place('plot', x, 29)!;
      Object.assign(door, { floors: 3, live: true, site: 0 });
      if (x === 14) view.chosen = { bld: door.id };
    }
    town.rebuild();
    for (let i = 0; i < 280; i++) town.step();
    game.refresh();
    step();
    return shop.id;
  });
  const supper = page.locator('#info .supper');
  const seller = page.locator(`#info [data-do=show-building][data-id="${shop}"]`);
  const cause = page.locator('#info .cause');
  const before = await supper.innerText();
  ok(before.includes('Supper for 0 of 3 floors') && before.includes('43 tiles, 3 too far'), before);
  ok((await cause.innerText()).includes('Food shop, round'));
  ok(await seller.isVisible());
  await fits(page, '#info');
  await page.evaluate(() => {
    game.town.pave(row(17, 27, 1));
    for (let i = 0; i < 839; i++) game.town.step();
    game.refresh();
    step();
  });
  equal(await supper.innerText(), before);
  ok(await seller.isVisible());
  ok(!(await cause.innerText()).includes('No food for'));
  await page.evaluate(() => {
    game.town.step();
    game.refresh();
    step();
  });
  ok((await supper.innerText()).includes('Next meal'));
  ok(!(await cause.innerText()).includes('No food for'));
  await fits(page, '#info');
};
