// Raids on the page: the choice at the founding, a band, an answer, and a fight from its first card to its last one, with the keyboard
// and in the smallest window.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { type Town, Town as TownOf } from '../src/sim/town';
import type { Kind, PastRaid } from '../src/sim/types';
import { finishFight } from '../src/sim/war/battle';
import { setAboard } from '../src/sim/war/fleet';
import { sendRaid } from '../src/sim/war/raids';
import type { View } from '../src/view/view';
import { giveMarines, giveShip, seaTown, untilMonth } from '../test/war/sea-town';

// The page helpers are installed by check-page.
declare const game: {
  town: Town;
  view: View;
  open(map: string, isFresh: boolean): void;
  refresh(): void;
  setSpeed(n: number): void;
  setTool(tool: string): void;
};
declare function freeTown(): { town: Town };
declare function step(ms?: number): void;
declare function turnPage(name: string): void;

/** A town of 400 people that knows raids, with an armoury, and 16 men on their way. "months" until the day. */
export const prepare = (page: Page, months: number) =>
  page.evaluate((after) => {
    const { town } = freeTown();
    const book = town.state.freePlay!;
    book.war = {
      setting: 'raids',
      since: 0,
      bands: [],
      pieces: { shields: 32, blades: 0, throwing: 0, bows: 0, horses: 0, ballistas: 0 },
      hurt: [],
      stone: [],
      past: [],
      paid: 0,
      steps: 0,
    };
    for (const x of [10, 12, 14, 16, 18, 20, 22, 24, 26, 28])
      Object.assign(town.place('plot', x, 25)!, { live: true, floors: 4, hungry: -9 });
    for (const [kind, x] of [
      ['granary', 4],
      ['armoury', 7],
    ] as [Kind, number][])
      Object.assign(town.place(kind, x, 25)!, { site: 0, staffed: true });
    const granary = town.state.blds.find(({ kind }) => kind === 'granary')!;
    granary.stock.grain = 300;
    book.war.coming = { who: 'road', seed: 77, told: 0, due: after, men: 16, aim: granary.id };
    town.rebuild();
    step();
    game.refresh();
  }, months);

/** A fight of so many bands of ours, each with five men, and the clock stands. */
export const manyBands = async (page: Page, count: number) => {
  await prepare(page, 1);
  await page.evaluate((many) => {
    const { town } = game;
    const book = town.state.freePlay!.war!;
    const homes = town.state.blds.filter(({ kind }) => kind === 'plot');
    book.bands = Array.from({ length: many }, (_, i) => ({
      id: town.state.next++,
      unit: 'levy' as const,
      sign: i,
      men: Array.from({ length: 5 }, (_, n) => ({
        home: homes[(i * 5 + n) % homes.length].id,
        first: n,
        family: i,
        trade: 'granary' as const,
      })),
      arms: { shields: 5 },
      drill: 0,
      skill: 0,
      called: true as const,
    }));
    Object.assign(book.coming!, { answer: 'go', men: 48 });
    while (!book.fight) town.step();
    for (let i = 0; i < 8; i++) step(300);
  }, count);
  await page.waitForSelector('#screen-raid-begins');
  await page.click('[data-do=lead-fight]');
  await page.waitForSelector('#fight:not([hidden])');
};

