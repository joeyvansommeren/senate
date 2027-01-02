// Plays the small form of the game, as the website has it: a page with files beside it. A server of its own lives as long as the
// check, and can break off, spoil or hold back every file. The complete game lies on the same address, so that both have the same
// saves. Both are compared pixel for pixel with a build that leaves no sheet of the art out. Use: bun run check-small, or after a build bun tools/check-small.ts [word] [--all].
// Without --all it compares two towns, and with it eight.
import { deepEqual, equal, notDeepEqual, ok } from 'node:assert/strict';
import { brotliCompressSync, constants } from 'node:zlib';
import type { BrowserContext, Page } from 'playwright-core';
import themes from '../art/out/sheets.json';
import sprites from '../art/out/sprites.json';
import { GREAT } from '../src/data/greatWorks';
import { handbook } from '../src/data/handbook';
import { FREE_MAPS } from '../src/data/maps';
import { WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { placeProblem, xyOf } from '../src/sim/ground';
import { goOn } from '../src/sim/saga';
import { saveTown } from '../src/sim/save';
import { bookOf } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import { snowNow } from '../src/sim/weather';
import type { View } from '../src/view/view';
import { playRivers, RIVER_ROADS } from '../test/players/rivers';
import { openBrowser } from './browser';
import { FIRST_VISIT, weigh } from './pageSize';

declare const game: {
  town: Town;
  view: View;
  open(map: string, fresh: boolean): void | Promise<void>;
  setSpeed(speed: number): void;
  setTool(tool: string): void;
  frame(now: number): void;
  refresh(): void;
  waitsForArt(): boolean;
  isArtComing(): boolean;
  bringArt(): void;
  snowMemory(): { masks: number; sheets: number; due: number; seen: number; bytes: number };
  missing: Set<string>;
  lists: { BUILDINGS: Record<string, unknown> };
};
declare const act: (name: string) => void;
declare const step: (ms?: number) => void;

// ---------- the website ----------
/** "gone": the connection breaks. "half": the file breaks off. "spoilt": one byte is wrong. "held": nothing comes until release(). */
type Fault = 'gone' | 'half' | 'spoilt' | 'held';
const small = await Bun.file('dist/small/index.html').text();
const packedPage = brotliCompressSync(small, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length;
/** The theme of each file, and "code". */
const themeOf = new Map(
  [...small.matchAll(/data-part="(\w+)" data-file="files\/([^"]+)"/g)].map(([, part, file]) => [
    file,
    part.startsWith('sheet') ? themes[Number(part.replace('sheet', ''))] : part,
  ]),
);
let asked: { file: string; bytes: number }[] = [];
/** What goes wrong with the files of a theme, and how often. */
let faults = new Map<string, { fault: Fault; times: number }>();
let held: (() => void)[] = [];
/** False: the browser may keep no file, so a second visit fetches all of it again. */
let isKept = true;
const release = () => {
  faults.clear();
  for (const go of held.splice(0)) go();
};
/** The same game with every sheet of the art, which cannot miss one, and one that misses a theme. Made when a check asks. */
const studies = new Map<string, Promise<string>>();
function studyOf(sheets: string) {
  const out = `dist/checks/${sheets.replace(':', '-')}.html`;
  const made =
    studies.get(sheets) ??
    (async () => {
      const build = Bun.spawn([process.execPath, 'run', 'build.ts', 'src/ui/main.ts', out], {
        env: { ...process.env, SHEETS: sheets },
        stdout: 'ignore',
        stderr: 'inherit',
      });
      if (await build.exited) throw new Error(`No build with the sheets ${sheets}`);
      return out;
    })();
  studies.set(sheets, made);
  return made;
}
const server = Bun.serve({
  // A study takes some seconds to build.
  idleTimeout: 60,
  port: 0,
  hostname: '127.0.0.1',
  async fetch({ url }) {
    const { pathname } = new URL(url);
    if (pathname === '/senate/play')
      return new Response(small, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (pathname === '/senate/offline') return new Response(Bun.file('dist/index.html'));
    if (pathname === '/senate/all' || pathname === '/senate/without')
      return new Response(Bun.file(await studyOf(pathname === '/senate/all' ? 'all' : 'without:gods')));
    const file = pathname.replace('/senate/files/', '');
    const theme = themeOf.get(file);
    if (!theme) return new Response('', { status: 404 });
    const bytes = await Bun.file(`dist/small/files/${file}`).bytes();
    asked.push({ file, bytes: bytes.length });
    const headers = { 'Cache-Control': isKept ? 'public, max-age=31536000, immutable' : 'no-store' };
    const wrong = faults.get(theme);
    if (!wrong || wrong.times-- <= 0) return new Response(bytes, { headers });
    if (wrong.fault === 'gone') return new Response('', { status: 503 });
    if (wrong.fault === 'half') return new Response(bytes.slice(0, bytes.length / 2), { headers });
    if (wrong.fault === 'held') await new Promise<void>((go) => held.push(go));
    else bytes[bytes.length >> 1] ^= 1;
    return new Response(bytes, { headers });
  },
});
/** The third episode of the first saga on its first day, with a temple beside the homes, and the same town a month later: lost, and the
 * temple is gone. */
function sagaSaves() {
  const texts = { start: '', lost: '' };
  playRivers(RIVER_ROADS[0]!, 0, 3, (t) => {
    const saga = t.state.freePlay!.saga!;
    if (!saga.book.id.endsWith('/2') || texts.lost || !t.listOf('port', ['port']).some((b) => b.work?.done))
      return;
    Object.assign(saga.book, { state: 'lost', letter: null, result: { months: t.month() - saga.began } });
    const next = goOn(new Town(t.map, structuredClone(t.state)), { withScar: true })!;
    Object.assign(saga.book, { state: 'open', result: null });
    for (let tile = 0; !next.listOf('portunus', ['portunus']).length && tile < t.map.size ** 2; tile++)
      if (!placeProblem(next, 'portunus', ...xyOf(next, tile))) next.place('portunus', ...xyOf(next, tile));
    for (const b of next.listOf('portunus', ['portunus'])) b.site = 0;
    texts.start = saveTown(next, { town: 'mine', revision: 1, waiting: [] });
    while (next.state.freePlay!.card >= 0) next.nextCard();
    next.state.blds = next.state.blds.filter((b) => b.kind !== 'portunus');
    next.rebuild();
    for (let i = 0; i < MONTH; i++) next.step();
    Object.assign(bookOf(next)!, { state: 'lost', letter: null, result: { months: 1 } });
    texts.lost = saveTown(next, { town: 'mine', revision: 2, waiting: [] });
  });
  return texts;
}
const SITE = `http://127.0.0.1:${server.port}/senate/`;
const askedThemes = () => [...new Set(asked.map(({ file }) => themeOf.get(file)!))].sort();
const askedBytes = () => asked.reduce((sum, { bytes }) => sum + bytes, packedPage);

// ---------- the visitor ----------
/** "all": with every sheet of the art. "without": one theme too few. */
type Form = 'play' | 'offline' | 'all' | 'without';
const browser = await openBrowser();
const contexts: BrowserContext[] = [];
async function newVisitor() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  contexts.push(context);
  return context;
}
async function open(context: BrowserContext, form: Form = 'play') {
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  // On a busy computer the build takes longer than a page may.
  if (form === 'all') await studyOf('all');
  if (form === 'without') await studyOf('without:gods');
  await page.goto(SITE + form, { timeout: 60_000 });
  await ready(page);
  return page;
}
async function ready(page: Page) {
  await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 30_000 });
  await page.evaluate(() => {
    const tools = window as unknown as { now?: number; step: unknown; act: unknown };
    tools.step = (ms = 300) => {
      tools.now = (tools.now ?? performance.now() + 500) + ms;
      game.frame(tools.now);
    };
    tools.act = (name: string) => {
      const button = [...document.querySelectorAll<HTMLButtonElement>(`[data-do="${name}"]`)].at(-1);
      if (!button) throw new Error(`No button "${name}"`);
      button.click();
    };
    // Nothing moves by itself: each picture is asked for.
    game.view.app.stop();
    step();
  });
}
const press = (page: Page, name: string) => page.evaluate((one) => act(one), name);
const screens = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('dialog')].map(({ id }) => id));
/** Steps until this is true in the page. */
const until = (page: Page, what: () => boolean) =>
  page.waitForFunction(`(() => { step(50); return (${what})(); })()`, undefined, { polling: 50 });
/** Opens the map of Italy and founds a town there, as a player does. */
async function found(page: Page, map: string) {
  await press(page, 'places');
  await page.evaluate((key) => {
    document.querySelector<HTMLButtonElement>(`#screen-places .board[data-place="${key}"]`)!.click();
  }, map);
  await press(page, 'free-fresh');
}
/** Begins a story on its letter on the map of Italy, without an answer to any question. */
async function beginStory(page: Page, id: string) {
  await press(page, 'places');
  await page.evaluate((id) => {
    const letter = document.querySelector<HTMLElement>(
      `#screen-places [data-do=letter][data-scenario="${id}"]`,
    )!;
    if (letter.getAttribute('aria-expanded') !== 'true') letter.click();
  }, id);
  await press(page, 'begin-scenario');
}
const toTitleWith = (page: Page, money: number) =>
  page.evaluate((money) => {
    while ([...document.querySelectorAll('dialog')].at(-1)?.id === 'screen-cards') act('next-card');
    game.town.state.money = money;
    act('settings');
    act('to-title');
  }, money);
