// Pictures of the northern test town: four seasons, snow, a turn of the map, from near and from afar, and a roof in flames.
// bun run build && bun tools/shots-north.ts [directory] [names...]
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Town } from '../src/sim/town';
import type { View } from '../src/view/view';
import { NORTH_MIDDLE, NORTH_RIVER, northTown } from '../test/north-town';
import { GAME_PAGE, openBrowser } from './browser';
import { ready } from './screenTown';

declare const game: {
  open(key: string, fresh: boolean): void | Promise<void>;
  town: Town;
  view: View;
  setSpeed(n: number): void;
  refresh(): void;
};
interface Shot {
  /** Months since 1 March. */
  month: number;
  turn?: number;
  zoom?: number;
  at?: [x: number, y: number];
  burns?: boolean;
  /** Points of the screen. */
  size?: [width: number, height: number];
}
const SHOTS: Record<string, Shot> = {
  // From as far as the game goes, on a screen so large that all of the town and its land is in sight.
  whole: { month: 4.5, zoom: 0.5, at: [33, 36], size: [2600, 1500] },
  'whole-autumn': { month: 7.7, zoom: 0.5, at: [33, 36], size: [2600, 1500] },
  spring: { month: 2.2 },
  summer: { month: 4.5 },
  autumn: { month: 7.7 },
  winter: { month: 9.5 },
  snow: { month: 10.35 },
  'summer-turned': { month: 4.5, turn: 1 },
  'autumn-turned': { month: 7.7, turn: 2 },
  'snow-turned': { month: 10.35, turn: 3 },
  river: { month: 4.5, at: [NORTH_RIVER.x, NORTH_RIVER.y] },
  'river-spring': { month: 1.2, at: [NORTH_RIVER.x, NORTH_RIVER.y] },
  'river-autumn': { month: 7.7, at: [NORTH_RIVER.x, NORTH_RIVER.y] },
  'river-snow': { month: 10.35, at: [NORTH_RIVER.x, NORTH_RIVER.y] },
  'meadow-near': { month: 7.7, zoom: 2, at: [20, 48] },
  'farm-near': { month: 4.5, zoom: 2, at: [51, 27] },
  'wood-near': { month: 7.9, zoom: 2, at: [48, 15] },
  'brewhouse-snow': { month: 10.35, zoom: 2, at: [44, 24] },
  fire: { month: 4.5, zoom: 2, burns: true },
};
const [out = '/private/tmp/senate-north-shots', ...names] = process.argv.slice(2);
const folder = resolve(out);
await mkdir(folder, { recursive: true });
const browser = await openBrowser();
const errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(GAME_PAGE);
  await page.waitForFunction('Boolean(window.game)');
  // No save can hold this town, and the page would say so over the picture.
  await page.addStyleTag({ content: '#notice, #guide { display: none !important }' });
  for (const [
    name,
    { month, turn = 0, zoom = 1, at = [NORTH_MIDDLE.x, NORTH_MIDDLE.y], burns, size = [1440, 900] },
  ] of Object.entries(SHOTS)) {
    if (names.length && !names.includes(name)) continue;
    await page.setViewportSize({ width: size[0], height: size[1] });
    // No save may hold a brewhouse outside Comum, so the state goes into an open town.
    await page.evaluate(
      async ({ state, turn, zoom, at }) => {
        await game.open('north-test', true);
        game.setSpeed(0);
        Object.assign(game.town.state, JSON.parse(state));
        game.town.rebuild(true);
        const { view, town } = game;
        while (view.turn !== turn) view.rotate(town, 1);
        view.resetZoom();
        if (zoom !== 1) view.zoom(zoom);
        view.centre(town, at[0], at[1]);
        game.refresh();
      },
      { state: JSON.stringify(northTown(month, burns).state), turn, zoom, at },
    );
    await ready(page);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: resolve(folder, `${name}.png`) });
    console.log(name);
  }
} finally {
  await browser.close();
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}
