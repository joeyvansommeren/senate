// Run just these with bun tools/check-page.ts 'square preview' --at-once=1 after a build.
// SHOTS names the directory for fourteen pictures, taken in the same checks.
import { deepEqual, equal, ok } from 'node:assert/strict';
import type { BrowserContextOptions, Page } from 'playwright-core';
import { SNOW } from '../src/data/weather';
import { MONTH } from '../src/data/year';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';

declare const game: {
  town: Town;
  view: View;
  isArtComing(): boolean;
  open(map: string, fresh: boolean): void;
  setSpeed(speed: number): void;
  refresh(): void;
  setTool(tool: string): void;
};
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function at(x: number, y: number): [number, number];

async function picture(page: Page, name: string) {
  if (!process.env.SHOTS) return;
  await settle(page);
  await page.screenshot({ path: `${process.env.SHOTS}/square-${name}.png` });
}
async function settle(page: Page) {
  // Ground blocks and sheets can arrive on separate frames, even in a paused town.
  for (let frame = 0; frame < 2; frame++)
    await page.waitForFunction(() => {
      step(1);
      game.view.app.render();
      return !game.isArtComing() && !game.view.ground.isOpening;
    });
}
async function aim(page: Page, x: number, y: number) {
  return page.evaluate(([x, y]) => at(x, y), [x, y] as const);
}
async function take(page: Page, tool: string, x: number, y: number, month = 3) {
  await page.evaluate(
    ({ tool, x, y, tick }) => {
      const { view, town } = game;
      town.state.tick = tick;
      view.centre(town, x, y);
      game.setTool(tool);
      game.refresh();
      step(1);
    },
    { tool, x, y, tick: Math.round(month * MONTH) },
  );
  await page.mouse.move(...(await aim(page, x, y)));
  return drawn(page);
}
const drawn = (page: Page) =>
  page.evaluate(() => {
    step(1);
    const { marks, layers } = game.view;
    return {
      tiles: [...marks.squares.keys()],
      states: [...marks.squares.values()],
      rim: layers.ghost.children.at(-1)?.label,
    };
  });
// Sample the rendered fill inside the diamond, away from the cross and the rim.
const pixel = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      const { app } = game.view;
      app.render();
      const [a, b] = at(x, y);
      const copy = document.createElement('canvas');
      const pen = copy.getContext('2d')!;
      const scale = app.canvas.width / app.canvas.clientWidth;
      pen.drawImage(app.canvas, Math.round((a + 10) * scale), Math.round(b * scale), 1, 1, 0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data];
    },
    [x, y] as const,
  );

