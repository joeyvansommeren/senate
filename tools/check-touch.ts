// A finger on the map, with the touch events of the browser itself: what it shows before it builds, and two fingers that only look around.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { manyBands, prepare } from './check-war';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; setTool(tool: string): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function at(x: number, y: number): [number, number];
type Spot = [x: number, y: number];

/** What a finger needs at least, in both directions: Apple asks for 44 points. */
const TARGET = 44;

async function tablet(newTown: (options?: BrowserContextOptions) => Promise<Page>) {
  const page = await newTown({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  await page.evaluate(() => {
    const { town, view } = freeTown();
    view.centre(town, 14, 25);
    step();
  });
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: Spot[]) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
    // The browser tells of a move with its next picture.
    if (type === 'touchMove') await page.waitForTimeout(40);
  };
  const draw = () => page.evaluate(() => step());
  const place = (x: number, y: number) => page.evaluate(([x, y]) => at(x!, y!), [x, y]);
  return {
    page,
    touch,
    draw,
    place,
    take: (tool: string) =>
      page.evaluate((tool) => {
        game.setTool(tool);
        step();
      }, tool),
    async tap(spot: Spot) {
      await touch('touchStart', spot);
      await touch('touchEnd');
      await draw();
    },
    now: () =>
      page.evaluate(() => {
        const { state } = game.town;
        const { world } = game.view;
        return {
          blds: state.blds.length,
          roads: state.roads.filter(Boolean).length,
          money: state.money,
          tool: game.tool,
          x: world.x,
          y: world.y,
          scale: world.scale.x,
        };
      }),
    tip: () =>
      page.evaluate(() => {
        const tip = document.getElementById('tip')!;
        const { left, right, top, bottom } = tip.getBoundingClientRect();
        return { words: tip.hidden ? '' : tip.textContent!, left, right, top, bottom };
      }),
    button: page.locator('#shade .main'),
  };
}

