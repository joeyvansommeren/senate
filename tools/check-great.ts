// The great bronze in the real page: stakes, the camp that the panel offers, a stage with one cause and one button, and a picture that
// grows and is the same after the town was opened again.
import { deepEqual, equal, match, notEqual, ok } from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { RACES } from '../src/data/circus';
import { GAMES, GREAT } from '../src/data/greatWorks';
import { MONTH } from '../src/data/year';
import type { Town } from '../src/sim/town';
import type { Bld, Work } from '../src/sim/types';
import type { View } from '../src/view/view';

// The page helpers are installed by check-page.
declare const game: { town: Town; view: View; tool: string; setTool(tool: string): void; refresh(): void };
declare function freeTown(): { town: Town; view: View };
declare function step(ms?: number): void;
declare function artIsHere(): Promise<void>;

const picture = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  // The steps of a check draw nothing.
  await page.evaluate(() => game.view.app.render());
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
const panel = (page: Page) => page.locator('#info').innerText();
/** Changes the work, and gives the name of its picture. */
const change = (page: Page, id: number, work: Partial<Work>) =>
  page.evaluate(
    ([bld, more]) => {
      const { town, view } = game;
      Object.assign(town.bld(bld)!.work!, more);
      town.rebuild();
      view.chosen = { bld };
      step();
      step();
      game.refresh();
      return view.buildings.get(bld)!.name;
    },
    [id, work] as const,
  );