async function keepOnDisk(page: Page) {
  await readCards(page);
  await press(page, 'settings');
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'keep-on-disk')]);
  await page.keyboard.press('Escape');
  return (await file.path())!;
}
const mapNow = (page: Page) => page.evaluate(() => `${game.town.map.key} ${!!game.town.state.freePlay}`);
const saves = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.entries({ ...localStorage })
        .filter(([key]) => /save|set|place/.test(key))
        .sort(),
    ),
  );
const readCards = (page: Page) =>
  page.evaluate(() => {
    while ([...document.querySelectorAll('dialog')].at(-1)?.id === 'screen-cards') act('next-card');
  });
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

// ---------- the same picture ----------
/** How many stages a work has, as far as the data say it in one way. */
const STAGES = Object.fromEntries(
  [
    ...Object.entries(WORKS),
    ...Object.entries(GREAT).map(([kind, { stages }]) => [kind, stages] as const),
  ].map(([kind, stages]) => [kind, stages.length]),
);
/** A rich town of free play with many people, so that nearly everything may be built. */
const richTown = (page: Page, map: string) =>
  page.evaluate((map) => {
    game.open(map, true);
    game.setSpeed(0);
    const { town } = game;
    const { size, gate } = town.map;
    Object.assign(town.state.freePlay!, { start: 7, rank: 4 });
    town.state.money = 1e6;
    const way = gate % size ? -1 : 1;
    const y = Math.floor(gate / size);
    town.pave(Array.from({ length: 26 }, (_, i) => gate + way * i));
    // Four more streets, and three that join them.
    for (const down of [-1, 1])
      for (const at of [3, 14, 25])
        for (let j = 1; j <= 14; j++) town.pave([gate + way * at + down * j * size]);
    for (const down of [-14, -7, 7, 14])
      for (let i = 3; i <= 25; i++) town.pave([gate + way * i + down * size]);
    for (let i = 19; i < 25; i += 2)
      for (const side of [y + 1, y - 2]) {
        const home = town.place('plot', (gate % size) + way * i, side);
        if (home) Object.assign(home, { live: true, floors: 70, q: 4 });
      }
    town.rebuild();
  }, map);
/** In the page: a temple of Jupiter stands where there is room, in the middle of the screen. */
const placeTemple = (isFinished = false) => {
  const { town, view } = game;
  const { size } = town.map;
  for (let at = 0; at < size * size; at++) if (town.place('jupiter', at % size, Math.floor(at / size))) break;
  const temple = town.state.blds.find(({ kind }) => kind === 'jupiter')!;
  if (isFinished) {
    Object.assign(temple, { site: 0 });
    Object.assign(temple.work!, { done: 4, running: false, ticksLeft: 0 });
    town.rebuild();
  }
  view.centre(town, temple.x, temple.y);
  step(16);
};
/** The first tick at which snow lies everywhere in the towns of inWinter(). */
const DEEP_SNOW = (() => {
  const t = new Town(FREE_MAPS.find(({ key }) => key === 'arretium-open')!, 'freePlay');
  Object.assign(t.state.freePlay!, { start: 7, snow: true });
  while (snowNow(t) < 1) t.state.tick += 20;
  return t.state.tick;
})();
/** A free town with one finished work in the middle, deep in snow, or at this tick. */
async function inWinter(page: Page, kind: Kind, tick = DEEP_SNOW) {
  await richTown(page, 'arretium-open');
  await page.evaluate(
    ([kind, stages, small, tick]) => {
      const { town, view } = game;
      const { size } = town.map;
      Object.assign(town.state.freePlay!, { snow: true });
      for (let at = 0; at < size * size; at++)
        if (town.place((small ?? kind) as Kind, at % size, Math.floor(at / size))) break;
      const b = town.state.blds.find((one) => one.kind === (small ?? kind))!;
      if (!b) throw new Error(`No place for ${kind}`);
      b.site = 0;
      if (small) Object.assign(b, { kind, x: b.x - 2, y: b.y - 2 });
      if (b.work) Object.assign(b.work, { done: stages, running: false, ticksLeft: 0, got: {}, inUse: true });
      if (small) b.work!.quarters = ['stalls', 'stairs', 'beds', 'stalls'] as never;
      town.rebuild();
      // The cards and the news of a town take the map along to other places, and these checks look at one work.
      Object.defineProperty(view, 'glide', { configurable: true, get: () => undefined, set: () => {} });
      view.centre(town, b.x + 3, b.y + 3);
      town.state.tick = tick;
    },
    [kind, STAGES[kind] ?? 0, kind === 'colosseum' ? 'amphitheatre' : undefined, tick] as const,
  );
}
/** The great works on the screen, pixel for pixel, when nothing is on its way any more. */
async function worksNow(page: Page) {
  for (let quiet = 0, i = 0; quiet < 30 && i < 400; i++) {
    await page.evaluate(() => step(16));
    await page.waitForTimeout(25);
    quiet = (await page.evaluate(() => game.isArtComing() || game.snowMemory().seen)) ? 0 : quiet + 1;
  }
  return page.evaluate(() => {
    const canvasIn = (box: {
      texture?: { source: { resource: unknown; width: number } };
      children?: unknown[];
    }): HTMLCanvasElement | undefined => {
      const own = box.texture?.source;
      if (own?.resource instanceof HTMLCanvasElement && own.width > 200) return own.resource;
      for (const child of box.children ?? []) {
        const found = canvasIn(child as never);
        if (found) return found;
      }
      return undefined;
    };
    return [...game.view.buildings.values()]
      .filter(({ name }) => name.startsWith('gw-'))
      .map(({ name, box }) => {
        const { width, height } = canvasIn(box as never)!;
        const copy = Object.assign(document.createElement('canvas'), { width, height });
        const pen = copy.getContext('2d')!;
        pen.drawImage(canvasIn(box as never)!, 0, 0);
        const { data } = pen.getImageData(0, 0, width, height);
        let [sum, white] = [0, 0];
        for (let i = 0; i < data.length; i += 4) {
          for (let c = 0; c < 4; c++) sum = (Math.imul(sum, 31) + data[i + c]) | 0;
          if (data[i + 3] && Math.min(data[i], data[i + 1], data[i + 2]) > 205) white++;
        }
        return { name, sum, white };
      });
  });
}
/** Bytes of the sheets on the graphics card: one for each pixel. The patterns of the land have the same form, and they are no sheet:
 * they come with the first land that is drawn, and that may be later on a busy computer. */
const onCard = (page: Page) =>
  page.evaluate(() => {
    const { texture } = game.view.app.renderer as unknown as {
      texture: {
        managedTextures: ({
          format: string;
          uploadMethodId: string;
          pixelWidth: number;
          pixelHeight: number;
        } | null)[];
      };
    };
    return texture.managedTextures.reduce(
      (sum, one) =>
        sum +
        (one?.format === 'r8unorm' && one.uploadMethodId === 'image' ? one.pixelWidth * one.pixelHeight : 0),
      0,
    );
  });
/** In the page: the pictures of this page of the handbook. Undefined as long as one of them is not there. */
function figuresNow() {
  if (document.querySelector('[data-picture-problem]'))
    throw new Error('The handbook says that a picture is missing');
  const all = [
    ...document.querySelectorAll<HTMLImageElement | HTMLCanvasElement>(
      'article figure img, article figure canvas, article img',
    ),
  ];
  const texts = all.map((one) => {
    if (one instanceof HTMLImageElement) return one.complete && one.naturalWidth > 0 ? one.src : '';
    const empty = Object.assign(document.createElement('canvas'), { width: one.width, height: one.height });
    const now = one.toDataURL();
    return now === empty.toDataURL() ? '' : now;
  });
  return texts.every(Boolean) ? texts.join() : undefined;
}
async function openBook(page: Page) {
  await page.evaluate(`window.look = ${String(figuresNow)}`);
  await page.evaluate(() =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true })),
  );
}
/** Pictures that the page asked for, and that the art has. */
const leftOut = async (page: Page) =>
  (await page.evaluate(() => [...game.missing])).filter((name) => name in sprites);