export const touchChecks = (
  newTown: (options?: BrowserContextOptions) => Promise<Page>,
): Record<string, () => Promise<void>> => ({
  'touch 1: two fingers move and zoom with any tool in the hand, and build or remove nothing': async () => {
    const t = await tablet(newTown);
    // The second finger comes at once, after a moment, or after the first one has moved.
    for (const tool of ['hand', 'street', 'plot', 'well', 'remove', 'field', 'garden', 'copy'])
      for (const [wait, slip] of [
        [0, 0],
        [300, 0],
        [0, 50],
      ] as const) {
        const why = `${tool}, ${wait} ms, ${slip} pixels`;
        await t.page.evaluate(() => {
          game.view.centre(game.town, 14, 25);
          step();
        });
        await t.take(tool);
        const before = await t.now();
        const [x, y] = await t.place(14, 24);
        // The second one lands to the left: to the right lies the panelList of the gardens.
        await t.touch('touchStart', [x, y]);
        if (wait) await t.page.waitForTimeout(wait);
        if (slip) await t.touch('touchMove', [x + slip, y + slip / 2]);
        const held = await t.now();
        const top = y + slip / 2;
        await t.touch('touchStart', [x + slip, top], [x - 200, top]);
        for (let i = 1; i <= 4; i++)
          await t.touch('touchMove', [x + slip + 20 * i, top + 15 * i], [x - 200 + 20 * i, top + 15 * i]);
        const moved = await t.now();
        // The pixels of a finger are whole, so a few of them may be lost.
        ok(Math.abs(moved.x - held.x - 80) < 8 && Math.abs(moved.y - held.y - 60) < 8, `moves: ${why}`);
        await t.touch('touchMove', [x + 110, y + 60], [x - 300, y + 60]);
        await t.touch('touchEnd');
        await t.draw();
        const after = await t.now();
        ok(after.scale > before.scale, `zooms: ${why}`);
        deepEqual(
          [after.blds, after.roads, after.money, after.tool],
          [before.blds, before.roads, before.money, before.tool],
          why,
        );
        await t.page.evaluate((scale) => game.view.zoom(scale), before.scale / after.scale);
      }
  },
  'touch 2: the first tap shows the building with its price, a tap elsewhere or a drag moves it, and the next one builds':
    async () => {
      const t = await tablet(newTown);
      const ghost = () =>
        t.page.evaluate(() => {
          const { ghost } = game.view.hints;
          return ghost && [ghost.x, ghost.y, !!ghost.bad];
        });
      await t.take('well');
      const before = await t.now();
      await t.tap(await t.place(10, 25));
      deepEqual(await ghost(), [10, 25, false]);
      equal((await t.now()).blds, before.blds, 'nothing stands there yet');
      equal(await t.button.innerText(), 'Build for 20 coins');
      const box = (await t.button.boundingBox())!;
      ok(box.height >= TARGET && box.width >= TARGET, 'room for a finger');
      const [, y] = await t.place(10, 25);
      ok(box.y > y, 'the button hides nothing of the shade');
      await t.tap(await t.place(13, 25));
      deepEqual(await ghost(), [13, 25, false]);
      // A drag, with the price and the words above the finger.
      const from = await t.place(13, 25);
      await t.touch('touchStart', from);
      const to = await t.place(16, 25);
      await t.touch('touchMove', to);
      await t.draw();
      const words = await t.tip();
      ok(words.words.startsWith('20 coins'), words.words);
      ok(words.bottom < to[1] - 20, 'above the finger');
      await t.touch('touchEnd');
      await t.draw();
      deepEqual(await ghost(), [16, 25, false]);
      // It stays at its place when the map moves, also when one of the two fingers lies on the button.
      const { x: bx, y: by } = (await t.button.boundingBox())!;
      const still = await t.now();
      await t.touch('touchStart', [bx - 100, by + 20], [bx + 20, by + 20]);
      await t.touch('touchMove', [bx - 140, by], [bx - 20, by]);
      await t.touch('touchEnd');
      await t.draw();
      await t.page.waitForTimeout(200);
      ok((await t.now()).x < still.x - 30, 'the map moved');
      deepEqual(await ghost(), [16, 25, false]);
      equal((await t.now()).blds, before.blds);
      await t.tap(await t.place(16, 25));
      deepEqual([(await t.now()).blds, (await t.now()).money], [before.blds + 1, before.money - 20]);
      await t.page.keyboard.press('Control+z');
      equal((await t.now()).blds, before.blds);
      // Where it cannot stand the words say why, and there is no button.
      await t.take('claypit');
      await t.tap(await t.place(12, 28));
      ok((await t.tip()).words.includes('clay'), (await t.tip()).words);
      equal(await t.button.isVisible(), false);
      await t.tap(await t.place(12, 28));
      equal((await t.now()).blds, before.blds);
      // The button does the same as the second tap.
      await t.take('well');
      await t.tap(await t.place(10, 25));
      await t.button.tap();
      equal((await t.now()).blds, before.blds + 1);
      // Remove asks too.
      await t.take('remove');
      await t.tap(await t.place(10, 25));
      equal((await t.now()).blds, before.blds + 1);
      await t.button.tap();
      equal((await t.now()).blds, before.blds);
    },
  'touch 3: a street and rows of plots say number and price above the finger, and build when it goes up':
    async () => {
      const t = await tablet(newTown);
      const draw = async (tool: string, from: Spot, to: Spot) => {
        await t.take(tool);
        const before = await t.now();
        const [a, b] = [await t.place(...from), await t.place(...to)];
        await t.touch('touchStart', a);
        await t.touch('touchMove', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        await t.touch('touchMove', b);
        await t.draw();
        const tip = await t.tip();
        ok(tip.bottom < b[1] - 20, `${tool}: above the finger`);
        const during = await t.now();
        deepEqual([during.blds, during.roads, during.money], [before.blds, before.roads, before.money], tool);
        await t.touch('touchEnd');
        await t.draw();
        const after = await t.now();
        await t.page.keyboard.press('Control+z');
        const back = await t.now();
        deepEqual([back.blds, back.roads], [before.blds, before.roads], `${tool}: one Undo`);
        return { words: tip.words, blds: after.blds - before.blds, roads: after.roads - before.roads };
      };
      deepEqual(await draw('street', [12, 25], [12, 29]), { words: '5 tiles, 10 coins', blds: 0, roads: 5 });
      deepEqual(await draw('plot', [9, 25], [15, 25]), {
        words: '4 house plots, 40 coins',
        blds: 4,
        roads: 0,
      });
      deepEqual(await draw('remove', [12, 24], [14, 24]), { words: 'Remove 3 tiles', blds: 0, roads: -3 });
    },
  'touch 4: a mouse on the same screen builds with one click, as before': async () => {
    const t = await tablet(newTown);
    await t.take('well');
    await t.tap(await t.place(10, 25));
    const before = await t.now();
    await t.page.mouse.move(...(await t.place(13, 25)));
    await t.draw();
    equal(await t.button.isVisible(), false, 'the shade of the finger is gone');
    await t.page.mouse.click(...(await t.place(13, 25)));
    equal((await t.now()).blds, before.blds + 1);
  },
  'touch 5: the words and the buttons leave the homes free that the tool marks, and keep their side':
    async () => {
      const t = await tablet(newTown);
      await t.page.evaluate(() => {
        for (const x of [7, 9, 11, 13])
          Object.assign(game.town.place('plot', x, 25)!, { site: 0, live: true });
        game.view.centre(game.town, 11, 25);
        step();
      });
      await t.take('well');
      await t.tap(await t.place(11, 23));
      const look = () =>
        t.page.evaluate(() => {
          const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
          const marks = game.view.hints.marks!.map((id) => game.town.bld(id)!);
          const hidden = marks.filter(({ x, y }) => {
            const [a, b] = at(x, y);
            // The tick stands in the middle of the four tiles.
            return [box('tip'), box('shade')].some(
              (one) => a > one.left && a < one.right && b + 20 > one.top && b + 20 < one.bottom,
            );
          }).length;
          const { left, top } = box('shade');
          return { marks: marks.length, hidden, left, top };
        });
      const first = await look();
      deepEqual([first.marks, first.hidden], [4, 0]);
      // The note about what homes lose comes a moment later, and moves nothing.
      await t.page.waitForTimeout(700);
      await t.draw();
      deepEqual(await look(), first);
    },
  'touch 6: what has sides has a button Turn, which stays under the finger': async () => {
    const t = await tablet(newTown);
    const turn = t.page.locator('#shade [data-do=turn-shade]');
    await t.take('well');
    await t.tap(await t.place(10, 25));
    equal(await turn.count(), 0, 'a well is the same from all sides');
    await t.page.evaluate(() => {
      Object.assign(game.town.place('well', 10, 25)!, { site: 0 });
      step();
    });
    await t.take('copy');
    await t.touch('touchStart', await t.place(9, 24));
    await t.touch('touchMove', await t.place(11, 25));
    await t.touch('touchEnd');
    await t.draw();
    await t.tap(await t.place(18, 27));
    const ghosts = () => t.page.evaluate(() => game.view.hints.ghosts!.map(({ x, y }) => `${x} ${y}`).join());
    const [before, place] = [await ghosts(), (await turn.boundingBox())!];
    ok(place.height >= TARGET && place.width >= TARGET);
    await turn.tap();
    await t.draw();
    ok((await ghosts()) !== before, 'it turned');
    const after = (await turn.boundingBox())!;
    ok(Math.abs(after.x - place.x) < 2 && Math.abs(after.y - place.y) < 2, 'the button stays');
    // Two wells, and one of them has no room: the other one is built, as with a mouse.
    await t.page.evaluate(() => {
      for (const [x, y] of [
        [12, 25],
        [20, 25],
      ])
        Object.assign(game.town.place('well', x, y)!, { site: 0 });
      game.setTool('hand');
      step();
    });
    await t.take('copy');
    await t.touch('touchStart', await t.place(10, 25));
    await t.touch('touchMove', await t.place(12, 25));
    await t.touch('touchEnd');
    await t.draw();
    const { blds } = await t.now();
    // The middle of the block: one well at 18, and one at 20 where a well stands.
    await t.tap(await t.place(19, 25));
    // The card says why, so the words beside the shade do not say it again.
    ok((await t.page.locator('#block').innerText()).includes('This place is taken'));
    equal((await t.tip()).words, '');
    await t.button.tap();
    equal((await t.now()).blds, blds + 1);
  },
  'touch 7: a wall across a street, its gate and a great work': async () => {
    const t = await tablet(newTown);
    await prepare(t.page, 9);
    await t.page.evaluate(() => {
      const { town, view } = game;
      game.town.state.money = 9000;
      // A piece of street on free ground.
      for (const y of [19, 20, 21, 22]) town.state.roads[y * town.map.size + 22] = 1;
      town.rebuild(true);
      view.centre(town, 21, 21);
      view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
      step();
    });
    const walls = () => t.page.evaluate(() => (game.town.state.freePlay!.war!.walls ?? []).length);
    await t.take('townGate');
    await t.tap(await t.place(22, 20));
    equal(await walls(), 0, 'the first tap only shows it');
    ok((await t.tip()).words.includes('coins'), (await t.tip()).words);
    await t.button.tap();
    equal(await walls(), 1);
    await t.take('townWall');
    await t.touch('touchStart', await t.place(23, 20));
    await t.touch('touchMove', await t.place(26, 20));
    await t.draw();
    ok((await t.tip()).words.includes('coins'), (await t.tip()).words);
    equal(await walls(), 1);
    await t.touch('touchEnd');
    ok((await walls()) > 1);
    // The picture of a great work is much higher than its ground.
    const spot = await t.page.evaluate(() => {
      const { town, view } = game;
      for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 60;
      town.rebuild();
      for (let y = 6; y < 50; y++)
        for (let x = 6; x < 50; x++) {
          if (!town.place('greatBronze', x, y)) continue;
          town.undo();
          view.centre(town, x + 2, y + 2);
          step();
          return [x + 2, y + 2] as const;
        }
      throw new Error('No place for the statue');
    });
    await t.take('greatBronze');
    await t.tap(await t.place(...spot));
    const isFree = await t.page.evaluate(() => {
      const { minX, maxX, minY, maxY } = game.view.layers.ghost.getBounds();
      const one = document.getElementById('shade')!.getBoundingClientRect();
      return one.right <= minX || one.left >= maxX || one.bottom <= minY || one.top >= maxY;
    });
    ok(isFree, 'the button lies beside the statue');
    await t.button.tap();
    equal(
      await t.page.evaluate(() => game.town.state.blds.filter(({ kind }) => kind === 'greatBronze').length),
      1,
    );
  },
  'touch 8: in a fight one tap is an order, and two fingers only look around': async () => {
    const t = await tablet(newTown);
    await manyBands(t.page, 3);
    await t.draw();
    const bands = () =>
      t.page.evaluate(() => {
        const { bands } = game.town.state.freePlay!.war!.fight!;
        return bands.map(({ x, y, order }) => [x, y, order?.manner ?? '']);
      });
    const chosen = () => t.page.evaluate(() => game.view.orders.chosen);
    const placeOf = (band: number, aside = 0) =>
      t.page.evaluate(
        ([band, aside]) => {
          const { x, y } = game.town.state.freePlay!.war!.fight!.bands[band!];
          const [a, b] = at(Math.floor(x / 16), Math.floor(y / 16) + aside!);
          return [a, b] as [number, number];
        },
        [band, aside],
      );
    // One tap takes another band.
    const other = (await chosen()) === 1 ? 2 : 1;
    await t.tap(await placeOf(other));
    equal(await chosen(), other);
    // Two fingers with a band in the hand send nobody, also when the second one is late.
    const before = await bands();
    const [x, y] = await placeOf(other, 2);
    const { x: left } = await t.now();
    await t.touch('touchStart', [x, y]);
    await t.page.waitForTimeout(200);
    await t.touch('touchStart', [x, y], [x - 150, y]);
    await t.touch('touchMove', [x + 60, y], [x - 90, y]);
    await t.touch('touchEnd');
    await t.draw();
    deepEqual(await bands(), before);
    equal(await chosen(), other);
    ok(Math.abs((await t.now()).x - left - 60) < 8, 'the map moves');
    // One tap on the ground sends it there.
    await t.tap(await placeOf(other, 2));
    const after = await bands();
    ok(after[other][1] !== before[other][1] || after[other][2] !== '', 'one tap is the order');
    await t.page.locator('#fight [data-manner=back]').tap();
    equal((await bands())[other][2], 'back');
    const small = await t.page.evaluate(() =>
      [...document.querySelectorAll('#fight button')]
        .filter((one) => one.getBoundingClientRect().height < 44)
        .map((one) => one.textContent),
    );
    deepEqual(small, []);
  },
});