export const greatChecks = (newTown: () => Promise<Page>): Record<string, () => Promise<void>> => ({
  'great works: stakes, a camp from the panel, one cause with one button, and a picture that grows':
    async () => {
      const page = await newTown();
      const id = await page.evaluate(() => {
        const { town } = freeTown();
        const book = town.state.freePlay!;
        book.queue = [];
        for (const [i, x] of [12, 14, 16, 18, 20, 22].entries())
          for (const y of i < 6 ? [22, 25] : [22]) {
            const home = town.place('plot', x, y);
            if (home) Object.assign(home, { live: true, floors: 4, q: 3 });
          }
        // The people of a larger town live elsewhere: here only their number counts.
        for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 20;
        town.rebuild();
        game.setTool('greatBronze');
        if (game.tool !== 'greatBronze') throw new Error('The tool is not in the list');
        const work = town.place('greatBronze', 25, 25);
        game.setTool('hand');
        return work!.id;
      });
      const staked = await change(page, id, {});
      match(staked, /^gw-greatBronze_0_2_/);
      match(await panel(page), /Stakes and a cord/);
      match(await panel(page), /Needs a camp within 24 tiles/);
      await picture(page, 'great-stakes');
      await page.click('#info [data-do=take]');
      equal(await page.evaluate(() => game.tool), 'camp', 'the button gives the camp');
      await page.evaluate(() => {
        const { town } = game;
        game.setTool('hand');
        for (let x = 24; x < 40; x++)
          for (const y of [22, 25, 28]) if (!town.listOf('camp', ['camp']).length) town.place('camp', x, y);
        const camp = town.listOf('camp', ['camp'])[0];
        if (!camp) throw new Error('No place for a camp');
        camp.site = 0;
        town.rebuild();
      });
      const names: string[] = [];
      for (const left of [16000, 9000, 5000])
        names.push(
          await change(page, id, { done: 1, running: true, ticksLeft: left, got: { stone: 80 }, paid: 1 }),
        );
      equal(new Set(names).size, 3, 'more of it stands each time');
      match(await panel(page), /Waits for 4 loads of bricks/);
      equal(await page.locator('#info button.main').count(), 1, 'one cause has one button');
      await picture(page, 'great-waits');
      await page.check('#info input[name=when][value=first]');
      equal(await page.evaluate((bld) => game.town.bld(bld)!.work!.when, id), 'first');
      // The first answer is marked, so one click begins.
      await change(page, id, {
        done: 2,
        running: false,
        ticksLeft: 0,
        got: {},
        paid: undefined,
        when: undefined,
      });
      equal(await page.locator('#info input[name=answer]:checked').count(), 1);
      await page.click('#info [data-do=start-stage]');
      equal(await page.evaluate((bld) => game.town.bld(bld)!.work!.answer, id), 'wheat');
      match(await panel(page), /The sculptor is on the road/);
      const done = await change(page, id, {
        done: 5,
        running: false,
        ticksLeft: 0,
        got: {},
        master: undefined,
        paid: undefined,
      });
      notEqual(done, names[2]);
      match(await panel(page), /Finished/);
      await picture(page, 'great-done');
    },
  'great works: a great temple on a slope, from its first field to the offering': async () => {
    const page = await newTown();
    const [id, isSlope] = await page.evaluate(() => {
      const { town } = freeTown();
      const book = town.state.freePlay!;
      book.queue = [];
      book.rank = book.rankSeen = 4;
      for (const x of [12, 14, 16, 18, 20, 22]) {
        const home = town.place('plot', x, 22);
        if (home) Object.assign(home, { live: true, floors: 60, q: 3 });
      }
      town.rebuild();
      const { size, height } = town.map;
      for (let y = 8; y < size - 16; y++)
        for (let x = 8; x < size - 16; x++) {
          const levels = Array.from({ length: 64 }, (_, i) => height[(y + (i >> 3)) * size + x + (i % 8)]);
          if (new Set(levels).size !== 2) continue;
          const work = town.place('greatTemple', x, y);
          if (work) return [work.id, true] as const;
        }
      return [0, false] as const;
    });
    equal(isSlope, true, 'a slope can carry it');
    const names = [await change(page, id, {})];
    match(names[0], /^gw-greatTemple_0_\d+_/);
    match(await panel(page), /Whose house is it/);
    equal(await page.locator('#info input[name=answer]').count(), 3);
    await picture(page, 'temple-stakes');
    await page.evaluate((bld) => {
      game.town.bld(bld)!.god = { whole: false };
    }, id);
    const none = { ticksLeft: 0, got: {}, running: false };
    names.push(await change(page, id, { ...none, god: 'jupiter', done: 1 }));
    await picture(page, 'temple-hill');
    match(await panel(page), /The great temple of Jupiter/);
    match(await panel(page), /What is below the terrace/);
    names.push(await change(page, id, { ...none, answer: 'green', done: 3 }));
    names.push(await change(page, id, { ...none, answer: 'green', done: 4 }));
    match(await panel(page), /On a terrace every ground is good/);
    await page.evaluate((bld) => {
      game.town.bld(bld)!.god = { whole: true, opened: 0 };
    }, id);
    names.push(await change(page, id, { ...none, answer: 'green', done: 6 }));
    equal(new Set(names).size, 5, 'each stage has a picture of its own');
    match(await panel(page), /A planted slope/);
    match(await panel(page), /Offering/);
    await picture(page, 'temple-done');
  },
  'great works: patch by patch it becomes the same picture as laid in one go': async () => {
    /** The pixels of the temple in this stage, reached with so many small steps, as one number. */
    const reach = async (steps: number, done: number, all: number, part: number) => {
      const page = await newTown();
      return page.evaluate(
        async ([steps, done, all, part]) => {
          const { town, view } = freeTown();
          town.state.freePlay!.queue = [];
          const home = town.place('plot', 12, 22)!;
          Object.assign(home, { live: true, floors: 100, q: 3 });
          town.rebuild();
          let work = null;
          for (let y = 10; y < 60 && !work; y++)
            for (let x = 26; x < 60 && !work; x++) {
              work = town.place('greatBronze', x, y);
            }
          const b = work ?? town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
          // Only what is in sight is laid at once.
          view.centre(town, b.x + 2, b.y + 2);
          const show = (now: number) => {
            Object.assign(b.work!, { done, running: true, answer: 'potter', paid: 1, got: {} });
            b.work!.ticksLeft = Math.max(1, Math.round(all * (1 - now)));
            town.revision++;
            step();
          };
          show(0);
          // Its sheets come now.
          await artIsHere();
          for (let i = 1; i <= steps; i++) show((part * i) / steps);
          const picture = view.buildings.get(b.id)!;
          const canvas = picture.sprite!.texture.source.resource as HTMLCanvasElement;
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          let [sum, seen] = [0, 0];
          for (let i = 0; i < data.length; i += 4) {
            if (!data[i + 3]) continue;
            seen++;
            sum = (sum * 31 + data[i] * 65536 + data[i + 1] * 256 + data[i + 2] + i) % 2147483647;
          }
          return `${picture.name} ${seen} ${sum}`;
        },
        [steps, done, all, part] as const,
      );
    };
    for (const [done, part] of [
      [2, 0.6],
      [3, 0.75],
    ]) {
      const { hands, months } = GREAT.greatBronze.stages[done];
      const all = hands * months * MONTH;
      const [slow, once] = [await reach(30, done, all, part), await reach(1, done, all, part)];
      match(slow, /^gw-greatBronze_\d+_\d+_\d \d{4,} \d+$/);
      equal(slow, once);
    }
  },
  'great works: the panel leaves the whole work free, and never moves what the player moved': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      const { town, view } = freeTown();
      town.state.freePlay!.queue = [];
      Object.assign(town.place('plot', 12, 22)!, { live: true, floors: 100, q: 3 });
      town.rebuild();
      for (let x = 20; x < 60 && !town.listOf('greatTemple', ['greatTemple']).length; x++)
        for (let y = 20; y < 60; y++) town.place('greatTemple', x, y);
      const b = town.listOf('greatTemple', ['greatTemple'])[0];
      Object.assign(b, { god: { whole: true, opened: 0 } });
      Object.assign(b.work!, { done: 6, god: 'jupiter', answer: 'shops' });
      town.rebuild();
      // Centre the work near the edge of the usable map, inside the town.
      view.goTo(town, (b.y + 4) * town.map.size + b.x + 4, [
        document.getElementById('panel')!.getBoundingClientRect().left - 140,
        innerHeight / 2,
      ]);
      for (let i = 0; i < 40; i++) step();
    });
    const where = () =>
      page.evaluate(() => {
        for (let i = 0; i < 40; i++) step();
        return [game.view.world.x, game.view.world.y];
      });
    const box = page.viewportSize()!;
    const before = await where();
    const aimed = (await page.locator('#panel').boundingBox())!.x - 140;
    await page.mouse.click(aimed, box.height / 2);
    const freed = await where();
    notEqual(freed.join(), before.join(), 'the map moved');
    const side = (await page.locator('#info').boundingBox())!;
    // The sheets of the temple come when it is first in sight.
    await page.evaluate(() => artIsHere());
    await where();
    await picture(page, 'temple-free');
    // Its middle went as far to the side as half of its picture needs.
    const middle = aimed + freed[0] - before[0];
    equal(middle + 320 <= side.x + 1 || middle - 320 >= side.x + side.width - 1, true, `${middle} ${side.x}`);
    await page.evaluate(() => {
      game.view.world.x += 90;
      for (let i = 0; i < 3; i++) step();
    });
    const moved = await where();
    await page.mouse.click(moved[0] - freed[0] + middle, box.height / 2 + freed[1] - before[1]);
    equal((await where()).join(), moved.join(), 'what he moved stays');
  },
  'great works: the arch takes the turn of the street, and people go through it': async () => {
    const page = await newTown();
    const [id, lane, front] = await page.evaluate(() => {
      const { town } = freeTown();
      town.state.freePlay!.queue = [];
      const { roads } = town.state;
      const { size } = town.map;
      for (const x of [12, 14, 16, 18, 20, 22])
        for (const y of [22, 25]) {
          const home = town.place('plot', x, y);
          if (home) Object.assign(home, { live: true, floors: 30, q: 3 });
        }
      // Somewhere there is room for a straight street.
      for (let y = 26; y < 50; y += 3) town.pave(Array.from({ length: 12 }, (_, i) => y * size + 20 + i));
      for (const looks of [0, 1])
        for (let y = 0; y < size; y++)
          for (let x = 0; x < size; x++) {
            const b = town.place('greatArch', x, y, undefined, looks);
            if (!b) continue;
            const below = [1, 2].map((far) => (looks ? (y + far) * size + x : y * size + x + far));
            return [b.id, below.find((tile) => roads[tile])!, looks] as const;
          }
      throw new Error('No street for it');
    });
    const names = [await change(page, id, {})];
    match(await panel(page), /Two piers/);
    match(await panel(page), /a deed to show/);
    for (const done of [1, 2]) names.push(await change(page, id, { done, ticksLeft: 0, got: {} }));
    match(await panel(page), /What do we write on it\?/);
    match(await panel(page), /below it/);
    match(await panel(page), /Marble/);
    names.push(await change(page, id, { done: 3, answer: 'welcome' }));
    equal(new Set(names).size, 4);
    match(await panel(page), /Come in/);
    const shown = await page.evaluate(
      ([bld, tile]) => {
        const { town, view } = game;
        const now = view.buildings.get(bld)!;
        return { hasFront: !!now.front, isBehind: now.box.zIndex < now.depth, goes: town.remove(tile) };
      },
      [id, lane] as const,
    );
    deepEqual(shown, { hasFront: true, isBehind: true, goes: false });
    equal(front === 0 || front === 1, true);
    await picture(page, 'arch-done');
  },
  'great works: the card of a tomb says what it is for, and its panel whose it is': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 1440, height: 900 });
    const id = await page.evaluate(() => {
      const { town, view } = freeTown();
      town.state.freePlay!.queue = [];
      Object.assign(town.place('plot', 12, 22)!, { live: true, floors: 100, q: 3 });
      town.rebuild();
      for (let x = 20; x < 60 && !town.listOf('roundTomb', ['roundTomb']).length; x++)
        for (let y = 20; y < 60; y++) town.place('roundTomb', x, y);
      const b = town.listOf('roundTomb', ['roundTomb'])[0];
      view.goTo(town, (b.y + 2) * town.map.size + b.x + 2, [innerWidth - 400, innerHeight / 2]);
      for (let i = 0; i < 40; i++) step();
      return b.id;
    });
    await change(page, id, {});
    match(await panel(page), /stays in this town/);
    match(await panel(page), /Begins when a family lives in a great domus/);
    await change(page, id, { done: 4, answer: 'house' });
    match(await panel(page), /Each of them has a name on this wall/);
    match(await panel(page), /Another great family may look after it/);
    await page.evaluate(() => {
      game.view.chosen = {};
      game.refresh();
    });
    await page.mouse.click(1440 - 400, 450, { button: 'right' });
    await page.evaluate(() => step());
    const card = await page.locator('#card').innerText();
    match(card, /A rich family stays in this town, and gives to it each year/);
    match(card, /Old Fausta/);
    await page.waitForTimeout(1200);
    await picture(page, 'tomb-card');
  },
  'great works: the player invites a town to the amphitheatre, and it takes their turn again': async () => {
    const page = await newTown();
    await page.setViewportSize({ width: 1440, height: 900 });
    const id = await page.evaluate(() => {
      const { town } = freeTown();
      town.state.freePlay!.queue = [];
      Object.assign(town.place('plot', 12, 22)!, { live: true, floors: 100, q: 3 });
      town.rebuild();
      for (let x = 20; x < 56 && !town.listOf('amphitheatre', ['amphitheatre']).length; x++)
        for (let y = 20; y < 56; y++) town.place('amphitheatre', x, y);
      return town.listOf('amphitheatre', ['amphitheatre'])[0].id;
    });
    await change(page, id, {});
    match(await panel(page), /Begins with 1500 people/);
    equal(await page.locator('#info input[name="guests"]').count(), 0);
    await change(page, id, { done: 4, answer: 'guests' });
    match(await panel(page), /The day costs 120 coins, and 120 guests buy in our shops/);
    await page.locator('#info input[name="guests"][value="cortona"]').check();
    equal(await page.evaluate((bld) => game.town.bld(bld)!.games?.next, id), 'cortona');
    await page.locator('#info input[name="guests"][value="nobody"]').check();
    match(await panel(page), /No guests this year, and nobody is angry/);
    await picture(page, 'games-panel');
  },
  'great works: the Colosseum can grow from the panel of the amphitheatre, and says what its stalls pay':
    async () => {
      const page = await newTown();
      await page.setViewportSize({ width: 1440, height: 900 });
      const id = await page.evaluate(() => {
        const { town } = freeTown();
        town.state.freePlay!.queue = [];
        for (const x of [12, 14, 16, 18])
          Object.assign(town.place('plot', x, 22)!, { live: true, floors: 60, q: 3 });
        town.rebuild();
        for (let x = 20; x < 56; x++)
          for (let y = 20; y < 56; y++) {
            const b = town.place('amphitheatre', x, y);
            if (b) return b.id;
          }
        throw new Error('No place');
      });
      await change(page, id, { done: 4, answer: 'guests', inUse: true });
      match(await panel(page), /can grow round it/);
      match(await panel(page), /counts for two great works/);
      equal(await page.locator('#info [data-do="grow-giant"]').count(), 1);
      // As if it had grown: the work of years is for the tests of the rules.
      await page.evaluate((bld) => {
        const b = game.town.bld(bld)!;
        Object.assign(b, { kind: 'colosseum', x: b.x - 2, y: b.y - 3 });
        delete b.work!.answer;
        const { town, view } = game;
        town.rebuild();
        view.goTo(town, (b.y + 7) * town.map.size + b.x + 5, [innerWidth / 2 - 150, innerHeight / 2]);
        for (let i = 0; i < 40; i++) step();
      }, id);
      await change(page, id, { done: 19, inUse: true, quarters: ['stalls', 'stairs', 'beds', 'stalls'] });
      match(await panel(page), /Stalls and seats bring 105 coins/);
      // Who said no in the years of work sees that here, and can change his mind.
      await page.evaluate((bld) => {
        game.town.bld(bld)!.games = { next: 'nobody' };
      }, id);
      await change(page, id, {});
      match(await panel(page), /No guests this year/);
      ok(await page.locator('#info input[name="guests"][value="nobody"]').isChecked());
      await page.locator('#info input[name="guests"]').first().check();
      match(await panel(page), /Stalls and seats bring 105 coins/);
      notEqual(await page.evaluate((bld) => game.town.bld(bld)!.games?.next, id), 'nobody');
      await picture(page, 'colosseum-panel');
    },
  'great works: on 1 May people run in the small amphitheatre, and before and after it nobody does':
    async () => {
      const page = await newTown();
      await page.setViewportSize({ width: 1440, height: 900 });
      const id = await page.evaluate(() => {
        const { town, view } = freeTown();
        town.state.freePlay!.queue = [];
        Object.assign(town.place('plot', 12, 22)!, { live: true, floors: 60, q: 3 });
        town.rebuild();
        let b: Bld | null = null;
        for (let x = 20; x < 56 && !b; x++)
          for (let y = 20; y < 56 && !b; y++) b = town.place('amphitheatre', x, y);
        if (!b) throw new Error('No place');
        Object.assign(b.work!, { done: 4, inUse: true, answer: 'guests' });
        b.games = {
          last: { tick: town.state.tick, partner: 'pisae', strangers: 120, sales: 90, thanks: true },
        };
        town.rebuild();
        view.goTo(town, (b.y + 4) * town.map.size + b.x + 4, [innerWidth / 2 - 150, innerHeight / 2]);
        for (let i = 0; i < 40; i++) step();
        return b.id;
      });
      const things = (ticks: number) =>
        page.evaluate(
          ([bld, late]) => {
            const { town, view } = game;
            town.state.tick = town.bld(bld)!.games!.last!.tick + late;
            for (let i = 0; i < 20; i++) step();
            return view.layers.things.children.filter((one) => one.visible).length;
          },
          [id, ticks] as const,
        );
      const after = await things(GAMES.lasts + 30);
      const during = await things(200);
      await picture(page, 'small-games');
      // Six run, and somebody plays.
      ok(during >= after + 7, `${during} things on the day, ${after} after it`);
    },
  'great works: on race day eight teams drive in the great circus, from all four sides of the map':
    async () => {
      const page = await newTown();
      await page.setViewportSize({ width: 1440, height: 900 });
      const id = await page.evaluate(() => {
        const { town, view } = freeTown();
        town.state.freePlay!.queue = [];
        for (const x of [12, 14, 16, 18])
          Object.assign(town.place('plot', x, 22)!, { live: true, floors: 60, q: 3 });
        town.rebuild();
        let b: Bld | null = null;
        for (let x = 20; x < 56 && !b; x++)
          for (let y = 20; y < 40 && !b; y++) b = town.place('circus', x, y);
        if (!b) throw new Error('No place');
        Object.assign(b, { kind: 'greatCircus', x: b.x - 1, y: b.y - 6 });
        const quarters = ['stalls', 'party', 'meals', 'party'];
        Object.assign(b.work!, { done: 12, inUse: true, quarters });
        b.races = { last: { tick: town.state.tick, won: 'blue', homes: 3, sales: 90 } };
        town.rebuild();
        view.goTo(town, (b.y + 12) * town.map.size + b.x + 4, [innerWidth / 2 - 150, innerHeight / 2]);
        for (let i = 0; i < 40; i++) step();
        return b.id;
      });
      await change(page, id, {});
      match(await panel(page), /paid work for 50 people/);
      match(await panel(page), /Who sells and sleeps below pays 65 coins/);
      // Pixels of the two greens that the artist gave its grass.
      const turf = () =>
        page.evaluate((bld) => {
          const canvas = game.view.buildings.get(bld)!.sprite!.texture.source.resource as HTMLCanvasElement;
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          let count = 0;
          for (let i = 0; i < data.length; i += 4)
            if (
              data[i + 3] &&
              [0x929a60, 0x868f57].includes((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
            )
              count++;
          return count;
        }, id);
      // The teams, and the walls that are nearer to us than they.
      const bodies = (ticks: number) =>
        page.evaluate(
          ([bld, late]) => {
            const { town, view } = game;
            town.state.tick = town.bld(bld)!.races!.last!.tick + late;
            for (let i = 0; i < 30; i++) step();
            return view.layers.things.children.filter((one) => one.visible).length;
          },
          [id, ticks] as const,
        );
      for (const turn of [0, 1, 2, 3]) {
        // The camera turns about its own middle, so it goes back to the track.
        await page.evaluate(
          ([bld, to]) => {
            const { town, view } = game;
            const b = town.bld(bld)!;
            view.turn = to;
            view.goTo(town, (b.y + 12) * town.map.size + b.x + 4, [innerWidth / 2 - 150, innerHeight / 2]);
            for (let i = 0; i < 40; i++) step();
          },
          [id, turn] as const,
        );
        const after = await bodies(RACES.lasts + 50);
        const during = await bodies(300);
        await picture(page, `great-circus-${turn}`);
        ok(during >= after + 8, `${during} things on the day, ${after} after it, turn ${turn}`);
        // The grass round it is that of the map, also on the day on which its near side opens.
        equal(await turf(), 0);
      }
    },
  'great works: the circus turns in the hand, says who drives, and has its day in November': async () => {
    const page = await newTown();
    const [id, front] = await page.evaluate(() => {
      const { town } = freeTown();
      town.state.freePlay!.queue = [];
      for (const x of [12, 14, 16, 18, 20, 22])
        for (const y of [22, 25]) {
          const home = town.place('plot', x, y);
          if (home) Object.assign(home, { live: true, floors: 30, q: 3 });
        }
      town.rebuild();
      game.setTool('circus');
      if (game.tool !== 'circus') throw new Error('The tool is not in the list');
      game.setTool('hand');
      for (const looks of [1, 0])
        for (let y = 26; y < 50; y++)
          for (let x = 6; x < 50; x++) {
            const b = town.place('circus', x, y, undefined, looks);
            if (b) return [b.id, looks] as const;
          }
      throw new Error('No strip');
    });
    const names = [await change(page, id, {})];
    match(names[0], new RegExp(`^gw-circus_0_2_${front}$`));
    equal((await panel(page)).includes('Race day'), false, 'no day before there is a track');
    for (const done of [1, 3, 5]) names.push(await change(page, id, { done, ticksLeft: 0, got: {} }));
    equal(new Set(names).size, 4);
    const says = await panel(page);
    match(says, /Race day, 15 November/);
    for (const colour of ['Red', 'White', 'Blue', 'Green']) match(says, new RegExp(colour));
    match(says, /Has seats/);
    await picture(page, 'circus-done');
    await page.check('#info input[name=races][value=off]');
    equal(await page.evaluate((bld) => game.town.bld(bld)!.races!.off, id), true);
    match(await panel(page), /nobody is angry/);
    await page.evaluate(() => game.town.undo());
    equal(await page.evaluate((bld) => game.town.bld(bld)!.races!.off, id), undefined);
  },
  'great works: on the day of the races the seats fill, the dolphins go down, and all is still again':
    async () => {
      const page = await newTown();
      const seen = await page.evaluate(
        async ([start, lasts]) => {
          const { town, view } = freeTown();
          town.state.freePlay!.queue = [];
          for (const x of [12, 14, 16, 18, 20])
            Object.assign(town.place('plot', x, 22) ?? {}, { live: true, floors: 60, q: 3 });
          town.rebuild();
          for (let y = 26; y < 50 && !town.listOf('circus', ['circus']).length; y++)
            for (let x = 6; x < 50; x++) town.place('circus', x, y);
          const b = town.listOf('circus', ['circus'])[0];
          b.work!.done = 5;
          const day = 10 * (lasts[1] as number) + start;
          b.races = { last: { tick: day, won: 'blue', homes: 5 } };
          town.rebuild();
          view.goTo(town, (b.y + 6) * town.map.size + b.x + 3);
          /** Its sheets come when the first picture asks for them, so this waits until there are more than before. */
          const pieces = async (tick: number, more = 0) => {
            let now = 0;
            for (let tries = 0; tries < 12 && now <= more; tries++) {
              town.state.tick = tick;
              for (let i = 0; i < 6; i++) step();
              await new Promise((ready) => setTimeout(ready, 300));
              step();
              now = view.layers.things.children.filter((one) => one.visible).length;
            }
            return now;
          };
          const count = [await pieces(day - 50)];
          count.push(await pieces(day + 100, count[0] + 5));
          count.push(await pieces(day + 600, count[1]));
          delete b.races;
          town.revision++;
          count.push(await pieces(day + lasts[0]));
          return count;
        },
        [RACES.start, [RACES.lasts, MONTH]] as const,
      );
      equal(seen[1] > seen[0] + 5, true, `the seats and the gates: ${seen}`);
      equal(seen[2] > seen[1], true, `the dolphins are a layer more: ${seen}`);
      equal(seen[3] <= seen[0] + 2, true, `nothing stays: ${seen}`);
    },
});