export const warChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'raids: a town begins at peace, and shows nothing of it': async () => {
    const page = await newTown();
    const [war, tool] = await page.evaluate(() => {
      const { town } = freeTown();
      return [town.state.freePlay!.war, document.querySelectorAll('#tools [data-group=defence]').length];
    });
    equal(war, undefined);
    equal(tool, 0);
  },
  'raids: a band and an answer, by keyboard, in the smallest window': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 900, height: 640 });
    await prepare(page, 2);
    await page.click('#tab-safety');
    deepEqual(await page.locator('#subject-list h3').allInnerTexts(), ['Fire', 'War']);
    equal(await page.locator('#tab-defence').count(), 0);
    for (const kind of ['watch', 'townWall', 'townFence', 'townTower', 'townGate', 'armoury'])
      equal(await page.locator(`#subject-list [data-tool=${kind}]`).count(), 1);
    await page.click('#subject-foot [data-page=defence]');
    await page.focus('#ledger [data-unit=levy]');
    await page.keyboard.press('Enter');
    const men = await page.locator('#ledger .men li').count();
    equal(men, 16, 'each man has a name');
    ok((await page.locator('#ledger .bands').innerText()).includes('Ready'));
    await page.focus('#ledger [data-answer=go]');
    await page.keyboard.press('Enter');
    equal(await page.locator('#ledger [data-answer=go]').getAttribute('aria-pressed'), 'true');
    const isWide = await page.evaluate(() => {
      const article = document.querySelector('#ledger article')!;
      return article.scrollWidth > article.clientWidth;
    });
    ok(!isWide, 'nothing stands out of the page');
  },
  'raids: a fight from its first card to its last one': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 900, height: 640 });
    await prepare(page, 1);
    const before = await page.evaluate(() => {
      turnPage('defence');
      document.querySelector<HTMLElement>('#ledger [data-unit=levy]')!.click();
      const { town } = game;
      while (!town.state.freePlay!.war!.fight) town.step();
      for (let i = 0; i < 8; i++) step(300);
      return town.state.tick;
    });
    await page.waitForSelector('#screen-raid-begins');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#fight:not([hidden])');
    // A token says in short what its name tells in full, and theirs are one line until somebody asks.
    ok(
      (await page.locator('#fight .band').first().getAttribute('aria-label'))!.includes(
        'Neighbours, 16 of 16',
      ),
    );
    equal(await page.locator('#fight .list').count(), 0);
    await page.click('#fight [data-do=see-theirs]');
    ok((await page.locator('#fight .list').innerText()).includes('Clubs'));
    await page.click('#fight [data-do=see-theirs]');
    ok((await page.locator('#fight').boundingBox())!.height < 110, 'the strip is low');
    equal(await page.evaluate(() => game.view.standards.children.length), 2);
    // One order by keyboard: take the band, send it one tile on, shields up, and give it back to the captain.
    await page.keyboard.press('1');
    equal(await page.locator('#fight .band').first().getAttribute('aria-pressed'), 'true');
    const ordered = () => page.evaluate(() => game.town.state.freePlay!.war!.fight!.bands[0].order);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.keyboard.press('s');
    equal((await ordered())?.manner, 'shields');
    await page.locator('#fight [data-do=captain-leads]').click();
    equal(await ordered(), undefined);
    const inside = await page.evaluate(() => {
      const { top, left, right, bottom } = document.getElementById('fight')!.getBoundingClientRect();
      return top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight;
    });
    ok(inside, 'both sides are in the window');
    // Our shields get their colour as soon as the sheet of the war is unpacked.
    await page.waitForFunction(() => {
      step(20);
      return game.view.shieldSheets() > 0;
    });
    await page.focus('#fight [data-do=end-fight]');
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      for (let i = 0; i < 8; i++) step(300);
    });
    await page.waitForSelector('#screen-raid-report');
    await page.keyboard.press('Enter');
    const after = await page.evaluate(() => {
      const { war } = game.town.state.freePlay!;
      return { isNew: war!.past.at(-1)!.isNew, fight: war!.fight, tick: game.town.state.tick };
    });
    equal(after.isNew, undefined);
    equal(after.fight, undefined);
    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) step(300);
    });
    equal(await page.evaluate(() => game.view.shieldSheets()), 0);
    ok(after.tick - before < 60, 'the calendar stood still');
    equal(await page.locator('#screen-raid-report').count(), 0);
  },
  'raids: tokens of four and of eight bands lie beside each other, and one comes to each of them':
    async () => {
      for (const count of [4, 8]) {
        const page = await newTown();
        await page.setViewportSize({ width: 900, height: 640 });
        await manyBands(page, count);
        // After an order there is one button more.
        await page.keyboard.press('h');
        const boxes = await page.locator('#fight .ours .band').evaluateAll((list) =>
          list.map((one) => {
            const { left, right, width } = one.getBoundingClientRect();
            return [Math.round(left), Math.round(right), Math.round(width)];
          }),
        );
        equal(boxes.length, count);
        for (const [i, [left, , width]] of boxes.entries()) {
          ok(width >= 90, `token ${i} is ${width} wide`);
          if (i) ok(left >= boxes[i - 1][1], `token ${i} of ${count} lies over the one before it`);
        }
        const last = page.locator('#fight .ours button').last();
        await last.click();
        equal(await last.getAttribute('aria-pressed'), 'true');
      }
    },
  'raids: an order by key leaves the keyboard on its button': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 1100, height: 720 });
    await manyBands(page, 2);
    const focused = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.do);
    await page.focus('#fight [data-do=fight-pause]');
    await page.keyboard.press('Escape');
    await page.keyboard.press('h');
    await page.waitForSelector('#fight [data-do=captain-leads]');
    equal(await focused(), 'fight-pause');
    const order = () => page.evaluate(() => game.town.state.freePlay!.war!.fight!.bands[0].order?.manner);
    equal(await order(), 'hold');
    await page.keyboard.press('Enter');
    equal(await order(), 'hold');
    // And when that button goes again.
    await page.focus('#fight [data-do=end-fight]');
    await page.evaluate(() => document.querySelector<HTMLElement>('#fight [data-do=captain-leads]')!.click());
    await page.waitForFunction(() => !document.querySelector('#fight [data-do=captain-leads]'));
    equal(await focused(), 'end-fight');
  },
  'raids: the first key of the row takes the first band, on a Belgian keyboard too': async () => {
    const page = await newTown();
    await manyBands(page, 3);
    const press = (key: string, code: string) =>
      page.evaluate(
        ([k, c]) =>
          document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true })),
        [key, code],
      );
    const chosen = () =>
      page
        .locator('#fight .band')
        .evaluateAll((list) => list.findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
    for (const [key, code, at] of [
      ['&', 'Digit1', 0],
      ['é', 'Digit2', 1],
      ['"', 'Digit3', 2],
      ['1', 'Digit1', 0],
      ['2', 'Digit2', 1],
      ['3', 'Numpad3', 2],
    ] as const) {
      await press(key, code);
      equal(await chosen(), at, `${key} ${code}`);
      equal(await page.evaluate(() => game.view.lens), 'none');
    }
  },
  'raids: one of theirs is chosen from the list, without a pointer': async () => {
    const page = await newTown();
    await manyBands(page, 2);
    await page.keyboard.press('2');
    await page.focus('#fight [data-do=see-theirs]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => Number((document.activeElement as HTMLElement).dataset.band));
    const bands = () =>
      page.evaluate(() => game.town.state.freePlay!.war!.fight!.bands.map((b) => [b.side, b.order]));
    const before = await bands();
    const theirs = before.flatMap(([side], i) => (side === 1 ? [i] : []));
    equal(at, theirs[1]);
    await page.keyboard.press('Enter');
    const after = await bands();
    deepEqual(after[1][1], { manner: 'go', foe: theirs[1] });
    equal(after[0][1], undefined);
  },
  'raids: a wall over a street gets its gate, and its panel opens': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 1100, height: 720 });
    await prepare(page, 9);
    /** Where the middle of a tile is on the screen. */
    const ends = await page.evaluate(() => {
      const { town, view } = game;
      const { size, height } = town.map;
      // Three tiles of street on free ground, not on the open ground at the road.
      const isFree = (at: number, level: number) =>
        at > 0 &&
        !town.state.roads[at] &&
        !town.buildingAt[at] &&
        town.map.terrain[at] === 0 &&
        height[at] === level;
      const street = town.state.roads.findIndex(
        (_, tile) =>
          tile > 12 * size &&
          tile % size > 7 &&
          tile % size < size - 7 &&
          [-3, -2, -1, 0, 1, 2, 3].every((n) =>
            [-1, 0, 1].every((side) => isFree(tile + n * size + side, height[tile])),
          ),
      );
      for (const side of [-1, 0, 1]) town.state.roads[street + side] = 1;
      town.rebuild(true);
      game.setSpeed(0);
      document.querySelector<HTMLElement>('#tab-safety')!.click();
      document.querySelector<HTMLElement>('#subject-list [data-tool=townWall]')!.click();
      view.turn = 0;
      view.goTo(town, street, [550, 330]);
      for (let i = 0; i < 12; i++) step(300);
      step();
      return [-3, 3].map((n) => {
        const tile = street + n * size;
        const [x, y] = [tile % size, Math.floor(tile / size)];
        const { scale } = view.world;
        return [
          view.world.x + (x - y) * 40 * scale.x,
          view.world.y + ((x + y + 1) * 20 - 36 * height[tile]) * scale.y,
        ];
      });
    });
    await page.evaluate(() => game.setTool('townWall'));
    await page.mouse.move(ends[0][0], ends[0][1]);
    await page.mouse.down();
    await page.mouse.move(ends[1][0], ends[1][1], { steps: 8 });
    await page.mouse.up();
    const kinds = await page.evaluate(() =>
      game.town.state.freePlay!.war!.walls?.map(({ kind }) => kind).sort(),
    );
    equal(kinds?.join(), 'gate,wall,wall');
    await page.evaluate(() => game.setTool('hand'));
    await page.mouse.click(ends[0][0], ends[0][1]);
    await page.waitForSelector('#info:not([hidden]) [data-do=remove-wall]');
    ok((await page.locator('#info').innerText()).includes('Wall'));
  },
  'raids: a fight ends the same with its picture and without it': async () => {
    const page = await newTown();
    await prepare(page, 1);
    const before = await page.evaluate(() => {
      turnPage('defence');
      document.querySelector<HTMLElement>('#ledger [data-unit=levy]')!.click();
      const { town } = game;
      while (!town.state.freePlay!.war!.fight) town.step();
      return JSON.stringify({ map: town.map.key, state: town.state });
    });
    // Once nobody saw an arrow, because their sheet was not on the map.
    ok(await page.evaluate(() => !!game.view.walls.arrows.parent));
    const seen = await page.evaluate(() => {
      const { town } = game;
      for (let i = 0; i < 8; i++) step(300);
      document.querySelector<HTMLElement>('[data-do=begin-fight]')!.click();
      // Pictures of uneven length, as on a slow day.
      for (let i = 0; i < 4000 && town.state.freePlay!.war!.fight; i++) step(20 + ((i * 37) % 160));
      return JSON.stringify(town.state.freePlay!.war!.past.at(-1));
    });
    const save = JSON.parse(before) as { map: string; state: Town['state'] };
    const town = new TownOf(FREE_MAPS.find(({ key }) => key === save.map) ?? VALLEY, 'freePlay');
    town.state = save.state;
    town.rebuild(true);
    finishFight(town);
    // The page may have read the report already.
    const plain = (past: PastRaid) => ({ ...past, isNew: undefined });
    deepEqual(plain(JSON.parse(seen)), plain(town.state.freePlay!.war!.past.at(-1)!));
  },
  'raids: who comes by boat, the ships on guard, a band on board, and a day on the water': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 900, height: 640 });
    const sea = seaTown('raids');
    giveShip(sea, 'guardboat');
    giveShip(sea, 'liburna');
    untilMonth(sea.t, 5);
    const band = giveMarines(sea.t);
    setAboard(sea.t, band.id, false);
    sendRaid(sea.t, 2, 32, 'crews');
    await page.evaluate(
      ([map, state]) => {
        game.open(map as string, true);
        Object.assign(game.town.state, state);
        game.town.rebuild(true);
        game.setSpeed(0);
        game.refresh();
        turnPage('defence');
      },
      [sea.t.map.key, sea.t.state] as const,
    );
    const sail = page.locator('#ledger [data-answer=sail]');
    equal(await sail.count(), 1);
    equal(await page.locator('#ledger [data-answer=shut]').count(), 0, 'no gate stops a boat');
    await page.focus(`#ledger tr[data-key="band-${band.id}"] button`);
    await page.keyboard.press('Enter');
    await page.focus('#ledger [data-do=board-band]');
    await page.keyboard.press('Enter');
    equal(await page.evaluate(() => game.town.state.freePlay!.war!.bands[0].aboard), true);
    const guard = page.locator('#ledger [data-change=ship-guard]');
    equal(await guard.count(), 2);
    await guard.first().focus();
    await page.keyboard.press('Space');
    equal(await page.evaluate(() => game.town.state.freePlay!.ships![0].guard), true);
    const isWide = await page.evaluate(() => {
      const article = document.querySelector('#ledger article')!;
      return article.scrollWidth > article.clientWidth;
    });
    equal(isWide, false, 'the page Defence fits');
    await sail.click();
    equal(await sail.getAttribute('aria-pressed'), 'true');
    // He stops their shed after that: three places say at once that no ship can go, and one press leads to the shed.
    const answer = page.locator('#ledger [data-key=sail]');
    const pause = (id: number, on: boolean) =>
      page.evaluate(
        ([id, on]) => {
          game.town.pause(id as number, on as boolean);
          game.refresh();
        },
        [id, on] as const,
      );
    await pause(sea.shed.id, true);
    ok((await answer.innerText()).includes('This does not hold now. You told their shed to stop.'));
    await page.keyboard.press('Escape');
    for (const name of ['safety', 'today']) {
      await page.click(`[data-do=group][data-group=${name}]`);
      const panel = page.locator('#panel');
      ok(
        (await panel.innerText()).includes(
          name === 'today' ? 'No ship of ours can meet the boats' : 'Ships cannot sail',
        ),
      );
    }
    await page.click('[data-do=trouble][data-trouble^="sail "]');
    equal(await page.evaluate(() => game.view.chosen.bld), sea.shed.id);
    await pause(sea.shed.id, false);
    await page.evaluate(() => turnPage('defence'));
    ok(!(await answer.innerText()).includes('does not hold'));
    await page.evaluate(() => {
      for (let i = 0; i < 3000 && !game.town.state.freePlay!.war!.fight; i++) game.town.step();
      for (let i = 0; i < 8; i++) step(300);
    });
    await page.waitForSelector('#screen-raid-begins');
    ok((await page.locator('#screen-raid-begins').innerText()).includes('on the water'));
    await page.click('[data-do=lead-fight]');
    await page.waitForSelector('#fight:not([hidden])');
    equal(await page.locator('#fight .ours .band').count(), 2);
    await page.click('#fight [data-do=end-fight]');
    await page.waitForSelector('#screen-raid-report');
    ok(!(await page.locator('#screen-raid-report').innerText()).includes('road'));
  },
});
