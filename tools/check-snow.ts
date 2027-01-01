// Snow on a great work in the real page: it comes, it melts, and in summer nothing of it is left in memory.
import { equal, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { GREAT } from '../src/data/greatWorks';
import { VALLEY } from '../src/data/maps';
import { SNOW } from '../src/data/weather';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { snowNow } from '../src/sim/weather';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: {
  snowMemory(): { masks: number; sheets: number; due: number; seen: number; bytes: number };
};
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;

/** Frames without work after which all is painted, and the most that we wait for. */
const WAIT = { quiet: 20, most: 600 };
export const snowChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'great works: snow comes on one, melts, and leaves nothing in memory in summer': async () => {
    const page = await newTown();
    const { comes, goes } = SNOW;
    const { from, lasts } = SNOW.usual;
    const months = {
      autumn: from - 3,
      december: from - 0.4,
      snow: from + comes + 0.03,
      thaw: from + lasts - goes * 0.5,
      summer: from + 6,
    };
    const ticks = Object.entries(months).map(([name, month]) => [name, Math.round(month * MONTH)] as const);
    const winter = new Town(VALLEY, 'freePlay');
    winter.state.freePlay!.snow = true;
    winter.state.tick = Math.round(months.snow * MONTH);
    const start = Array.from({ length: 200 }, (_, i) => i * 7919).find((day) => {
      winter.state.freePlay!.start = day;
      return snowNow(winter) === 1;
    })!;
    const found = await page.evaluate(
      async ({ start, ticks, stages, wait }) => {
        const { town, view } = freeTown();
        const free = town.state.freePlay!;
        free.queue = [];
        free.rank = free.rankSeen = 4;
        Object.assign(free, { start, snow: true });
        // A large town lives elsewhere: here only its number counts.
        for (const x of [12, 14, 16, 18, 20, 22]) {
          const home = town.place('plot', x, 22);
          if (home) Object.assign(home, { live: true, floors: 60, q: 3 });
        }
        town.rebuild();
        const place = () => {
          for (let y = 24; y < town.map.size - 12; y++)
            for (let x = 4; x < town.map.size - 12; x++) {
              const one = town.place('amphitheatre', x, y);
              if (one) return one;
            }
          return undefined;
        };
        const bowl = place();
        if (!bowl) throw new Error('No place for the amphitheatre');
        bowl.work = { done: stages, running: false, ticksLeft: 0, got: {}, inUse: true };
        town.rebuild(true);
        view.centre(town, bowl.x + 4, bowl.y + 4);
        const copy = document.createElement('canvas');
        const pen = copy.getContext('2d', { willReadFrequently: true })!;
        const seen: Record<string, { white: number; masks: number; sheets: number; bytes: number }> = {};
        for (const [name, tick] of ticks) {
          town.state.tick = tick;
          step(3000);
          // The masks are unpacked beside the page, and each one takes some frames.
          for (let quiet = 0, i = 0; quiet < wait.quiet && i < wait.most; i++) {
            step(16);
            await new Promise((done) => setTimeout(done, 5));
            quiet = game.snowMemory().due ? 0 : quiet + 1;
          }
          view.app.render();
          const { canvas } = view.app;
          copy.width = canvas.width;
          copy.height = canvas.height;
          pen.drawImage(canvas, 0, 0);
          const sharp = canvas.width / canvas.clientWidth;
          const at = view.buildings.get(bowl.id)!.box.getGlobalPosition();
          // Only its seats, and no meadow round it.
          const [wide, high] = [300 * sharp, 110 * sharp];
          const { data } = pen.getImageData(at.x * sharp - wide / 2, at.y * sharp - high, wide, high);
          let white = 0;
          for (let i = 0; i < data.length; i += 4) {
            const colour = [data[i], data[i + 1], data[i + 2]];
            const least = Math.min(...colour);
            if (least > 205 && Math.max(...colour) - least < 14) white++;
          }
          const { masks, sheets, bytes } = game.snowMemory();
          seen[name] = { white, masks, sheets, bytes };
        }
        return seen;
      },
      { start, ticks, stages: GREAT.amphitheatre.stages.length, wait: WAIT },
    );
    const said = JSON.stringify(found);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/snow-summer.png` });
    ok(found.snow.white > found.thaw.white * 1.25, said);
    ok(found.thaw.white > found.december.white + 1500, said);
    ok(Math.abs(found.summer.white - found.autumn.white) < 600, said);
    ok(found.december.masks > 0, `the mask is ready before the snow: ${said}`);
    for (const { masks, sheets, bytes } of [found.autumn, found.summer])
      equal(masks + sheets + bytes, 0, `nothing is kept: ${said}`);
  },
});