export const squareChecks = (
  newTown: (options?: BrowserContextOptions) => Promise<Page>,
  newSaga: () => Promise<Page>,
): Record<string, () => Promise<void>> => ({
  'square preview 1: a paused street, the drag, the next click and Remove': async () => {
    const page = await newTown();
    const tile = await page.evaluate(() => {
      const { town, view } = freeTown();
      view.centre(town, 12, 27);
      view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
      game.setTool('hand');
      step();
      return 27 * town.map.size + 12;
    });
    const spot = await aim(page, 12, 27);
    await page.mouse.move(...spot);
    const before = await pixel(page, 12, 27);
    // Pick up a tool without moving the pointer.
    await page.evaluate(() => game.setTool('street'));
    const first = await drawn(page);
    deepEqual(first.tiles, [tile]);
    deepEqual(first.states, ['free']);
    equal(first.rim, 'square edges');
    const green = await pixel(page, 12, 27);
    ok(green[1] > before[1] && green[1] > green[0] + 35, JSON.stringify({ before, green }));
    await picture(page, '01-spring-street');
    deepEqual(await drawn(page), first);
    await page.evaluate((tick) => {
      game.town.state.tick = tick;
      step();
    }, 4 * MONTH);
    await page.mouse.down();
    await page.mouse.move(...(await aim(page, 18, 27)));
    deepEqual((await drawn(page)).states, Array(7).fill('free'));
    await picture(page, '02-summer-drag');
    await page.mouse.up();
    deepEqual((await drawn(page)).tiles, [tile + 6]);
    await page.mouse.move(...(await aim(page, 19, 27)));
    deepEqual((await drawn(page)).tiles, [tile + 7]);
    equal((await take(page, 'remove', 18, 27)).states.length, 0);
    equal(await page.evaluate(() => game.view.hints.remove), tile + 6);
  },
  'square preview 2: one obstruction, a whole refusal, a snow-covered street and a garden': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.place('well', 12, 25);
      step();
      step(3000);
    });
    const mixed = await take(page, 'plot', 12, 25, 7);
    deepEqual(mixed.states, ['blocked', 'part', 'part', 'part']);
    equal(mixed.rim, 'square edges');
    ok(await page.locator('#tip.bad').isVisible());
    await picture(page, '03-autumn-obstruction');
    const wrong = await take(page, 'plot', 12, 31);
    deepEqual(wrong.states, Array(4).fill('blocked'));
    const tip = await page.locator('#tip').boundingBox();
    ok(tip && tip.y > (await aim(page, 13, 32))[1] + 18);
    await picture(page, '04-no-street');
    await page.evaluate(() => Object.assign(game.town.state.freePlay!, { start: 1, snow: true }));
    const snow = await take(page, 'store', 16, 25, SNOW.usual.from + SNOW.usual.lasts * 0.6);
    ok(snow.states.length > 1 && snow.states.every((one) => one === 'free'));
    const alpha = await page.evaluate(() => game.view.layers.ghost.children[0].alpha);
    equal(alpha, 0.8);
    ok(await page.evaluate(() => game.view.hasSnow));
    await picture(page, '05-snow-store');
    const garden = await take(page, 'garden', 14, 29);
    equal(garden.states.length, 9);
    await picture(page, '06-garden');
    const aroundWell = await take(page, 'garden', 12, 25);
    equal(aroundWell.states.length, 9);
    equal(aroundWell.states[aroundWell.tiles.indexOf(25 * 64 + 12)], 'blocked');
  },
  'square preview 3: a farm, a 12 by 12 field and a tool at the map edge': async () => {
    const page = await newTown({ viewport: { width: 1440, height: 900 } });
    await page.evaluate(() => void freeTown());
    const farm = await take(page, 'farmhouse', 21, 26);
    equal(farm.states.length, 9 + (await page.evaluate(() => game.view.hints.sowing!.sown.size)));
    await picture(page, '07-farm');
    await page.evaluate(() => Object.assign(game.town.state.freePlay!, { start: 1, snow: true }));
    await take(page, 'farmhouse', 21, 26, SNOW.usual.from + SNOW.usual.lasts * 0.6);
    ok(await page.evaluate(() => game.view.hasSnow));
    await picture(page, '12-snow-farm');
    await take(page, 'farmhouse', 21, 26);
    await page.mouse.click(...(await aim(page, 21, 26)));
    await page.waitForFunction(() => {
      step();
      return !game.view.glide;
    });
    await page.evaluate(() => {
      const { view, town } = game;
      view.zoom(0.5);
      view.centre(town, 21, 28);
      view.world.x -= 170;
      step();
    });
    await page.mouse.move(...(await aim(page, 16, 23)));
    await page.mouse.down();
    await page.mouse.move(...(await aim(page, 27, 34)));
    const field = await drawn(page);
    equal(field.states.length, 144);
    ok(field.states.includes('blocked'));
    await picture(page, '08-field');
    await page.mouse.up();
    // What grows there already is no mistake and no offer: it has no square, and the price leaves it out.
    const grown = await page.evaluate(() => {
      const { fields } = game.town.state.freePlay as unknown as { fields: Record<string, unknown> };
      return Object.keys(fields).map(Number);
    });
    ok(grown.length > 20);
    await page.mouse.move(...(await aim(page, 27, 34)));
    await page.mouse.down();
    await page.mouse.move(...(await aim(page, 16, 23)));
    const again = await drawn(page);
    deepEqual(
      again.tiles.filter((tile) => grown.includes(tile)),
      [],
    );
    ok(again.states.every((one) => one === 'blocked'));
    await page.mouse.up();
    await page.evaluate(() => game.view.zoom(2));
    const edge = await take(page, 'plot', 63, 63);
    equal(edge.states.length, 1);
    deepEqual(edge.states, ['blocked']);
    await picture(page, '09-map-edge');
  },
  'square preview 4: water has a red fill and the first tap uses the same mark as a mouse': async () => {
    const page = await newTown({ hasTouch: true, viewport: { width: 1180, height: 820 } });
    await page.evaluate(() => void freeTown());
    const water = await take(page, 'street', 18, 38);
    deepEqual(water.states, ['blocked']);
    await settle(page);
    const red = await pixel(page, 18, 38);
    await page.mouse.move(1, 1);
    await settle(page);
    const bare = await pixel(page, 18, 38);
    ok(red[0] > bare[0] + 40 && red[0] > Math.max(red[1], red[2]), JSON.stringify({ red, bare }));
    const mouse = await take(page, 'well', 10, 25);
    deepEqual(mouse.states, ['free']);
    await page.mouse.move(1, 1);
    await page.touchscreen.tap(...(await aim(page, 10, 25)));
    deepEqual(await drawn(page), mouse);
    ok(await page.locator('#shade button').isVisible());
    await picture(page, '10-touch');
    // While the shade waits for its second tap the coins may go, and then no button offers it.
    await page.evaluate(() => {
      game.town.state.money = game.town.creditLimit;
    });
    await page.waitForTimeout(600);
    deepEqual((await drawn(page)).states, ['blocked']);
    ok(await page.locator('#shade button.main').isHidden(), 'no button without coins');
  },

  'square preview 5: a 60-tile street keeps one rim and reuses it on a quiet frame': async () => {
    const page = await newTown({ viewport: { width: 1850, height: 1060 } });
    await page.evaluate(() => {
      const { view, town } = freeTown();
      view.zoom(0.5);
      view.centre(town, 31, 27);
      view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
      game.setTool('street');
      step();
    });
    await page.mouse.move(...(await aim(page, 2, 27)));
    await page.mouse.down();
    await page.mouse.move(...(await aim(page, 61, 27)));
    const road = await drawn(page);
    equal(road.tiles.length, 60);
    ok(
      await page.evaluate(() => {
        const { view } = game;
        const edges = () => view.layers.ghost.children.filter((one) => one.label === 'square edges');
        const before = edges();
        step(1);
        return before.length === 1 && before[0] === edges()[0];
      }),
    );
    await page.mouse.up();
  },

  'square preview 6: street colours on sand, clay, dry ground and rock at close zoom': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.open('river-mouth', true);
      game.setSpeed(0);
      game.view.zoom(2);
      step();
    });
    for (const [x, y, state] of [
      [22, 42, 'free'],
      [34, 44, 'free'],
      [37, 42, 'free'],
      [35, 44, 'blocked'],
    ] as const) {
      const shown = await take(page, 'street', x, y, 5);
      deepEqual(shown.states, [state], JSON.stringify({ x, y, shown }));
      const [red, green] = await pixel(page, x, y);
      ok(state === 'free' ? green > red + 30 : red > green + 30, JSON.stringify({ x, y, red, green }));
    }
  },

  'square preview 7: street remains visible on occupied ground, behind a roof, on a bridge and at the map edge':
    async () => {
      const page = await newTown({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      await page.evaluate(() => {
        const { town, view } = freeTown();
        const junction = 24 * 64 + 20;
        town.pave([junction - 64, junction, junction + 64]);
        for (const delta of [-64, -1, 0, 1, 64])
          if (!town.state.roads[junction + delta]) throw new Error('Expected a four-way street crossing');
        const home = town.place('plot', 12, 25)!;
        Object.assign(home, { site: 0, live: true, floors: 3, q: 2 });
        const burnt = town.place('plot', 16, 25)!;
        const { id, kind, x, y, q, floors } = burnt;
        town.state.blds = town.state.blds.filter((b) => b !== burnt);
        const book = town.state.freePlay!;
        book.ruins = [{ id, kind, x, y, q, floors, lost: {}, month: town.month() }];
        book.crossings = [
          {
            id: town.state.next++,
            kind: 'timberHigh',
            from: 35 * 64 + 31,
            to: 40 * 64 + 31,
            laid: [],
            ticksLeft: 0,
            closed: false,
            staffed: true,
            month: 0,
            carts: 0,
            people: 0,
          },
        ];
        town.rebuild(true);
        view.centre(town, 12, 25);
        game.setTool('street');
        step();
      });
      for (const [name, x, y, state, lift] of [
        ['home', 12, 25, 'blocked', 0],
        ['street', 12, 24, 'free', 0],
        ['street crossing', 20, 24, 'free', 0],
        ['bridge', 31, 38, 'free', 72],
        ['tree', 4, 31, 'blocked', 0],
        ['ruin', 16, 25, 'blocked', 0],
        ['water', 18, 38, 'blocked', 0],
        ['bank', 18, 35, 'free', 0],
        ['edge', 63, 63, 'free', 0],
        ['behind a roof', 11, 23, 'free', 0],
      ] as const) {
        await page.evaluate(
          ([x, y]) => {
            game.view.centre(game.town, x, y);
            step(1);
          },
          [x, y] as const,
        );
        const [a, b] = await aim(page, x, y);
        await page.mouse.move(a + 4, b - lift);
        await page.mouse.move(a, b - lift);
        await settle(page);
        const now = await drawn(page);
        deepEqual(now.tiles, [64 * y + x], `${name} ${JSON.stringify(now)}`);
        deepEqual(now.states, [state], name);
        if (name === 'behind a roof')
          ok(await page.evaluate(() => game.view.hiding.size > 0), 'A tall building hides this tile');
        if (state === 'blocked') ok(await page.locator('#tip.bad').isVisible(), name);
        // Compare the actual pixels under the pointer with the marks hidden for one render.
        const change = await page.evaluate(
          ([x, y]) => {
            const { app, layers } = game.view;
            const copy = document.createElement('canvas');
            const pen = copy.getContext('2d')!;
            const scale = app.canvas.width / app.canvas.clientWidth;
            const read = () => {
              app.render();
              pen.drawImage(
                app.canvas,
                (x - 10) * scale,
                (y - 5) * scale,
                20 * scale,
                10 * scale,
                0,
                0,
                20,
                10,
              );
              return pen.getImageData(0, 0, 20, 10).data;
            };
            const marked = read();
            layers.top.visible = layers.ghost.visible = false;
            const bare = read();
            layers.top.visible = layers.ghost.visible = true;
            app.render();
            return marked.reduce((sum, c, i) => sum + Math.abs(c - bare[i]), 0) / 200;
          },
          [a, b - lift] as const,
        );
        ok(change > 20, `${name} ${change}`);
      }
      await page.evaluate(() => {
        game.view.centre(game.town, 12, 25);
        step(1);
      });
      await page.mouse.move(...(await aim(page, 12, 22)));
      await page.mouse.down();
      await page.mouse.move(...(await aim(page, 12, 28)));
      const road = await drawn(page);
      deepEqual(road.states, ['free', 'free', 'free', 'blocked', 'blocked', 'free', 'free']);
      // The way round is a dotted line from the last good tile to the next one, and no ground of a third colour.
      deepEqual(await page.evaluate(() => [game.view.hints.ways, game.view.hints.better]), [
        [
          [
            [12, 24],
            [11, 24],
            [11, 25],
            [11, 26],
            [11, 27],
            [12, 27],
          ].map(([x, y]) => 64 * y + x),
        ],
        undefined,
      ]);
      await picture(page, '11-street-home');
      await page.mouse.up();
    },
  'square preview 8: the temple at the foot of the hill': async () => {
    const page = await newTown({ viewport: { width: 1440, height: 900 } });
    await page.evaluate(() => {
      const { town } = freeTown();
      const book = town.state.freePlay!;
      book.rank = book.rankSeen = 4;
      town.pave(Array.from({ length: 13 }, (_, i) => 24 * 64 + 33 + i));
      step();
    });
    const temple = await take(page, 'jupiter', 41, 19);
    deepEqual(temple.states, Array(25).fill('free'));
    await picture(page, '13-temple-hill');
  },
  'square preview 9: a finger draws six separate plots and Remove keeps only its own red mark': async () => {
    const page = await newTown({
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
      viewport: { width: 1440, height: 900 },
    });
    await page.evaluate(() => {
      const { town, view } = freeTown();
      view.centre(town, 14, 25);
      step();
    });
    const cdp = await page.context().newCDPSession(page);
    for (const tool of ['plot', 'remove']) {
      await page.evaluate((tool) => {
        game.setTool(tool);
        step();
      }, tool);
      for (const col of [9, 14, 19]) {
        const [x, y] = await aim(page, col, 25);
        await cdp.send('Input.dispatchTouchEvent', {
          type: col === 9 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x, y, id: 0 }],
        });
        await page.waitForTimeout(40);
      }
      const row = await drawn(page);
      if (tool === 'plot') {
        equal(await page.evaluate(() => game.view.hints.ghosts?.length), 6);
        deepEqual(row.states, Array(24).fill('free'));
        await picture(page, '14-touch-plots');
      } else {
        equal(await page.evaluate(() => game.view.hints.closes?.length), 24);
        equal(row.states.length, 0);
        ok((await page.locator('#tip').innerText()).includes('Remove'));
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await drawn(page);
    }
  },
  'square preview 10: the colour follows the coins and the town while the pointer rests, and a bridge that waits costs nothing':
    async () => {
      const page = await newTown();
      await page.evaluate(() => void freeTown());
      const states = async () => {
        // The hand looks again after half a second of the clock on the wall.
        await page.waitForTimeout(600);
        return (await drawn(page)).states;
      };
      const coins = (left: number) =>
        page.evaluate((left) => {
          game.town.state.money = game.town.creditLimit + left;
        }, left);
      for (const [tool, x, y, many] of [
        ['well', 12, 25, 1],
        ['plot', 12, 25, 4],
        ['garden', 14, 29, 9],
      ] as const) {
        await coins(5000);
        // A garden asks for goods too, and those are not here.
        const first = await take(page, tool, x, y);
        equal(first.states.length, many, tool);
        if (first.states[0] !== 'free') continue;
        await coins(0);
        deepEqual(await states(), Array(many).fill('blocked'), `${tool} without coins`);
        ok(await page.locator('#tip.bad').isVisible(), tool);
        await coins(5000);
        deepEqual(await states(), Array(many).fill('free'), `${tool} with coins again`);
        equal(await page.locator('#tip.bad').count(), 0, tool);
      }
      // Somebody else takes the place.
      await take(page, 'plot', 12, 25);
      await page.evaluate(() => game.town.place('well', 12, 25));
      deepEqual(await states(), ['blocked', 'part', 'part', 'part']);
      // The same answer leaves the marks and the note as they are.
      await page.evaluate(() => game.town.revision++);
      const before = await page.locator('#tip').innerText();
      deepEqual(await states(), ['blocked', 'part', 'part', 'part']);
      equal(await page.locator('#tip').innerText(), before);
      // Nobody builds a wall while a band stands before the gate, so it is no green one.
      await page.evaluate(() => {
        game.town.state.freePlay!.war = {
          setting: 'raids',
          since: 0,
          bands: [],
          pieces: { shields: 0, blades: 0, throwing: 0, bows: 0, horses: 0, ballistas: 0 },
          hurt: [],
          stone: [],
          past: [],
          paid: 0,
          steps: 0,
        };
      });
      const wall = await take(page, 'townTower', 20, 27);
      deepEqual(wall.states, Array(4).fill('free'), JSON.stringify(wall));
      await page.evaluate(() => {
        game.town.state.freePlay!.war!.shut = true;
        game.town.revision++;
      });
      deepEqual(await states(), Array(4).fill('blocked'), 'a tower while the gates are shut');
      await page.evaluate(() => {
        game.town.state.freePlay!.war!.shut = undefined;
        game.town.revision++;
      });
      // A pinned bridge: no frame draws the marks again while nothing changes.
      await page.evaluate(() => {
        game.view.centre(game.town, 31, 37);
        game.setTool('street');
        step();
      });
      await page.mouse.move(...(await aim(page, 31, 34)));
      await page.mouse.down();
      await page.mouse.move(...(await aim(page, 31, 41)));
      await page.mouse.up();
      ok(await page.locator('#crossing').isVisible(), 'the card of the bridge');
      const redrawn = await page.evaluate(() => {
        const edges = () => game.view.layers.ghost.children.at(-1);
        step(1);
        let count = 0;
        for (let i = 0; i < 10; i++) {
          const old = edges();
          step(1);
          if (old !== edges()) count++;
        }
        return count;
      });
      ok(redrawn <= 1, `${redrawn} of 10 frames`);
    },
  'square preview 11: in the first episode of the saga green builds and red does not, for each of the first tasks':
    async () => {
      const page = await newSaga();
      await page.evaluate(() => {
        game.setSpeed(0);
        step();
      });
      const wrong: string[] = [];
      for (const tool of ['street', 'landing', 'granary', 'food', 'plot']) {
        // A click wherever the pointer stops, from the homes to the water.
        const [seen, built] = [new Set<string>(), { free: 0, blocked: 0 }];
        await page.evaluate((tool) => {
          game.view.centre(game.town, 40, 33);
          game.setTool(tool);
          step();
        }, tool);
        // The dots on the land lead to a bank with fish. He draws that street first, and the town lies there now.
        if (tool === 'landing')
          await page.evaluate(() => {
            const { town, view } = game;
            const [near] = [...view.nearPlaces].sort((a, b) => a.street.length - b.street.length);
            town.pave(near.street);
            view.centre(town, near.tile % town.map.size, Math.floor(near.tile / town.map.size));
            step();
          });
        await settle(page);
        for (let y = 130; y < 640; y += 46)
          for (let x = 330; x < 1150; x += 74) {
            const isMap = await page.evaluate(
              ([x, y]) => document.elementFromPoint(x, y) === game.view.app.canvas,
              [x, y] as const,
            );
            if (!isMap) continue;
            await page.mouse.move(x, y);
            const { states, tiles } = await drawn(page);
            if (!states.length || seen.has(tiles.join())) continue;
            seen.add(tiles.join());
            const isFree = states.every((one) => one === 'free');
            const isThere = await page.evaluate(
              (tile) => tile !== undefined && !!game.town.state.roads[tile],
              tool === 'street' ? tiles[0] : undefined,
            );
            if (isThere) continue;
            const count = () =>
              page.evaluate(() => {
                const { blds, roads } = game.town.state;
                return blds.length + roads.filter(Boolean).length;
              });
            const before = await count();
            await page.mouse.down();
            await page.mouse.up();
            const isBuilt = (await count()) > before;
            if (isBuilt !== isFree)
              wrong.push(`${tool} ${x},${y}: ${states} ${isBuilt ? 'built' : 'not built'}`);
            built[isFree ? 'free' : 'blocked']++;
            if (isBuilt) await page.keyboard.press('Meta+z');
            await page.evaluate((tool) => game.setTool(tool), tool);
            if (isFree && built.free === 1) {
              await page.mouse.move(x + 1, y);
              await drawn(page);
              await picture(page, `15-saga-${tool}`);
            }
          }
        console.log(`      ${tool}: ${built.free} green, ${built.blocked} red`);
        ok(built.free > 0 && built.blocked > 0, tool);
        if (tool !== 'street') continue;
        // The first task: the street from the homes to the river.
        await page.mouse.move(...(await aim(page, 39, 33)));
        await page.mouse.down();
        await page.mouse.move(...(await aim(page, 34, 33)));
        deepEqual((await drawn(page)).states, Array(6).fill('free'));
        await picture(page, '15-saga-river');
        await page.mouse.up();
      }
      deepEqual(wrong, []);
    },
});