/** One of everything that finds a place near the middle of the street. Then it is finished, or a work in the middle of its growth. */
const fill = async (page: Page, map: string, isSite: boolean) => {
  await richTown(page, map);
  return page.evaluate(
    ([isSite, stages]) => {
      const { town, view } = game;
      const { size, gate } = town.map;
      const [x0, y0] = [(gate % size) + (gate % size ? -13 : 13), Math.floor(gate / size)];
      const spots = Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]);
      const far = ([x, y]: number[]) => (x! - x0) ** 2 + (y! - y0) ** 2;
      spots.sort((a, b) => far(a) - far(b));
      const placed = (Object.keys(game.lists.BUILDINGS) as Kind[]).flatMap((kind) => {
        for (const [x, y] of spots) {
          const b = town.place(kind, x!, y!);
          if (b) return b;
        }
        return [];
      });
      for (const b of placed) {
        if (!isSite) b.site = 0;
        if (b.work && stages[b.kind]) b.work.done = isSite ? 2 : stages[b.kind]!;
      }
      for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 4;
      town.rebuild();
      view.resetZoom();
      step();
      // Where pictures() looks.
      const store = placed.find(({ kind }) => kind === 'store')!;
      Object.assign(window, { middle: [store.x, store.y] });
      return placed.map(({ kind }) => kind);
    },
    [isSite, STAGES] as [boolean, Record<string, number>],
  );
};
/** A town that the page had to stop is no town to compare. */
async function isSound(page: Page) {
  if (!(await screens(page)).includes('screen-recovery')) return;
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'save-report')]);
  const report = JSON.parse(await Bun.file((await file.path())!).text());
  throw new Error(`The page stopped the town: ${JSON.stringify(report.fault ?? report).slice(0, 900)}`);
}
/** All that is in sight and around it, from each side, in June and with snow. */
const pictures = (page: Page) =>
  page.evaluate(async () => {
    const { town, view } = game;
    const { app } = view;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const all: string[] = [];
    const { middle } = window as unknown as { middle: [number, number] };
    const isBusy = () => game.isArtComing() || game.snowMemory().seen > 0;
    const draw = async () => {
      // Twice the same, with nothing on its way: then all of it is there.
      for (let before = '', same = 0; same < 2; ) {
        view.draw(town, 1e6, 0, 'check');
        app.render();
        // As each frame of the game does.
        game.bringArt();
        const now = app.canvas.toDataURL();
        same = now === before && !isBusy() && !view.ground.isOpening ? same + 1 : 0;
        before = now;
        if (same === 2) {
          // Three forms that all miss a work are the same too. Long ones are drawn in strips, and their own sprite is hidden then.
          for (const { name, sprite, box } of view.buildings.values()) {
            const canvas = sprite?.texture.source.resource;
            if (!box.visible || !name.startsWith('gw-') || !(canvas instanceof HTMLCanvasElement)) continue;
            const { width, height } = canvas;
            const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
            if (!data.some(Boolean)) throw new Error(`${name} is in sight, and nobody has laid it`);
          }
          return now;
        }
        // Great works turn white piece by piece, a piece in each frame.
        await wait(isBusy() ? 15 : 120);
      }
      return '';
    };
    const sum = async (text: string) =>
      [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)))]
        .slice(0, 6)
        .join('.');
    const winter = () => {
      for (let month = 9; month < 80; month++)
        for (let day = 0; day < 840; day += 60) {
          town.state.tick = month * 840 + day;
          view.draw(town, 1e6, 0, 'check');
          if (view.hasSnow) return true;
        }
      return false;
    };
    const { tick } = town.state;
    for (const isWinter of [false, true]) {
      town.state.tick = tick + 3 * 840;
      if (isWinter && !winter()) {
        all.push('It never snows here');
        break;
      }
      // The picture of the roofs comes with the first snow.
      if (isWinter) await wait(600);
      for (let turn = 0; turn < 4; turn++) {
        view.turn = turn;
        view.reset();
        for (const aside of [-7, 7]) {
          view.centre(town, middle[0] + aside, middle[1] + aside / 2);
          all.push(`${isWinter ? 'snow' : 'June'} ${turn}: ${await sum(await draw())}`);
        }
      }
    }
    view.turn = 0;
    town.state.tick = tick;
    return all;
  });

const checks: Record<string, () => Promise<void>> = {
  'the first visit brings the code and the town, and nothing more': async () => {
    const page = await open(await newVisitor());
    deepEqual(askedThemes(), ['code', 'town']);
    console.log(`      title: ${asked.length} files, ${askedBytes()} bytes with a page of ${packedPage}`);
    weigh(FIRST_VISIT, askedBytes());
    await page.waitForTimeout(3000);
    // Behind the title comes what the first episode needs. Until the sheets are packed for it there is nothing of that.
    const behind = ['oldFarms', 'soon'].filter((theme) => themes.includes(theme));
    deepEqual(askedThemes(), ['code', ...behind, 'town'].sort());
    console.log(`      behind the title: ${asked.length} files, ${askedBytes()} bytes`);
    await found(page, 'arretium-open');
    await until(page, () => !!game.town.state.freePlay && !game.waitsForArt());
    console.log(`      free town: ${asked.length} files, ${askedBytes()} bytes, ${askedThemes().join(' ')}`);
    ok(askedBytes() < 11_000_000, String(askedBytes()));
    // A second visit: all of it is kept.
    asked = [];
    await page.reload();
    await ready(page);
    await press(page, 'continue');
    equal(await mapNow(page), 'arretium-open true');
    deepEqual(asked, []);
  },
  'the pictures, the map and the snow of the north come with the first town there, and no town of Italy fetches them':
    async () => {
      const isNorthern = (theme: string) => theme.startsWith('north') || theme.endsWith('_north');
      const page = await open(await newVisitor());
      for (const map of [...FREE_MAPS.map(({ key }) => key), 'north-test', 'arretium-open']) {
        asked = [];
        await page.evaluate((map) => game.open(map, true), map);
        await until(page, () => !game.waitsForArt() && !game.isArtComing());
        equal(await page.evaluate(() => game.town.map.key), map);
        // Winter, and snow if the town has it: each of them may need the roofs.
        await page.evaluate(() => {
          for (let year = 0; year < 12; year++) {
            game.town.state.tick = Math.round((year * 12 + 10.35) * 840);
            game.refresh();
            game.frame(performance.now());
          }
        });
        await page.waitForTimeout(1500);
        equal(askedThemes().some(isNorthern), map === 'north-test', `${map}: ${askedThemes()}`);
        if (map === 'north-test') ok(askedThemes().includes('roofs_north'), 'its snow');
        console.log(`      ${map}: ${asked.length} files, ${askedBytes()} bytes`);
      }
    },
  'a saved town in the north goes on with Continue, also as the first thing in a visit, and a later choice wins':
    async () => {
      const context = await newVisitor();
      const page = await open(context);
      await page.evaluate(() => game.open('north-test', true));
      await until(page, () => game.town.map.key === 'north-test' && !game.waitsForArt());
      await page.evaluate(() => {
        game.town.state.money = 777;
        act('settings');
        act('to-title');
      });
      await page.close();
      const again = await open(context);
      await press(again, 'continue');
      await until(again, () => game.town.state.money === 777 && !game.waitsForArt());
      equal(await mapNow(again), 'north-test true');
      await again.close();
      // Two presses while the land is on its way, and then a town in Italy.
      faults.set('north', { fault: 'held', times: 1 });
      const slow = await open(await newVisitor());
      await slow.evaluate(() => {
        void game.open('north-test', true);
        void game.open('north-test', true);
      });
      await slow.waitForTimeout(500);
      await slow.evaluate(() => game.open('comum', true));
      release();
      await slow.waitForTimeout(2500);
      equal(await mapNow(slow), 'comum true');
    },
  'both forms open the same saves': async () => {
    const context = await newVisitor();
    const whole = await open(context, 'offline');
    await whole.evaluate(() => {
      game.open('comum', true);
      game.town.state.money = 4321;
      act('settings');
      act('to-title');
    });
    await whole.close();
    const page = await open(context);
    await press(page, 'continue');
    await until(page, () => game.town.state.money === 4321 && !game.waitsForArt());
    await page.evaluate(() => {
      game.town.state.money = 1234;
      act('settings');
      act('to-title');
    });
    await page.close();
    const again = await open(context, 'offline');
    await press(again, 'continue');
    equal(await again.evaluate(() => `${game.town.map.key} ${game.town.state.money}`), 'comum 1234');
  },
  'a file that breaks off or is spoilt once is fetched again, and nobody hears of it': async () => {
    faults.set('town', { fault: 'half', times: 2 }).set('code', { fault: 'spoilt', times: 1 });
    faults.set('free', { fault: 'spoilt', times: 1 });
    const page = await open(await newVisitor());
    const errors = errorsOf(page);
    await found(page, 'arretium-open');
    await until(page, () => !!game.town.state.freePlay && !game.waitsForArt());
    deepEqual(errors, []);
    equal(await page.locator('#packed-picture-problem').isVisible(), false);
  },
  'without its first files the page says so, and its button tries again': async () => {
    faults.set('code', { fault: 'gone', times: 99 });
    const page = await (await newVisitor()).newPage();
    await page.goto(`${SITE}play`);
    await page.waitForSelector('#stage [role=alert] button', { timeout: 15_000 });
    equal(await page.locator('#opening').count(), 0);
    faults.clear();
    await page.click('#stage button');
    await ready(page);
  },
  'a town without its pictures never takes the place of the open one, and no save changes': async () => {
    const page = await open(await newVisitor());
    await press(page, 'new-game');
    await until(page, () => !document.getElementById('screen-title'));
    await readCards(page);
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    await press(page, 'settings');
    await press(page, 'to-title');
    const before = [await mapNow(page), await saves(page)];
    for (const fault of ['spoilt', 'gone', 'half'] as const) {
      faults.set('free', { fault, times: 99 });
      await found(page, 'arretium-open');
      await until(page, () => !!document.querySelector('#screen-late [data-do=late-again]'));
      deepEqual([await mapNow(page), await saves(page)], before, fault);
      await press(page, 'late-back');
      ok(!(await screens(page)).includes('screen-late'));
      await page.keyboard.press('Escape');
      if ((await screens(page)).includes('screen-places')) await press(page, 'close-screen');
    }
    await found(page, 'arretium-open');
    await until(page, () => !!document.querySelector('#screen-late [data-do=late-again]'));
    faults.clear();
    await press(page, 'late-again');
    await until(page, () => !!game.town.state.freePlay && !game.waitsForArt());
    equal(await mapNow(page), 'arretium-open true');
  },
  'offline in the middle: time stands still, Save works, and the connection brings all of it back':
    async () => {
      const context = await newVisitor();
      const page = await open(context);
      await richTown(page, 'arretium-open');
      await until(page, () => !game.waitsForArt());
      await context.setOffline(true);
      const tick = await page.evaluate(() => {
        const { town } = game;
        const { size } = town.map;
        game.setSpeed(4);
        step();
        for (let at = 0; at < size * size; at++)
          if (town.place('jupiter', at % size, Math.floor(at / size))) break;
        if (!town.state.blds.some(({ kind }) => kind === 'jupiter')) throw new Error('No room for Jupiter');
        const { x, y } = town.state.blds.find(({ kind }) => kind === 'jupiter')!;
        game.view.centre(town, x, y);
        step(16);
        return town.state.tick;
      });
      await until(page, () => !!document.querySelector('#late:not([hidden]) [data-do=late-again]'));
      await page.evaluate(() => {
        for (let i = 0; i < 40; i++) step(100);
      });
      equal(await page.evaluate(() => game.town.state.tick), tick, 'the clock');
      // An open page of the ledger makes room for the sign.
      const gap = await page.evaluate(() => {
        act('ledger');
        step(100);
        const [sign, page] = ['late', 'ledger'].map((id) => document.getElementById(id)!);
        const room = sign.getBoundingClientRect().top - page.getBoundingClientRect().bottom;
        act('close-ledger');
        return room;
      });
      ok(gap >= 0, `the sign covers ${-gap} pixels of the ledger`);
      await press(page, 'late-save');
      await until(page, () => document.getElementById('late')!.textContent!.includes('is saved'));
      await context.setOffline(false);
      await until(page, () => !game.waitsForArt() && !!document.getElementById('late')!.hidden);
      await page.evaluate(() => {
        // The card of a new rank may have come in the meantime.
        for (const box of document.querySelectorAll('dialog'))
          box.querySelector<HTMLButtonElement>('button.main')?.click();
        for (let i = 0; i < 10; i++) step(100);
      });
      ok((await page.evaluate(() => game.town.state.tick)) > tick, 'time goes on');
    },
  'who goes back while a town is on its way, and opens another one, gets only the last': async () => {
    const page = await open(await newVisitor());
    faults.set('free', { fault: 'held', times: 99 });
    await found(page, 'comum');
    ok((await screens(page)).includes('screen-late'));
    await press(page, 'late-back');
    await press(page, 'close-screen');
    await found(page, 'river-mouth');
    await press(page, 'late-back');
    await press(page, 'close-screen');
    await found(page, 'arretium-open');
    release();
    await until(page, () => !!game.town.state.freePlay && !game.waitsForArt());
    await page.waitForTimeout(500);
    equal(await mapNow(page), 'arretium-open true');
    const names = await page.evaluate(() => Object.keys(localStorage).join());
    ok(!/comum|river/.test(names), names);
  },
  'saves 1: a town that another window began while the pictures came is asked about, not replaced':
    async () => {
      const context = await newVisitor();
      const page = await open(context);
      faults.set('free', { fault: 'held', times: 99 });
      await beginStory(page, 'creditor');
      ok((await screens(page)).includes('screen-late'));
      const other = await open(context, 'offline');
      await beginStory(other, 'creditor');
      await toTitleWith(other, 777);
      await other.close();
      const before = await saves(page);
      release();
      await until(page, () => !document.getElementById('screen-late'));
      ok((await page.locator('#screen-fresh').innerText({ timeout: 3000 })).includes('people'));
      equal(await saves(page), before);
      await press(page, 'keep-town');
      await press(page, 'close-screen');
      await press(page, 'continue');
      equal(await page.evaluate(() => game.town.state.money), 777);
    },
  'saves 2: Back during an import leaves every save as it was': async () => {
    const context = await newVisitor();
    const whole = await open(context, 'offline');
    await beginStory(whole, 'creditor');
    const path = await keepOnDisk(whole);
    await toTitleWith(whole, 777);
    await whole.close();
    faults.set('free', { fault: 'held', times: 99 });
    const page = await open(context);
    const before = await saves(page);
    await press(page, 'settings');
    const chooser = page.waitForEvent('filechooser');
    await page.click('[data-do=choose-file]');
    await (await chooser).setFiles(path);
    await page.waitForSelector('#screen-disk [data-do=open-from-file]');
    await press(page, 'open-from-file');
    await page.waitForSelector('#screen-fresh');
    await press(page, 'lose-town');
    await page.waitForSelector('#screen-late');
    equal(await saves(page), before, 'while it waits');
    await press(page, 'late-back');
    await page.waitForTimeout(300);
    equal(await saves(page), before, 'after Back');
    // The second try goes all the way.
    await press(page, 'open-from-file');
    await page.waitForSelector('#screen-fresh');
    await press(page, 'lose-town');
    await page.waitForSelector('#screen-late');
    release();
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    ok((await page.evaluate(() => game.town.state.money)) !== 777);
  },
  'saves 3: Back after Play here gives the town back to the other window': async () => {
    const context = await newVisitor();
    const first = await open(context);
    await richTown(first, 'arretium-open');
    await until(first, () => !game.waitsForArt());
    const page = await open(context);
    await press(page, 'continue');
    await until(page, () => !!document.querySelector('#notice [data-do=play-here]'));
    faults.set('gods', { fault: 'held', times: 99 });
    await first.evaluate(() => {
      const { town } = game;
      const { size } = town.map;
      for (let at = 0; at < size * size; at++)
        if (town.place('jupiter', at % size, Math.floor(at / size))) break;
    });
    await press(page, 'play-here');
    await page.waitForSelector('#screen-late');
    await press(page, 'late-back');
    await until(page, () => !!document.querySelector('#notice [data-do=play-here]'));
    await until(first, () => !document.querySelector('#notice [data-do=play-here]'));
    release();
    await first.evaluate(() => {
      game.town.state.money = 31337;
      dispatchEvent(new Event('pagehide'));
    });
    ok((await saves(page)).includes('\\"money\\":31337'), 'the first window saves again');
  },
  'saves 4: Back leaves every save as it was, whichever way a town was opened': async () => {
    const context = await newVisitor();
    const page = await open(context);
    await press(page, 'new-game');
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    await toTitleWith(page, 500);
    await beginStory(page, 'creditor');
    await until(page, () => !!game.town.state.freePlay && !game.waitsForArt());
    await toTitleWith(page, 777);
    await found(page, 'arretium-open');
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    await toTitleWith(page, 900);
    const ways: Record<string, string[]> = {
      continue: ['continue'],
      'a new town': ['places', '.board[data-place="comum"]', 'free-fresh'],
      'a second town': ['places', '.board[data-place="arretium-open"]', 'new-town', 'free-fresh'],
      'a story once more': ['places', '.letter[data-scenario="creditor"]', 'begin-scenario', 'lose-town'],
      'go on in a story': ['places', '.letter[data-scenario="creditor"]', 'go-on-scenario'],
      'the first episode once more': [
        'places',
        '[data-do=episode][data-episode="1"]',
        'play-episode',
        'lose-town',
      ],
    };
    for (const [name, buttons] of Object.entries(ways)) {
      const said = await page.evaluate((buttons) => {
        const look = () => JSON.stringify(Object.entries({ ...localStorage }).sort());
        const parts = pageParts!;
        const { isHere } = parts;
        // No picture is here, and he goes back at once.
        parts.isHere = () => false;
        const before = look();
        const shown = game.town;
        for (const button of buttons) {
          if (/^[.[]/.test(button)) {
            const one = document.querySelector<HTMLElement>(`#screen-places ${button}`)!;
            if (one.getAttribute('aria-expanded') !== 'true') one.click();
          } else if (document.querySelector(`[data-do="${button}"]`)) act(button);
        }
        const waited = !!document.getElementById('screen-late');
        if (waited) act('late-back');
        parts.isHere = isHere;
        const same = look() === before && game.town === shown;
        if (document.getElementById('screen-places')) act('close-screen');
        return [waited, same].join();
      }, buttons);
      equal(said, 'true,true', name);
    }
  },
  'a picture that the browser cannot unpack is not lost: at the start, in play, and when its theme comes back':
    async () => {
      const context = await newVisitor();
      await context.addInitScript(() => {
        const real = createImageBitmap;
        const tools = window as unknown as { fails: number };
        // The address says how often it goes wrong at the start.
        tools.fails = Number(new URLSearchParams(location.search).get('fails') ?? 0);
        window.createImageBitmap = ((...all: Parameters<typeof real>) =>
          tools.fails-- > 0 ? Promise.reject(new DOMException('No memory')) : real(...all)) as typeof real;
      });
      const fail = (page: Page, times: number) =>
        page.evaluate((times) => {
          (window as unknown as { fails: number }).fails = times;
        }, times);
      const start = await context.newPage();
      await start.goto(`${SITE}play?fails=99`);
      await start.waitForSelector('#stage [role=alert] button');
      // Once is no reason to trouble anybody.
      const page = await context.newPage();
      await page.goto(`${SITE}play?fails=1`);
      await ready(page);
      await richTown(page, 'arretium-open');
      await until(page, () => !game.waitsForArt());
      const addTemple = () =>
        page.evaluate(() => {
          const { town, view } = game;
          const { size } = town.map;
          for (let at = 0; at < size * size; at++)
            if (town.place('jupiter', at % size, Math.floor(at / size))) break;
          const { x, y } = town.state.blds.find(({ kind }) => kind === 'jupiter')!;
          view.centre(town, x, y);
          step(16);
        });
      await fail(page, 99);
      await addTemple();
      await until(page, () => !!document.querySelector('#late:not([hidden]) [data-do=late-again]'));
      await fail(page, 0);
      await press(page, 'late-again');
      await until(page, () => !game.waitsForArt() && !!document.getElementById('late')!.hidden);
      equal(await page.locator('#packed-picture-problem').isVisible(), false);
      // Another town, and back: the theme "gods" is unpacked again from what is here.
      await page.evaluate(() => {
        document.querySelectorAll('dialog').forEach((one) => {
          one.querySelector<HTMLButtonElement>('button.main')?.click();
        });
        act('settings');
        act('to-title');
        game.open('comum', true);
      });
      await until(page, () => !game.waitsForArt());
      await page.evaluate(() => {
        act('settings');
        act('to-title');
      });
      await page.waitForTimeout(500);
      await fail(page, 99);
      await page.evaluate(() => {
        game.open('arretium-open', false);
        step();
      });
      await until(page, () => !!document.querySelector('#late:not([hidden]) [data-do=late-again]'));
      await fail(page, 0);
      await press(page, 'late-again');
      await until(page, () => !game.waitsForArt() && !!document.getElementById('late')!.hidden);
    },
  'the hand never stops the clock, and a building that waits for its pictures does': async () => {
    const page = await open(await newVisitor());
    await richTown(page, 'arretium-open');
    await until(page, () => !game.waitsForArt());
    await page.evaluate(() => game.setSpeed(1));
    faults.set('gods', { fault: 'gone', times: 999 });
    const tick = () => page.evaluate(() => game.town.state.tick);
    /** Ticks that pass in ten steps. */
    const passed = async () => {
      const before = await tick();
      await page.evaluate(() => {
        for (let i = 0; i < 10; i++) step(100);
      });
      return (await tick()) - before;
    };
    await page.evaluate(() => game.setTool('jupiter'));
    await page.mouse.move(600, 400);
    await page.mouse.move(620, 420);
    await page.waitForTimeout(4500);
    ok((await passed()) > 0, 'with the temple in the hand');
    await page.keyboard.press('Escape');
    await page.evaluate(() => game.setTool('hand'));
    ok((await passed()) > 0, 'after the hand is empty again');
    await until(page, () => !!document.getElementById('late')!.hidden);
    await page.evaluate(placeTemple, false);
    equal(await passed(), 0, 'with the temple in the town');
  },
  'a picture that the handbook asked for first also counts for the town': async () => {
    const page = await open(await newVisitor());
    await richTown(page, 'arretium-open');
    await until(page, () => !game.waitsForArt());
    await page.evaluate(() => game.setSpeed(1));
    faults.set('gods', { fault: 'held', times: 999 });
    await page.evaluate(async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
      document.querySelector<HTMLElement>('#book-list [data-id="b-jupiter"]')!.click();
      await new Promise((resolve) => setTimeout(resolve, 300));
      act('book-close');
    });
    ok(held.length > 0, 'the handbook asked');
    // The finished temple is on the very sheet of the book.
    await page.evaluate(placeTemple, true);
    const before = await page.evaluate(() => game.town.state.tick);
    await page.evaluate(() => {
      for (let i = 0; i < 20; i++) step(100);
    });
    equal(await page.evaluate(() => game.town.state.tick), before);
    // It fails now: the page says so, and a second try brings it.
    faults.set('gods', { fault: 'gone', times: 999 });
    for (const go of held.splice(0)) go();
    await page.waitForTimeout(300);
    faults.clear();
    await until(page, () => !game.waitsForArt());
  },
  'what arrives after nobody needs it any more takes no room on the card': async () => {
    const page = await open(await newVisitor());
    await richTown(page, 'arretium-open');
    await until(page, () => !game.waitsForArt());
    faults.set('gods', { fault: 'held', times: 999 });
    await page.evaluate(placeTemple, false);
    await page.waitForTimeout(300);
    ok(held.length > 0, 'the temple asked');
    const go = held.splice(0);
    await page.evaluate(() => {
      act('settings');
      act('to-title');
      game.open('river-mouth', true);
    });
    await until(page, () => !game.waitsForArt());
    const before = await onCard(page);
    for (const one of go) one();
    await until(page, () => !game.isArtComing());
    equal(await onCard(page), before);
    // A town that he does not open after all leaves nothing behind either.
    release();
    await press(page, 'settings');
    await press(page, 'to-title');
    await until(page, () => !game.isArtComing());
    const title = await onCard(page);
    faults.set('stone2', { fault: 'held', times: 1 });
    await found(page, 'comum');
    await page.waitForSelector('#screen-late');
    for (const end = performance.now() + 20_000; !held.length && performance.now() < end; )
      await page.waitForTimeout(50);
    ok(held.length > 0, 'the rock asked');
    await press(page, 'late-back');
    release();
    await until(page, () => !game.isArtComing());
    equal(await onCard(page), title);
    // Its files are here all the same: the next try fetches nothing.
    const fetched = asked.length;
    await press(page, 'free-fresh');
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    equal(asked.length, fetched);
  },
  'the picture of a town of before waits for a theme that only that town needs': async () => {
    const photos: string[] = [];
    isKept = false;
    for (const form of ['all', 'play'] as const) {
      const context = await newVisitor();
      const page = await open(context, form);
      await richTown(page, 'arretium-open');
      await page.evaluate(placeTemple, false);
      await until(page, () => !game.waitsForArt());
      await page.evaluate(() => {
        // At its last rank the town had a temple, and now it has none.
        const save = () => dispatchEvent(new Event('pagehide'));
        const { town } = game;
        const temple = town.state.blds.find(({ kind }) => kind === 'jupiter')!;
        Object.assign(town.state.freePlay!, { rank: 2, rankSeen: 2 });
        save();
        const key = 'senate-save-free-arretium-open';
        if (!localStorage.getItem(key)!.includes('jupiter')) throw new Error('The temple was not saved');
        localStorage.setItem('senate-save-rank-arretium-open', localStorage.getItem(key)!);
        town.state.blds.splice(town.state.blds.indexOf(temple), 1);
        town.rebuild();
        town.state.tick++;
        save();
      });
      await page.close();
      if (form === 'play') faults.set('gods', { fault: 'held', times: 99 });
      const again = await open(context, form);
      await until(again, () => !game.waitsForArt());
      await press(again, 'continue');
      await again.evaluate(() => {
        game.setSpeed(0);
        // The water in both photos glitters at the same moment.
        performance.now = () => 1e6;
        game.town.state.freePlay!.rank = 3;
      });
      await again.evaluate(() => {
        for (let i = 0; i < 50; i++) step(100);
      });
      if (form === 'play') {
        equal(await again.locator('#screen-end').count(), 0, 'no picture before all of it is here');
        release();
      }
      await until(again, () => !!document.getElementById('screen-end'));
      photos.push((await again.locator('#screen-end .photos img').first().getAttribute('src'))!);
    }
    ok(photos[0]!.length > 10_000);
    equal(photos[1] === photos[0], true, 'the same picture as in the complete game');
  },
  'a picture that arrives while its building is out of sight is there when the building comes back':
    async () => {
      for (const form of ['offline', 'play'] as const) {
        const page = await open(await newVisitor(), form);
        await richTown(page, 'arretium-open');
        await until(page, () => !game.isArtComing());
        const isThere = await page.evaluate(async () => {
          const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
          const real = createImageBitmap;
          let go!: () => void;
          const held = new Promise<void>((resolve) => {
            go = resolve;
          });
          window.createImageBitmap = (async (...all: Parameters<typeof real>) => {
            await held;
            return real(...all);
          }) as typeof real;
          const { town, view } = game;
          const { size } = town.map;
          for (let at = 0; at < size * size; at++)
            if (town.place('jupiter', at % size, Math.floor(at / size))) break;
          const temple = town.state.blds.find(({ kind }) => kind === 'jupiter')!;
          view.centre(town, temple.x, temple.y);
          step(16);
          // Nobody sees the map, and no frame asks for anything.
          const { things } = view.layers;
          things.visible = false;
          // The theme that the town needs by its rules is not what this is about.
          town.state.blds.splice(town.state.blds.indexOf(temple), 1);
          await wait(1200);
          go();
          await wait(600);
          town.state.blds.push(temple);
          things.visible = true;
          for (let i = 0; i < 20; i++) {
            step(16);
            await wait(50);
          }
          return view.buildings.get(temple.id)!.sprite!.texture.source.width > 1;
        });
        ok(isThere, form);
      }
    },
  'a building that waited for a picture does not stay in memory after its town': async () => {
    const page = await open(await newVisitor());
    await richTown(page, 'arretium-open');
    await until(page, () => !game.waitsForArt());
    faults.set('gods', { fault: 'held', times: 999 });
    await page.evaluate(placeTemple, false);
    const [before, after] = await page.evaluate(() => {
      const temple = game.town.state.blds.find(({ kind }) => kind === 'jupiter')!;
      const { texture } = game.view.buildings.get(temple.id)!.sprite!;
      const waiting = texture.listenerCount('update');
      act('settings');
      act('to-title');
      game.open('river-mouth', true);
      return [waiting, texture.listenerCount('update')];
    });
    ok(before! > 0);
    equal(after, 0);
    release();
  },
  'saves 5: Back on the way to 1 January leaves the damaged town and its January as they were': async () => {
    const context = await newVisitor();
    const whole = await open(context, 'offline');
    await richTown(whole, 'arretium-open');
    await toTitleWith(whole, 777);
    await whole.evaluate(() => {
      const key = 'senate-save-free-arretium-open';
      const save = JSON.parse(localStorage.getItem(key)!);
      save.state.policy = null;
      localStorage.setItem(key, JSON.stringify(save));
    });
    await whole.close();
    faults.set('free', { fault: 'held', times: 999 });
    const page = await open(context);
    const before = await saves(page);
    await press(page, 'back-to-january');
    await page.waitForSelector('#screen-late');
    equal(await saves(page), before, 'while it waits');
    await press(page, 'late-back');
    await page.waitForTimeout(300);
    equal(await saves(page), before, 'after Back');
    await press(page, 'back-to-january');
    await page.waitForSelector('#screen-late');
    release();
    await until(page, () => !document.getElementById('screen-title') && !game.waitsForArt());
    equal(await mapNow(page), 'arretium-open true');
  },
  'the title does not wait for a last town that comes slowly, and brings only that one': async () => {
    const context = await newVisitor();
    const whole = await open(context, 'offline');
    await whole.evaluate(() => {
      game.open('comum', true);
      act('settings');
      act('to-title');
    });
    await whole.close();
    faults.set('free', { fault: 'held', times: 99 });
    const page = await open(context);
    equal(await mapNow(page), 'arretium false');
    release();
    await page.waitForTimeout(1500);
    const before = asked.length;
    await press(page, 'continue');
    equal(await mapNow(page), 'comum true');
    equal(asked.length, before);
  },
  'the card loses its pictures and gets all of them back': async () => {
    const page = await open(await newVisitor());
    await fill(page, 'arretium-open', false);
    await isSound(page);
    // What the page does for the town after the fault begins with the last save.
    await press(page, 'settings');
    await press(page, 'to-title');
    ok((await screens(page)).includes('screen-title'), (await screens(page)).join());
    await press(page, 'continue');
    await page.evaluate(() => game.setSpeed(0));
    const before = await pictures(page);
    await page.evaluate(async () => {
      const gl = (game.view.app.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
      const lose = gl.getExtension('WEBGL_lose_context')!;
      lose.loseContext();
      await new Promise((resolve) => setTimeout(resolve, 200));
      lose.restoreContext();
      await new Promise((resolve) => setTimeout(resolve, 500));
      act('resume-town');
      game.setSpeed(0);
    });
    deepEqual(await pictures(page), before);
  },
  'the sheets of the great works go to the card when a sprite needs them, and come back a minute after':
    async () => {
      const page = await open(await newVisitor(), 'offline');
      await fill(page, 'arretium-open', false);
      /** A minute of pictures, in which something new can come and something old can go. */
      const pass = (minutes: number) =>
        page.evaluate(async (minutes) => {
          const real = performance.now.bind(performance);
          const { ticker } = game.view.app;
          for (let i = 0; i < 120; i++) {
            const later = (i * minutes * 60_000) / 60;
            performance.now = () => real() + later;
            ticker.update(performance.now());
            await new Promise((resolve) => setTimeout(resolve, 15));
          }
          performance.now = real;
        }, minutes);
      await pass(0.1);
      const full = await onCard(page);
      await page.evaluate(() => {
        const { town } = game;
        town.state.blds = town.state.blds.filter(
          ({ kind }) => !/^(great|circus|roundTomb|forum|amph)/.test(kind),
        );
        town.rebuild();
      });
      await pass(2);
      const without = await onCard(page);
      console.log(`      on the card: ${full} bytes with seven great works, ${without} without them`);
      ok(full < 185_000_000, String(full));
      ok(without < full - 12_000_000, String(without));
    },
  'the first snow waits until the roofs are in their place, however slow a frame or the browser is':
    async () => {
      faults.set('roofs', { fault: 'held', times: 1 });
      const context = await newVisitor();
      await context.addInitScript(() => {
        const real = HTMLImageElement.prototype.decode;
        const tools = window as unknown as { decodes?: () => Promise<void> };
        // Only the picture of the roofs is so large.
        HTMLImageElement.prototype.decode = async function () {
          await real.call(this);
          if (this.naturalWidth === 1024) await tools.decodes?.();
        };
      });
      const page = await open(context);
      await richTown(page, 'arretium-open');
      await until(page, () => !game.waitsForArt());
      ok(!askedThemes().includes('roofs'), 'in June');
      await page.evaluate(() => {
        const tools = window as unknown as { decodes?: () => Promise<void> };
        tools.decodes = () =>
          new Promise((_, no) => setTimeout(() => no(new DOMException('No memory')), 700));
      });
      const tick = await page.evaluate(() => {
        const { town, view } = game;
        game.setSpeed(1);
        for (let at = 9 * 840; at < 80 * 840; at += 60) {
          town.state.tick = at;
          view.draw(town, 1e6, 0, 'check');
          if (!view.hasSnow) continue;
          step(16);
          view.app.render();
          return town.state.tick;
        }
        throw new Error('It never snows here');
      });
      /** Three frames, each after a pause that is longer than any other. */
      const slowly = () =>
        page.evaluate(async () => {
          for (let i = 0; i < 3; i++) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            step(100);
            step(100);
            game.view.app.render();
          }
          return game.town.state.tick;
        });
      equal(await slowly(), tick, 'while the file is on its way');
      release();
      await page.waitForTimeout(300);
      equal(
        await page.evaluate(() => {
          step(100);
          return game.town.state.tick;
        }),
        tick,
        'while the browser unpacks it',
      );
      await until(page, () => !!document.querySelector('#late:not([hidden]) [data-do=late-again]'));
      equal(await page.evaluate(() => game.town.state.tick), tick, 'after it could not unpack it');
      const bare = await page.evaluate(() => {
        game.view.app.render();
        return game.view.app.canvas.toDataURL();
      });
      await page.evaluate(() => {
        (window as unknown as { decodes?: () => Promise<void> }).decodes = undefined;
        game.setSpeed(0);
        act('late-again');
      });
      await until(page, () => !game.waitsForArt());
      const white = await page.evaluate(() => {
        game.view.app.render();
        return game.view.app.canvas.toDataURL();
      });
      ok(white !== bare, 'the roofs are white');
    },
  'saves 6: a town in the snow waits for the picture of the roofs before any save changes': async () => {
    const context = await newVisitor();
    const whole = await open(context, 'offline');
    await richTown(whole, 'comum');
    const snowy = await whole.evaluate(() => {
      const { town, view } = game;
      // A town that jumped to its winter would not open again, so this one lives until then.
      for (let i = 1; i < 120 * 840; i++) {
        town.step();
        if (i % 60) continue;
        view.draw(town, 1e6, 0, 'check');
        if (view.hasSnow) return town.state.tick;
      }
      return 0;
    });
    ok(snowy > 0);
    const path = await keepOnDisk(whole);
    await toTitleWith(whole, 777);
    await whole.evaluate(() => {
      const key = 'senate-save-free-comum';
      const text = localStorage.getItem(key)!;
      localStorage.setItem('senate-save-january-comum', text);
      const save = JSON.parse(text);
      save.state.policy = null;
      localStorage.setItem(key, JSON.stringify(save));
    });
    await whole.close();
    faults.set('roofs', { fault: 'held', times: 999 });
    const page = await open(context);
    const before = await saves(page);
    await press(page, 'back-to-january');
    await page.waitForSelector('#screen-late');
    // Everything else is here by now.
    await page.waitForTimeout(2000);
    ok((await screens(page)).includes('screen-late'));
    equal(await saves(page), before, 'on the way to January');
    await press(page, 'late-back');
    await press(page, 'settings');
    const chooser = page.waitForEvent('filechooser');
    await page.click('[data-do=choose-file]');
    await (await chooser).setFiles(path);
    await page.waitForSelector('#screen-disk [data-do=open-from-file]');
    await press(page, 'open-from-file');
    await page.waitForSelector('#screen-late');
    equal(await saves(page), before, 'from the disk');
    await press(page, 'late-back');
    await page.waitForTimeout(300);
    equal(await saves(page), before, 'after Back');
  },
  'saves 7: a saga waits for the pictures of its first day, and no door changes a save before they are here':
    async () => {
      const MAIN = 'scenario-saga-the-rivers';
      const { lost, start } = sagaSaves();
      const context = await newVisitor();
      await context.addInitScript(
        (texts) => {
          if (localStorage.getItem('senate-filled')) return;
          localStorage.setItem('senate-filled', '1');
          for (const [name, text] of Object.entries(texts)) localStorage.setItem(name, text);
        },
        {
          [`senate-save-${MAIN}`]: lost,
          [`senate-save-start-${MAIN}`]: start,
          'senate-last-save': MAIN,
        },
      );
      const now = (page: Page) =>
        page.evaluate(() => {
          const { saga, ruined } = game.town.state.freePlay!;
          return saga ? `${saga.book.id} ${saga.book.state}` : ruined ? 'ruined' : 'free';
        });
      for (const [way, goal] of [
        ['restart-episode', 'the-rivers/3 open'],
        ['next-episode', 'the-rivers/4-hill open'],
      ]) {
        // The temple stood there on the first day, and is gone now. Its pictures are still on the website.
        faults.set('gods', { fault: 'held', times: 999 });
        const page = await open(context);
        await press(page, 'continue');
        await page.waitForFunction(() => {
          step();
          return document.getElementById('screen-ruin') && !game.waitsForArt();
        });
        const before = await saves(page);
        await press(page, way!);
        if (way === 'restart-episode') {
          await page.waitForSelector('#screen-fresh');
          await press(page, 'lose-town');
          await page.waitForSelector('#screen-late');
          await page.waitForTimeout(1000);
          equal(await saves(page), before, `${way}: while it waits`);
          equal(await now(page), 'the-rivers/3 lost');
        }
        release();
        await page.waitForFunction(
          (words) => {
            step();
            if (document.getElementById('screen-fresh')) act('lose-town');
            const { saga } = game.town.state.freePlay!;
            return (saga ? `${saga.book.id} ${saga.book.state}` : 'free') === words;
          },
          goal,
          { timeout: 20_000 },
        );
        await page.waitForFunction(() => !game.waitsForArt());
        deepEqual(await leftOut(page), [], `${way}: every picture is here`);
        // The next way begins at the same loss.
        await page.evaluate((text) => {
          window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true);
          localStorage.setItem('senate-save-scenario-saga-the-rivers', text);
        }, lost);
        await page.close();
      }
    },
  'another town gives the memory back, and the first one comes back as it was': async () => {
    const page = await open(await newVisitor(), 'offline');
    const restedCard = async () => {
      await page.waitForTimeout(1500);
      return onCard(page);
    };
    const title = await restedCard();
    await fill(page, 'arretium-open', false);
    const first = await pictures(page);
    const large = await restedCard();
    await fill(page, 'comum', true);
    await pictures(page);
    const other = await restedCard();
    // A small town on the same page: nothing of the two large ones is left.
    await page.evaluate(() => game.open('river-mouth', true));
    const plain = await restedCard();
    console.log(
      `      on the card: title ${title}, full Arretium ${large}, full Comum ${other}, a new town ${plain} bytes`,
    );
    ok(plain < large / 2, 'the themes of the last towns are gone');
    await fill(page, 'arretium-open', false);
    deepEqual(await pictures(page), first);
  },
  'the snow of a great work comes as a file before the snow, and if it is late the town waits': async () => {
    const isMask = (one: string) => one.startsWith('snow_');
    const page = await open(await newVisitor());
    await richTown(page, 'arretium-open');
    await page.evaluate((stages) => {
      const { town, view } = game;
      const { size } = town.map;
      Object.assign(town.state.freePlay!, { snow: true });
      for (let at = 0; at < size * size; at++)
        if (town.place('greatBronze', at % size, Math.floor(at / size))) break;
      const great = town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
      Object.assign(great, { site: 0 });
      Object.assign(great.work!, { done: stages, running: false, ticksLeft: 0, got: {}, inUse: true });
      town.rebuild();
      view.centre(town, great.x, great.y);
      town.state.tick = 3 * 840;
    }, STAGES.greatBronze);
    await until(page, () => !game.waitsForArt() && !game.isArtComing());
    deepEqual(askedThemes().filter(isMask), [], 'in June');
    faults.set('snow_great_bronze', { fault: 'gone', times: 999 });
    await page.evaluate(() => {
      const { town, view } = game;
      for (let at = 9 * 840; at < 80 * 840; at += 60) {
        town.state.tick = at;
        view.draw(town, 1e6, 0, 'check');
        if (view.hasSnow) return;
      }
      throw new Error('It never snows here');
    });
    // The first card of the town takes the map along to another place, and there nobody waits for this work.
    const look = () => {
      const { town, view } = game;
      const { x, y } = town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
      view.glide = undefined;
      view.centre(town, x, y);
      step(200);
      return !!document.querySelector('#late:not([hidden]) [data-do=late-again]');
    };
    await page.waitForFunction(look, undefined, { polling: 50 });
    ok(await page.evaluate(() => game.waitsForArt()));
    faults.clear();
    await press(page, 'late-again');
    await until(page, () => !game.waitsForArt() && game.snowMemory().masks > 0);
    deepEqual(askedThemes().filter(isMask), ['snow_great_bronze'], 'only the one that stands here');
  },
  'a town without great works never waits for the masks of a town of before': async () => {
    faults.set('snow_great_bronze', { fault: 'gone', times: 999 });
    const page = await open(await newVisitor());
    await inWinter(page, 'greatBronze');
    await page.waitForFunction(() => {
      step(16);
      return game.waitsForArt();
    });
    const waits = () =>
      page.evaluate(async () => {
        let some = false;
        for (let i = 0; i < 8; i++) {
          step(16);
          await new Promise((resolve) => setTimeout(resolve, 20));
          some = game.waitsForArt();
        }
        return some;
      });
    // He looks somewhere else, and holds another one in his hand.
    await page.evaluate(() => {
      const { town, view } = game;
      const { x, y } = town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
      const { size } = town.map;
      view.centre(town, x > size / 2 ? 6 : size - 6, y > size / 2 ? 6 : size - 6);
    });
    ok(!(await waits()), 'out of sight');
    await page.evaluate(() => {
      const { town, view } = game;
      const { x, y } = town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
      view.centre(town, x, y);
      // In autumn its file fails too, and nobody needs it yet.
      town.state.tick -= 840;
    });
    for (let i = 0; i < 3; i++) {
      ok(!(await waits()), 'before the snow');
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => {
      game.town.state.tick += 840;
    });
    ok(await waits(), 'in the snow again');
    // He pulls it down.
    await page.evaluate(() => {
      const { town } = game;
      const { x, y } = town.state.blds.find(({ kind }) => kind === 'greatBronze')!;
      town.remove(y * town.map.size + x);
    });
    await until(page, () => !game.waitsForArt());
    // Or he goes to another town, and it snows there too.
    await page.evaluate(() => game.town.undo());
    await until(page, () => game.waitsForArt());
    await inWinter(page, 'well');
    await page.waitForTimeout(1200);
    // The snow there goes, and each step of it is a new picture.
    for (let i = 0; i < 40; i++) {
      await page.evaluate(() => {
        game.town.state.tick += 5;
        step(16);
      });
      await page.waitForTimeout(20);
      ok(!(await page.evaluate(() => game.waitsForArt())), `hour ${i}`);
    }
  },
  'a thaw takes the winter of the hidden sides with it, also when no frame is quiet': async () => {
    const page = await open(await newVisitor());
    await inWinter(page, 'circus');
    await worksNow(page);
    for (let i = 0; i < 200; i++) await page.evaluate(() => step(16));
    const memory = () => page.evaluate(() => game.snowMemory());
    ok((await memory()).masks > 1, 'the other sides are white');
    const left = await page.evaluate(
      async (tick) => {
        game.town.state.tick = tick;
        for (let i = 0; i < 60; i++) {
          // Not a frame of the game, so none of them is quiet.
          game.view.draw(game.town, 1e6, 0, 'check');
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
        return game.snowMemory();
      },
      DEEP_SNOW + 5 * 840,
    );
    deepEqual([left.masks, left.sheets, left.bytes], [0, 0, 0]);
  },
  'a great work that comes back after another town is the same as in a fresh page': async () => {
    const page = await open(await newVisitor());
    await inWinter(page, 'circus');
    const first = await worksNow(page);
    await page.evaluate(() => game.open('comum', true));
    await page.evaluate(() => {
      game.town.state.tick = 3 * 840;
    });
    for (let i = 0; i < 30; i++) {
      await page.evaluate(() => step(50));
      await page.waitForTimeout(30);
    }
    await inWinter(page, 'circus');
    deepEqual(await worksNow(page), first);
  },
  'a side that came in sight while the masks were on their way turns white as well': async () => {
    const files = [
      'snow_colosseum',
      'snow_colosseum_winter',
      'snow_amphitheatre',
      'snow_amphitheatre_winter',
    ];
    const plain = await open(await newVisitor());
    await inWinter(plain, 'colosseum');
    const wanted = await worksNow(plain);
    await plain.evaluate(() => {
      game.view.turn = 1;
      step(16);
    });
    const other = await worksNow(plain);
    notDeepEqual(other, wanted);
    for (const first of files.keys()) {
      for (const file of files) faults.set(file, { fault: 'held', times: 1 });
      const page = await open(await newVisitor());
      isKept = false;
      await inWinter(page, 'colosseum');
      await page.waitForTimeout(300);
      await page.evaluate(() => {
        game.view.turn = 1;
        for (let i = 0; i < 5; i++) step(16);
      });
      const late = held.splice(0);
      faults.clear();
      const order = [...late.slice(first), ...late.slice(0, first)];
      for (const go of order) {
        go();
        await page.waitForTimeout(150);
        await page.evaluate(() => step(16));
      }
      deepEqual(await worksNow(page), other, `${files[first]} first`);
    }
  },
  'a finished giant asks for its own masks, and not for those of the small work it was': async () => {
    for (const file of ['snow_amphitheatre', 'snow_amphitheatre_winter'])
      faults.set(file, { fault: 'gone', times: 999 });
    const page = await open(await newVisitor());
    await inWinter(page, 'colosseum');
    await worksNow(page);
    ok(!(await page.evaluate(() => game.waitsForArt())));
    deepEqual(
      askedThemes().filter((one) => one.startsWith('snow_')),
      ['snow_colosseum', 'snow_colosseum_winter'],
    );
  },
  'a new work has its sail rolled up in its first winter, and so has the small one in which a giant begins':
    async () => {
      const page = await open(await newVisitor());
      /** The same bowl in this state. Gives how many of its pixels are other ones than in the picture before. */
      const see = async (work: object, kind: Kind = 'amphitheatre') => {
        await page.evaluate(
          ([work, kind]) => {
            const { town } = game;
            const b = town.state.blds.find((one) => one.kind === 'amphitheatre' || one.kind === 'colosseum')!;
            if (kind !== b.kind) Object.assign(b, { kind, x: b.x - 2, y: b.y - 3 });
            Object.assign(b, {
              work: { running: false, ticksLeft: 0, got: {}, answer: 'children', ...work },
            });
            town.rebuild();
          },
          [work, kind] as const,
        );
        await worksNow(page);
        return page.evaluate(() => {
          const keep = window as unknown as { last?: Uint8ClampedArray };
          const { box } = [...game.view.buildings.values()].find(({ name }) => name.startsWith('gw-'))!;
          const canvasIn = (one: typeof box): HTMLCanvasElement | undefined => {
            const own = (one as unknown as { texture?: { source: { resource: unknown; width: number } } })
              .texture;
            if (own?.source.resource instanceof HTMLCanvasElement && own.source.width > 200)
              return own.source.resource;
            return (one.children as (typeof box)[]).map(canvasIn).find(Boolean);
          };
          const { width, height } = canvasIn(box)!;
          const copy = Object.assign(document.createElement('canvas'), { width, height });
          copy.getContext('2d')!.drawImage(canvasIn(box)!, 0, 0);
          const { data } = copy.getContext('2d')!.getImageData(0, 0, width, height);
          const { last } = keep;
          keep.last = data;
          let other = 0;
          for (let i = 0; last && i < data.length; i += 4)
            if ([0, 1, 2, 3].some((c) => data[i + c] !== last[i + c])) other++;
          let white = 0;
          for (let i = 0; i < data.length; i += 4)
            if (data[i + 3] && Math.min(data[i], data[i + 1], data[i + 2]) > 205) white++;
          return { other, white };
        });
      };
      await inWinter(page, 'amphitheatre');
      const done = STAGES.amphitheatre;
      const ready = Math.floor(DEEP_SNOW / 840) - 1;
      const old = await see({ done, inUse: true });
      const fresh = await see({ done, ready });
      // Only the last detail is missing.
      ok(fresh.other > 0 && fresh.other < 1500, JSON.stringify({ old, fresh }));
      const small = { roads: {}, answer: 'children', ready };
      const begins = await see(
        { done: 0, running: true, ticksLeft: 1e6, small, answer: undefined },
        'colosseum',
      );
      ok(Math.abs(begins.white - old.white) < old.white / 50, JSON.stringify({ old, begins }));
    },
  'who turns the map while the other sides are laid sees the same snow as in a fresh page': async () => {
    const sides = async (isHasty: boolean) => {
      const page = await open(await newVisitor());
      await inWinter(page, 'colosseum', 3 * 840);
      if (isHasty)
        for (let i = 0; i < 24; i++)
          await page.evaluate((i) => {
            // Halfway through a side, again and again.
            step(16);
            if (i % 3 === 2) game.view.turn = (game.view.turn + 1) % 4;
            step(16);
          }, i);
      await page.evaluate((tick) => {
        game.town.state.tick = tick;
      }, DEEP_SNOW);
      const all: unknown[] = [];
      for (let turn = 0; turn < 4; turn++) {
        await page.evaluate((turn) => {
          game.view.turn = turn;
          step(16);
        }, turn);
        all.push(await worksNow(page));
      }
      return all;
    };
    const calm = await sides(false);
    deepEqual(await sides(true), calm);
  },
  'each page of the handbook shows the same pictures in every form, and all of them': async () => {
    const context = await newVisitor();
    const read = async (form: Form) => {
      const page = await open(context, form);
      await openBook(page);
      const all = await page.evaluate(
        async (figured) => {
          const look = (window as unknown as { look: typeof figuresNow }).look;
          const ids = [...document.querySelectorAll<HTMLElement>('#book-list [data-id]')].map(
            (one) => one.dataset.id!,
          );
          const seen: string[] = [];
          for (const id of new Set(ids)) {
            document.querySelector<HTMLElement>(`#book-list [data-id="${id}"]`)!.click();
            let now = look();
            const end = performance.now() + 10_000;
            for (let same = 0; same < 3; ) {
              await new Promise((resolve) => setTimeout(resolve, 15));
              const next = look();
              same = next !== undefined && next === now ? same + 1 : 0;
              now = next;
              if (performance.now() > end) throw new Error(`The pictures of ${id} do not come`);
            }
            if (figured.includes(id) && !now) throw new Error(`The page ${id} shows no picture`);
            const sum = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(now)));
            seen.push(`${id} ${sum.slice(0, 6).join('.')}`);
          }
          return seen;
        },
        handbook().flatMap(({ id, picture, scene }) => (picture || scene ? id : [])),
      );
      await page.close();
      return all;
    };
    const all = await read('all');
    ok(all.length > 60, String(all.length));
    console.log(`      ${all.length} pages`);
    deepEqual(await read('offline'), all);
    deepEqual(await read('play'), all);
  },
  'these checks themselves see a sheet too few, and a page of the handbook that is not ready': async () => {
    const seen: string[][] = [];
    for (const form of ['all', 'without'] as const) {
      const page = await open(await newVisitor(), form);
      await richTown(page, 'arretium-open');
      await page.evaluate(placeTemple, true);
      await page.evaluate(() => {
        const { x, y } = game.town.state.blds.find(({ kind }) => kind === 'jupiter')!;
        Object.assign(window, { middle: [x, y] });
      });
      seen.push(await pictures(page));
      equal((await leftOut(page)).length > 0, form === 'without', form);
    }
    ok(JSON.stringify(seen[0]) !== JSON.stringify(seen[1]), 'the pictures differ');
    const page = await open(await newVisitor());
    faults.set('gods', { fault: 'held', times: 99 });
    await openBook(page);
    const look = () =>
      page.evaluate(() => (window as unknown as { look: typeof figuresNow }).look() ?? 'not ready');
    await page.evaluate(() =>
      document.querySelector<HTMLElement>('#book-list [data-id="b-jupiter"]')!.click(),
    );
    await page.waitForTimeout(700);
    equal(await look(), 'not ready');
    release();
    await page.waitForTimeout(700);
    ok((await look()).startsWith('data:'));
  },
};
for (const map of ['arretium-open', 'river-mouth', 'comum', 'faesulae'])
  for (const isSite of [false, true])
    checks[`${map}, ${isSite ? 'building sites' : 'finished'}: four turns, June and snow, pixel for pixel`] =
      async () => {
        const seen: string[][] = [];
        for (const form of ['all', 'offline', 'play'] as const) {
          const page = await open(await newVisitor(), form);
          const kinds = await fill(page, map, isSite);
          await isSound(page);
          if (form === 'all') console.log(`      ${kinds.length} kinds: ${kinds.join(' ')}`);
          seen.push(await pictures(page));
          deepEqual(await leftOut(page), []);
        }
        ok(new Set(seen[0]).size > 8, 'the pictures differ from each other');
        deepEqual(seen[1], seen[0], 'the complete game');
        deepEqual(seen[2], seen[0], 'the small form');
      };

const args = process.argv.slice(2);
const wanted = args.find((a) => !a.startsWith('--')) ?? '';
/** These two have most kinds of buildings, and together all seasons and stages. */
const SHORT = ['arretium-open, finished', 'comum, building sites'];
const isShort = !args.includes('--all') && !wanted;
let bad = 0;
try {
  for (const [name, check] of Object.entries(checks)) {
    if (!name.includes(wanted)) continue;
    if (isShort && name.includes('pixel for pixel') && !SHORT.some((one) => name.startsWith(one))) continue;
    asked = [];
    held = [];
    isKept = true;
    faults = new Map();
    const began = performance.now();
    try {
      await check();
      console.log(`good  ${((performance.now() - began) / 1000).toFixed(1)} s  ${name}`);
    } catch (problem) {
      bad++;
      console.error(`BAD   ${name}\n      ${String(problem).split('\n').slice(0, 14).join('\n      ')}`);
    }
    for (const context of contexts.splice(0)) await context.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}
console.log(`${bad} bad`);
process.exitCode = bad ? 1 : 0;
