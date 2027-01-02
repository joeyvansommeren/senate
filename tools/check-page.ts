// Plays the built game in a hidden browser and checks what tests without a page cannot see: saves in two windows,
// the mouse, the order of the screens, and the space for the buttons.
// Use: bun run check-page [word] [--at-once=3] (it builds first). With a word only the checks with that word in their name
// run. Several checks run at the same time, each as a visitor of its own.
// Each check stands for a defect that was there once: up to 20 see docs/review/05-codex-panels-review.md, from 21 on
// docs/review/06-first-play.md, from 32 on docs/review/07-codex-last-review.md,
// from 39 on docs/review/08-second-play.md, from 41 on the panels of docs/plan/07-round-1-living-land.md.

import { deepEqual, equal, ok } from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import type { BrowserContext, BrowserContextOptions, Page } from 'playwright-core';
import palette from '../art/out/palette.json';
import themes from '../art/out/sheets.json';
import sprites from '../art/out/sprites.json';
import type { CrossingKind } from '../src/data/crossings';
import { LOAD } from '../src/data/goods';
import { COLOURS } from '../src/data/look';
import { VALLEY } from '../src/data/maps';
import { FREE_PLAY_START } from '../src/data/modes';
import { SAGAS } from '../src/data/sagas';
import { SCENARIOS } from '../src/data/scenarios';
import { dateName, MONTH_NAMES } from '../src/data/text';
import { CROSSING_CARDS, PIECE_CARDS } from '../src/data/text/cards';
import { CROSSING_CARD, CROSSING_NAMES } from '../src/data/text/crossings';
import { SNOW } from '../src/data/weather';
import { WORKS } from '../src/data/works';
import { MONTH, TICK_MS } from '../src/data/year';
import { Town } from '../src/sim/town';
import type { Bld, Walker } from '../src/sim/types';
import { snowNow } from '../src/sim/weather';
import type { View } from '../src/view/view';
import { STANDINS } from '../test/card-standins';
import { GAME_PAGE, openBrowser } from './browser';
import { blackBoxChecks } from './check-blackbox';
import { eliteChecks } from './check-elite';
import { eveningChecks, height, width } from './check-evenings';
import { fishChecks } from './check-fish';
import { godChecks } from './check-gods';
import { greatChecks } from './check-great';
import { fullItaly, ITALY_SIZES } from './check-italy';
import { mendedChecks } from './check-mended';
import { patronChecks } from './check-patron';
import { snowChecks } from './check-snow';
import { squareChecks } from './check-square';
import { subjectChecks } from './check-subjects';
import { talkChecks } from './check-talk';
import { touchChecks } from './check-touch';
import { twoStreetChecks } from './check-two-streets';
import { warChecks } from './check-war';
import { wayChecks } from './check-ways';

// ---------- what the page has ----------
/** See the end of src/ui/main.ts. */
declare const game: {
  town: Town;
  view: View;
  tool: string;
  setTool(tool: string): void;
  setSpeed(speed: number): void;
  setLens(lens: string): void;
  refresh(): void;
  frame(now: number): void;
  missing: Set<string>;
  isArtComing(): boolean;
};
declare const act: typeof helpers.act;
declare const step: typeof helpers.step;
declare const topScreen: typeof helpers.topScreen;
declare const turnPage: typeof helpers.turnPage;
declare const freeTown: typeof helpers.freeTown;
declare const artIsHere: typeof helpers.artIsHere;
declare const at: typeof helpers.at;
declare const row: typeof helpers.row;
declare const endEpisode: typeof helpers.endEpisode;
declare const breakSaves: typeof helpers.breakSaves;

/** Small functions for the checks. They live in the page. */
const helpers = {
  /** Presses the button with this name. */
  act(name: string) {
    const button = [...document.querySelectorAll<HTMLButtonElement>(`[data-do="${name}"]`)].at(-1);
    if (!button) throw new Error(`No button "${name}"`);
    button.click();
  },
  /** One picture, so many milliseconds after the last one. The browser itself draws none. */
  step(ms = 300) {
    const clock = window as unknown as { now?: number };
    clock.now = (clock.now ?? performance.now() + 500) + ms;
    game.frame(clock.now);
  },
  /** A new town of free play with one long street and much money. */
  freeTown() {
    (game as unknown as { open(map: string, fresh: boolean): void }).open('arretium-open', true);
    game.setSpeed(0);
    game.town.state.money = 9000;
    game.town.pave(row(3, 24, 30));
    step();
    return game;
  },
  /** The complete game unpacks a theme with the first picture of it, and that takes a part of a second. Who looks at pixels waits for it. */
  artIsHere: async () => {
    for (const end = performance.now() + 20_000; game.isArtComing(); ) {
      if (performance.now() > end) throw new Error('The pictures did not come');
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  },
  /** Opens this page of the ledger. */
  turnPage(name: string) {
    if (document.getElementById('ledger')!.hidden) act('ledger');
    document.querySelector<HTMLButtonElement>(`#ledger [data-page="${name}"]`)?.click();
  },
  topScreen: () => [...document.querySelectorAll('dialog')].at(-1)?.id ?? '',
  /** Where the middle of a tile is on the screen. */
  at(x: number, y: number): [x: number, y: number] {
    const { world } = game.view;
    const { height, size } = game.town.map;
    const { x: wide, y: high } = world.scale;
    return [world.x + 40 * (x - y) * wide, world.y + (20 * (x + y + 1) - height[y * size + x] * 36) * high];
  },
  /** Tiles from left to right. The street of the gate is row 24. */
  row: (x: number, y: number, count: number) =>
    Array.from({ length: count }, (_, i) => y * game.town.map.size + x + i),
  /** All main goals are done and the report is open. The debt is still there. */
  endEpisode() {
    Object.assign(game.town.state.story!, {
      ended: true,
      result: { months: 9, coins: 1000, people: 154, food: 4 },
      goals: { plainPeople: 'done', pottery: 'done', debt: 'open', settled: 'open' },
    });
    step();
    step(3800);
  },
  /** From now on the browser has no room for the saves with these names. */
  breakSaves(...names: string[]) {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (names.includes(key)) throw new DOMException('Full', 'QuotaExceededError');
      real.call(this, key, value);
    };
  },
};

/** The build leaves out the sheets of what no player can have yet: see tools/neededSheets.ts. */
const sheetsInPage = [
  ...readFileSync(new URL(GAME_PAGE), 'utf8').matchAll(/<script[^>]* data-part="sheet(\d+)"/g),
].map(([, n]) => Number(n));
/** Pictures that a page asked for, that the artist drew, and that the build left out. */
const leftOut = async (page: Page) => {
  const missing = await page.evaluate(() => [
    ...((typeof game === 'undefined' ? undefined : game)?.missing ?? []),
  ]);
  return missing.filter((name) => name in sprites);
};

const browser = await openBrowser();
/** What belongs to one check. Others run at the same time. */
interface Run {
  contexts: BrowserContext[];
  /** Errors in its pages. */
  errors: string[];
}
const runs = new AsyncLocalStorage<Run>();
/** A machine without a graphics card needs longer for each picture: see check.yml. */
const SLOWER = Number(process.env.TEST_LIMITS_TIMES ?? 1);

const newVisitor = async (options: BrowserContextOptions = {}) => {
  const context = await browser.newContext({ viewport: { width: 1100, height: 720 }, ...options });
  runs.getStore()!.contexts.push(context);
  return context;
};
async function ready(page: Page) {
  await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 15000 * SLOWER });
  const code = Object.entries(helpers).map(([name, work]) => {
    const text = String(work);
    // A short method is no function yet when it stands alone.
    return `window.${name} = ${/^(async )?\w+\(/.test(text) ? `function ${text}` : text};`;
  });
  await page.evaluate(code.join('\n'));
  await page.evaluate(() => {
    game.view.app.stop();
    step();
  });
}
/** A player clicks on what he sees. So the mouse waits for the pictures that are on their way: an animal without pixels is not hit. */
function clickOnPictures(page: Page) {
  const { mouse } = page;
  const click = mouse.click.bind(mouse);
  mouse.click = async (...where) => {
    await page.evaluate(() => (typeof artIsHere === 'undefined' ? undefined : artIsHere()));
    await click(...where);
  };
}
async function open(context: BrowserContext, before?: () => void) {
  const page = await context.newPage();
  const { errors } = runs.getStore()!;
  page.setDefaultTimeout(10000 * SLOWER);
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  if (before) await page.addInitScript(before);
  await page.goto(GAME_PAGE);
  await ready(page);
  clickOnPictures(page);
  return page;
}
async function reload(page: Page) {
  await page.reload();
  await ready(page);
}
/** A new game after its cards, with the clock on pause. */
async function begin(page: Page) {
  await page.evaluate(() => {
    // Only a new player has "New game" on the title. The others find it on the first plate of the story.
    if (document.querySelector('[data-do=new-game]')) act('new-game');
    else {
      act('places');
      document.querySelector<HTMLButtonElement>('[data-do=episode][data-episode="1"]')!.click();
      act('play-episode');
    }
    while (topScreen() === 'screen-cards') act('next-card');
    game.setSpeed(0);
    step();
  });
  return page;
}
/** The windows in which each question must have its answers in sight. */
const ANSWER_SIZES: [number, number][] = [
  [1440, 900],
  [1280, 800],
  [900, 640],
  [1920, 1080],
];
const newTown = async (options?: BrowserContextOptions) => begin(await open(await newVisitor(options)));
const goOn = (page: Page) =>
  page.evaluate(() => {
    act('continue');
    step();
    while (topScreen() === 'screen-cards') act('next-card');
    game.setSpeed(0);
    step();
  });
const toTitle = (page: Page) =>
  page.evaluate(() => {
    act('settings');
    act('to-title');
  });
const streets = (page: Page) => page.evaluate(() => game.town.state.roads.filter(Boolean).length);
const saved = (page: Page, name = 'game') =>
  page.evaluate((key) => localStorage.getItem(`senate-save-${key}`) ?? '', name);
const streetsSaved = async (page: Page) =>
  JSON.parse(await saved(page)).state.roads.filter(Boolean).length as number;
/** Changes the saved town as a broken disk or another version would. "change" is the inside of a function. */
const spoilSave = (page: Page, change: string) =>
  page.evaluate((code) => {
    const save = JSON.parse(localStorage.getItem('senate-save-game')!);
    new Function('save', 'state', code)(save, save.state);
    localStorage.setItem('senate-save-game', JSON.stringify(save));
  }, change);
const words = (page: Page, box: string) => page.locator(box).innerText();
/** Clicks a button that gives a file, and gives its place on this disk. */
async function fileFrom(page: Page, button: string, where = '#screen-settings ') {
  if (where.includes('settings')) await press(page, 'settings');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.click(`${where}[data-do=${button}]`),
  ]);
  if (where.includes('settings')) await page.keyboard.press('Escape');
  return file.path();
}
/** Chooses this file on the title, until its towns are on the screen. */
async function fromDisk(page: Page, path: string) {
  await press(page, 'settings');
  const chooser = page.waitForEvent('filechooser');
  await page.click('[data-do=choose-file]');
  await (await chooser).setFiles(path);
  await page.waitForSelector('#screen-disk');
}
/** The town in this place, without its number and without the count of its saves. */
const stateOf = (page: Page, name: string) =>
  page.evaluate((one) => {
    const set = localStorage.getItem(`senate-place-${one}`);
    const text = localStorage.getItem(set ? `senate-set-${set}-${one}` : `senate-save-${one}`)!;
    return JSON.stringify(JSON.parse(text).state);
  }, name);
/** A browser that does not know the lock for one window. */
const noLocks = () => Object.defineProperty(navigator, 'locks', { value: undefined });
/** Waits until this window says that another one plays its town. */
const isAway = (page: Page) => shows(page, 'Play here');
const shows = (page: Page, text: string) =>
  page.waitForFunction(
    (part) => {
      step();
      return document.getElementById('notice')!.textContent!.includes(part);
    },
    text,
    { polling: 50 },
  );
/** Waits until this window has its town back. */
const plays = (page: Page) =>
  page.waitForFunction(
    () => {
      step();
      return !document.querySelector('#notice [data-do=play-here]');
    },
    undefined,
    { polling: 50 },
  );
/** Opens the map of Italy, and the sheet of this place, of this scenario or of this episode on it. */
const onMap = async (page: Page, thing: string) => {
  if ((await page.evaluate(() => topScreen())) !== 'screen-places') await press(page, 'places');
  await page.evaluate((selector) => {
    const button = document.querySelector<HTMLButtonElement>(`#screen-places ${selector}`)!;
    if (button.getAttribute('aria-expanded') !== 'true') button.click();
  }, thing);
};
const openPlace = (page: Page, map: string) => onMap(page, `.board[data-place="${map}"]`);
const openLetter = (page: Page, id: string) => onMap(page, `[data-do=letter][data-scenario="${id}"]`);
const openEpisode = (page: Page, number: number) =>
  onMap(page, `[data-do=episode][data-episode="${number}"]`);
/** On the title, where only a new player has "New game": the first plate of the story. */
const storyAgain = async (page: Page) => {
  await openEpisode(page, 1);
  await press(page, 'play-episode');
};
const press = (page: Page, name: string) => page.evaluate((n) => act(n), name);
const screenNow = (page: Page) => page.evaluate(() => topScreen());
/** Pixels of what the sign writer says that lie behind his buttons. A question must be in sight in one look. */
const outOfSight = (page: Page) =>
  page.evaluate(() => {
    const { scrollHeight, clientHeight } = document.querySelector('#guide .told')!;
    return scrollHeight - clientHeight;
  });

/** A town in free play with some people, on this map. */
const freeTownOn = (page: Page, map: string) =>
  page.evaluate((key) => {
    (game as unknown as { open(map: string, fresh: boolean): void }).open(key, true);
    const { town } = game;
    town.state.money = 9000;
    const { gate, size, start } = town.map;
    const y = Math.floor(gate / size);
    const way = Math.sign(start[1]! - gate);
    town.pave(Array.from({ length: 14 }, (_, i) => gate + way * i));
    for (let i = 4; i < 13; i += 2) {
      const home = town.place('plot', (gate % size) + way * i, y + 1);
      if (home) Object.assign(home, { live: true, floors: 2, q: 1 });
    }
    step();
  }, map);
/** Goes to the first days of June of the running year, and waits until the picture of that year is there. */
const june = (page: Page) =>
  page.evaluate(async () => {
    const { state } = game.town;
    const { picturedYears } = game as unknown as { picturedYears(): number[] };
    // Free play begins in March, so June is the fourth month and January the eleventh.
    const year = Math.floor((state.tick / 840 + 2) / 12);
    state.tick = (12 * year + 3) * 840 + 30;
    game.setSpeed(1);
    for (let i = 0; i < 400 && !picturedYears().includes(year - 27); i++) {
      step(50);
      await new Promise((resolve) => setTimeout(resolve, 8));
    }
    game.setSpeed(0);
    step();
    return picturedYears().includes(year - 27);
  });
/** Lives through the next first of January. Gives the number of the stamps with a picture, and of all years. */
const newYear = (page: Page) =>
  page.evaluate(async () => {
    const { state } = game.town;
    state.tick = (12 * Math.floor((state.tick / 840 + 2) / 12) + 10) * 840 - 3;
    game.setSpeed(1);
    const years = (state.freePlay!.annals?.length ?? 0) + 1;
    for (let i = 0; i < 100 && (state.freePlay!.annals?.length ?? 0) < years; i++) step(50);
    game.setSpeed(0);
    step(250);
    if (document.getElementById('ledger')!.hidden) act('ledger');
    document.querySelector<HTMLButtonElement>('#ledger [data-page=annals]')!.click();
    return ['.stamps img', '.stamps li'].map((one) => document.querySelectorAll(one).length);
  });
const wholeYear = async (page: Page) => {
  await june(page);
  return newYear(page);
};
/** Opens the page of the annals. */
const annals = async (page: Page) => {
  await page.evaluate(() => turnPage('annals'));
  await page.waitForTimeout(150);
  await page.evaluate(() => step());
};

/** The years of all pictures in the database of the browser, and the size of each. */
const picturesIn = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<[year: number, size: number][]>((resolve) => {
        const request = indexedDB.open('senate-annals', 1);
        request.onsuccess = () => {
          const all = request.result.transaction('pictures').objectStore('pictures').getAll();
          all.onsuccess = () => {
            request.result.close();
            resolve(all.result.map((one: { year: number; picture: Blob }) => [one.year, one.picture.size]));
          };
        };
      }),
  );
/** A picture of a year goes into the database a moment after it is on the screen. */
const rest = (page: Page) => page.waitForTimeout(400);

// ---------- the checks ----------
/** The four corners of the valley, and a place in its middle without rock. */
const CORNERS = [
  [3, 3],
  [60, 3],
  [3, 60],
  [60, 60],
  [7, 28],
];
const checks: Record<string, () => Promise<void>> = {
  ...blackBoxChecks(newTown, fileFrom, async () => (await newVisitor({ offline: true })).newPage()),
  'story: both menus lead back after a visit to a different town': async () => {
    const page = await newTown();
    await page.evaluate(() => game.town.pave(row(3, 24, 2)));
    await toTitle(page);
    for (const via of ['title', 'episodes', 'question']) {
      if (via === 'title') {
        await openPlace(page, 'arretium-open');
        await page.click('[data-do=free-fresh][data-map=arretium-open]');
        await press(page, 'next-card');
        await toTitle(page);
      }
      if (via === 'episodes') await openEpisode(page, 1);
      if (via === 'question') {
        await storyAgain(page);
        equal(await screenNow(page), 'screen-fresh');
        await press(page, 'keep-town');
      } else await press(page, 'continue-story');
      equal(await streets(page), 5);
      equal(await screenNow(page), '');
      await toTitle(page);
    }
  },
  'save 1: an older window does not write over a newer save': async () => {
    const visitor = await newVisitor();
    const newer = await begin(await open(visitor));
    const older = await open(visitor);
    await goOn(older);
    await newer.evaluate(() => game.town.pave(row(3, 24, 2)));
    await toTitle(newer);
    equal(await screenNow(newer), 'screen-title');
    equal(await streetsSaved(newer), 5);
    // The older window says so, and asks before it leaves its own town.
    await toTitle(older);
    equal(await screenNow(older), 'screen-fresh');
    await press(older, 'keep-town');
    await older.evaluate(() => step());
    ok((await words(older, '#notice')).includes('Another window went on'));
    await older.close({ runBeforeUnload: true });
    await newer.waitForTimeout(200);
    equal(await streetsSaved(newer), 5);
  },
  'save 1: a new game in an older window asks about the newer town': async () => {
    const visitor = await newVisitor();
    const newer = await begin(await open(visitor));
    const older = await open(visitor);
    await goOn(older);
    await newer.evaluate(() => {
      game.town.state.tick += 840;
      game.town.pave(row(3, 24, 2));
    });
    await toTitle(newer);
    await older.evaluate(() => {
      act('settings');
      act('new-game');
    });
    ok((await words(older, '#screen-fresh')).includes('April'));
    await press(older, 'lose-town');
    // The player said yes, so this window has the save now.
    equal(await streetsSaved(older), 3);
    await older.evaluate(() => {
      act('next-card');
      act('next-card');
      act('next-card');
      game.town.pave(row(3, 24, 1));
    });
    await toTitle(older);
    equal(await screenNow(older), 'screen-title');
    equal(await streetsSaved(older), 4);
  },
  'save 2: a full browser keeps the town open and says so': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      breakSaves('senate-save-game');
      game.town.pave(row(3, 24, 2));
      game.town.place('well', 4, 25);
    });
    await toTitle(page);
    equal(await screenNow(page), 'screen-fresh');
    await press(page, 'keep-town');
    await page.evaluate(() => step());
    ok((await words(page, '#notice')).includes('cannot save'));
    ok(await page.evaluate(() => game.town.state.blds.some((b) => b.kind === 'well')));
    await toTitle(page);
    await press(page, 'lose-town');
    equal(await screenNow(page), 'screen-title');
  },
  'disk 9: 61 towns fit in two numbered files and both open': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'river-mouth');
    await toTitle(page);
    await page.evaluate(() => {
      const first = 'senate-save-free-river-mouth';
      const town = JSON.parse(localStorage.getItem(first)!);
      for (let n = 1; n <= 60; n++)
        localStorage.setItem(`${first}.${n}`, JSON.stringify({ ...town, town: `file${n}` }));
    });
    await press(page, 'settings');
    const buttons = page.locator('#screen-settings [data-do=keep-all]');
    equal(await buttons.count(), 2);
    const other = await open(await newVisitor());
    for (const [part, size] of [60, 1].entries()) {
      const [file] = await Promise.all([page.waitForEvent('download'), buttons.nth(part).click()]);
      ok(file.suggestedFilename().endsWith(`-${part + 1}.senate`));
      await fromDisk(other, await file.path());
      equal(await other.locator('#screen-disk [data-do=open-from-file]').count(), size);
      await other.keyboard.press('Escape');
    }
  },
  'disk 1: all towns go to one file, and an empty browser gets them back with their pictures': async () => {
    const page = await newTown();
    await toTitle(page);
    await newFreeTown(page, 'river-mouth');
    await page.evaluate(() => {
      for (let i = 0; i < 900; i++) game.town.step();
      game.town.state.money = 4321;
    });
    await toTitle(page);
    // Two pictures of its years, as the darkroom makes them.
    await page.evaluate(async () => {
      const { town } = JSON.parse(localStorage.getItem('senate-save-free-river-mouth')!);
      const photo = (width: number, height: number) =>
        new Promise<Blob>((done) =>
          Object.assign(document.createElement('canvas'), { width, height }).toBlob(
            (blob) => done(blob!),
            'image/jpeg',
          ),
        );
      const [picture, small] = [await photo(1200, 750), await photo(144, 90)];
      const db = await new Promise<IDBDatabase>((done) => {
        const request = indexedDB.open('senate-annals', 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore('pictures', { keyPath: ['game', 'year'] });
        request.onsuccess = () => done(request.result);
      });
      const work = db.transaction('pictures', 'readwrite');
      for (const year of [-27, -26])
        work.objectStore('pictures').put({ game: town, year, tick: 5, picture, small });
      await new Promise((done) => {
        work.oncomplete = done;
      });
    });
    const path = await fileFrom(page, 'keep-all');
    const was = await stateOf(page, 'free-river-mouth');

    const other = await open(await newVisitor());
    await fromDisk(other, path);
    ok((await words(other, '#screen-disk')).includes('Cold kiln'));
    await press(other, 'put-back');
    await other.waitForFunction(() =>
      document.getElementById('screen-disk')?.textContent?.includes('are back'),
    );
    equal(await other.locator('[data-do=open-from-file]').count(), 0);
    await other.keyboard.press('Escape');
    await openPlace(other, 'river-mouth');
    await other.click('#screen-places section [data-do=free-play]');
    equal(await other.evaluate(() => game.town.state.money), 4321);
    await toTitle(other);
    equal(await stateOf(other, 'free-river-mouth'), was);
    // Its number is new, its pictures carry that one, and they lie where an older version of the game does not clean up.
    const found = await other.evaluate(async () => {
      const place = localStorage.getItem('senate-place-free-river-mouth')!;
      const { town } = JSON.parse(localStorage.getItem(`senate-set-${place}-free-river-mouth`)!);
      const keysIn = async (name: string) => {
        const db = await new Promise<IDBDatabase>((done) => {
          const request = indexedDB.open(name, 1);
          request.onupgradeneeded = () =>
            request.result.createObjectStore('pictures', { keyPath: ['game', 'year'] });
          request.onsuccess = () => done(request.result);
        });
        return new Promise<IDBValidKey[]>((done) => {
          const request = db.transaction('pictures').objectStore('pictures').getAllKeys();
          request.onsuccess = () => done(request.result);
        });
      };
      return { town, old: await keysIn('senate-annals'), kept: await keysIn('senate-annals-files') };
    });
    deepEqual(found.old, []);
    deepEqual(found.kept, [
      [found.town, -27],
      [found.town, -26],
    ]);
    // Its own cleaning leaves them alone too, and takes them only when nobody has the town any more.
    await other.click('#screen-places section [data-do=free-play]').catch(() => press(other, 'continue'));
    await other.waitForTimeout(3600);
    const again = readFileSync(await fileFrom(other, 'keep-on-disk'), 'latin1');
    equal(again.split('"small":{').length - 1, 2);
  },
  'disk 2: a file opens over a town only after a question, and what lay there is not touched': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.state.money = 1111;
    });
    // Another player has other lamps, or a file from another version has fewer of them.
    await page.evaluate(() => localStorage.setItem('senate-plate-1', '[true]'));
    const path = await fileFrom(page, 'keep-on-disk');
    await page.evaluate(() => {
      localStorage.setItem('senate-plate-1', '[false,true,true]');
      game.town.state.money = 2222;
    });
    await toTitle(page);
    const mine = await saved(page);
    await fromDisk(page, path);
    await press(page, 'open-from-file');
    await page.waitForSelector('#screen-fresh');
    ok((await words(page, '#screen-fresh')).includes('takes the place of your town'));
    await press(page, 'keep-town');
    equal(await stateOf(page, 'game'), JSON.stringify(JSON.parse(mine).state));
    await press(page, 'open-from-file');
    await page.waitForSelector('#screen-fresh');
    await press(page, 'lose-town');
    await page.waitForFunction(() => topScreen() !== 'screen-title' && game.town.state.money === 1111);
    equal(await saved(page), mine);
    equal(await page.evaluate(() => localStorage.getItem('senate-plate-1')), '[true,true,true]');
    // From now on it is saved in its own place.
    await page.evaluate(() => {
      game.town.state.money = 1112;
      dispatchEvent(new Event('pagehide'));
    });
    equal(JSON.parse(await stateOf(page, 'game')).money, 1112);
    equal(await saved(page), mine);
    await reload(page);
    await goOn(page);
    equal(await page.evaluate(() => game.town.state.money), 1112);
  },
  'disk 8: a file names what does not come with a town before he opens it': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const text = localStorage.getItem('senate-save-january')!;
      localStorage.setItem('senate-save-january', text.replace('"version":2', '"version":42'));
    });
    const path = await fileFrom(page, 'keep-on-disk');
    const other = await open(await newVisitor());
    await fromDisk(other, path);
    ok((await words(other, '#screen-disk')).includes('Without its last January'));
    await other.keyboard.press('Escape');
    await press(other, 'settings');
    ok(/Version of \d+ \w+ \d{4}/.test(await words(other, '#screen-settings')));
  },
  'disk 3: a file that is cut says so, and changes nothing': async () => {
    const page = await newTown();
    const path = await fileFrom(page, 'keep-on-disk');
    await toTitle(page);
    const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const text = readFileSync(path);
    for (const [name, bytes, says] of [
      ['cut', text.subarray(0, text.length - 3), 'damaged'],
      ['photo', Buffer.from('JFIF'), 'no towns'],
      [
        'newer',
        Buffer.from(text.toString('latin1').replace('towns 1', 'towns 2'), 'latin1'),
        'newer version',
      ],
    ] as const) {
      await press(page, 'settings');
      const chooser = page.waitForEvent('filechooser');
      await page.click('[data-do=choose-file]');
      await (await chooser).setFiles({ name: `${name}.senate`, mimeType: '', buffer: Buffer.from(bytes) });
      await page.waitForFunction(
        (part) => document.getElementById('screen-settings')!.textContent!.includes(part),
        says,
      );
      await page.keyboard.press('Escape');
    }
    equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), before);
  },
  'disk 4: a full browser gives the town from its memory, and the title never gives its own copy':
    async () => {
      const page = await newTown();
      await page.evaluate(() => {
        breakSaves('senate-save-game');
        game.town.state.money = 902;
        dispatchEvent(new Event('pagehide'));
        step();
      });
      ok((await words(page, '#notice')).includes('cannot save'));
      const full = await fileFrom(page, 'keep-on-disk', '#notice ');
      ok(readFileSync(full, 'latin1').includes('"money":902'));
      const other = await newTown();
      await toTitle(other);
      const kept = await stateOf(other, 'game');
      await other.evaluate(() => {
        for (let i = 0; i < 500; i++) game.town.step();
      });
      ok(readFileSync(await fileFrom(other, 'keep-all'), 'latin1').includes(kept));
    },
  'disk 7: a file never goes over a later town of the other window, and fills no place that was filled meanwhile':
    async () => {
      const visitor = await newVisitor();
      const first = await begin(await open(visitor));
      const path = await fileFrom(first, 'keep-on-disk');
      const second = await open(visitor);
      await second.evaluate(() => step());
      const again = async (page: Page) => {
        await isAway(page);
        await press(page, 'play-here');
        await page.waitForFunction(
          () => {
            step();
            return !document.querySelector('#notice [data-do=play-here]');
          },
          undefined,
          { polling: 50 },
        );
      };
      await first.evaluate(() => {
        game.town.state.money = 1500;
        dispatchEvent(new Event('pagehide'));
      });
      await fromDisk(second, path);
      await press(second, 'open-from-file');
      await second.waitForSelector('#screen-fresh');
      await again(first);
      await first.evaluate(() => {
        game.town.state.tick += 840;
        game.town.state.money = 3333;
      });
      await press(second, 'lose-town');
      await second.waitForFunction(() =>
        document.getElementById('screen-fresh')?.textContent?.includes('April'),
      );
      equal(JSON.parse(await stateOf(second, 'game')).money, 3333);
      equal(await second.evaluate(() => localStorage.getItem('senate-place-game')), null);
    },
  'disk 6: a question keeps the town that it names, also when this window shows an older one': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor));
    const looking = await open(visitor);
    await goOn(looking);
    await isAway(looking);
    await first.evaluate(() => {
      game.town.state.tick += 840;
      game.town.state.money = 777;
    });
    await toTitle(first);
    await looking.evaluate(() => {
      game.town.state.money = 333;
    });
    // The town of April in the browser goes, and not the one on this screen.
    await press(looking, 'settings');
    await press(looking, 'new-game');
    await looking.waitForSelector('#screen-fresh');
    ok((await words(looking, '#screen-fresh')).includes('April'));
    const april = await fileFrom(looking, 'keep-on-disk', '#screen-fresh ');
    ok(readFileSync(april, 'latin1').includes('"money":777'));
    await press(looking, 'keep-town');
    // Here it is the one on the screen that would be lost.
    await toTitle(looking);
    ok((await words(looking, '#screen-fresh')).includes('Leave without'));
    const screen = readFileSync(await fileFrom(looking, 'keep-on-disk', '#screen-fresh '), 'latin1');
    ok(screen.includes('"money":333') && !screen.includes('"money":777'));
  },
  'disk 5: a save that this version cannot read is put aside, and January keeps the text of its day':
    async () => {
      const page = await newTown();
      const future = await page.evaluate(() => {
        const text = JSON.stringify({
          ...JSON.parse(localStorage.getItem('senate-save-january')!),
          version: 99,
        });
        localStorage.setItem('senate-save-january', text);
        // The first of January.
        game.town.state.tick = 10 * 840;
        step();
        return text;
      });
      equal(JSON.parse(await saved(page, 'january')).version, 2);
      const aside = () =>
        page.evaluate(() =>
          Object.entries(localStorage)
            .filter(([key]) => key.startsWith('senate-aside-january-'))
            .map(([, text]) => text),
        );
      deepEqual(await aside(), [future]);
      // The next January has no room, and gets it in February.
      const [day, later] = await page.evaluate(() => {
        const real = Storage.prototype.setItem;
        breakSaves('senate-save-january');
        game.town.state.tick = 22 * 840;
        step();
        Storage.prototype.setItem = real;
        const first = JSON.parse(localStorage.getItem('senate-save-january')!).state.tick;
        game.town.state.tick = 23 * 840 + 9;
        step();
        return [first, JSON.parse(localStorage.getItem('senate-save-january')!).state.tick];
      });
      deepEqual([day, later], [10 * 840, 22 * 840]);
      deepEqual(await aside(), [future]);
    },
  'windows 1: a second window that only looks never takes a town from the window that plays it': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor));
    const money = async (page: Page) => JSON.parse(await saved(page)).state.money;
    const second = await open(visitor);
    await goOn(second);
    await isAway(second);
    await shows(second, 'The game is open in another window');
    // Time goes on in both of them, and only the first one saves.
    await first.evaluate(() => {
      game.town.state.money = 777;
    });
    for (const page of [second, first])
      await page.evaluate(() => {
        for (let i = 0; i < 840; i++) game.town.step();
        step();
      });
    equal(await money(first), 777);
    await second.close({ runBeforeUnload: true });
    await first.waitForTimeout(200);
    await first.evaluate(() => {
      game.town.state.money = 888;
      dispatchEvent(new Event('pagehide'));
    });
    equal(await money(first), 888);
    await first.evaluate(() => step());
    ok(await first.locator('#notice .unsaved').isHidden());
  },
  'windows 2: "Play here" brings what the other window has, and that one then leaves the save alone':
    async () => {
      const visitor = await newVisitor();
      const first = await begin(await open(visitor));
      const second = await open(visitor);
      await press(second, 'continue');
      await isAway(second);
      await first.evaluate(() => {
        game.town.state.money = 777;
      });
      await press(second, 'play-here');
      await second.waitForFunction(() => game.town.state.money === 777);
      ok(await second.locator('#notice .unsaved').isHidden());
      await isAway(first);
      await first.evaluate(() => {
        game.town.state.money = 1;
        dispatchEvent(new Event('pagehide'));
      });
      await second.evaluate(() => {
        game.town.state.money = 999;
        dispatchEvent(new Event('pagehide'));
      });
      equal(JSON.parse(await saved(second)).state.money, 999);
      // And back again.
      await press(first, 'play-here');
      await first.waitForFunction(() => game.town.state.money === 999);
      await isAway(second);
    },
  'windows 13: an aim that was chosen in the second window is never replaced without a question':
    async () => {
      const visitor = await newVisitor();
      const first = await open(visitor);
      await first.evaluate(() => {
        (game as unknown as { open(map: string, fresh: boolean): void }).open('comum', true);
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
        Object.assign(game.town.state.freePlay!, { rank: 4, rankSeen: 4 });
        dispatchEvent(new Event('pagehide'));
      });
      for (const choice of ['aim-take', 'aim-away']) {
        const second = await open(visitor);
        await second.evaluate(() => {
          (game as unknown as { open(map: string): void }).open('comum');
          game.setSpeed(0);
        });
        await isAway(second);
        await second.evaluate((what) => {
          step();
          if (what === 'aim-take') act('aims');
          document.querySelector<HTMLButtonElement>(`[data-do=${what}]`)!.click();
        }, choice);
        // The first one played on in the meantime.
        await first.evaluate(() => {
          game.town.state.money += 5;
          dispatchEvent(new Event('pagehide'));
        });
        await press(second, 'play-here');
        await second.waitForSelector('#screen-which');
        await second.close();
        await first.bringToFront();
        await first.evaluate(() => step());
      }
    },
  'windows 3: a window that closes frees its town, and one that cannot save keeps it': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor));
    const second = await open(visitor);
    await press(second, 'continue');
    await isAway(second);
    // The browser is full: what the first window has is only there, so it stays there.
    await first.evaluate(() => {
      game.town.state.money = 777;
      Object.assign(window, { real: Storage.prototype.setItem });
      breakSaves('senate-save-game');
    });
    await press(second, 'play-here');
    await shows(second, 'Go on there');
    await first.evaluate(() => {
      Storage.prototype.setItem = (window as unknown as { real: Storage['setItem'] }).real;
      dispatchEvent(new Event('pagehide'));
    });
    equal(JSON.parse(await saved(first)).state.money, 777);
    await first.close();
    // Now it is free, and the later town is there.
    await press(second, 'play-here');
    await second.waitForFunction(() => game.town.state.money === 777);
    await second.evaluate(() => step());
    ok(await second.locator('#notice .unsaved').isHidden());
  },
  'windows 5: a new town in a second window first lets the other one save, and then only one of them writes':
    async () => {
      const visitor = await newVisitor();
      const first = await begin(await open(visitor));
      const second = await open(visitor);
      await second.evaluate(() => step());
      await second.waitForTimeout(100);
      await first.evaluate(() => {
        game.town.state.money = 777;
      });
      await openLetter(second, 'creditor');
      await second.click('[data-do=begin-scenario][data-scenario=creditor]');
      await second.waitForFunction(() => !!game.town.state.freePlay?.scenario);
      equal(JSON.parse(await saved(second)).state.money, 777);
      ok((await saved(second, 'scenario-creditor')).length > 100);
      await isAway(first);
      await first.evaluate(() => {
        game.town.state.money = 1;
        dispatchEvent(new Event('pagehide'));
      });
      equal(JSON.parse(await saved(second)).state.money, 777);
      // The second one goes: the first has its town again, with all that happened there.
      await second.close();
      await first.waitForFunction(
        () => {
          step();
          return !document.querySelector('#notice [data-do=play-here]');
        },
        undefined,
        { polling: 50 },
      );
      await first.evaluate(() => dispatchEvent(new Event('pagehide')));
      equal(JSON.parse(await saved(first)).state.money, 1);
    },
  'windows 6: a browser without room for the question takes no town from the other window': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor));
    const second = await open(visitor);
    await goOn(second);
    await isAway(second);
    await first.evaluate(() => {
      game.town.state.money = 7878;
    });
    await second.evaluate(() => breakSaves('senate-gives'));
    await press(second, 'play-here');
    await shows(second, 'Go on there');
    // Longer than it waits for a window that sleeps.
    await second.waitForTimeout(3000);
    await first.evaluate(() => dispatchEvent(new Event('pagehide')));
    equal(JSON.parse(await saved(first)).state.money, 7878);
  },
  'windows 11: whoever leaves "Found a town" or "Play here" never takes the town of a window that sleeps':
    async () => {
      const visitor = await newVisitor();
      // It sleeps: it keeps the lock and hears nothing.
      const first = await begin(
        await open(visitor, () => window.addEventListener('storage', (e) => e.stopImmediatePropagation())),
      );
      const second = await open(visitor);
      await second.evaluate(() => step());
      await second.waitForTimeout(600);
      await openPlace(second, 'comum');
      await second.click('[data-do=free-fresh][data-map=comum]');
      await second.keyboard.press('Escape');
      // Longer than it waits for a window that sleeps.
      await second.waitForTimeout(3000);
      equal(await second.evaluate(() => game.town.state.map === 'comum' && !topScreen()), false);
      equal(await second.evaluate(() => localStorage.getItem('senate-save-free-comum')), null);
      // The same for a town that waits for its answer.
      await second.close();
      const third = await open(visitor);
      // The title looks around in its first frame. No hand is faster.
      await third.evaluate(() => step());
      await third.waitForTimeout(600);
      await goOn(third);
      await isAway(third);
      await press(third, 'play-here');
      await toTitle(third);
      if ((await screenNow(third)) !== 'screen-title') await press(third, 'lose-town');
      await third.waitForTimeout(3000);
      equal(await screenNow(third), 'screen-title');
      await first.evaluate(() => {
        game.town.state.money = 4321;
        dispatchEvent(new Event('pagehide'));
      });
      equal(JSON.parse(await saved(first)).state.money, 4321);
    },
  'windows 12: two clicks on "Found a town" while the other window saves found one town': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor));
    const second = await open(visitor);
    await second.evaluate(() => step());
    await second.waitForTimeout(600);
    await openPlace(second, 'comum');
    await second.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>('[data-do=free-fresh][data-map=comum]')!;
      button.click();
      button.click();
    });
    await second.waitForFunction(() => game.town.state.map === 'comum' && topScreen() !== 'screen-places');
    await second.waitForTimeout(300);
    await second.evaluate(() => dispatchEvent(new Event('pagehide')));
    equal(
      await second.evaluate(
        () => Object.keys(localStorage).filter((key) => key.startsWith('senate-save-free-comum')).length,
      ),
      1,
    );
    await isAway(first);
  },
  'windows 7: a yes is for the town that the question named, also when the other window played on meanwhile':
    async () => {
      const visitor = await newVisitor();
      const first = await begin(await open(visitor));
      const second = await open(visitor);
      await second.evaluate(() => step());
      await second.waitForTimeout(100);
      await storyAgain(second);
      await second.waitForSelector('#screen-fresh');
      ok((await words(second, '#screen-fresh')).includes('March'));
      await isAway(first);
      await press(first, 'play-here');
      await first.waitForFunction(
        () => {
          step();
          return !document.querySelector('#notice [data-do=play-here]');
        },
        undefined,
        { polling: 50 },
      );
      await first.evaluate(() => {
        game.town.state.tick += 840;
        game.town.state.money = 3333;
      });
      await second.evaluate(() => step());
      await second.waitForTimeout(100);
      await press(second, 'lose-town');
      await second.waitForFunction(() =>
        document.getElementById('screen-fresh')?.textContent?.includes('April'),
      );
      equal(JSON.parse(await saved(first)).state.money, 3333);
    },
  'windows 9: when both windows built, "Play here" asks which town goes on, and the other one can come back':
    async () => {
      for (const which of ['here', 'other'] as const) {
        const visitor = await newVisitor();
        const first = await begin(await open(visitor));
        const second = await open(visitor);
        await goOn(second);
        await isAway(second);
        await second.evaluate(() => {
          game.town.pave(row(3, 24, 2));
          game.town.state.money = 1100;
        });
        await first.evaluate(() => {
          for (let i = 0; i < 850; i++) game.town.step();
          game.town.state.money = 3322;
        });
        await press(second, 'play-here');
        await second.waitForSelector('#screen-which');
        const asks = await words(second, '#screen-which');
        for (const part of ['Here you built since March', 'it is April', 'March, 30 BCE', 'April, 30 BCE'])
          ok(asks.includes(part), asks);
        // Escape decides nothing: the first window has its town back.
        await second.keyboard.press('Escape');
        await plays(first);
        await isAway(second);
        await press(second, 'play-here');
        await second.waitForSelector('#screen-which');
        // The first window takes it back while the question is open, and plays on.
        await isAway(first);
        await press(first, 'play-here');
        await plays(first);
        await first.evaluate(() => {
          game.town.state.money = 4400;
        });
        await press(second, `which-${which}`);
        const [stays, goes] = which === 'here' ? [1100, 4400] : [4400, 1100];
        await second.waitForFunction((money) => game.town.state.money === money && !topScreen(), stays);
        await isAway(first);
        await plays(second);
        // January was there before the two windows parted.
        equal(JSON.parse(await stateOf(second, 'january')).tick, 0);
        await second.evaluate(() => {
          game.town.state.money++;
          dispatchEvent(new Event('pagehide'));
        });
        equal(JSON.parse(await stateOf(second, 'game')).money, stays + 1);
        // The other one waits in the settings of the title, and changes places with this one.
        await toTitle(second);
        await press(second, 'settings');
        ok(/One town was put aside on \d+ \w+\./.test(await words(second, '#screen-settings')));
        await press(second, 'show-aside');
        await second.waitForSelector('#screen-disk');
        await press(second, 'open-from-file');
        await second.waitForSelector('#screen-fresh');
        ok((await words(second, '#screen-fresh')).includes('is put aside'));
        await press(second, 'lose-town');
        await second.waitForFunction((money) => game.town.state.money === money, goes);
        await toTitle(second);
        await press(second, 'settings');
        await press(second, 'show-aside');
        await second.waitForSelector('#screen-disk');
        equal(await second.locator('#screen-disk li').count(), 1);
        await press(second, 'open-from-file');
        await second.waitForSelector('#screen-fresh');
        await press(second, 'lose-town');
        await second.waitForFunction((money) => game.town.state.money === money, stays + 1);
      }
    },
  'windows 8: a window that goes out of sight saves, so nothing is lost while it sleeps': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.state.money = 5555;
      Object.defineProperty(document, 'hidden', { value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    equal(JSON.parse(await saved(page)).state.money, 5555);
  },
  'windows 10: one window alone never takes itself for another one, however fast the towns follow':
    async () => {
      const page = await newTown();
      const alarms = await page.evaluate(async () => {
        const { open } = game as unknown as { open(map: string, fresh: boolean): void };
        const seen: string[] = [];
        for (let i = 0; i < 60; i++) {
          open(i % 2 ? 'comum' : 'river-mouth', true);
          // From no time at all to a few frames.
          if (i % 4) await new Promise((resolve) => setTimeout(resolve, (i % 4) * 7));
          step();
          const said = document.querySelector('#notice .unsaved')?.textContent;
          if (said) seen.push(`${i}: ${said}`);
          act('settings');
          act('to-title');
          if (topScreen() !== 'screen-title') return [...seen, `${i}: ${topScreen()}`];
        }
        return seen;
      });
      deepEqual(alarms, []);
    },
  'windows 4: a window without a change writes nothing, also in a browser without locks': async () => {
    const visitor = await newVisitor();
    const first = await begin(await open(visitor, noLocks));
    const second = await open(visitor, noLocks);
    await press(second, 'continue');
    await second.evaluate(() => game.setSpeed(0));
    const before = await saved(first);
    await second.evaluate(() => dispatchEvent(new Event('pagehide')));
    equal(await saved(first), before);
    await first.evaluate(() => {
      game.town.state.money = 777;
      dispatchEvent(new Event('pagehide'));
    });
    equal(JSON.parse(await saved(first)).state.money, 777);
  },
  'save 3: a save of another version is named, and lost only after a question': async () => {
    const page = await newTown();
    await toTitle(page);
    for (const change of ['delete state.blds', 'save.version = 0', 'save.version = 99']) {
      await spoilSave(page, change);
      await reload(page);
      const before = await saved(page);
      const button = page.locator('[data-do=continue]');
      ok(await button.isDisabled(), change);
      ok((await button.innerText()).includes(change.startsWith('save') ? 'version' : 'damaged'), change);
      await storyAgain(page);
      equal(await screenNow(page), 'screen-fresh', change);
      await press(page, 'keep-town');
      equal(await saved(page), before, change);
    }
  },
  'save 3: "Continue" never begins a new game': async () => {
    const page = await newTown();
    await toTitle(page);
    await spoilSave(page, 'save.version = 0');
    await press(page, 'continue');
    equal(await screenNow(page), 'screen-title');
    equal(JSON.parse(await saved(page)).version, 0);
  },
  'title: Continue names the town that it opens, over that town, also with the longest name': async () => {
    const page = await newTown();
    await toTitle(page);
    const button = () => words(page, '[data-do=continue]');
    ok((await button()).startsWith('Continue · Cold kiln'), await button());
    ok(await page.evaluate(() => game.town.state.mode === 'story'), 'its own town lives behind the title');
    await openLetter(page, 'creditor');
    await page.click('[data-do=begin-scenario][data-scenario=creditor]');
    await toTitle(page);
    ok((await button()).startsWith('Continue · The Creditor'), await button());
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.id), 'creditor');
    // The story keeps its own button.
    ok((await words(page, '[data-do=continue-story]')).startsWith('Continue · Cold kiln'));
    await newFreeTown(page, 'river-mouth');
    await toTitle(page);
    ok((await button()).startsWith('Continue · The river mouth, near Pisae'), await button());
    equal(await page.evaluate(() => game.town.map.key), 'river-mouth');
    for (const [width, height] of [
      [900, 640],
      [1100, 720],
      [1280, 790],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      const [inside, below] = await page.evaluate(async () => {
        await document.fonts.ready;
        const box = document.querySelector<HTMLElement>('[data-do=continue]')!;
        box.querySelector('small')!.textContent = 'September, 25 BCE. 2,500 people';
        const title = document.getElementById('screen-title')!.getBoundingClientRect();
        return [
          box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight,
          innerHeight - title.bottom,
        ];
      });
      ok(inside, `${width} × ${height}: the words leave the button`);
      ok(below >= 0, `${width} × ${height}: the title is ${-below}px too high`);
    }
  },
  'old name: the towns and the pictures of the years from before 31 December 2026 come over': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    ok(await june(page));
    await newYear(page);
    await rest(page);
    const pictures = await picturesIn(page);
    equal(pictures.length, 1);
    await toTitle(page);
    const key = 'free-arretium-open';
    const town = await saved(page, key);
    // As that version left them.
    await page.evaluate(async () => {
      for (const [name, text] of Object.entries(localStorage)) {
        localStorage.removeItem(name);
        localStorage.setItem(name.replace('senate-', 'emperor-'), text);
      }
      const done = <T>(request: IDBRequest<T>) =>
        new Promise<T>((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const now = await done(indexedDB.open('senate-annals', 1));
      const rows = await done(now.transaction('pictures').objectStore('pictures').getAll());
      now.close();
      const making = indexedDB.open('emperor-annals', 1);
      making.onupgradeneeded = () =>
        making.result.createObjectStore('pictures', { keyPath: ['game', 'year'] });
      const old = await done(making);
      for (const row of rows)
        await done(old.transaction('pictures', 'readwrite').objectStore('pictures').put(row));
      old.close();
      indexedDB.deleteDatabase('senate-annals');
    });
    await reload(page);
    ok((await saved(page, key)) === town, 'the save has the new name');
    ok(!(await page.locator('[data-do=continue]').isDisabled()), 'the town opens');
    await goOn(page);
    await page.evaluate(() => {
      if (document.getElementById('ledger')!.hidden) act('ledger');
      document.querySelector<HTMLButtonElement>('#ledger [data-page=annals]')!.click();
    });
    await rest(page);
    await page.waitForSelector('.stamps img', { state: 'attached', timeout: 5000 });
    deepEqual(await picturesIn(page), pictures);
    const names = await page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name));
    ok(!names.includes('emperor-annals'), 'the old one goes when all of them are safe');
  },
  'save 4: a damaged save does not stop the game': async () => {
    const page = await newTown();
    await toTitle(page);
    for (const change of [
      'state.story.card = 1; state.policy = null',
      'state.story.card = 1; state.walkers = [{ id: 100, job: "mover", bld: 1, i: 0, t: 0, wait: 2 }]',
      'localStorage.setItem("senate-plate-1", "{}")',
    ]) {
      const good = await saved(page);
      await spoilSave(page, change);
      await reload(page);
      equal(await screenNow(page), 'screen-title', change);
      if (change.startsWith('state')) ok((await words(page, '#screen-title')).includes('damaged'), change);
      await openEpisode(page, 1);
      await page.evaluate((text) => localStorage.setItem('senate-save-game', text), good);
    }
  },
  'save 4: from a damaged save the last 1 January goes on, and the damaged one lies aside': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.state.money = 1234;
    });
    await toTitle(page);
    const set = (name: string, text: string) =>
      page.evaluate(([key, value]) => localStorage.setItem(`senate-save-${key}`, value), [
        name,
        text,
      ] as const);
    const good = await saved(page);
    await set('january', good);
    await spoilSave(page, 'state.policy = null');
    const bad = await saved(page);
    await reload(page);
    ok(await page.locator('[data-do=continue]').isDisabled(), 'Continue cannot open it');
    ok((await words(page, '[data-do=back-to-january]')).startsWith('Back to 1 '), 'the way back');
    // The January of another game is no way back for this one.
    await set('january', JSON.stringify({ ...JSON.parse(good), town: 'another' }));
    await reload(page);
    equal(await page.locator('[data-do=back-to-january]').count(), 0);
    await set('january', good);
    await reload(page);
    // A full browser has no room for the copy. He hears why, both saves stay, and he can try again.
    await page.evaluate(() => {
      const real = Storage.prototype.setItem;
      (window as unknown as { real: Storage['setItem'] }).real = real;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('senate-aside-')) throw new DOMException('Full', 'QuotaExceededError');
        real.call(this, key, value);
      };
    });
    await press(page, 'back-to-january');
    await page.waitForSelector('#screen-title .warn:has-text("This browser is full")');
    deepEqual([await saved(page), await saved(page, 'january')], [bad, good]);
    await page.evaluate(() => {
      Storage.prototype.setItem = (window as unknown as { real: Storage['setItem'] }).real;
    });
    await press(page, 'back-to-january');
    await page.waitForFunction(() => game.town.state.money === 1234, undefined, { polling: 50 });
    equal(await page.evaluate(() => game.town.state.money), 1234);
    const now = JSON.parse(await saved(page));
    deepEqual([now.state.money, now.town], [1234, JSON.parse(good).town]);
    const asides = await page.evaluate(() =>
      Object.entries(localStorage).flatMap(([key, text]) => (key.startsWith('senate-aside-') ? [text] : [])),
    );
    ok(asides.includes(bad), 'the damaged one is kept');
    await reload(page);
    ok(!(await page.locator('[data-do=continue]').isDisabled()), 'and it opens again');
  },
  'save: a save from before the revision numbers still opens': async () => {
    const page = await newTown();
    await page.evaluate(() => game.town.pave(row(3, 24, 2)));
    await toTitle(page);
    await page.evaluate(() => {
      const { version, state } = JSON.parse(localStorage.getItem('senate-save-game')!);
      for (const name of ['game', 'january'])
        localStorage.setItem(`senate-save-${name}`, JSON.stringify({ version, state }));
    });
    await reload(page);
    await goOn(page);
    equal(await streets(page), 5);
    await page.evaluate(() => {
      game.town.state.money = -1100;
      game.setSpeed(4);
      for (let i = 0; i < 10; i++) step();
    });
    // Nobody can tell if that January is of this town.
    equal(await screenNow(page), 'screen-ruin');
    equal(await page.locator('[data-do=to-january]').count(), 0);
    // A month after it was opened it has one of its own.
    await toTitle(page);
    await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('senate-save-game')!);
      Object.assign(save.state, { money: 500 });
      save.state.story.ruined = false;
      localStorage.setItem('senate-save-game', JSON.stringify({ version: save.version, state: save.state }));
    });
    await reload(page);
    await goOn(page);
    await page.evaluate(() => {
      game.town.state.tick += 840;
      step();
      game.town.state.money = -1100;
      game.setSpeed(4);
      for (let i = 0; i < 10; i++) step();
    });
    await press(page, 'to-january');
    equal(await streets(page), 5);
    await toTitle(page);
    equal(await screenNow(page), 'screen-title');
  },
  'save 5: January brings back this town and no other': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      breakSaves('senate-save-january');
      act('settings');
      act('new-game');
      act('lose-town');
      while (topScreen() === 'screen-cards') act('next-card');
      game.town.state.money = -1100;
      game.setSpeed(4);
      for (let i = 0; i < 10; i++) step();
    });
    equal(await screenNow(page), 'screen-ruin');
    equal(await page.locator('[data-do=to-january]').count(), 0);
  },
  'save 5: a new game that cannot be saved leaves the old saves whole': async () => {
    const page = await newTown();
    const before = [await saved(page), await saved(page, 'january')];
    await page.evaluate(() => {
      breakSaves('senate-save-game');
      act('settings');
      act('new-game');
      act('lose-town');
    });
    deepEqual([await saved(page), await saved(page, 'january')], before);
  },
  'save 6: without saves the end of an episode comes once': async () => {
    const page = await open(await newVisitor(), () => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    });
    await begin(page);
    await page.evaluate(() => endEpisode());
    equal(await screenNow(page), 'screen-end');
    await page.evaluate(() => {
      step();
      step(3800);
      act('stay');
      step();
      step(3800);
    });
    equal(await screenNow(page), '');
  },
  'save 32: a "yes" is only for the town that the question named': async () => {
    const visitor = await newVisitor();
    const older = await begin(await open(visitor, noLocks));
    const newer = await open(visitor, noLocks);
    await goOn(newer);
    await press(older, 'settings');
    await press(older, 'new-game');
    ok((await words(older, '#screen-fresh')).includes('March'));
    await newer.evaluate(() => {
      game.town.state.tick += 840;
      game.town.pave(row(3, 24, 3));
    });
    await toTitle(newer);
    await press(older, 'lose-town');
    equal(await screenNow(older), 'screen-fresh');
    ok((await words(older, '#screen-fresh')).includes('April'));
    equal(await streetsSaved(newer), 6);
    await press(older, 'lose-town');
    equal(await screenNow(older), 'screen-cards');
    equal(await streetsSaved(newer), 3);
  },
  'end 33: two windows that end together both show the report': async () => {
    const visitor = await newVisitor();
    const one = await begin(await open(visitor));
    const two = await open(visitor);
    await goOn(two);
    const end = () => {
      const result = { months: 9, coins: 1000, people: 154, food: 4 };
      Object.assign(game.town.state.story!, { ended: true, result });
      step();
    };
    for (const page of [one, two]) await page.evaluate(end);
    for (const page of [one, two]) {
      await page.evaluate(() => step(3800));
      equal(await screenNow(page), 'screen-end');
      await press(page, 'stay');
      equal(await page.evaluate(() => document.body.className), '');
    }
  },
  'end 34: an end that cannot be saved is said before episode 2 begins': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      breakSaves('senate-save-end-1');
      endEpisode();
      act('next-episode');
    });
    equal(await screenNow(page), 'screen-fresh');
    ok((await words(page, '#screen-fresh')).includes('cannot save'));
    await press(page, 'keep-town');
    await page.evaluate(() => {
      act('stay');
      step();
    });
    ok((await words(page, '#notice')).includes('cannot save'));
    equal(await page.evaluate(() => game.town.state.story!.episode), 1);
    await press(page, 'next-episode');
    await press(page, 'lose-town');
    equal(await page.evaluate(() => game.town.state.story!.episode), 2);
  },
  'end 34: a lamp burns also when the player leaves at once': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      endEpisode();
      act('stay');
      turnPage('money');
      act('pay');
      act('close-ledger');
      act('settings');
      act('to-title');
    });
    equal(await page.evaluate(() => localStorage.getItem('senate-plate-1')), '[true,true,false]');
  },
  'words 35: a goal in an unknown state does not open': async () => {
    const page = await newTown();
    await toTitle(page);
    await spoilSave(page, `state.story.goals.debt = 'open"><em class="evil">'`);
    await reload(page);
    ok(await page.locator('[data-do=continue]').isDisabled());
    equal(await page.locator('.evil').count(), 0);
  },
  'mouse 36: Escape forgets the question before a store goes': async () => {
    const page = await newTown();
    const store = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 12));
      const b = town.place('store', 9, 21)!;
      b.site = 0;
      b.stock.wood = 80;
      view.centre(town, 10, 24);
      step();
      game.setTool('remove');
      return at(b.x + 1, b.y + 2);
    });
    await page.mouse.click(...store);
    await page.keyboard.press('Escape');
    await page.keyboard.press('x');
    await page.mouse.click(...store);
    ok(await page.evaluate(() => game.town.state.blds.some((b) => b.kind === 'store')));
    await page.mouse.click(...store);
    equal(await page.evaluate(() => game.town.state.blds.some((b) => b.kind === 'store')), false);
  },
  'speed 37: no picture waits for the forecast': async () => {
    const page = await newTown();
    const drawn = await page.evaluate(() => {
      const { town } = game;
      town.startEpisode(2);
      town.state.story!.card = -1;
      town.state.tick += 5 * 840;
      let ticks = 0;
      const Town = Object.getPrototypeOf(town);
      const real = Town.step;
      Town.step = function () {
        ticks++;
        real.call(this);
      };
      game.refresh();
      const now = ticks;
      Object.assign(window, { ticksOf: () => ticks });
      return [now, document.querySelector('[data-key=food] span small')?.textContent ?? ''];
    });
    deepEqual(drawn, [0, '']);
    await page.waitForSelector('[data-key=food] span small');
    ok((await page.evaluate(() => (window as unknown as { ticksOf(): number }).ticksOf())) > 3000);
  },
  'mouse 7: a cancelled drag removes nothing more': async () => {
    const page = await newTown();
    const [first, second, third] = await page.evaluate(() => {
      game.town.pave(row(3, 24, 8));
      step();
      game.setTool('remove');
      return [at(5, 24), at(7, 24), at(8, 24)];
    });
    const left = () =>
      page.evaluate(() => row(3, 24, 8).filter((tile) => game.town.state.roads[tile]).length);
    await page.mouse.move(...first);
    await page.mouse.down();
    equal(await left(), 7);
    await page.evaluate(() =>
      game.view.app.canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })),
    );
    await page.mouse.move(...second);
    equal(await left(), 7);
    await page.mouse.up();
    // A screen that opens also ends the drag.
    await page.mouse.move(...second);
    await page.mouse.down();
    equal(await left(), 6);
    await page.keyboard.press('l');
    await page.mouse.move(...third);
    await page.mouse.up();
    equal(await left(), 6);
    // And so does a window that loses the keyboard.
    await page.keyboard.press('Escape');
    await page.mouse.move(...first);
    await page.mouse.down();
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.move(...third);
    await page.mouse.up();
    equal(await left(), 6);
  },
  'mouse 8: one click is one plot': async () => {
    const page = await newTown();
    const [first, second] = await page.evaluate(() => {
      game.town.pave(row(3, 24, 12));
      step();
      game.setTool('plot');
      return [at(8, 24), at(12, 24)];
    });
    const plots = () => page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'plot').length);
    await page.mouse.move(...first);
    await page.mouse.down();
    await page.mouse.move(first[0] + 2, first[1] + 1);
    await page.mouse.up();
    equal(await plots(), 1);
    // A drag along the street still places more.
    await page.mouse.down();
    await page.mouse.move(...second, { steps: 12 });
    await page.mouse.up();
    ok((await plots()) > 2);
  },
  'clock 9: a closed kiln stops the clock, also under the ledger': async () => {
    const page = await newTown();
    const [atRuin, later] = await page.evaluate(() => {
      act('ledger');
      game.setSpeed(4);
      game.town.state.money = -1100;
      while (!game.town.state.story!.ruined) step(100);
      const { tick } = game.town.state;
      for (let i = 0; i < 20; i++) step();
      return [tick, game.town.state.tick];
    });
    equal(later, atRuin);
    equal(await screenNow(page), 'screen-ruin');
  },
  'words 10: saved words stay words': async () => {
    const page = await newTown();
    await toTitle(page);
    await spoilSave(
      page,
      `const text = '<em class="evil">evil</em>';
      state.story.wall.push({ key: '"><em class="evil">', kind: 'important', tick: 1, text });
      state.story.deeds.push(text);
      save.waiting = ['"><em class="evil">-1'];
      state.story.episode = 2;
      const work = { done: 5, running: false, ticksLeft: 0, got: {}, name: text };
      state.blds.push({ ...state.blds[0], id: 900, kind: 'temple', x: 20, y: 20, stock: {}, work });
      state.next = 901;`,
    );
    await reload(page);
    await goOn(page);
    await page.evaluate(() => {
      // The list of the goals is folded where it would hide what he says.
      act('goals');
      act('wall');
      game.view.chosen = { bld: 900 };
      step(1000);
      step(1000);
    });
    ok((await words(page, '#screen-wall')).includes('<em'));
    ok((await page.locator('#info').innerHTML()).includes('&lt;em'));
    equal(await page.locator('.evil').count(), 0);
    await page.evaluate(() => {
      act('close-screen');
      step(1000);
    });
    ok((await words(page, '#notice')).includes('<em'));
    await page.evaluate(() => endEpisode());
    equal(await screenNow(page), 'screen-end');
    equal(await page.locator('.evil').count(), 0);
  },
  'mouse 11: "Redraw" belongs to the round on the panel': async () => {
    const page = await newTown();
    const [one, two, from, to] = await page.evaluate(() => {
      const { town, view } = game;
      town.state.story!.allTools = true;
      town.pave(row(3, 24, 14));
      town.addBeat(row(3, 24, 2));
      town.addBeat(row(7, 24, 2));
      view.centre(town, 7, 24);
      step();
      return [at(3, 24), at(7, 24), at(8, 24), at(10, 24)];
    });
    const first = await page.evaluate(() => game.town.state.beats[0].tiles.join());
    await page.mouse.click(...one);
    await press(page, 'redraw-round');
    await page.mouse.click(...two);
    ok((await words(page, '#info')).includes('Round 2'));
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 4 });
    await page.mouse.up();
    equal(await page.evaluate(() => game.town.state.beats[0].tiles.join()), first);
    // The usual way still replaces the round.
    await page.evaluate(() => {
      game.view.chosen = { beat: game.town.state.beats[0].id };
      game.refresh();
      act('redraw-round');
    });
    const count = await page.evaluate(() => game.town.state.beats.length);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 4 });
    await page.mouse.up();
    ok((await page.evaluate(() => game.town.state.beats[0].tiles.join())) !== first);
    equal(await page.evaluate(() => game.town.state.beats.length), count);
  },
  'mouse 12: a store with goods goes only after a second click': async () => {
    const page = await newTown();
    const [store, aside] = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 12));
      const b = town.place('store', 9, 21)!;
      b.site = 0;
      b.stock.wood = 80;
      view.centre(town, 10, 24);
      step();
      game.setTool('remove');
      return [at(b.x + 1, b.y + 2), at(8, 24)];
    });
    const stands = () => page.evaluate(() => game.town.state.blds.some((b) => b.kind === 'store'));
    await page.mouse.move(...store);
    ok((await words(page, '#tip')).includes('4 loads of wood'));
    await page.mouse.down();
    await page.mouse.move(store[0] + 30, store[1] - 15, { steps: 3 });
    await page.mouse.up();
    ok(await stands(), 'one click');
    // Another place in between: the question begins again.
    await page.mouse.move(...aside);
    await page.mouse.move(...store);
    await page.mouse.click(...store);
    ok(await stands(), 'one click after another place');
    await page.mouse.click(...store);
    equal(await stands(), false);
    ok((await words(page, '#tip')).includes('4 loads of wood'));
  },
  'mouse 13: a street ends at the edge of the window': async () => {
    const page = await newTown();
    const from = await page.evaluate(() => {
      game.setTool('street');
      game.view.centre(game.town, 22, 25);
      step();
      return at(22, 25);
    });
    const before = await streets(page);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(1090, from[1] + 200, { steps: 8 });
    const promised = Number.parseInt(await words(page, '#tip'), 10);
    await page.mouse.move(1180, from[1] + 245, { steps: 4 });
    await page.mouse.up();
    ok(promised > 0);
    equal((await streets(page)) - before, promised);
  },
  'end 14: a small goal after "Keep building" lights its lamp': async () => {
    const page = await newTown();
    const plate = () => page.evaluate(() => localStorage.getItem('senate-plate-1'));
    await page.evaluate(() => endEpisode());
    equal(await plate(), '[true,false,false]');
    ok((await words(page, '#screen-end')).includes('still owe the old master 500 coins'));
    await press(page, 'stay');
    await page.click('#guide [data-page=money]');
    await page.evaluate(() => {
      act('pay');
      step();
    });
    equal(await plate(), '[true,true,false]');
    equal(await page.locator('#guide [data-page=money]').count(), 0);
  },
  'notice 15: a warning that nobody saw comes back': async () => {
    const page = await newTown();
    const text = await page.evaluate(() => {
      game.town.pave(row(3, 24, 3));
      game.town.place('plot', 4, 25);
      act('ledger');
      game.town.state.money = -805;
      for (let i = 0; i < 20; i++) game.town.step();
      step();
      act('close-ledger');
      return game.town.state.story!.wall.at(-1)!.text;
    });
    await toTitle(page);
    await goOn(page);
    await page.evaluate(() => {
      step(1000);
      step(1000);
    });
    equal(await words(page, '#notice p'), text);
    // Once it was on the screen it does not come again.
    await toTitle(page);
    await goOn(page);
    await page.evaluate(() => {
      step(1000);
      step(1000);
    });
    equal(await page.locator('#notice p').count(), 0);
  },
  'works 16: the old conduit waits for episode 2': async () => {
    const page = await newTown();
    const show = () =>
      page.evaluate(() => {
        game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === 'conduit')!.id };
        step();
      });
    await show();
    equal(await page.locator('#info [data-do=start-stage]').count(), 0);
    ok((await words(page, '#info')).includes('conduit'));
    await page.evaluate(() => {
      game.town.startEpisode(2);
      while (game.town.state.story!.card >= 0) game.town.nextCard();
    });
    await show();
    equal(await page.locator('#info [data-do=start-stage]').count(), 1);
  },
  'layout 18: every button is free, from 900 x 640 up': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 6));
      town.state.story!.allTools = true;
      town.state.money = -950;
      town.place('store', 5, 21);
      game.view.chosen = { bld: 1 };
      game.setLens('missing');
      step();
    });
    for (const [width, height] of [
      [1440, 900],
      [1240, 720],
      [1100, 720],
      [1024, 640],
      [980, 640],
      [900, 640],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(50);
      const covered = await page.evaluate(() => {
        game.refresh();
        // Open the compact guide to check its controls too. The full guide has no fold button.
        const fold = document.querySelector<HTMLButtonElement>('.guide-fold');
        if (fold?.offsetWidth && fold.ariaExpanded === 'false') fold.click();
        return [...document.querySelectorAll<HTMLElement>('#hud button')]
          .filter((button) => {
            if (!button.offsetWidth || getComputedStyle(button).visibility === 'hidden') return false;
            // The list of tools and the panel may scroll.
            button.scrollIntoView({ block: 'nearest' });
            const { left, right, top, bottom } = button.getBoundingClientRect();
            const isFree = (x: number, y: number) => button.contains(document.elementFromPoint(x, y));
            return !isFree(left + 4, (top + bottom) / 2) || !isFree(right - 4, (top + bottom) / 2);
          })
          .map((button) => button.dataset.tool ?? button.dataset.do);
      });
      deepEqual(covered, [], `${width} x ${height}`);
      const boxes = await page.evaluate(() =>
        ['bar', 'guide', 'info', 'rail', 'plans', ...(innerWidth > 1000 ? ['panel'] : [])]
          .map((id) => ({
            id,
            box: document.getElementById(id)!.getBoundingClientRect(),
          }))
          .flatMap(({ id, box }, i, all) =>
            all
              .slice(i + 1)
              .filter(
                (o) =>
                  o.box.left < box.right &&
                  o.box.right > box.left &&
                  o.box.top < box.bottom &&
                  o.box.bottom > box.top,
              )
              .map((o) => `${id} on ${o.id}`),
          ),
      );
      deepEqual(boxes, [], `${width} x ${height}`);
    }
  },
  'layout 38: the button for the next stage stays free above the legend': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town, view } = game;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.pave(row(3, 24, 30));
      const temple = town.place('temple', 17, 20)!;
      Object.assign(temple, { site: 0 });
      temple.work!.done = 4;
      // Homes that miss something else each, so that the legend has several rows.
      const homes = [5, 8, 11, 14, 22, 25].map((x) => town.place('plot', x, 25)!);
      const all = { food: 9, bread: 9, goods: 9, yard: 9, watch: 9 };
      homes.forEach((b, i) => {
        Object.assign(b, { live: true, q: i % 3, floors: 1, got: { ...all } });
        if (i % 2) b.got.food = 0;
        if (i === 4) b.at = { water: 1 };
      });
      view.chosen = { bld: temple.id };
      game.setLens('missing');
    });
    for (const [width, height] of [
      [900, 640],
      [1100, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(50);
      const isFree = await page.evaluate(() => {
        game.refresh();
        const info = document.getElementById('info')!;
        info.scrollTop = info.scrollHeight;
        const button = info.querySelector('[data-do=start-stage]')!;
        const { left, right, top, bottom } = button.getBoundingClientRect();
        return [left + 4, (left + right) / 2, right - 4].every((x) =>
          [top + 2, (top + bottom) / 2, bottom - 2].every((y) =>
            button.contains(document.elementFromPoint(x, y)),
          ),
        );
      });
      ok(isFree, `${width} x ${height}`);
    }
  },
  'goals 39: the player may ask for the count before December': async () => {
    const page = await newTown();
    const has = () => page.locator('#guide [data-do=count-now]').count();
    await page.evaluate(() => {
      const { town } = game;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.pave(row(3, 24, 34));
      const temple = town.place('temple', 17, 20)!;
      Object.assign(temple, { site: 0 });
      temple.work!.done = 4;
      for (const x of [5, 7, 9, 11, 13, 15, 23, 25]) {
        const home = town.place('plot', x, 25)!;
        Object.assign(home, { live: true, floors: 4, q: 1 });
      }
      for (const b of town.state.blds) if (b.kind === 'family') b.stock.grain = 200;
      game.refresh();
    });
    equal(await has(), 0);
    await page.evaluate(() => {
      for (const b of game.town.state.blds) if (b.kind === 'family') b.stock.grain = 300;
      game.refresh();
    });
    equal(await has(), 1);
    await page.click('[data-do=count-now]');
    await page.evaluate(() => {
      step();
      step(3800);
    });
    equal(await screenNow(page), 'screen-end');
  },
  'notice 40: the months of food are those of the top bar': async () => {
    const page = await newTown();
    const both = () =>
      page.evaluate(() => {
        step(300);
        step(300);
        const bar = document.querySelector('#bar')!.textContent!.match(/(\d+) months?/)![1];
        return [document.querySelector('#notice p')?.textContent?.match(/Food for (\d+)/)?.[1], bar];
      });
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 6));
      const home = town.place('plot', 4, 25)!;
      Object.assign(home, { live: true, floors: 4 });
      town.state.blds[0].stock.grain = 15;
      for (let i = 0; i < 20; i++) town.step();
      step();
    });
    deepEqual(await both(), ['3', '3']);
    await page.evaluate(() => {
      game.town.state.blds[0].stock.grain = 11;
    });
    deepEqual(await both(), ['2', '2']);
  },
  'speed 19: an open round is not worked out again and again': async () => {
    const page = await newTown();
    const looks = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 12));
      for (const x of [5, 8, 11]) town.place('plot', x, 25);
      const beat = town.addBeat(row(3, 24, 3))!;
      view.chosen = { beat: beat.id };
      let count = 0;
      const real = town.distances.get.bind(town.distances);
      town.distances.get = (tile: number) => {
        count++;
        return real(tile);
      };
      const list: number[] = [];
      const look = () => {
        count = 0;
        game.refresh();
        list.push(count);
      };
      look();
      look();
      town.place('plot', 13, 25);
      look();
      return list;
    });
    // The other panels look at the streets too, but each time equally often.
    const [first, again, changed] = looks;
    ok(first > again);
    ok(changed > again, 'after a change');
  },
  'keys: the plans open on a Belgian keyboard': async () => {
    const page = await newTown();
    const lens = await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '&', code: 'Digit1' }));
      return game.view.lens;
    });
    equal(lens, 'rounds');
  },
  'picture 20: a farm hand goes home without a sack': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      const { story } = town.state;
      story!.allTools = true;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.state.tick = 3 * 840 + 3;
      town.pave(row(13, 47, 13));
      const farm = town.place('farm', 16, 48)!;
      const granary = town.place('granary', 20, 44)!;
      for (const b of [farm, granary]) Object.assign(b, { site: 0, staffed: true });
      farm.crop!.grown = 1;
      farm.stock.grain = 20;
      view.centre(town, 19, 48);
      const looks: Record<string, string> = {};
      for (let i = 0; i < 80; i++) {
        town.step();
        step(16);
        for (const w of town.state.walkers)
          if (w.job === 'hand') looks[w.units ? 'full' : 'empty'] = view.figures.get(w.id)!.role;
      }
      return looks;
    });
    deepEqual(seen, { full: 'sack', empty: 'farmer' });
  },
  'escape 21: the key works after the pressed button is gone': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.state.money = 700;
      turnPage('money');
    });
    await page.click('[data-do=pay]');
    await page.keyboard.press('Escape');
    ok(await page.locator('#ledger').isHidden());
    // Also when nothing at all has the keyboard, for each screen that Escape closes.
    for (const name of ['wall', 'settings']) {
      await press(page, name);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await page.keyboard.press('Escape');
      equal(await screenNow(page), '', name);
    }
    // A screen with a question stays, however often you press.
    await page.evaluate(() => {
      game.town.state.money = -1100;
      game.setSpeed(4);
      while (topScreen() !== 'screen-ruin') step(300);
    });
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await page.keyboard.press('Escape');
    }
    ok(await page.evaluate(() => (document.querySelector('#screen-ruin') as HTMLDialogElement).open));
  },
  'debt 22: the panel answers at once, and nobody says it twice': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.state.money = 700;
      turnPage('money');
    });
    await page.click('[data-do=pay]');
    const line = await words(page, '#ledger .paid p');
    ok(line.includes('500 coins'));
    await page.evaluate(() => {
      act('close-ledger');
      for (let i = 0; i < 60; i++) game.town.step();
      for (let i = 0; i < 4; i++) step(1000);
    });
    ok(await page.evaluate(() => game.town.state.story!.wall.some((n) => n.key === 'deed-debt')));
    equal((await words(page, '#notice')).includes(line), false);
    await page.evaluate(() => turnPage('money'));
    equal(await page.locator('#ledger .paid').count(), 0);
  },
  'notice 23: the next one comes at once, and the queue keeps up at speed 4': async () => {
    const page = await newTown();
    const paint = (...names: string[]) =>
      page.evaluate((keys) => {
        const { town } = game;
        for (const key of keys) {
          town.state.story!.wall.push({ key, kind: 'deed', text: key, tick: town.state.tick });
          town.news.push({ what: 'notice', id: 0, key });
        }
        step();
        step();
      }, names);
    const now = () => page.locator('#notice p').innerText();
    // Two in one moment: both are heard.
    await paint('one', 'two');
    equal(await now(), 'one');
    // The pointer stays where the cross was, and that does not hold the next one.
    await page.click('[data-do=close-notice]');
    await page.evaluate(() => step());
    equal(await now(), 'two');
    await paint('three', 'four', 'five');
    const seconds = await page.evaluate(() => {
      let count = 0;
      while (document.querySelector('#notice p')?.textContent !== 'five' && count < 100) {
        step(1000);
        count++;
      }
      return count;
    });
    // A month at speed 4 is ten seconds, and here four notices came in one moment.
    ok(seconds <= 20, `${seconds} seconds`);
  },
  'works 24: a stage ticks only what its carts can get': async () => {
    const page = await newTown();
    const { coins, goods } = WORKS.temple[1];
    const clay = goods.clay!;
    const loads = clay / LOAD;
    const rows = () =>
      page.evaluate(() => {
        game.refresh();
        return [...document.querySelectorAll('#info dl > div')].map((row) => {
          const cells = [...row.querySelectorAll('dt, dd')].map((cell) => cell.textContent);
          return cells.join(' ') + (row.querySelector('.done') ? ' yes' : '');
        });
      });
    await page.evaluate(
      ([units, money]) => {
        const { town, view } = game;
        town.startEpisode(2);
        Object.assign(town.state.story!, { card: -1, allTools: true });
        town.pave(row(3, 24, 30));
        const temple = town.place('temple', 17, 20)!;
        const store = town.place('store', 9, 21)!;
        const kiln = town.place('kiln', 9, 25)!;
        for (const b of [temple, store, kiln]) Object.assign(b, { site: 0, staffed: true });
        temple.work!.done = 1;
        store.stock.clay = units - 1;
        kiln.stock.clay = 40;
        town.state.money = money - 1;
        view.chosen = { bld: temple.id };
      },
      [clay, coins],
    );
    deepEqual((await rows()).slice(0, 2), [
      `Coins on credit ${coins}`,
      `Clay ${loads - 0.1} of ${loads} loads`,
    ]);
    await page.evaluate(
      ([units, money]) => {
        const store = game.town.state.blds.find((b) => b.kind === 'store')!;
        store.stock.clay = units;
        game.town.state.money = money;
      },
      [clay, coins],
    );
    deepEqual((await rows()).slice(0, 2), [`Coins ${coins} yes`, `Clay ${loads} of ${loads} loads yes`]);
    await page.evaluate(() => {
      game.town.state.blds.find((b) => b.kind === 'store')!.paused = true;
    });
    equal((await rows())[1], `Clay 0 of ${loads} loads`);
    await page.evaluate(() => {
      act('start-stage');
      game.town.state.blds.find((b) => b.kind === 'temple')!.work!.got.clay = 10;
    });
    equal((await rows())[1], `Clay 0.5 of ${loads} loads`);
  },
  'works 25: each stage opens with its name, its picture and what it gives': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town, view } = game;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.pave(row(3, 24, 30));
      const temple = town.place('temple', 17, 20)!;
      view.chosen = { bld: temple.id };
      step();
      // While the ground gets ready nothing can begin.
      if (document.querySelector('[data-do=start-stage]')) throw new Error('Start before the place is ready');
      temple.site = 0;
      step();
    });
    for (const kind of ['temple', 'conduit']) {
      await page.evaluate((name) => {
        game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === name)!.id };
        game.refresh();
      }, kind);
      const count = await page.locator('.stages button').count();
      equal(count, kind === 'temple' ? 5 : 2);
      const seen = new Set<string>();
      for (let i = 0; i < count; i++) {
        await page.click(`[data-stage="${i}"]`);
        const picture = page.locator('#info img');
        const isInColour = await picture.evaluate(async (img) => {
          const image = img as HTMLImageElement;
          await image.decode();
          const { naturalWidth: width, naturalHeight: height } = image;
          const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
          pen.drawImage(image, 0, 0);
          const { data } = pen.getImageData(0, 0, width, height);
          return data.some((red, at) => at % 4 === 0 && red > data[at + 2]! + 20);
        });
        ok(isInColour);
        ok((await words(page, '.stage h2')) && (await words(page, '.stage p')));
        seen.add((await picture.getAttribute('src'))!);
        // Only the next stage can begin.
        equal(await page.locator('[data-do=start-stage]').count(), i ? 0 : 1);
      }
      equal(seen.size, count, 'another picture for each stage');
      await page.click('[data-stage="0"]');
    }
  },
  'goals 26: the food of December stands beside the food of now': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { ask } = game as unknown as { ask: { goals: unknown; foodMonths: unknown } };
      const goal = { of: 8, now: 8, state: 'open' };
      ask.foodMonths = () => 10;
      ask.goals = () => [
        { ...goal, id: 'food', main: true, text: 'Months of food', expected: 5.9 },
        { ...goal, id: 'opening', main: false, text: 'The temple' },
      ];
      game.refresh();
    });
    const food = await words(page, '[data-key=food]');
    ok(food.includes('10 of 8') && food.includes('5 expected in December'), food);
    // Not bold: it is not enough.
    equal(await page.locator('[data-key=food] b').count(), 0);
    ok((await words(page, '.goals')).includes('Also'));
  },
  'ledger 27: the harvest question comes only with an answer, and not when the wheat is cut': async () => {
    const page = await newTown();
    const asks = (months: number, help = 24, work = 12) =>
      page.evaluate(
        ([n, one, two]) => {
          const { ask } = game as unknown as { ask: { forecast: unknown } };
          game.town.state.tick = n * 840 + 5;
          const cast = (grain: number) => ({ grain, months: grain / 2, pisae: 6 });
          ask.forecast = () => (one ? { help: cast(one), work: cast(two) } : undefined);
          turnPage('food');
          game.refresh();
          const isThere = !!document.querySelector('#ledger .harvest');
          act('close-ledger');
          return isThere;
        },
        [months, help, work],
      );
    await page.evaluate(() => {
      const { town } = game;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.pave(row(13, 47, 13));
      town.place('farm', 16, 48)!.site = 0;
    });
    // Months since the first of March.
    const answers: boolean[] = [];
    for (const months of [3, 4, 5, 9, 10]) answers.push(await asks(months));
    deepEqual(answers, [true, true, false, false, true]);
    equal(await asks(3, 0), false, 'before the first answer');
    equal(await asks(3, 12, 12), false, 'twice the same answer');
  },
  'mouse 28: a street goes first where the hand goes first': async () => {
    const page = await newTown();
    const [from, right, down, end] = await page.evaluate(() => {
      game.setTool('street');
      game.view.centre(game.town, 22, 29);
      step();
      return [at(20, 27), at(23, 27), at(20, 30), at(25, 31)];
    });
    const corners = async (...way: [number, number][]) => {
      await page.mouse.move(...from);
      await page.mouse.down();
      for (const place of way) await page.mouse.move(...place, { steps: 6 });
      const tiles = await page.evaluate(() => game.view.hints.streets!);
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.mouse.up();
      const size = await page.evaluate(() => game.town.map.size);
      const has = (x: number, y: number) => tiles.includes(y * size + x);
      await page.evaluate(() => game.setTool('street'));
      return [has(25, 27), has(20, 31)];
    };
    // The end is the same, and along x it is farther.
    deepEqual(await corners(right, end), [true, false]);
    deepEqual(await corners(down, end), [false, true]);
    // Back at the beginning the hand may choose again.
    deepEqual(await corners(down, from, right, end), [true, false]);
  },
  'mouse 29: the steep side of a bank belongs to the tile above it': async () => {
    const page = await newTown();
    const wrong = await page.evaluate(() => {
      const { town, view } = game;
      const { size, height } = town.map;
      let count = 0;
      const bad: number[] = [];
      for (let y = 2; y < size - 2; y++)
        for (let x = 2; x < size - 2; x++) {
          const tile = y * size + x;
          if (height[tile] - height[tile + 1] !== 1) continue;
          // In an inner corner the high ground of the next tile in front lies over the wall.
          if (height[tile + size + 1] >= height[tile]) continue;
          count++;
          const [sx, sy] = at(x, y);
          // The middle of the wall on the right side, half a level down.
          if (view.tileUnder(town, sx + 20, sy + 10 + 18) !== tile) bad.push(tile);
        }
      return { count, bad };
    });
    ok(wrong.count > 5);
    deepEqual(wrong.bad, []);
  },
  'zoom 30: a screen without fine pixels shows the whole town too': async () => {
    const page = await newTown();
    const look = () =>
      page.evaluate(() => {
        step();
        const { canvas } = game.view.app;
        return [game.view.world.scale.x, canvas.width / canvas.clientWidth];
      });
    deepEqual(await look(), [1, 1]);
    for (let i = 0; i < 3; i++) await page.keyboard.press('-');
    deepEqual(await look(), [0.5, 2]);
    // The mouse still finds its tile.
    const isRight = await page.evaluate(() => {
      const { town, view } = game;
      return view.tileUnder(town, ...at(8, 24)) === 24 * town.map.size + 8;
    });
    ok(isRight);
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.waitForTimeout(100);
    deepEqual(await look(), [0.5, 2]);
    await page.keyboard.press('+');
    deepEqual(await look(), [1, 1]);
    await page.keyboard.press('-');
    await toTitle(page);
    deepEqual(await look(), [1, 1]);
  },
  'picture 31: "Show me" marks the whole temple, and the feast has its garlands': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      town.startEpisode(2);
      Object.assign(town.state.story!, { card: -1, allTools: true });
      town.pave(row(3, 24, 30));
      const temple = town.place('temple', 17, 20)!;
      const home = town.place('plot', 12, 25)!;
      Object.assign(temple, { site: 0 });
      temple.work!.done = 5;
      const tile = temple.y * town.map.size + temple.x;
      view.centre(town, 19, 22);
      const { wall } = town.state.story!;
      wall.push({ key: 'deed-temple', kind: 'deed', text: 'Open', tick: town.state.tick });
      town.news.push({ what: 'notice', id: 0, key: 'deed-temple' });
      step();
      step();
      document.querySelector<HTMLButtonElement>('#notice [data-do=show-place]')!.click();
      step();
      const size = view.markedTile === tile ? view.marker.size : 0;
      const before = view.feast.sprites.length;
      const path = row(12, 24, 6);
      const guest = {
        id: 9000,
        job: 'resident',
        path,
        i: 0,
        t: 0,
        wait: 200,
        left: 1,
        stays: 400,
        bld: home.id,
      };
      town.state.walkers.push(guest as never);
      for (let i = 0; i < 20; i++) step(100);
      const { sprites, crowd, crowdAlpha } = view.feast;
      const during = [sprites.length > 0, crowd.length > 0, crowdAlpha];
      town.state.walkers = [];
      for (let i = 0; i < 20; i++) step(100);
      return { size, before, during, after: view.feast.sprites.length + view.feast.crowd.length };
    });
    deepEqual(seen, { size: '4', before: 0, during: [true, true, 1], after: 0 });
  },
  'tools 41: the list keeps its form for a whole episode, and its order for ever': async () => {
    const page = await newTown();
    const look = (tools?: string) =>
      page.evaluate((list) => {
        const { ask } = game as unknown as { ask: { tools: unknown } };
        if (list) ask.tools = () => list.split(' ');
        game.refresh();
        const names = (rows: string) =>
          [...document.querySelectorAll<HTMLElement>(rows)].map((b) => b.dataset.group ?? b.dataset.tool);
        return { groups: names('#tools [data-group]'), tools: names('#tools [data-tool]') };
      }, tools);
    // Episode 1 has few tools: all lie open, below the quiet names of their groups.
    const few = await look();
    deepEqual(few, { groups: ['today', 'story'], tools: ['plot', 'well'] });
    deepEqual(await page.locator('#tools h3').allInnerTexts(), ['Homes', 'Water']);
    // As the story opens them, and not as they stand on the screen.
    const all = await look('street plot well remove food round claypit forester store kiln');
    deepEqual(all.groups, ['today', 'story']);
    deepEqual(all.tools, 'plot well claypit forester kiln food store'.split(' '));
    // Episode 2 has many, so it begins with groups, also when most of its tools are not there yet.
    await page.evaluate(() => {
      game.town.startEpisode(2);
      game.town.state.story!.card = -1;
    });
    const early = await look('street plot well remove');
    deepEqual(early, { groups: ['today', 'homes', 'water'], tools: [] });
    const late = await look('street plot well remove farm fountain kiln granary');
    deepEqual(late.groups, ['today', 'homes', 'water', 'food', 'work', 'trade']);
    // The group says in a word that something is new, until the player has looked.
    const water = page.locator('[data-group=water]');
    ok((await water.innerText()).includes('New'));
    await water.click();
    const names = await page.locator('#subject-list [data-tool] span').allInnerTexts();
    deepEqual(names, ['Well', 'Fountain']);
    const panelList = (await page.locator('#subject-list').boundingBox())!;
    const list = (await page.locator('#rail').boundingBox())!;
    ok(panelList.x + panelList.width <= list.x, 'it opens to the left');
    // Escape returns to Today.
    await page.click('[data-group=food]');
    equal(await page.locator('#subject-list [data-tool]').first().getAttribute('data-tool'), 'farm');
    await page.keyboard.press('Escape');
    equal(await page.locator('#tab-today').getAttribute('aria-selected'), 'true');
    equal((await water.innerText()).includes('New'), false);
    // The guide can always give a tool, and its group shows it.
    await page.evaluate(() => game.setTool('fountain'));
    equal(await water.getAttribute('aria-selected'), 'true');
    // There is nothing to copy before the first building.
    ok(await page.locator('#plans [data-do=copy]').isDisabled());
  },
  'tools 42: T and a few letters find a tool': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.startEpisode(2);
      Object.assign(game.town.state.story!, { card: -1, allTools: true });
      game.refresh();
    });
    const tool = () => page.evaluate(() => game.tool);
    await page.keyboard.press('t');
    // These letters are also keys for a street, a page and the plans.
    await page.keyboard.type('sg1');
    equal(await page.locator('#subject-list input').inputValue(), 'sg1');
    equal(await page.evaluate(() => game.view.lens), 'none');
    ok(await page.locator('#ledger').isHidden());
    equal(await page.locator('#subject-list [data-tool]').count(), 0);
    await page.locator('#subject-list input').fill('');
    await page.keyboard.type('GRA');
    await page.keyboard.press('Enter');
    equal(await tool(), 'granary');
    ok(await page.locator('#subject-list input').isHidden());
    ok(await page.locator('#subject-list [data-tool=granary][aria-pressed=true]').isVisible());
    // The arrows choose another one, and Escape leaves everything as it was.
    await page.keyboard.press('t');
    await page.keyboard.type('s');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    equal(await tool(), 'store');
    await page.keyboard.press('t');
    await page.keyboard.press('Escape');
    equal(await tool(), 'store');
    // The keyboard belongs to the map again.
    await page.keyboard.press('h');
    equal(await tool(), 'plot');
  },
  'mouse 43: one click is one building, Shift keeps the tool, C takes it again': async () => {
    // This street spans 520 pixels between the open guide and the tools.
    const page = await newTown({ viewport: { width: 1440, height: 900 } });
    const places = await page.evaluate(() => {
      game.town.pave(row(3, 24, 20));
      game.view.centre(game.town, 14, 24);
      step();
      game.setTool('well');
      return [at(14, 25), at(16, 25), at(18, 25), at(17, 22)];
    });
    const tool = () => page.evaluate(() => game.tool);
    const wells = () => page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'well').length);
    await page.mouse.click(...places[0]);
    deepEqual([await wells(), await tool()], [1, 'hand']);
    ok(await page.locator('#tip').isHidden());
    // The second one teaches Shift, once in a life.
    await page.keyboard.press('c');
    await page.mouse.click(...(await page.evaluate(() => at(10, 23))));
    equal(await words(page, '#tip'), 'Hold Shift to place more');
    equal(await page.evaluate(() => localStorage.getItem('senate-knows-shift')), 'yes');
    await page.evaluate(() => game.town.undo());
    await page.mouse.move(...places[0]);
    // Under the pointer.
    await page.keyboard.press('c');
    equal(await tool(), 'well');
    await page.keyboard.down('Shift');
    await page.mouse.click(...places[1]);
    await page.mouse.click(...places[2]);
    await page.keyboard.up('Shift');
    deepEqual([await wells(), await tool()], [3, 'well']);
    await page.mouse.click(...places[3], { button: 'right' });
    deepEqual([await wells(), await tool()], [3, 'hand']);
    // On the grass: what you built last.
    await page.keyboard.press('c');
    equal(await tool(), 'well');
  },
  'mouse 44: a tool that costs too much says how many coins are short': async () => {
    // This street spans 520 pixels between the open guide and the tools.
    const page = await newTown({ viewport: { width: 1440, height: 900 } });
    const [place, street] = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 20));
      // Keep the last tile of the street clear of the panel.
      view.centre(town, 16, 24);
      step();
      town.state.story!.allTools = true;
      // Down to -500 the town can buy on credit.
      town.state.money = -460;
      game.setTool('store');
      return [at(12, 26), at(23, 24)];
    });
    await page.mouse.move(...place);
    equal(await words(page, '#tip'), '80 coins short');
    await page.evaluate(() => {
      game.town.state.money = -499;
      game.setTool('street');
    });
    await page.mouse.move(...street);
    equal(await words(page, '#tip'), '1 coin short');
  },
  'keys 45: G and a letter open a page, and the old letters are quiet': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 9));
      Object.assign(town.place('plot', 4, 25)!, { live: true, floors: 1 });
      town.place('store', 7, 25);
      town.state.story!.allTools = true;
      game.refresh();
    });
    const now = () =>
      page.evaluate(() => {
        const box = document.getElementById('ledger')!;
        return box.hidden ? '' : box.querySelector<HTMLElement>('nav [aria-pressed=true]')!.dataset.page;
      });
    for (const [letter, name] of [
      ['t', 'goals'],
      ['p', 'people'],
      ['g', 'goods'],
      ['m', 'money'],
    ]) {
      await page.keyboard.press('g');
      await page.keyboard.press(letter);
      equal(await now(), name);
    }
    // There are no fields yet, so all about food stands with the goods.
    await page.keyboard.press('g');
    await page.keyboard.press('f');
    equal(await now(), 'goods');
    await page.keyboard.press('l');
    equal(await now(), '');
    await page.keyboard.press('l');
    equal(await now(), 'goods');
    await page.keyboard.press('Escape');
    // These were tools once.
    for (const letter of 'wfyvkoabiu') await page.keyboard.press(letter);
    equal(await page.evaluate(() => game.tool), 'hand');
    const start = await page.evaluate(() => {
      step();
      return [game.view.world.x, game.view.world.y];
    });
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Home');
    const back = await page.evaluate(() => [game.view.world.x, game.view.world.y, game.view.turn]);
    deepEqual(back, [...start, 0]);
    await page.keyboard.press('p');
    ok(await page.locator('#panel').isHidden());
    await page.keyboard.press('p');
    ok(await page.locator('#panel').isVisible());
  },
  'view 51: a new map opens with the house and the gate between the panels': async () => {
    for (const [width, height] of [
      [1440, 900],
      [1100, 720],
      [900, 640],
    ]) {
      const page = await newTown({ viewport: { width, height } });
      // The town of the story is open already.
      for (const map of ['arretium', 'arretium-open', 'river-mouth']) {
        const covered = await page.evaluate((key) => {
          if (key !== 'arretium')
            (game as unknown as { open(map: string, fresh: boolean): void }).open(key, true);
          step(16);
          const { places, size } = game.town.map;
          return (['family', 'gate'] as const).filter((name) => {
            const tile = places[name]!;
            const [x, y] = at(tile % size, Math.floor(tile / size));
            return document.elementFromPoint(x, y) !== game.view.app.canvas;
          });
        }, map);
        deepEqual(covered, [], `${map}, ${width} x ${height}`);
      }
    }
  },
  'ledger 46: a number opens its page, the map stays alive, and a row leads to its place': async () => {
    const page = await newTown();
    // Nobody lives here, so there is no page about people.
    equal(await page.locator('#bar button.stat').count(), 1);
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 9));
      Object.assign(town.place('plot', 4, 25)!, { live: true, floors: 2 });
      Object.assign(town.place('store', 7, 25)!, { site: 0 });
      town.rebuild();
      game.refresh();
    });
    await page.locator('#bar [data-page=people]').first().click();
    ok((await words(page, '#ledger h1')).includes('hands are missing'));
    const [goesOn, x] = await page.evaluate(() => {
      game.setSpeed(1);
      const { tick } = game.town.state;
      step(100);
      step(100);
      return [tick < game.town.state.tick, game.view.world.x];
    });
    equal(goesOn, true);
    // A drag beside it moves the map, and the page stays.
    await page.mouse.move(800, 560);
    await page.mouse.down();
    await page.mouse.move(700, 560, { steps: 3 });
    await page.mouse.up();
    equal(await page.evaluate(() => game.view.world.x), Number(x) - 100);
    ok(await page.locator('#ledger').isVisible());
    await page.locator('#ledger .leads', { hasText: 'Workshops' }).click();
    ok(await page.locator('#ledger').isHidden());
    ok((await words(page, '#info h1')).length > 0);
    // The test map has its own water page with the well.
    const pages = await page.evaluate(() => {
      (game as unknown as { open(map: string): void }).open('terrace');
      act('ledger');
      return [...document.querySelectorAll<HTMLElement>('#ledger nav [data-page]')].map(
        (b) => b.dataset.page,
      );
    });
    ok(pages.includes('goals') && pages.includes('water'), String(pages));
  },
  'first hour: an empty plot can still need a street to the gate': async () => {
    const page = await newTown();
    const placed = await page.evaluate(() => {
      const { town } = game;
      town.pave(row(11, 24, 4));
      const plot = town.place('plot', 12, 25);
      game.refresh();
      document.getElementById('tab-today')!.click();
      return !!plot;
    });
    ok(placed);
    ok((await words(page, '#subject-list')).includes('no street leads to the gate'));
  },
  'troubles 47: equal troubles are one line, and N goes past them': async () => {
    const page = await newTown();
    const ids = await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 20));
      const shops = [8, 10, 12, 14].map((x) => town.place('goods', x, 25)!);
      for (const b of shops) b.site = 0;
      // Hands for one of them.
      Object.assign(town.place('plot', 4, 25)!, { live: true, floors: 1 });
      town.rebuild();
      game.refresh();
      document.getElementById('tab-today')!.click();
      return shops.filter((b) => !b.staffed).map((b) => b.id);
    });
    if (await page.isVisible('[data-do=more-trouble]')) await page.click('[data-do=more-trouble]');
    const line = page.locator('#subject-list [data-do=trouble]', { hasText: 'pottery shops' });
    equal(await line.count(), 1);
    ok((await line.innerText()).startsWith('3 pottery shops need 3 workers each'));
    const chosen = () => page.evaluate(() => game.view.chosen.bld);
    await line.click();
    equal(await chosen(), ids[0]);
    ok((await words(page, '.tour')).includes('1 of 3'));
    await page.keyboard.press('n');
    equal(await chosen(), ids[1]);
    await page.click('.tour [data-by="1"]');
    equal(await chosen(), ids[2]);
    await page.click('.tour [data-by="1"]');
    equal(await chosen(), ids[0]);
    // Another choice ends the way.
    await page.evaluate(() => {
      game.view.chosen = { bld: 1 };
      game.refresh();
    });
    equal(await page.locator('.tour').count(), 0);
  },
  'goals 48: the goals fold to one line, and open when one changes': async () => {
    const page = await newTown();
    const rows = () => page.locator('#guide .marks li:not(.also)').count();
    const wait = (seconds: number) =>
      page.evaluate((n) => {
        for (let i = 0; i < n; i++) step(1000);
      }, seconds);
    equal(await rows(), 4, 'at the start');
    await wait(30);
    equal(await rows(), 0);
    ok((await words(page, '.fold')).startsWith('People in Plain homes'));
    await page.click('.fold');
    await page.mouse.move(600, 400);
    await wait(30);
    equal(await rows(), 4, 'the player opened it');
    await page.click('.fold');
    equal(await rows(), 0);
    await page.mouse.move(600, 400);
    await page.evaluate(() => {
      game.town.state.story!.goals.settled = 'done';
      step();
    });
    equal(await rows(), 4, 'after a change');
    await wait(12);
    equal(await rows(), 0);
  },
  'small map 49: it comes with a large town, leads there, and rests while the map rests': async () => {
    const page = await newTown();
    ok(await page.locator('#small').isHidden());
    await page.setViewportSize({ width: 1180, height: 820 });
    const draws = await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 45));
      for (const x of [5, 25, 40]) town.place('well', x, 23);
      step();
      step();
      let count = 0;
      const real = CanvasRenderingContext2D.prototype.drawImage as (...all: unknown[]) => void;
      CanvasRenderingContext2D.prototype.drawImage = function (...all: unknown[]) {
        count++;
        real.apply(this, all);
      };
      for (let i = 0; i < 10; i++) step(16);
      const still = count;
      game.view.world.x -= 50;
      step(16);
      return [still, count > still];
    });
    deepEqual(draws, [0, true]);
    // The same place in the middle of the land, seen from each side.
    const spots = await page.evaluate(() => {
      const { town, view } = game;
      const { size } = town.map;
      const canvas = document.querySelector<HTMLCanvasElement>('#small canvas')!;
      const [x, y] = [30, 26];
      const seen: number[] = [];
      for (const [a, b] of [
        [x, y],
        [size - y, x],
        [size - x, size - y],
        [y, size - x],
      ]) {
        const box = canvas.getBoundingClientRect();
        const part = 172 / (2 * size);
        const clientX = box.left + (box.width / 180) * (90 + (a - b) * part);
        const clientY = box.top + (box.height / 90) * (2 + ((a + b) * part) / 2);
        for (const kind of ['pointerdown', 'pointerup'])
          canvas.dispatchEvent(new PointerEvent(kind, { clientX, clientY, pointerId: 1 }));
        // It lies in the free middle of the screen now.
        const { world } = view;
        const [px, py] = [world.x + (a - b) * 40, world.y + (a + b) * 20];
        seen.push(Number(document.elementFromPoint(px, py) === view.app.canvas));
        view.rotate(town, 1);
      }
      return seen;
    });
    deepEqual(spots, [1, 1, 1, 1]);
    await page.keyboard.press('m');
    ok(await page.locator('#small').isHidden());
  },
  'layout: the small guide folds to one line and opens from the keyboard': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    const fold = page.locator('#guide .guide-fold');
    const task = page.locator('#guide .task');
    ok(await fold.isVisible());
    ok(await task.isHidden());
    ok((await page.locator('#guide').boundingBox())!.height <= 58);
    ok(await task.isHidden());
    await fold.press('Enter');
    ok(await task.isVisible());
    await fold.click();
    ok(await task.isHidden());
    await fold.click();
    await page.click('#guide [data-do=show-place]');
    await settled(page);
    ok(await task.isVisible());
    ok(await page.evaluate(() => game.view.markedTile !== undefined));
    await page.setViewportSize({ width: 1440, height: 900 });
    ok(await fold.isHidden());
    ok(await task.isVisible());
  },
  'layout 50: 45 tools and 18 goods fit in every panel': async () => {
    const code = await Bun.file(new URL('./many.js', import.meta.url)).text();
    for (const [width, height, isFree] of [
      [1440, 900, false],
      [1100, 720, false],
      [900, 640, false],
      [1100, 720, true],
      [900, 640, true],
    ] as const) {
      const size = `${width} x ${height}${isFree ? ', free play' : ''}`;
      const page = await newTown({ viewport: { width, height } });
      if (isFree) await page.evaluate(() => void freeTown());
      await page.evaluate(`(async () => { ${code} })()`);
      await page.evaluate(() => {
        game.town.pave(row(3, 24, 45));
        game.town.place('well', 42, 23);
        game.refresh();
      });
      /** What is cut off at the side, lies outside the window, or lies on another panel. */
      const holds = async (what: string) => {
        const wrong = await page.evaluate(() => {
          game.refresh();
          const bad: string[] = [];
          const boxes = ['bar', 'rail', 'plans', 'panel', 'ledger', 'info', 'guide']
            .map((id) => document.getElementById(id)!)
            .filter((box) => !box.hidden && getComputedStyle(box).visibility === 'visible')
            .map((box) => ({ id: box.id, box, at: box.getBoundingClientRect() }));
          for (const { id, box, at: place } of boxes) {
            const { left, right, top, bottom } = place;
            if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) bad.push(`${id} outside`);
            for (const part of [box, ...box.querySelectorAll<HTMLElement>('*')])
              if (part.textContent && part.clientWidth && part.scrollWidth > part.clientWidth + 1)
                bad.push(`${id}: "${part.textContent?.slice(0, 30)}" is cut`);
          }
          const flat = boxes;
          flat.forEach((a, i) => {
            for (const b of flat.slice(i + 1))
              if (
                a.at.left < b.at.right &&
                a.at.right > b.at.left &&
                a.at.top < b.at.bottom &&
                a.at.bottom > b.at.top
              )
                bad.push(`${a.id} on ${b.id}`);
          });
          return bad;
        });
        deepEqual(wrong, [], `${size}, ${what}`);
      };
      equal(await page.locator('#small').isVisible(), height >= 740, size);
      if (height < 740) {
        await page.keyboard.press('m');
        ok(await page.locator('#small').isVisible(), size);
        await page.keyboard.press('m');
      }
      await holds('closed');
      const scrolls = await page.evaluate(() => {
        const box = document.getElementById('rail')!;
        return box.scrollHeight > box.clientHeight + 1;
      });
      equal(scrolls, false, `${size}: the closed groups need no scrolling`);
      for (const group of await page.locator('#tools [data-group]').all()) {
        await group.click();
        await holds((await group.getAttribute('data-group'))!);
      }
      await page.keyboard.press('Escape');
      await page.keyboard.press('t');
      await holds('find');
      ok((await page.locator('#subject-list [data-tool]').count()) >= 45);
      await page.keyboard.press('Escape');
      for (const letter of 'tpfgm') {
        await page.keyboard.press('g');
        await page.keyboard.press(letter);
        await holds(`page ${letter}`);
      }
      await page.evaluate(() => turnPage('goods'));
      const goods = page.locator('#ledger :is(.goods, .trade) tbody tr');
      // A free town also has stone, vegetables, barley, bronze and a marble of its own. 24 is the most for a map.
      equal(await goods.count(), isFree ? 23 : 18);
      await goods.last().scrollIntoViewIfNeeded();
      await holds('the last good');
      await page.evaluate(() => {
        act('close-ledger');
        game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === 'store')!.id };
      });
      await holds('store');
      if (isFree) {
        equal(await page.locator('#info .order').count(), 15);
        await page.locator('#info .order').last().click();
        await holds('an open order');
      }
      await page.close();
    }
  },
  'orders 52: an order of a store is a sentence, and a click changes it': async () => {
    const page = await newTown();
    const id = await page.evaluate(() => {
      const { town } = freeTown();
      const store = town.place('store', 9, 21)!;
      Object.assign(store, { site: 0 });
      store.stock.clay = 100;
      game.view.chosen = { bld: store.id };
      game.refresh();
      return store.id;
    });
    const clay = page.locator('#info [data-good=clay]').first();
    ok((await clay.innerText()).includes('Takes up to 5'));
    ok((await clay.innerText()).includes('Full'));
    equal(await page.locator('#info .choices').count(), 0);
    await clay.click();
    await page.click('#info [data-kind=fetches]');
    await page.click('#info .stepper [data-loads="6"]');
    const order = () =>
      page.evaluate((n) => game.town.bld(n)!.orders?.clay, id) as Promise<{ kind: string; loads: number }>;
    deepEqual(await order(), { kind: 'fetches', loads: 6 });
    ok((await clay.innerText()).includes('Fetches up to 6'));
    await page.click('#info [data-kind=refuses]');
    equal((await order()).kind, 'refuses');
    equal(await page.locator('#info .stepper').count(), 0);
  },
  "yard 1: an old builders' yard says that nobody needs it, and the tools have none": async () => {
    const page = await newTown();
    const id = await page.evaluate(() => {
      const { town, view } = freeTown();
      const b = town.place('yard', 9, 22)!;
      b.site = 0;
      town.rebuild();
      view.chosen = { bld: b.id };
      for (let i = 0; i < 3; i++) step();
      return b.id;
    });
    ok(
      (await words(page, '#info')).includes('No home asks for builders now. Remove gives all 80 coins back.'),
    );
    equal(await page.locator('[data-tool=yard]').count(), 0);
    const paid = await page.evaluate((n) => {
      const { town } = game;
      const { x, y } = town.bld(n)!;
      const before = town.state.money;
      town.remove(y * town.map.size + x);
      return town.state.money - before;
    }, id);
    equal(paid, 80);
  },
  'hands 1: a great work gets twice the hands, says which good is late, and Undo sends them home':
    async () => {
      const page = await newTown();
      const id = await page.evaluate(() => {
        const { town, view } = freeTown();
        for (let i = 0; i < 6; i++) {
          const home = town.place('plot', 9 + 2 * i, 22)!;
          Object.assign(home, { live: true, floors: 2, q: 1, hungry: -9 });
        }
        const b = town.place('temple', 24, 20)!;
        b.site = 0;
        town.rebuild();
        town.startStage(b.id);
        view.chosen = { bld: b.id };
        for (let i = 0; i < 3; i++) step();
        return b.id;
      });
      const info = () => words(page, '#info');
      ok((await info()).includes('4 more people have time.'));
      await page.locator('#info [data-do=double-hands]').click();
      ok((await info()).includes('4 more people work here.'));
      equal(await page.evaluate((n) => game.town.bld(n)!.work!.second, id), true);
      await page.evaluate(() => {
        game.town.undo();
        for (let i = 0; i < 3; i++) step();
      });
      ok((await info()).includes('Double the hands'));
      // The next stage waits for clay, and there is none in the town.
      await page.evaluate((n) => {
        const { town } = game;
        Object.assign(town.bld(n)!.work!, { done: 1, running: false, ticksLeft: 0, got: {} });
        town.startStage(n);
        for (let i = 0; i < 3; i++) step();
      }, id);
      ok(/Clay\. The town has none\./.test(await info()), await info());
      await page.evaluate(() => {
        game.town.rules.manyHands = false;
      });
    },
  'trade 53: the town sells a good or buys it, never both': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.place('store', 9, 21);
      turnPage('goods');
    });
    ok(
      (await words(page, '#ledger')).includes('With 350 people in homes, the town can sell 12 loads a year.'),
    );
    // Fish: Pisae sells it, Cortona buys it.
    await page.locator('#ledger tr[data-good=fish]').click();
    const orders = () =>
      page.evaluate(() => {
        const { pisae, cortona } = game.town.state.freePlay!.trade.orders;
        return [pisae.fish?.kind ?? 'none', cortona.fish?.kind ?? 'none'];
      });
    await page.locator('#ledger [data-partner=pisae]').check();
    deepEqual(await orders(), ['buy', 'none']);
    ok((await words(page, '#ledger tr[data-good=fish]')).includes('Buy under 3'));
    await page.locator('#ledger .stepper button').last().click();
    ok((await words(page, '#ledger tr[data-good=fish]')).includes('Buy under 4'));
    await page.locator('#ledger [data-partner=cortona]').check();
    deepEqual(await orders(), ['none', 'sell']);
    await page.locator('#ledger [data-partner=cortona]').uncheck();
    deepEqual(await orders(), ['none', 'none']);
  },
  'news 1: a word from Cortona stands in Goods and trade, closes its row, and stops nothing': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.place('store', 9, 21);
      town.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
      const at = town.month();
      const free = town.state.freePlay!;
      free.news = {
        events: { road: { cycle: at, state: 'said', at: at - 2, until: at, partner: 'cortona' } },
      };
      const text = 'Cortona mends its bridge.';
      free.wall.push({ key: `news-road-${at}`, kind: 'news', text, tick: town.state.tick });
      town.news.push({ what: 'notice', id: 0, key: `news-road-${at}` });
      game.setSpeed(1);
      step();
      step();
    });
    ok((await words(page, '#notice')).includes('Cortona mends its bridge'));
    equal(await page.getAttribute('[data-do=speed][data-speed="1"]', 'aria-pressed'), 'true');
    await page.locator('#notice [data-do=page]').click();
    const ledger = await words(page, '#ledger');
    ok(ledger.includes('Larthia: “We lift the planks in'), ledger);
    ok(/No cart from Cortona in \w+ and \w+/.test(ledger));
    await page.locator('#ledger tr[data-good=pottery]').click();
    ok(/The road to Cortona is closed. Carts come again in \w+/.test(await words(page, '#ledger')));
  },
  'visit 1: a snake crosses the street, its people have cards, and the granary closes its hole': async () => {
    const page = await newTown();
    const id = await page.evaluate(() => {
      const { town, view } = freeTown();
      const b = town.place('granary', 9, 21)!;
      Object.assign(b, { site: 0, staffed: true });
      b.stock.grain = 200;
      town.rebuild();
      const at = town.month();
      town.state.freePlay!.news = {
        events: { snake: { cycle: 0, state: 'said', at, until: at, bld: b.id } },
      };
      // The street has gone quiet, and she is on her way.
      town.state.tick = at * 840 + 20 + 180;
      view.centre(town, b.x, b.y);
      for (let i = 0; i < 4; i++) step();
      return b.id;
    });
    const who = () =>
      page.evaluate(() =>
        [...game.view.life.creatures.keys()]
          .filter((key) => / snake/.test(key))
          .map((key) => key.split(' ')[2]),
      );
    const there = await who();
    for (const one of ['snake', 'snakeKeeper', 'snakeMother', 'snakeHole'])
      ok(there.includes(one), `${one} is not in ${there.join()}`);
    // Nothing covers it.
    for (const box of ['#card', '#info', '#ledger']) equal(await page.locator(box).isVisible(), false, box);
    const keeper = await page.evaluate((n) => {
      const { world, life } = game.view;
      const { x, y } = life.creatures.get(`crew ${n} snakeKeeper`)!.body;
      return [world.x + x * world.scale.x, world.y + (y - 10) * world.scale.y];
    }, id);
    await page.mouse.click(keeper[0], keeper[1], { button: 'right' });
    ok((await words(page, '#card')).includes('He believes that Ceres sent the snake'));
    // The handbook says what the hole means.
    await page.locator('#card .book-help').click();
    await page.waitForSelector('.book article [data-id=b-temple]');
    await page.click('[data-do=book-close]');
    await page.keyboard.press('Escape');
    await page.evaluate((n) => {
      game.view.chosen = { bld: n };
      step();
    }, id);
    ok((await words(page, '#info')).includes('A mason closes it for two sacks of grain.'));
    await page.locator('#info [data-do=close-hole]').click();
    ok((await words(page, '#info')).includes('Clay keeps the hole shut until 1'));
    equal(await page.evaluate((n) => game.town.bld(n)!.stock.grain, id), 198);
    await page.evaluate(() => {
      game.town.state.tick += 840;
      for (let i = 0; i < 12; i++) step();
    });
    deepEqual((await who()).filter((one) => one !== 'snakeHole').sort(), ['snakeBowl', 'snakeSkin']);
    // The small line leads there, also when the front looks away: then the map turns, and only then.
    const side = () => page.evaluate((n) => Number(game.view.buildings.get(n)!.name.slice(-1)), id);
    for (let quarter = 0; quarter < 4; quarter++) {
      await page.evaluate(() => {
        const { town, view } = game;
        view.rotate(town, 1);
        const text = 'There is a snake by the wall.';
        const b = town.bld(town.state.freePlay!.news!.events.snake!.bld)!;
        const place = b.y * town.map.size + b.x;
        Object.assign(town.state.freePlay!.news!.events.snake!, { state: 'said' });
        town.state.freePlay!.wall.push({
          key: 'news-snake-0',
          kind: 'news',
          text,
          tick: town.state.tick,
          place,
        });
        town.news.push({ what: 'notice', id: 0, key: 'news-snake-0' });
        for (let i = 0; i < 4; i++) step();
      });
      const before = await side();
      await page.locator('#notice [data-do=show-visit]').click();
      await page.evaluate(() => step());
      const after = await side();
      ok([0, 3].includes(after), `side ${after}`);
      if ([0, 3].includes(before)) equal(after, before);
      await page.evaluate(() => act('close-notice'));
    }
  },
  'visit 2: a man holds the rope of a barge, and the quay may have a lamp': async () => {
    const page = await newTown();
    const id = await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size } = town.map;
      const all = Array.from({ length: size ** 2 }, (_, i) => i);
      town.state.money = 1e6;
      town.pave(all.filter((i) => Math.floor(i / size) % 4 === 0 || i % size === 8));
      const quay = all.reduce<Bld | null>(
        (b, i) => b ?? town.place('quay', i % size, Math.floor(i / size)),
        null,
      )!;
      Object.assign(quay, { site: 0, staffed: true });
      town.state.money = 500;
      const at = town.month();
      const { tick } = town.state;
      town.state.freePlay!.news = {
        events: { boatman: { cycle: 0, state: 'said', at, until: at, bld: quay.id, tick } },
      };
      town.state.tick += 15;
      view.centre(town, quay.x, quay.y);
      for (let i = 0; i < 4; i++) step();
      return quay.id;
    });
    const who = () =>
      page.evaluate(() =>
        [...game.view.life.creatures.keys()]
          .filter((key) => / harbour/.test(key))
          .map((key) => key.split(' ')[2]),
      );
    const there = await who();
    for (const one of ['harbourMan', 'harbourRope', 'harbourWoman', 'harbourKnot'])
      ok(there.includes(one), `${one} is not in ${there.join()}`);
    await page.evaluate((n) => {
      game.town.state.tick += 170;
      game.view.chosen = { bld: n };
      for (let i = 0; i < 40; i++) step();
    }, id);
    ok(!(await who()).includes('harbourMan'), 'he is still there');
    ok((await words(page, '#info')).includes('A lamp here costs 12 coins.'));
    await page.locator('#info [data-do=light-lamp]').click();
    ok((await words(page, '#info')).includes('The lamp burns.'));
    equal(await page.evaluate(() => game.town.state.money), 488);
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) step();
    });
    ok((await who()).includes('harbourLamp'));
  },
  'visit 3: a wolf comes to the door with the smoke, and the neighbours carry water': async () => {
    const page = await newTown();
    const id = await page.evaluate(() => {
      const { town, view } = freeTown();
      const b = town.place('plot', 12, 25)!;
      Object.assign(town.place('well', 16, 25)!, { site: 0 });
      Object.assign(b, { live: true, floors: 2, q: 1, site: 0, heat: 100 });
      town.rebuild();
      const at = town.month();
      Object.assign(town.state.freePlay!, {
        fire: { month: at, id: b.id },
        news: { events: { wolf: { cycle: 0, state: 'said', at, until: at, bld: b.id } } },
      });
      town.state.tick = at * 840 + 20 + 30;
      view.centre(town, b.x, b.y);
      for (let i = 0; i < 4; i++) step();
      return b.id;
    });
    const who = () =>
      page.evaluate(() =>
        [...game.view.life.creatures.keys()]
          .filter((key) => / wolf/.test(key))
          .map((key) => key.split(' ')[2]),
      );
    ok((await who()).includes('wolf'), (await who()).join());
    const wolf = await page.evaluate((n) => {
      const { world, life } = game.view;
      const { x, y } = life.creatures.get(`crew ${n} wolf`)!.body;
      return [world.x + x * world.scale.x, world.y + (y - 8) * world.scale.y];
    }, id);
    await page.mouse.click(wolf[0], wolf[1], { button: 'right' });
    ok((await words(page, '#card')).includes('He came in through the gate'));
    await page.locator('#card .book-help').click();
    await page.waitForSelector('.book article [data-id=b-watch]');
    await page.click('[data-do=book-close]');
    await page.keyboard.press('Escape');
    await page.evaluate((n) => {
      game.town.state.tick += 500;
      game.view.chosen = { bld: n };
      for (let i = 0; i < 40; i++) step();
    }, id);
    deepEqual((await who()).sort(), ['wolfBowl', 'wolfSmith']);
    ok((await words(page, '#info')).includes('For 60 coins the neighbours bring water.'));
    await page.locator('#info [data-do=call-neighbours]').click();
    ok((await words(page, '#info')).includes('They bring buckets of water.'));
    await page.evaluate(() => {
      const { town } = game;
      for (let i = 0; i < 145; i++) town.step();
      for (let i = 0; i < 4; i++) step();
    });
    equal(await page.evaluate(() => game.town.state.freePlay!.fire!.id), undefined);
    ok(!(await words(page, '#info')).includes('It smells of smoke here.'));
  },
  'bargain 1: the question of two years is in sight in one look, yes writes the receipt, and Undo asks again':
    async () => {
      for (const [width, height] of [
        [1440, 900],
        [900, 640],
      ] as const) {
        const page = await newTown({ viewport: { width, height } });
        const isAsked = await page.evaluate(() => {
          const { town } = freeTown();
          const store = town.place('store', 9, 21)!;
          store.site = 0;
          store.stock.pottery = 80;
          // Who keeps the store.
          for (const x of [13, 15]) {
            const home = town.place('plot', x, 22)!;
            Object.assign(home, { site: 0, live: true, q: 3, floors: 3, pantry: { grain: 90 } });
          }
          town.state.tick = 48 * 840 + 200;
          const free = town.state.freePlay!;
          free.contracts = {};
          // March of the fifth year.
          const year = -23;
          free.trade.year = year;
          const at = town.month();
          const due = at + 9;
          free.news!.events.order = {
            partner: 'pisae',
            good: 'pottery',
            state: 'said',
            cycle: year,
            at,
            until: at + 2,
          };
          free.order = { partner: 'pisae', good: 'pottery', units: 40, sent: 0, due, state: 'asked' };
          town.rebuild();
          town.clearUndo();
          free.queue = [];
          game.refresh();
          return document.querySelector('#guide [data-take=two]')
            ? ''
            : document.querySelector('#guide')!.textContent!;
        });
        equal(isAsked, '', 'the question stands on the sign');
        const fold = page.locator('#guide [data-do=fold-guide]:visible');
        if ((await fold.count()) && (await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
        const guide = await words(page, '#guide');
        ok(guide.includes('2 loads of pottery before December, for 154 coins.'), guide);
        ok(guide.includes('Each autumn up to 4 loads of grain at 24 coins, not 30.'), guide);
        ok(guide.includes('no grain sales and no order from Cortona. One late order ends it.'), guide);
        equal(await page.locator('#guide [data-do=answer-order]:visible').count(), 3);
        equal(await outOfSight(page), 0, `the terms are in sight at ${width}`);
        await page.locator('#guide [data-take=two]').click();
        equal(await page.evaluate(() => game.town.state.freePlay!.order!.state), 'taken');
        await page.evaluate(() => turnPage('goods'));
        const page1 = await words(page, '#ledger');
        ok(page1.includes('Year 1 of 2. A late order ends the bargain.'), page1);
        ok(page1.includes('Grain comes in October and November. Up to 4 loads, for 96 coins.'), page1);
        await page.evaluate(() => {
          game.town.undo();
          game.refresh();
        });
        // The page has the same question, with the same three answers.
        equal(await page.locator('#ledger [data-do=answer-order]:visible').count(), 3);
        ok((await words(page, '#ledger')).includes('One late order ends it.'));
        equal(await page.evaluate(() => game.town.state.freePlay!.contracts!.deal), undefined);
      }
    },
  'box 1: when the clock breaks he asks calmly, nothing touches, and the town goes on': async () => {
    for (const [width, height] of [
      [1440, 900],
      [900, 640],
    ] as const) {
      const page = await newTown({ viewport: { width, height } });
      await page.evaluate(() => {
        const { town } = freeTown();
        game.setSpeed(1);
        step();
        town.step = () => {
          throw new Error('on purpose');
        };
        for (let i = 0; i < 5; i++) step();
      });
      equal(await screenNow(page), 'screen-recovery');
      ok((await words(page, '#screen-recovery')).includes('We go on from the last good moment.'));
      const gaps = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('#screen-recovery :is(h1,p,.buttons)')].map((e) =>
          e.getBoundingClientRect(),
        );
        return boxes.slice(1).map((box, i) => box.top - boxes[i]!.bottom);
      });
      ok(gaps[0]! >= 6 && gaps[1]! >= 16, `there is air between them: ${gaps}`);
      await press(page, 'resume-town');
      equal(await screenNow(page), '');
      const tick = await page.evaluate(() => {
        const before = game.town.state.tick;
        for (let i = 0; i < 10; i++) step();
        return game.town.state.tick - before;
      });
      ok(tick > 0, 'the clock runs again');
    }
  },
  'weather 1: a building on low ground says what a flood costs, and one on dry land says nothing':
    async () => {
      const page = await newTown({ viewport: { width: 900, height: 640 } });
      const [low, high] = await page.evaluate(() => {
        const { town } = freeTown();
        town.pave([40, 41, 42, 43].map((y) => y * town.map.size + 16));
        const [wet, dry] = [town.place('store', 17, 40)!, town.place('store', 10, 25)!];
        return [wet, dry].map((b) => {
          b.site = 0;
          game.view.chosen = { bld: b.id };
          game.refresh();
          return document.querySelector('#info')!.textContent!;
        });
      });
      ok(low!.includes('Up to 24 coins a flood'), low);
      ok(!high!.includes('flood'), high);
    },
  'order 90: a risky order offers two amounts and a refusal': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.place('store', 9, 21);
      town.state.freePlay!.order = {
        partner: 'cortona',
        good: 'fish',
        units: 80,
        sent: 0,
        due: town.month() + 9,
        state: 'asked',
      };
      game.refresh();
    });
    const guide = () => words(page, '#guide');
    ok((await guide()).includes('Larthia of Cortona asks'), await guide());
    ok(/Their harvest was poor|They hold a feast/.test(await guide()), 'a reason, not only a number');
    ok((await guide()).includes('4 loads of fish before December, for 141 coins.'), await guide());
    ok((await guide()).includes('3 loads for 96 coins. At this pace none are ready.'), await guide());
    ok((await guide()).includes('Under half, and next year they may buy elsewhere.'), await guide());
    ok((await page.locator('#guide [data-key=order-asked] p').count()) <= 4);
    equal(await outOfSight(page), 0, 'the whole question is in sight');
    // The question stands in one place only.
    const questions = () => page.locator('[data-do=answer-order][data-take]:visible').count();
    await page.evaluate(() => {
      turnPage('goods');
      game.refresh();
    });
    equal(await questions(), 2);
    ok(/Their harvest was poor|They hold a feast/.test(await words(page, '#ledger')));
    await page.keyboard.press('Escape');
    await page.evaluate(() => game.refresh());
    equal(await questions(), 2);
    // No. The question leaves the map, and the trade page still has it.
    await page.locator('#guide [data-do=answer-order]').last().click();
    equal((await guide()).includes('4 loads of fish'), false);
    await page.evaluate(() => turnPage('goods'));
    ok((await words(page, '#ledger')).includes('You can still say yes before 1 June.'));
    await page.locator('#ledger [data-do=answer-order][data-take=yes]').click();
    await page.evaluate(() => {
      game.town.state.freePlay!.order!.sent = 40;
      game.refresh();
    });
    ok((await words(page, '#ledger')).includes('2 sent.'));
    ok((await words(page, '#ledger')).includes('At this pace, 2 of 4 loads by December.'));
    // The line on the map leads to the page.
    await page.keyboard.press('Escape');
    ok((await guide()).includes('4 loads of fish for Cortona'));
    ok((await guide()).includes('2 of 4'));
    await page.locator('#guide [data-do=page]').click();
    ok((await words(page, '#ledger')).includes('The order of the year'));
  },
  'people 54: the player puts the groups of workers in order': async () => {
    const page = await newTown();
    const order = await page.evaluate(() => {
      const { town } = freeTown();
      Object.assign(town.place('plot', 4, 25)!, { live: true, floors: 1 });
      for (const [kind, x] of [
        ['food', 7],
        ['shrine', 8],
        ['kiln', 9],
      ] as const)
        Object.assign(town.place(kind, x, 25)!, { site: 0 });
      turnPage('people');
      return town.state.freePlay!.staffOrder.join();
    });
    const names = () => page.locator('#ledger tr:has(.moves) th').allInnerTexts();
    const before = await names();
    ok(before.includes('Services'));
    const up = page.locator('#ledger [data-group=services][data-by="-1"]');
    await up.focus();
    await page.keyboard.press('Enter');
    const after = await names();
    equal(after.indexOf('Services'), before.indexOf('Services') - 1);
    ok((await page.evaluate(() => game.town.state.freePlay!.staffOrder.join())) !== order);
    // The keyboard stays with the group.
    await page.keyboard.press('Enter');
    equal((await names()).indexOf('Services'), Math.max(0, before.indexOf('Services') - 2));
  },
  'price 1: a workshop or a street says what it takes from the homes nearby, before the click': async () => {
    const page = await newTown();
    const [near, far, gap] = await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size, gate } = town.map;
      const y = Math.floor(gate / size);
      const line = (from: number, to: number, tile: (n: number) => number) =>
        Array.from({ length: to - from + 1 }, (_, i) => tile(from + i));
      const tileOf = (x: number, row: number) => row * size + x;
      for (const x of [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]) town.remove(tileOf(x, y));
      town.pave(line(3, 15, (x) => tileOf(x, y)));
      town.pave(line(18, 24, (x) => tileOf(x, y)));
      town.pave(line(y - 4, y - 1, (row) => tileOf(5, row)));
      town.pave(line(6, 23, (x) => tileOf(x, y - 4)));
      town.pave(line(y - 4, y - 1, (row) => tileOf(24, row)));
      for (const x of [8, 10, 12])
        Object.assign(town.place('plot', x, y + 1)!, { live: true, floors: 3, q: 2 });
      town.place('store', 20, y + 1);
      for (const b of town.state.blds) b.site = 0;
      town.rebuild();
      view.centre(town, 14, y);
      step();
      game.setTool('kiln');
      return [at(10, y - 2), at(22, y - 2), at(17, y)];
    });
    const loses = () => page.evaluate(() => game.view.hints.loses?.length ?? 0);
    const says = async (what: string) =>
      page.waitForFunction((part) => document.getElementById('tip')!.textContent!.includes(part), what);
    const money = await page.evaluate(() => game.town.state.money);
    await page.mouse.move(...near);
    await says('2 homes lose their quiet street');
    ok(await page.isVisible('#tip.warning:not(.bad)'));
    ok((await loses()) >= 2);
    await page.mouse.move(...far);
    await page.waitForTimeout(200);
    ok(!(await words(page, '#tip')).includes('homes lose'));
    equal(await loses(), 0);
    // The last tiles of a street that brings the carts of the store past the doors.
    await page.evaluate(() => game.setTool('street'));
    const [x, y] = gap;
    await page.mouse.move(x - 40, y - 20);
    await page.mouse.down();
    await page.mouse.move(x, y);
    await says('3 homes lose their quiet street');
    ok(await page.isVisible('#tip.warning:not(.bad)'));
    equal(await loses(), 3);
    equal(await page.evaluate(() => game.town.state.money), money);
    await page.mouse.up();
  },
  'mouse 55: Remove shows who loses a service, before the click': async () => {
    const page = await newTown();
    const [cut, end] = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 20));
      Object.assign(town.place('food', 9, 23)!, { site: 0 });
      Object.assign(town.place('well', 14, 23)!, { site: 0 });
      town.addBeat(row(8, 24, 12));
      for (const x of [15, 18]) Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1 });
      town.rebuild();
      view.centre(town, 14, 24);
      step();
      game.setTool('remove');
      return [at(12, 24), at(22, 24)];
    });
    const loses = () => page.evaluate(() => game.view.hints.loses?.length ?? 0);
    await page.mouse.move(...cut);
    await page.waitForFunction(() => !document.getElementById('tip')!.hidden);
    ok((await words(page, '#tip')).startsWith('2 homes lose food'));
    equal(await loses(), 2);
    await page.mouse.move(...end);
    await page.waitForTimeout(150);
    ok(await page.locator('#tip').isHidden());
    equal(await loses(), 0);
  },
  'mouse 56: in free play a place says what it gives, and the story stays as it was': async () => {
    const page = await newTown();
    const note = (isFree: boolean) =>
      page.evaluate((free) => {
        const { town, view } = free ? freeTown() : game;
        if (!free) town.pave(row(3, 24, 30));
        if (town.state.story) town.state.story.allTools = true;
        // The first free place for a forester beside the street.
        game.setTool('forester');
        const { size } = town.map;
        for (let tile = 20 * size; tile < 29 * size; tile++) {
          const [x, y] = [tile % size, Math.floor(tile / size)];
          if (!town.place('forester', x, y)) continue;
          town.undo();
          view.centre(town, x, y);
          step();
          return at(x, y);
        }
        return null;
      }, isFree);
    const story = await note(false);
    ok(story);
    await page.mouse.move(...story);
    equal((await page.locator('#tip').textContent())?.includes('wood a year'), false);
    const free = await note(true);
    ok(free);
    await page.mouse.move(free[0] + 30, free[1]);
    await page.mouse.move(...free);
    ok((await words(page, '#tip')).includes('wood a year'), await words(page, '#tip'));
  },
  'home 57: a home shows its last meals, and a refused good shows its store': async () => {
    const page = await newTown();
    const store = await page.evaluate(() => {
      const { town } = freeTown();
      const home = town.place('plot', 4, 25)!;
      Object.assign(home, { live: true, floors: 1, meals: ['bread', 'fish', 'bread'] });
      const keeper = town.place('store', 9, 21)!;
      const kiln = town.place('kiln', 13, 25)!;
      for (const b of [keeper, kiln]) Object.assign(b, { site: 0 });
      town.rebuild();
      for (const b of [keeper, kiln]) b.staffed = true;
      town.setOrder(keeper.id, 'clay', { kind: 'refuses', loads: 0 });
      game.view.chosen = { bld: home.id };
      game.refresh();
      Object.assign(window, { kiln: kiln.id });
      return keeper.id;
    });
    ok((await words(page, '#info')).includes('Bread, fish, bread'));
    await page.evaluate(() => {
      game.view.chosen = { bld: (window as unknown as { kiln: number }).kiln };
      game.refresh();
    });
    ok((await words(page, '#info')).includes('The store refuses clay'));
    await page.click('#info [data-do=show-building]');
    equal(await page.evaluate(() => game.view.chosen.bld), store);
  },
  'free play 61: from the title into both maps and back, each with its own save': async () => {
    const page = await newTown();
    const state = () =>
      page.evaluate(() => [
        game.town.map.key,
        game.town.state.mode,
        game.town.state.roads.filter(Boolean).length,
      ]);
    await page.evaluate(() => game.town.pave(row(3, 24, 2)));
    await toTitle(page);
    for (const map of ['arretium-open', 'river-mouth']) {
      await openPlace(page, map);
      await page.click(`[data-do=free-fresh][data-map=${map}]`);
      equal(await screenNow(page), 'screen-cards');
      ok((await words(page, '#screen-cards')).includes('Vibius'));
      const tick = await page.evaluate(() => {
        step(1000);
        const before = game.town.state.tick;
        act('next-card');
        game.setSpeed(0);
        return before;
      });
      equal(tick, 0, 'the clock waits for the card');
      equal(await screenNow(page), '');
      // No goals here, only one task.
      equal(await page.locator('#guide .goals').count(), 0);
      ok((await words(page, '#guide .task')).includes('street'));
      const [x, y, way] = map === 'river-mouth' ? [55, 33, 1] : [3, 24, 1];
      await page.evaluate(([a, b, w]) => game.town.pave(row(a, b, 4 * w)), [x, y, way]);
      await toTitle(page);
      equal(await screenNow(page), 'screen-title');
    }
    // "Continue" opens the town that was played last, whatever its mode.
    await press(page, 'continue');
    deepEqual((await state()).slice(0, 2), ['river-mouth', 'freePlay']);
    await toTitle(page);
    // The others are still there.
    await openPlace(page, 'arretium-open');
    await page.click('#screen-places section [data-do=free-play]');
    deepEqual(await state(), ['arretium-open', 'freePlay', 7]);
    await toTitle(page);
    await reload(page);
    await press(page, 'continue');
    equal((await state())[0], 'arretium-open');
    equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('senate-save-game')!).state.mode),
      'story',
    );
    // A new town stands beside the old one, and nothing asks, because nothing goes.
    await toTitle(page);
    const before = await saved(page, 'free-arretium-open');
    await openPlace(page, 'arretium-open');
    await page.click('#screen-places [data-do=new-town]');
    await page.click('#screen-places [data-do=free-fresh]');
    equal(await screenNow(page), 'screen-cards');
    equal(await saved(page, 'free-arretium-open'), before);
  },
  'free play 64: speed 10 is there in free play, and not in the story': async () => {
    const page = await newTown();
    const speeds = () =>
      page.evaluate(() => {
        game.refresh();
        return [...document.querySelectorAll<HTMLButtonElement>('#bar [data-speed]')].map(
          (b) => b.dataset.speed,
        );
      });
    deepEqual(await speeds(), ['0', '1', '2', '4']);
    await page.evaluate(() => void freeTown());
    deepEqual(await speeds(), ['0', '1', '2', '4', '10']);
    const ticks = await page.evaluate(() => {
      document.querySelector<HTMLButtonElement>('#bar [data-speed="10"]')!.click();
      const before = game.town.state.tick;
      for (let i = 0; i < 10; i++) step(50);
      return game.town.state.tick - before;
    });
    // A slow computer may leave out some.
    ok(ticks > 40 && ticks <= 101, `${ticks} ticks`);
    // Back in the story the clock is calm again.
    await toTitle(page);
    await storyAgain(page);
    await press(page, 'lose-town');
    deepEqual(await speeds(), ['0', '1', '2', '4']);
    equal(
      await page.evaluate(
        () => document.querySelector('#bar [data-speed][aria-pressed="true"]')?.textContent,
      ),
      '1×',
    );
  },
  'free play 65: ordinary news, debt and one family leaving keep the chosen speed': async () => {
    const page = await newTown();
    /** The speed after these news, and the line about it. */
    const after = (change: string) =>
      page.evaluate((code) => {
        const { town } = game;
        game.setSpeed(10);
        step(300);
        new Function('town', 'free', code)(town, town.state.freePlay);
        step(16);
        step(300);
        return [
          document.querySelector('#bar [aria-pressed=true][data-speed]')?.textContent,
          document.querySelector('#notice [data-key=slowed]')?.textContent ?? '',
          document.querySelector('#notice [data-key]:not([data-key=slowed]) p')?.textContent ?? '',
        ];
      }, change);
    const paint = (kind: string, key: string) =>
      `free.wall.push({ key: '${key}', kind: '${kind}', text: 'Text of ${key}.', tick: town.state.tick });
       town.news.push({ what: 'notice', id: 0, key: '${key}' });`;
    await page.evaluate(() => {
      const { town } = freeTown();
      Object.assign(town.place('plot', 15, 25)!, { live: true, floors: 1 });
      Object.assign(town.place('plot', 18, 25)!, { live: true, floors: 1 });
      Object.assign(town.place('plot', 21, 25)!, { live: true, floors: 1 });
      town.state.blds.find((b) => b.kind === 'family')!.stock.grain = 300;
      town.rebuild();
    });
    // The lock of the town before goes back a moment later, and until then the game says that another window plays.
    await page.waitForFunction(async () => {
      const { held = [], pending = [] } = await navigator.locks.query();
      return held.length === 1 && !pending.length;
    });
    const small = await after(paint('news', 'vine'));
    deepEqual(small.slice(0, 2), ['10×', '']);
    ok(small[2], 'a small notice is on the screen');
    // Important news is queued. It does not lower the speed.
    const important = await after(paint('important', 'dry'));
    deepEqual(important.slice(0, 2), ['10×', '']);
    const leaves = `const home = town.state.blds.find((b) => b.kind === 'plot' && b.live);
      Object.assign(home, { live: false, floors: 0 });
      town.news.push({ what: 'down', id: home.id });`;
    const left = await after(leaves);
    // The notice says which delivery failed: nobody comes to this street.
    deepEqual(left, [
      '10×',
      '',
      'A family left. There is food, but no Food shop’s round reaches their street.',
    ]);
    ok(await page.locator('#notice [data-do=show-place]').isVisible());
    // The second family does not lower it either.
    const next = await after(leaves);
    deepEqual(next.slice(0, 2), ['10×', '']);
    equal((await after(paint('important', 'dry-2')))[0], '10×');
    equal((await after(paint('important', 'credit')))[0], '10×');
    await page.evaluate(() => {
      game.town.state.tick += 6 * 840;
    });
    equal((await after(paint('important', 'dry-3')))[0], '10×');
  },
  'sound 66: all sounds are made before long, without a click': async () => {
    const page = await newTown();
    await page.waitForFunction(() => (game as unknown as { isSoundReady(): boolean }).isSoundReady());
  },
  'sound 67: music is off until the player moves its slider, and the slider is kept': async () => {
    // Settings of a game that had no music yet.
    const page = await open(await newVisitor(), () => {
      const key = 'senate-settings';
      if (!localStorage.getItem(key)) localStorage.setItem(key, '{"sound":true,"volume":0.5}');
    });
    const sliders = () =>
      page.$$eval('#screen-settings input[type=range]', (all) =>
        all.map((one) => (one as HTMLInputElement).value),
      );
    await page.mouse.click(5, 400);
    await press(page, 'settings');
    deepEqual(await sliders(), ['50', '0']);
    await page.waitForFunction(() => (game as unknown as { isSoundReady(): boolean }).isSoundReady());
    const works = () =>
      page.evaluate(() => (game as unknown as { soundWork: number[] }).soundWork.splice(0).length);
    await works();
    await page.waitForTimeout(300);
    equal(await works(), 0, 'no work for music that nobody hears');
    // The slider answers with a short phrase, although the settings stop the clock.
    await page.fill('[data-change=music]', '40');
    await page.waitForTimeout(100);
    ok((await works()) > 0, 'a phrase is made');
    await reload(page);
    await press(page, 'settings');
    deepEqual(await sliders(), ['50', '40']);
  },
  'lake 78: the lake opens on its mountain, then goes to the gate, and trades with towns of its own':
    async () => {
      const page = await newTown({ reducedMotion: 'reduce' });
      await toTitle(page);
      await openPlace(page, 'comum');
      await page.click('[data-do=free-fresh][data-map=comum]');
      const middle = () =>
        page.evaluate(() => {
          step();
          const { town, view } = game;
          const { width, height } = view.app.screen;
          const tile = view.tileUnder(town, width / 2, height / 2);
          const [x, y] = [tile % town.map.size, Math.floor(tile / town.map.size)];
          const seen = town.map.places.view!;
          const far = Math.hypot(x - (seen % town.map.size), y - Math.floor(seen / town.map.size));
          return { x, far };
        });
      equal(await screenNow(page), 'screen-cards');
      ok((await middle()).far < 4, 'the mountain and the narrow water');
      await page.evaluate(() => act('next-card'));
      const start = await middle();
      ok(start.x > 100, `the gate, and not ${JSON.stringify(start)}`);
      const [partners, tiles] = await page.evaluate((): [string[], number] => {
        game.setSpeed(0);
        game.town.pave(row(108, 72, 17));
        const { trade } = game.town.state.freePlay!;
        return [Object.keys(trade.orders), game.town.state.roads.filter(Boolean).length];
      });
      deepEqual(partners, ['mediolanum', 'clavenna']);
      await toTitle(page);
      await press(page, 'continue');
      deepEqual(
        await page.evaluate(() => [game.town.map.key, game.town.state.roads.filter(Boolean).length]),
        ['comum', tiles],
      );
    },
  'free play 62: ruin leads back to 1 January of this town': async () => {
    const page = await newTown();
    await toTitle(page);
    await openPlace(page, 'arretium-open');
    await page.click('[data-do=free-fresh][data-map=arretium-open]');
    await page.evaluate(() => {
      act('next-card');
      game.town.pave(row(3, 24, 3));
      // The first of January.
      game.town.state.tick = 10 * 840;
      step();
      game.town.pave(row(6, 24, 3));
      game.town.state.money = -1100;
      game.setSpeed(4);
      for (let i = 0; i < 10; i++) step();
    });
    equal(await screenNow(page), 'screen-ruin');
    await press(page, 'to-january');
    deepEqual(
      await page.evaluate(() => [game.town.state.mode, game.town.state.roads.filter(Boolean).length]),
      ['freePlay', 6],
    );
    ok((await page.evaluate(() => game.town.state.money)) > 0);
  },
  'free play 63: the offers of the land put a tool in the hand, and the deeds have a wall': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.state.freePlay!.seen.push(
        ...['street', 'plots', 'well', 'food', 'store'].map((id) => `step-${id}`),
      );
      const offers = [
        { tool: 'pigs', place: 700 },
        { tool: 'sheep', place: 1500 },
      ];
      const { ask } = game as unknown as { ask: { guide: unknown } };
      ask.guide = () => ({ id: 'land', say: 'So.', task: 'Choose one.', done: false, offers });
      game.refresh();
    });
    equal(await page.locator('#guide [data-do=offer]').count(), 2);
    await page.click('#guide [data-tool=sheep]');
    equal(await page.evaluate(() => game.tool), 'sheep');
    const chosen = page.locator('#guide [data-do=offer][aria-pressed=true]');
    equal(await chosen.count(), 1);
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      turnPage('goals');
      act('wall');
    });
    ok((await words(page, '#screen-wall')).includes('The first barge'));
    equal(await page.locator('#screen-wall .marks li').count(), 8);
    // Both towns ask the same question. Only the first has an answer.
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      freeTown();
      game.refresh();
    });
    equal(await page.locator('#guide [data-do=offer]').count(), 2);
    equal(await chosen.count(), 0);
  },
  'picture 58: from each side of the map you see the whole herd, on its own land': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = freeTown();
      // May: all pigs of the last winter are not there again, but all sheep are.
      town.state.tick = 14 * 840;
      town.pave(row(3, 24, 26));
      town.pave(Array.from({ length: 10 }, (_, i) => (14 + i) * town.map.size + 12));
      const herds = [
        { b: town.place('sheep', 24, 22)!, x: 26, y: 24 },
        { b: town.place('pigs', 13, 14)!, x: 14, y: 12 },
      ];
      // They had a herder all the time.
      const season = { since: 0, worked: 99, given: 0 };
      for (const { b } of herds) Object.assign(b, { site: 0, season: { ...season } });
      town.rebuild();
      const counts: number[][] = [];
      let far = 0;
      for (let turn = 0; turn < 4; turn++) {
        view.turn = turn;
        counts.push(
          herds.map(({ b, x, y }) => {
            b.staffed = true;
            view.centre(town, x, y);
            for (let i = 0; i < 12; i++) step(50);
            const own = [...view.life.creatures].filter(([key]) => key.startsWith(`herd ${b.id} `));
            for (const [, one] of own)
              far = Math.max(
                far,
                Math.min(
                  ...b.land!.map((tile) =>
                    Math.hypot(
                      (tile % town.map.size) + 0.5 - one.x,
                      Math.floor(tile / town.map.size) + 0.5 - one.y,
                    ),
                  ),
                ),
              );
            // In May some sheep wait in the fold for the shears.
            const inside = view.buildings.get(b.id)!.pen!.animals.size;
            return inside + own.filter(([, { body }]) => body.visible && body.alpha > 0.9).length;
          }),
        );
      }
      // In January the sheep are in the fold.
      town.state.tick = 10 * 840;
      herds[0].b.staffed = true;
      view.centre(town, 26, 24);
      for (let i = 0; i < 20; i++) step(50);
      const out = [...view.life.creatures.keys()].filter((key) => key.startsWith(`herd ${herds[0].b.id} `));
      const fold = view.buildings.get(herds[0].b.id)!;
      return { counts, far, out: out.length, inside: fold.pen!.animals.size, full: fold.name.slice(0, 6) };
    });
    for (const [sheep, pigs] of seen.counts) {
      equal(sheep, 12, JSON.stringify(seen));
      ok(pigs >= 4, JSON.stringify(seen));
    }
    ok(seen.far < 9, JSON.stringify(seen));
    equal(seen.out, 0);
    // The same twelve stand in the fold, each at its own place.
    equal(seen.inside, 12);
    equal(seen.full, 'fold_1');
  },
  'picture 59: every good in a store shows, and none changes its place by itself': async () => {
    const page = await newTown();
    const wrong = await page.evaluate(() => {
      const { town, view } = freeTown();
      const store = town.place('store', 9, 21)!;
      const granary = town.place('granary', 13, 21)!;
      for (const b of [store, granary]) Object.assign(b, { site: 0, staffed: true });
      view.centre(town, 12, 22);
      const wrong: string[] = [];
      let old: Record<string, string> = {};
      const look = (what: string) => {
        step(300);
        const now: Record<string, string> = {};
        for (const b of [store, granary]) {
          const { places, box, key } = view.buildings.get(b.id)!;
          const goods = Object.entries(b.stock).filter(([, units]) => units > 0);
          const free = places!.filter((pile) => !pile).length;
          for (const [good, units] of goods) {
            const mine = places!.flatMap((pile, i) => (pile?.good === good ? [i] : []));
            // What finds no place inside lies in a heap before the door, and its name is in the key.
            if (!mine.length && (free || !key.includes(good))) wrong.push(`${what}: no ${good}`);
            now[good] = mine.join();
            const holds = b.kind === 'store' ? 80 : 200;
            if (free && mine.length < Math.ceil(units / holds)) wrong.push(`${what}: too little ${good}`);
          }
          for (const pile of places!)
            if (pile && !b.stock[pile.good]) wrong.push(`${what}: ${pile.good} is gone and still there`);
          if (box.children.length < 1 + places!.filter(Boolean).length) wrong.push(`${what}: no pictures`);
        }
        const before = old;
        old = now;
        return { before, now };
      };
      Object.assign(store.stock, { pottery: 150, wood: 60 });
      Object.assign(granary.stock, { grain: 380 });
      look('first');
      // Another good comes, and one goes: the others stay where they are.
      store.stock.clay = 30;
      granary.stock.fish = 10;
      const more = look('more');
      for (const good of ['pottery', 'wood', 'grain'])
        if (more.before[good] !== more.now[good]) wrong.push(`${good} moved`);
      store.stock.wood = 0;
      Object.assign(store.stock, { wool: 20, cloth: 20 });
      const less = look('less');
      for (const good of ['pottery', 'clay', 'fish'])
        if (less.before[good] !== less.now[good]) wrong.push(`${good} moved later`);
      Object.assign(granary.stock, { grain: 100, bread: 20, beans: 20, pork: 20 });
      look('five foods');
      return wrong;
    });
    deepEqual(wrong, []);
  },
  'hills 75: a click on the small map brings that place to the middle, also on a hill': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      game.view.world.scale.set(2);
      step();
    });
    if (await page.evaluate(() => document.getElementById('small')!.hidden)) await page.keyboard.press('m');
    for (let turn = 0; turn < 4; turn++) {
      const point = await page.evaluate((quarter) => {
        game.view.turn = quarter;
        step();
        const box = document.querySelector('#small canvas')!.getBoundingClientRect();
        // The hill of the old kiln, turned as the map.
        const [x, y] = [49.5, 8.5];
        const [a, b] = [
          [x, y],
          [64 - y, x],
          [64 - x, 64 - y],
          [y, 64 - x],
        ][quarter];
        return [
          box.left + (box.width * (90 + ((a - b) * 86) / 64)) / 180,
          box.top + (box.height * (2 + ((a + b) * 43) / 64)) / 90,
        ];
      }, turn);
      await page.mouse.click(point[0], point[1]);
      const [far, up] = await page.evaluate(() => {
        step();
        const edge = (id: string) => {
          const box = document.getElementById(id)!;
          return box.hidden ? undefined : box.getBoundingClientRect();
        };
        const middle = [
          ((edge('guide')?.right ?? 0) + edge('tools')!.left) / 2,
          (edge('bar')!.bottom + edge('plans')!.top) / 2,
        ];
        const tile = game.view.tileUnder(game.town, middle[0], middle[1]);
        const { size, height } = game.town.map;
        return [
          Math.max(Math.abs((tile % size) - 49), Math.abs(Math.floor(tile / size) - 8)),
          height[8 * size + 49],
        ];
      });
      ok(up >= 3);
      ok(far <= 1, `turn ${turn}: ${far} tiles beside it`);
    }
  },
  'hills 76: the tracks of the carts go on over a ramp and before it': async () => {
    const page = await newTown();
    const without = await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size } = town.map;
      const column = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => (from + i) * size + 9);
      town.pave([...row(3, 24, 7), ...column(11, 23)]);
      game.setLens('busy');
      const { canvas } = view.app;
      const copy = Object.assign(document.createElement('canvas'), {
        width: canvas.width,
        height: canvas.height,
      });
      const pen = copy.getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        view.centre(town, 9, 16);
        step();
        view.app.render();
        pen.drawImage(canvas, 0, 0);
        return pen.getImageData(0, 0, copy.width, copy.height).data;
      };
      const streets = column(12, 22);
      town.busy.fill(0);
      const before = look();
      for (const tile of streets) town.busy[tile] = 1;
      const after = look();
      const scale = copy.width / canvas.clientWidth;
      const { height } = town.map;
      return streets.flatMap((tile) => {
        const y = Math.floor(tile / size);
        // Somewhere between the two levels of a ramp.
        const [sx, sy] = at(9, y);
        let changed = 0;
        for (let dy = -40; dy <= 40; dy++)
          for (let dx = -12; dx <= 12; dx++) {
            const i = (Math.round((sy + dy) * scale) * copy.width + Math.round((sx + dx) * scale)) * 4;
            if (before[i] !== after[i]) changed++;
          }
        return changed > 100 ? [] : [`row ${y}, level ${height[tile]}: ${changed}`];
      });
    });
    deepEqual(without, []);
  },
  'hills 77: a click on a hill does not choose what stands behind it': async () => {
    const page = await newTown();
    const found = await page.evaluate(() => {
      (game as unknown as { open(map: string, fresh: boolean): void }).open('heights', true);
      game.setSpeed(0);
      const { town, view } = game;
      const { size } = town.map;
      town.pave([9 * size + 22, 8 * size + 22]);
      const well = town.place('well', 23, 8)!;
      const chosen = [0, 2].map((turn) => {
        view.turn = turn;
        view.centre(town, 23.5, 8.5);
        step();
        const [x, y] = at(23, 8);
        const { width, height } = view.app.screen;
        // at() knows only the first side. The well is in the middle of the screen.
        const point = turn ? [width / 2, height / 2 - 14] : [x, y - 14];
        return view.buildingUnder(town, point[0], point[1])?.id;
      });
      return { chosen, well: well.id };
    });
    deepEqual(found.chosen, [undefined, found.well]);
  },
  'picture 60: who walks in the picture never jumps and looks where he goes': async () => {
    const page = await newTown();
    const wrong = await page.evaluate(() => {
      const { town, view } = freeTown();
      town.state.tick = 12 * 840 + 100;
      town.pave(row(3, 24, 26));
      const { size } = town.map;
      const ready = (kind: Parameters<Town['place']>[0], x: number, y: number) =>
        Object.assign(town.place(kind, x, y)!, { site: 0 });
      ready('sheep', 24, 22).season = { since: 0, worked: 99, given: 0 };
      for (const x of [5, 8, 11, 14, 17, 20]) Object.assign(ready('plot', x, 25), { live: true, floors: 1 });
      town.rebuild();
      // The sides of a tile in the order of the headings: see SIDES in src/view/camera.ts.
      const sides = [
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 0],
      ];
      const wrong = new Set<string>();
      const last = new Map<string, { x: number; y: number }>();
      let walked = 0;
      for (const [x, y] of [
        [24, 24],
        [40, 44],
      ]) {
        view.centre(town, x, y);
        last.clear();
        for (let i = 0; i < 1500; i++) {
          // The clock of the town stays in the same week.
          town.state.tick = 12 * 840 + 100 + (i % 9);
          step(50);
          for (const [key, one] of view.life.creatures) {
            const old = last.get(key);
            last.set(key, { x: one.x, y: one.y });
            if (!old || one.seen !== view.life.frame || /^(bird|ship)/.test(key)) continue;
            const [dx, dy] = [one.x - old.x, one.y - old.y];
            const far = Math.hypot(dx, dy);
            if (far < 1e-6) continue;
            walked += far;
            if (far > 0.2) wrong.add(`${key} jumps ${far.toFixed(2)}`);
            const [sx, sy] = sides[(Number(one.pose.slice(-1)) + 4 - view.turn) % 4];
            // In a corner one picture may show the way before it.
            if (/_walk_/.test(one.pose) && dx * sx + dy * sy < -0.01) wrong.add(`${key} walks backwards`);
          }
        }
      }
      // A boat on its way over the water: small steps, and a bow that never turns about at once.
      const water = Array.from({ length: 9 }, (_, i) => 38 * size + 14 + i);
      const boat = { id: 9999, job: 'boat' as const, bld: 1, path: water, i: 0, t: 0, wait: 0 };
      town.state.walkers = [boat];
      view.centre(town, 18, 38);
      let [px, heading] = [Number.NaN, -1];
      for (let i = 0; i < 9 * 16 - 20; i++) {
        boat.t = i % 16;
        boat.i = Math.floor(i / 16);
        view.draw(town, performance.now() + 1e6 + i * 50, 0, `boat ${i}`);
        const { box, pose } = view.figures.get(boat.id)!;
        if (!box.visible || !pose.startsWith('Pboat_row')) wrong.add('no boat');
        if (Math.abs(box.x - px) > 12) wrong.add('the boat jumps');
        const now = Number(pose.slice(-1));
        if (heading >= 0 && (now - heading + 4) % 4 === 2) wrong.add('the boat turns about');
        [px, heading] = [box.x, now];
      }
      return walked > 5 ? [...wrong] : ['nobody walked'];
    });
    deepEqual(wrong, []);
  },
};

// ---------- docs/review/12-codex-free-play-review.md ----------
/** From the title into a new town of free play, past its card, with the clock on pause. */
async function newFreeTown(page: Page, map = 'arretium-open') {
  await openPlace(page, map);
  await page.click(`[data-do=free-fresh][data-map=${map}]`);
  await page.evaluate(() => {
    act('next-card');
    game.setSpeed(0);
  });
}
Object.assign(
  checks,
  eveningChecks(() => newTown({ viewport: { width, height } })),
  patronChecks(() => newTown({ viewport: { width, height } })),
  fishChecks(newTown),
  subjectChecks(
    () => newTown({ viewport: { width: 1440, height: 900 } }),
    async (page) => {
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      await reload(page);
      await goOn(page);
      await page.evaluate(() => game.refresh());
    },
  ),
  squareChecks(newTown, async () => {
    const page = await open(await newVisitor({ viewport: { width: 1440, height: 900 } }));
    await beginSaga(page);
    return page;
  }),
  talkChecks(newTown),
  touchChecks(newTown),
  mendedChecks(newTown),
  godChecks(() => newTown({ viewport: { width, height } })),
  warChecks(() => newTown({ viewport: { width, height } })),
  eliteChecks(() => newTown({ viewport: { width, height } })),
  greatChecks(() => newTown({ viewport: { width, height } })),
  snowChecks(() => newTown({ viewport: { width, height } })),
);

Object.assign(checks, {
  'free play 65: "Continue" never makes a town, and the title follows the other window': async () => {
    const visitor = await newVisitor();
    const page = await open(visitor);
    await newFreeTown(page);
    await page.evaluate(() => {
      game.town.pave(row(3, 24, 16));
      // The first of January.
      game.town.state.tick = 10 * 840;
      step();
    });
    await toTitle(page);
    await openPlace(page, 'arretium-open');
    const before = [await saved(page, 'free-arretium-open'), await saved(page, 'january-arretium-open')];
    ok(before[1].length > 100);
    // Another version writes the save while the list is open. This window hears nothing of its own changes.
    await page.evaluate(() => {
      const key = 'senate-save-free-arretium-open';
      localStorage.setItem(key, localStorage.getItem(key)!.replace('"version":2', '"version":3'));
    });
    await page.click('#screen-places section [data-do=free-play]');
    equal(await screenNow(page), 'screen-places');
    equal(await saved(page, 'free-arretium-open'), before[0].replace('"version":2', '"version":3'));
    equal(await saved(page, 'january-arretium-open'), before[1]);
    ok((await words(page, '#screen-places > section')).includes('another version'));
    equal(await page.locator('[data-do=free-play]').count(), 0);
    // A script opens no new town in its place either.
    await page.evaluate(() => (game as unknown as { open(map: string): void }).open('arretium-open'));
    equal(await screenNow(page), 'screen-title');
    equal(await saved(page, 'january-arretium-open'), before[1]);

    // A second window plays the other map. The button opens what it says, and never the other town by surprise.
    await page.evaluate((text) => localStorage.setItem('senate-save-free-arretium-open', text), before[0]);
    await reload(page);
    ok((await words(page, '[data-do=continue]')).includes('January'));
    const other = await open(visitor);
    await newFreeTown(other, 'river-mouth');
    await other.evaluate(() => {
      while (game.town.state.tick < 14 * 840) game.town.step();
      step();
    });
    await page.waitForFunction(
      () => document.querySelector('[data-do=continue]')!.textContent.includes('May'),
      undefined,
      { polling: 50 },
    );
    await press(page, 'continue');
    deepEqual(await page.evaluate(() => [game.town.map.key, Math.floor(game.town.state.tick / 840)]), [
      'river-mouth',
      14,
    ]);
  },
  'orders 66: Undo takes back an order, and the store stays': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      Object.assign(town.place('store', 9, 21)!, { site: 0 });
      town.rebuild();
      turnPage('goods');
    });
    await page.locator('#ledger tr[data-good=fish]').click();
    await page.locator('#ledger [data-partner=pisae]').check();
    await page.locator('#ledger [data-partner=cortona]').check();
    const now = () =>
      page.evaluate(() => {
        const { pisae, cortona } = game.town.state.freePlay!.trade.orders;
        const stores = game.town.state.blds.filter((b) => b.kind === 'store').length;
        return [pisae.fish?.kind, cortona.fish?.kind, stores];
      });
    deepEqual(await now(), ['none', 'sell', 1]);
    await page.keyboard.press('Control+z');
    deepEqual(await now(), ['buy', 'none', 1]);
    // The page is still open and says so.
    ok(await page.locator('#ledger [data-partner=pisae]').isChecked());
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    equal((await now())[2], 0);
  },
  'mouse 67: after Home the preview stands under the pointer': async () => {
    const page = await newTown();
    const spot = await page.evaluate(() => {
      freeTown();
      game.view.centre(game.town, 14, 24);
      game.setTool('well');
      step();
      return at(16, 25);
    });
    await page.mouse.move(...spot);
    const ghost = () =>
      page.evaluate(() => {
        const { ghost: one } = game.view.hints as { ghost?: { x: number; y: number } };
        return [one?.x, one?.y];
      });
    const before = await ghost();
    await page.keyboard.press('Home');
    const after = await ghost();
    ok(String(before) !== String(after));
    // The same as when the mouse comes back to this point.
    await page.mouse.move(spot[0] + 200, spot[1]);
    await page.mouse.move(...spot);
    deepEqual(after, await ghost());
  },
  'keys 68: a field keeps its own Undo, and Space presses a switch': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      freeTown();
      game.town.place('store', 9, 21);
    });
    const before = await streets(page);
    await page.keyboard.press('t');
    await page.keyboard.type('gra');
    await page.keyboard.press('Control+z');
    equal(await streets(page), before);
    await page.keyboard.press('Escape');
    await page.evaluate(() => turnPage('goods'));
    await page.locator('#ledger tr[data-good=fish]').click();
    const box = page.locator('#ledger [data-partner=cortona]');
    await box.focus();
    await page.keyboard.press(' ');
    ok(await box.isChecked());
    ok(
      await page.evaluate(
        () => document.querySelector('#bar [data-speed="0"][aria-pressed="true"]') !== null,
      ),
    );
  },
  'mouse 69: a warning comes before the lesson about Shift': async () => {
    const page = await newTown();
    const places = await page.evaluate(() => {
      const { town, view } = freeTown();
      view.centre(town, 14, 24);
      step();
      // Two wells, and not one more.
      town.state.money = town.creditLimit + 45;
      game.setTool('well');
      return [at(14, 25), at(16, 25), at(18, 25)];
    });
    await page.mouse.click(...places[0]);
    await page.keyboard.press('c');
    await page.mouse.click(...places[1]);
    equal(await words(page, '#tip'), 'Hold Shift to place more');
    await page.keyboard.press('c');
    await page.keyboard.down('Shift');
    await page.mouse.click(...places[2]);
    await page.keyboard.up('Shift');
    equal(await words(page, '#tip'), '15 coins short');
    // The end of the lesson does not take it away.
    await page.waitForTimeout(4200);
    equal(await words(page, '#tip'), '15 coins short');
  },
  'ledger 70: each food has its own months, and half a load counts': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      const granary = town.place('granary', 12, 21)!;
      Object.assign(granary, { site: 0, stock: { fish: 50, beans: 40 } });
      Object.assign(town.place('plot', 8, 25)!, { site: 0, live: true, floors: 1 });
      town.state.blds.find((b) => b.kind === 'family')!.stock.grain = 0;
      town.state.flows.grain.used[11] = 12;
      const { trade } = town.state.freePlay!;
      trade.done.pisae.bought.grain = 10;
      trade.done.cortona.sold.fish = 10;
      town.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 });
      town.setTrade('cortona', 'fish', { kind: 'sell', loads: 2 });
      town.rebuild();
      turnPage('goods');
    });
    const cells = (good: string) => page.locator(`#ledger tr[data-good=${good}] td`).allInnerTexts();
    deepEqual((await cells('grain')).slice(0, 2), ['0', '0 months']);
    ok((await cells('grain'))[3].startsWith('0.5 of '));
    ok((await cells('fish'))[3].startsWith('0.5 of '));
    ok((await words(page, '#ledger tfoot')).includes('0.5 of '));
  },
  'food 71: the land feeds as many as the hands bring in': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.pave(row(33, 24, 2));
      for (let i = 0; i < 11; i++)
        Object.assign(town.place('plot', 9 + 2 * i, 25)!, { live: true, floors: i < 2 ? 2 : 1 });
      town.pave(Array.from({ length: 9 }, (_, i) => (24 + i) * town.map.size + 34));
      // A town from before the farmhouses: there the policy leaves wheat on the field.
      delete town.state.freePlay!.fields;
      Object.assign(town.place('farm', 35, 31)!, { site: 0 });
      town.setPolicy({ harvest: 'work' });
      town.rebuild();
      turnPage('food');
    });
    // Half of the wheat stays on the field, and a little more is lost on every field.
    ok((await words(page, '#ledger')).includes('90 of 130 people'));
  },
  'free play 72: the guide says where a tool lies, and wants a street first': async () => {
    const page = await newTown();
    await toTitle(page);
    await newFreeTown(page);
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(3, 24, 26));
      town.state.freePlay!.seen.push(
        ...['street', 'plots', 'well', 'food', 'store'].map((id) => `step-${id}`),
      );
      for (let i = 0; i < 6; i++) Object.assign(town.place('plot', 9 + 2 * i, 25)!, { at: { water: 1 } });
      for (const [kind, x, y] of [
        ['well', 21, 25],
        ['food', 22, 25],
        ['store', 12, 21],
      ] as const)
        Object.assign(town.place(kind, x, y)!, { site: 0 });
      town.state.blds.find((b) => b.kind === 'family')!.staffed = true;
      game.refresh();
    });
    const offers = await page.locator('#guide [data-do=offer]').allInnerTexts();
    equal(offers.length, 3);
    // As in the list on the right.
    ok(offers[1].includes('Sheepfold') && offers[1].includes('Work'), offers[1]);
    ok(offers[0].includes('Food'), offers[0]);
    // The oaks lie off the street.
    await page.click('#guide [data-tool=pigs]');
    equal(await page.evaluate(() => game.tool), 'street');
    ok((await words(page, '#guide .task')).includes('Draw a street first'));
    // The meadow does not.
    await page.click('#guide [data-tool=sheep]');
    equal(await page.evaluate(() => game.tool), 'sheep');
    ok((await words(page, '#guide .task')).includes('Now place the sheepfold'));
    const mark = await page.evaluate(() =>
      Number(document.querySelector<HTMLElement>('#guide [data-tool=sheep]')!.dataset.place),
    );
    equal(
      await page.evaluate((tile) => !!game.town.place('sheep', tile % 64, Math.floor(tile / 64)), mark),
      true,
    );
    // Then the sale: one click opens the row of the wool, before the first shearing.
    await page.evaluate(() => {
      game.town.state.freePlay!.seen.push('step-land', 'step-work');
      for (const b of game.town.state.blds)
        if (b.kind === 'plot') Object.assign(b, { live: true, floors: 1 });
      game.setTool('hand');
      game.town.rebuild();
      game.refresh();
    });
    equal(await words(page, '#guide .task'), 'Open Goods and trade. Sell your wool.');
    await page.click('#guide [data-do=guide-page]');
    equal(await page.locator('#ledger [data-partner=pisae][data-good=wool]').count(), 1);
  },
  'panels 73: a waiting workshop pays no wages, and carts at the door have an answer': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town, view } = freeTown();
      const home = town.place('plot', 9, 25)!;
      for (let i = 1; i < 9; i++)
        Object.assign(town.place('plot', 9 + 2 * i, 25)!, { live: true, floors: 2 });
      const kiln = town.place('kiln', 12, 22)!;
      Object.assign(home, { live: true, floors: 3, q: 2 });
      for (const b of town.state.blds) b.site = 0;
      town.rebuild();
      while (!kiln.staffed) town.step();
      view.chosen = { bld: kiln.id };
      game.refresh();
    });
    ok((await words(page, '#info')).includes('No wages until then'));
    await page.evaluate(() => {
      const { town, view } = game;
      const home = town.state.blds.find((b) => b.kind === 'plot')!;
      // It lacks nothing but a quiet street.
      Object.assign(home, {
        live: true,
        floors: 3,
        q: 3,
        hungry: 0,
        cloth: 9,
        meals: ['bread', 'bread', 'fish'],
      });
      Object.assign(home.got, { food: 9, bread: 9, goods: 9, watch: 9, yard: 9 });
      const well = town.place('well', 28, 25)!;
      Object.assign(well, { kind: 'fountain', site: 0 });
      town.rebuild();
      Object.assign(home.at, { water: well.id, shrine: 1, baths: 1 });
      town.busy.fill(1);
      view.chosen = { bld: home.id };
      game.refresh();
    });
    ok((await words(page, '#info .cause')).includes('side street'), await words(page, '#info .cause'));
    await page.click('#info [data-do=lens]');
    equal(await page.evaluate(() => game.view.lens), 'busy');
  },
  'mouse 74: a click on any part of a barge selects it': async () => {
    const page = await newTown();
    const part = await page.evaluate(async (palette) => {
      const { view } = game;
      (game as unknown as { open(map: string, fresh: boolean): void }).open('river-mouth', true);
      const { town } = game;
      const { size } = town.map;
      const path = Array.from({ length: 6 }, (_, i) => 41 * size + 14 + i);
      const barge = { id: 9999, job: 'barge' as const, bld: 1, path, i: 2, t: 0, wait: 0, units: 20 };
      let least = 1;
      // Its first picture calls for the theme.
      town.state.walkers = [{ ...barge, path }];
      view.centre(town, 16, 41);
      view.draw(town, performance.now() + 1e6, 0, 'the first barge');
      await artIsHere();
      for (const way of [path, [...path].reverse()])
        for (let turn = 0; turn < 4; turn++) {
          town.state.walkers = [{ ...barge, path: way }];
          view.turn = turn;
          view.centre(town, 16, 41);
          view.draw(town, performance.now() + 1e6 + turn, 0, `barge ${turn} ${way[0]}`);
          const { box, bodies } = view.figures.get(barge.id)!;
          const [body] = bodies;
          const { frame, source } = body.texture as unknown as {
            frame: { x: number; y: number; width: number; height: number };
            source: { resource: CanvasImageSource };
          };
          const { width, height } = frame;
          const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
          pen.drawImage(source.resource, frame.x, frame.y, width, height, 0, 0, width, height);
          const { data } = pen.getImageData(0, 0, width, height);
          let [solid, found] = [0, 0];
          for (let i = 0; i < width * height; i++) {
            // The red byte is the palette index.
            if (palette[data[i * 4]]![3]! < 250) continue;
            solid++;
            const { world } = view;
            const x = world.x + (box.x + (i % width) - body.pivot.x) * world.scale.x;
            const y = world.y + (box.y + Math.floor(i / width) - body.pivot.y) * world.scale.y;
            if (view.walkerUnder(town, x, y)?.id === barge.id) found++;
          }
          least = Math.min(least, solid ? found / solid : 0);
        }
      return least;
    }, palette);
    ok(part > 0.98, String(part));
  },
  'bridge 93: a cart stands between the rails, and a click on the deck picks the bridge': async () => {
    const page = await open(await newVisitor());
    const seen = await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size } = town.map;
      // Four tiles of river below the first streets, see src/data/maps/arretium.ts.
      const [x, y, width] = [31, 35, 4];
      const [from, to] = [y * size + x, (y + width + 1) * size + x];
      const way = Array.from({ length: width + 2 }, (_, i) => from + i * size);
      const state = { ticksLeft: 0, staffed: true, closed: false, laid: [], month: 0, carts: 0, people: 0 };
      town.state.freePlay!.crossings = [{ id: 9000, kind: 'timberHigh', from, to, ...state }];
      for (const tile of way) town.state.roads[tile] = 1;
      town.rebuild(true);
      const cart = {
        id: 9001,
        bld: 0,
        job: 'cart',
        path: way,
        i: 2,
        t: 4,
        wait: 0,
        units: 20,
        carry: 'pottery',
      };
      town.state.walkers.push(cart as never);
      const sides = [];
      for (let turn = 0; turn < 4; turn++) {
        view.centre(town, x, y + 2);
        step();
        step();
        const [px, py] = at(x, y + 2);
        const figure = view.figures.get(9001)!;
        if (!turn) sides.push(view.crossingUnder(town, px, py - 2 * 36)?.id);
        // The whole cart is hidden, because its columns show.
        sides.push(figure.bodies.some((body) => body.visible));
        view.rotate(town, 1);
      }
      return sides;
    });
    deepEqual(seen, [9000, false, false, false, false]);
  },
  'aqueduct 101: a cart goes through an arch, a click on the arches picks the aqueduct, and they fade before the hand':
    async () => {
      const page = await open(await newVisitor());
      const seen = await page.evaluate(async () => {
        const { town, view } = freeTown();
        const { size, height } = town.map;
        // The tower stands near the first streets, and the great spring on the ridge: see src/data/maps/valley.ts.
        const [x, y] = [26, 17];
        for (const b of town.state.blds) if (b.kind === 'conduit') b.work!.done = 2;
        for (const row of [y, y + 1]) town.state.roads[row * size + x + 2] = 1;
        town.rebuild(true);
        const b = town.place('aqueduct', x, y, 7 * size + 56)!;
        Object.assign(b, { site: 0 });
        b.work!.done = 5;
        // A street straight through an arch that is two levels high.
        const line = b.line!;
        const place = line.findIndex(
          (tile, i) =>
            height[line[0]] - height[tile] === 2 && line[i + 1] === tile - 1 && line[i - 1] === tile + 1,
        );
        const way = Array.from({ length: 7 }, (_, i) => line[place] + (i - 3) * size);
        for (const tile of way) town.state.roads[tile] = 1;
        town.rebuild();
        town.state.walkers.push({
          ...{ id: 9001, bld: 0, job: 'cart', path: way, i: 3, t: 0, wait: 0, units: 20, carry: 'pottery' },
        } as never);
        const [tx, ty] = [line[place] % size, Math.floor(line[place] / size)];
        // Its sheet waits until a town asks for it.
        const isPicked = () => {
          view.centre(town, tx, ty);
          step();
          const { px, py } = view.aqueducts.get(b.id)!.links[place];
          const up = height[line[place]] * 36 + 2 * 36 + 6;
          return !!view.aqueductUnder(town, view.world.x + px, view.world.y + py - up);
        };
        for (let i = 0; i < 100 && !isPicked(); i++) await new Promise((done) => setTimeout(done, 20));
        const sides = [];
        for (let turn = 0; turn < 4; turn++) {
          view.centre(town, tx, ty);
          step();
          step();
          const link = view.aqueducts.get(b.id)!.links[place];
          const [px, py] = [view.world.x + link.px, view.world.y + link.py - height[line[place]] * 36];
          // The channel above the arch, with the ground of the arch at py.
          const picked = view.buildingUnder(town, px, py - 2 * 36 - 6)?.id === b.id;
          // Through the open arch you see the street, beside the inner wall of a pier.
          const isOpen = [-12, -6, 0, 6, 12].some((dx) => !view.aqueductUnder(town, px + dx, py - 8));
          sides.push([picked, isOpen, view.figures.get(9001)!.bodies.some((body) => body.visible)]);
          view.rotate(town, 1);
        }
        // A house just behind the arches. They become clear in some pictures.
        const alpha = () => view.aqueducts.get(b.id)!.links[place].near.alpha;
        const before = alpha();
        view.hints.ghost = { kind: 'well', x: tx, y: ty - 1, bad: false };
        for (let i = 0; i < 40; i++) step();
        const after = alpha();
        return { sides, before, isClear: after < 0.7 };
      });
      deepEqual(seen, { sides: Array(4).fill([true, true, false]), before: 1, isClear: true });
    },
  'bridge 96: the card names the crops and the vines that go for the crossing and its street': async () => {
    const page = await open(await newVisitor());
    await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size } = town.map;
      town.rules.vines = true;
      town.pave(Array.from({ length: 11 }, (_, i) => (24 + i) * size + 31));
      const plant = (y: number) => [y * size + 31, { plant: 'vine', press: 0, since: 0 }];
      // One on the far bank itself, and one below the street behind it.
      town.state.freePlay!.groves = Object.fromEntries([plant(40), plant(41)]);
      town.rebuild();
      view.centre(town, 31, 36);
      game.setTool('street');
      step();
    });
    const move = async (y: number, press: 'down' | 'up') => {
      const [px, py] = await page.evaluate((b) => at(31, b), y);
      await page.mouse.move(px!, py!, { steps: 6 });
      await page.mouse[press]();
      await page.evaluate(() => step());
    };
    await move(34, 'down');
    await move(42, 'up');
    const card = await words(page, '#crossing');
    ok(card.includes('2 tiles of vines go'), card);
    equal(await grovesOf(page), 2);
    await page.click('[data-do=build-crossing]');
    equal(await grovesOf(page), 0);
  },
  'bridge 95: every way over the water keeps its name beside the longest price': async () => {
    const page = await open(await newVisitor());
    const rows = (Object.keys(CROSSING_NAMES) as CrossingKind[]).map((kind) => [
      CROSSING_NAMES[kind],
      CROSSING_CARD.coins(1888),
      CROSSING_CARD.passes[kind],
      [CROSSING_CARD.stone(18.8), CROSSING_CARD.wood(18.8), CROSSING_CARD.months(18)].join(', '),
    ]);
    const tooWide = await page.evaluate((all) => {
      document.querySelector('dialog[open]')!.remove();
      const box = document.getElementById('crossing')!;
      box.hidden = false;
      box.innerHTML = `<div class="offers">${all.map(([a, b, c, d]) => `<button class="flat"><b>${a}</b><b>${b}</b><small>${c}</small><small>${d}</small></button>`).join('')}</div>`;
      return [...box.querySelectorAll('b, small')]
        .filter((one) => one.scrollWidth > one.clientWidth && getComputedStyle(one).display !== 'inline')
        .map((one) => one.textContent);
    }, rows);
    deepEqual(tooWide, []);
  },
  'bridge 94: a street pulled over the river gives a card, and a click builds what it shows': async () => {
    const page = await open(await newVisitor());
    await page.evaluate(() => {
      const { town, view } = freeTown();
      town.pave(Array.from({ length: 11 }, (_, i) => (24 + i) * 64 + 31));
      // The free river is four tiles wide there.
      view.centre(town, 31, 36);
      game.setTool('street');
      step();
    });
    const move = async (x: number, y: number, press?: 'down' | 'up') => {
      const [px, py] = await page.evaluate(([a, b]) => at(a!, b!), [x, y]);
      await page.mouse.move(px, py, { steps: 6 });
      if (press) await page.mouse[press]();
      await page.evaluate(() => step());
    };
    const card = async () =>
      (await page.locator('#crossing').isHidden()) ? '' : await words(page, '#crossing');
    const now = () =>
      page.evaluate(() => {
        const { state } = game.town;
        return [state.money, state.roads.filter(Boolean).length, state.freePlay!.crossings?.length ?? 0];
      });
    const before = await now();
    await move(31, 34, 'down');
    await move(31, 37);
    equal(await words(page, '#tip'), 'Pull on to the other bank');
    ok((await words(page, '#notice')).includes('other bank'));
    await move(31, 41);
    ok((await card()).includes('4 tiles'), await card());
    ok(await page.evaluate(() => !!game.view.hints.crossing));
    // He lets go: nothing is paid yet, and the card waits.
    await page.mouse.up();
    deepEqual(await now(), before);
    // There is no wood, so the ferry is the first thing that is possible.
    equal(await words(page, '#crossing [aria-pressed=true] b:first-child'), 'Ferry');
    // And no stone, but the card says what stone would give.
    equal(await page.locator('#crossing .offers button:disabled').count(), 3);
    ok((await words(page, '#crossing [data-kind=stone]')).includes('No bay gives way'));
    // Escape lets go of the card and not of the street.
    await page.keyboard.press('Escape');
    equal(await card(), '');
    equal(await page.evaluate(() => game.tool), 'street');
    await move(31, 34, 'down');
    await move(31, 41, 'up');
    await page.click('[data-do=build-crossing]');
    await page.evaluate(() => step());
    equal((await now())[2], 1);
    equal(await card(), '');
    // The panel: its workers, the way round, and Remove.
    await page.keyboard.press('Escape');
    const [x, y] = await page.evaluate(() => at(31, 38));
    await page.mouse.click(x!, y!);
    await page.evaluate(() => step());
    const panel = await words(page, '#info');
    for (const part of ['Ferry', 'Hands', 'Without it', 'Close', 'Remove']) ok(panel.includes(part), panel);
    await press(page, 'undo');
    deepEqual(await now(), before);
    equal(await page.locator('#info').isHidden(), true);
  },
  'speed 75: a remembered speed 10 never comes into the story': async () => {
    const page = await newTown();
    await page.evaluate(() => void freeTown());
    const pressed = () =>
      page.evaluate(() => document.querySelector('#bar [data-speed][aria-pressed="true"]')?.textContent);
    await page.evaluate(() => game.setSpeed(10));
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    equal(await pressed(), '10×');
    await toTitle(page);
    await storyAgain(page);
    await press(page, 'lose-town');
    await page.evaluate(() => {
      while (topScreen() === 'screen-cards') act('next-card');
      document.querySelector<HTMLButtonElement>('#bar [data-speed="0"]')!.click();
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await page.keyboard.press('Space');
    equal(await pressed(), '1×');
    // Also when somebody asks for it.
    await page.evaluate(() => game.setSpeed(10));
    equal(await pressed(), '1×');
  },
  'speed 76: a family leaving at either speed keeps the player’s choice': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const speeds: number[] = [];
      const speed = () =>
        Number.parseInt(
          document.querySelector('#bar [data-speed][aria-pressed=true]')?.textContent ?? '0',
          10,
        );
      const leave = (town: Town) => {
        const home = town.state.blds.find((b) => b.kind === 'plot' && b.live)!;
        Object.assign(home, { live: false, floors: 0 });
        town.news.push({ what: 'down', id: home.id });
        step(16);
        speeds.push(speed());
      };
      for (let round = 0; round < 2; round++) {
        const { town } = freeTown();
        for (const x of [15, 18, 21]) Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1 });
        town.rebuild();
        // The first town loses one at speed 1. The second town is another one in the same month.
        if (!round) {
          game.setSpeed(1);
          leave(town);
        }
        game.setSpeed(10);
        leave(town);
      }
      return speeds;
    });
    deepEqual(seen, [1, 10, 10]);
  },
  'bar dates: each month clears Pause and the buttons stay in place': async () => {
    const page = await newTown();
    await page.evaluate(() => void freeTown());
    const dates = [-23, -17, -9].flatMap((year) =>
      MONTH_NAMES.map((month, i) => ({
        text: dateName(month, year),
        tick: ((year - FREE_PLAY_START.year) * 12 + i + 1 - FREE_PLAY_START.month) * MONTH,
      })),
    );
    for (const width of [900, 1080, 1081, 1279, 1280, 1440]) {
      await page.setViewportSize({ width, height: 640 });
      const wrong = await page.evaluate((dates) => {
        let positions: number[] | undefined;
        return dates.flatMap(({ tick, text }) => {
          game.town.state.tick = tick;
          game.refresh();
          const date = document.querySelector('#bar .date strong')!;
          // A narrow box can still paint its text over the next button.
          const ink = document.createRange();
          ink.selectNodeContents(date);
          const pause = document.querySelector('#bar [data-speed="0"]')!.getBoundingClientRect();
          const gap = pause.left - ink.getBoundingClientRect().right;
          const left = [...document.querySelectorAll('#bar button')].map(
            (b) => b.getBoundingClientRect().left,
          );
          positions ??= left;
          const steady = left.every((x, i) => x === positions![i]);
          return date.textContent === text && gap >= 8 && steady ? [] : [{ text, gap, steady }];
        });
      }, dates);
      deepEqual(wrong, [], `bar at ${width}px`);
    }
  },
  'bar 77: in a small window a click on a speed never opens a page': async () => {
    for (const [width, height] of [
      [720, 480],
      [800, 600],
      [900, 640],
      [1280, 800],
    ]) {
      const page = await newTown({ viewport: { width: width!, height: height! } });
      const wrong = await page.evaluate(() => {
        freeTown().town.state.money = 1005219;
        game.refresh();
        return [...document.querySelectorAll('#bar [data-speed], #bar .more button')].flatMap((button) => {
          const { left, top, width: w, height: h } = button.getBoundingClientRect();
          const hit = document.elementFromPoint(left + w / 2, top + h / 2);
          return hit && button.contains(hit) ? [] : [button.textContent || button.getAttribute('title')];
        });
      });
      deepEqual(wrong, [], `${width} x ${height}`);
    }
  },
  'picture 78: a kiln without clay shows no fire while the town stands still': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = freeTown();
      const kiln = Object.assign(town.place('kiln', 9, 25)!, { site: 0 });
      town.rebuild();
      const look = () => {
        kiln.staffed = true;
        view.centre(town, 10, 26);
        step(300);
        const picture = view.buildings.get(kiln.id)!;
        const smoke = view.smoke.get(kiln.id)?.visible ?? false;
        return [picture.state, picture.key.includes('kiln_fire'), !!picture.worker, smoke].join(' ');
      };
      game.setSpeed(1);
      kiln.fire = { ticksLeft: 600 };
      look();
      const looks = [look()];
      // The firing ends in the moment of the pause.
      kiln.fire = undefined;
      kiln.stock = {};
      game.setSpeed(0);
      look();
      looks.push(look());
      // The town goes on. Four seconds of work are not given back.
      game.setSpeed(1);
      looks.push(look());
      // Closed and opened again.
      kiln.fire = { ticksLeft: 600 };
      look();
      game.setSpeed(0);
      kiln.fire = undefined;
      kiln.paused = true;
      looks.push(look());
      kiln.paused = false;
      looks.push(look());
      return looks;
    });
    const waits = 'waits false false false';
    deepEqual(seen, ['works true true true', waits, waits, 'paused false false false', waits]);
  },
  'picture 79: what somebody carries shows, and goes when he has put it down': async () => {
    const page = await newTown();
    const wrong = await page.evaluate(() => {
      const { town, view } = freeTown();
      for (const x of [5, 8, 11])
        Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1, site: 0 });
      const path = row(4, 24, 9);
      const walkers = [1, 2, 3, 4, 5, 6].flatMap((n) => [
        { id: 9000 + n, job: 'hand' as const, bld: 0, path, i: n, t: 0, wait: 0, carry: 'grain' as const },
        { id: 9100 + n, job: 'woodman' as const, bld: 0, path, i: n, t: 0, wait: 0, carry: 'wood' as const },
      ]);
      const wrong = new Set<string>();
      view.centre(town, 8, 24);
      for (const units of [0, 20, 0]) {
        town.state.walkers = walkers.map((w) => ({ ...w, units, ...(units && { left: 1 }) }));
        step(16);
        for (const w of town.state.walkers) {
          const { parts } = view.figures.get(w.id)!;
          // An ox pulls the trunk home, and walks with empty ropes on the way out.
          const isLoaded = /^(sack|oxcart_drag)/.test(parts[0]!);
          if (isLoaded !== units > 0) wrong.add(`${w.job} with ${units}: ${parts[0]}`);
        }
      }
      return [...wrong];
    });
    deepEqual(wrong, []);
  },
  'picture 80: a sign is small at each zoom, and loud only under the pointer': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = freeTown();
      Object.assign(town.place('plot', 8, 25)!, { live: true, floors: 1, site: 0 });
      const shop = Object.assign(town.place('food', 12, 25)!, { site: 0 });
      town.rebuild();
      shop.staffed = false;
      const wides = [1, 2].map((zoom) => {
        view.world.scale.set(zoom);
        view.centre(town, 12, 25);
        game.refresh();
        step(300);
        const [sign] = view.layers.signs.children;
        return sign ? Math.round(sign.getBounds().width) : 0;
      });
      const quiet = view.marks.signs;
      view.hints = { over: shop.id };
      view.marks.key = '';
      step(300);
      return { wides, isLouder: quiet !== view.marks.signs && view.marks.signs.includes('"isLoud":true') };
    });
    for (const wide of seen.wides) ok(wide > 18 && wide < 30, JSON.stringify(seen));
    ok(seen.isLouder);
  },
  'picture 81: at a forester that works there is always somebody': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town, view } = freeTown();
      for (const x of [5, 8, 11, 14, 17, 20])
        Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1, site: 0 });
      const hut = Object.assign(town.place('forester', 9, 22)!, { site: 0 });
      town.rebuild();
      let empty = 0;
      for (let i = 0; i < 60; i++) {
        hut.staffed = true;
        hut.stock = {};
        view.centre(town, 10, 23);
        step(300);
        const crew = [...view.life.creatures.keys()].filter((key) => key.startsWith(`crew ${hut.id} `));
        if (view.buildings.get(hut.id)!.state === 'works' && !crew.length) empty++;
      }
      return { empty, state: view.buildings.get(hut.id)!.state };
    });
    deepEqual(seen, { empty: 0, state: 'works' });
  },
  'voices 90: a second click on somebody walks along, and any move of the map ends it': async () => {
    const page = await newTown();
    /** Puts one person on a long street, and gives his place on the screen. */
    const place = await page.evaluate(() => {
      const { town, view } = game;
      town.pave(row(3, 24, 40));
      const home = town.place('plot', 8, 25)!;
      Object.assign(home, { live: true, floors: 1, q: 1 });
      const path = row(10, 24, 30);
      town.state.walkers = [{ id: town.state.next++, job: 'mover', bld: home.id, path, i: 0, t: 0, wait: 0 }];
      view.centre(town, 14, 24);
      step();
      const { x, y } = view.figures.get(town.state.walkers[0].id)!.box;
      return [view.world.x + x, view.world.y + y - 14] as [number, number];
    });
    await page.mouse.click(...place);
    ok((await words(page, '#info')).includes('Walk along'), await words(page, '#info'));
    const said = await page.locator('#info blockquote').innerText();
    await page.mouse.click(...place);
    ok((await words(page, '#info')).includes('Stay here'));
    equal(await page.locator('#info blockquote').innerText(), said);
    const walk = await page.evaluate(() => {
      const { town, view } = game;
      const [w] = town.state.walkers;
      const seen: [number, number][] = [];
      const from = [view.world.x, view.world.y];
      game.setSpeed(1);
      for (let i = 0; i < 160; i++) {
        step(50);
        const { x, y } = view.figures.get(w.id)!.box;
        if (i >= 60) seen.push([view.world.x + x, view.world.y + y]);
      }
      game.setSpeed(0);
      const wide = (k: 0 | 1) => Math.max(...seen.map((at) => at[k])) - Math.min(...seen.map((at) => at[k]));
      const moved = Math.hypot(view.world.x - from[0], view.world.y - from[1]);
      return { steps: w.i, moved, drift: Math.max(wide(0), wide(1)), follows: !!view.follow };
    });
    ok(walk.follows && walk.steps > 5 && walk.moved > 150, JSON.stringify(walk));
    ok(walk.drift < 24, `he stays in his place on the screen: ${JSON.stringify(walk)}`);
    // An arrow key moves the map: the camera is free again and stays free.
    await page.keyboard.press('ArrowLeft');
    const after = await page.evaluate(() => {
      const { view } = game;
      step();
      const x = view.world.x;
      game.setSpeed(1);
      for (let i = 0; i < 20; i++) step(50);
      game.refresh();
      return {
        isFree: !view.follow && view.world.x === x,
        info: document.getElementById('info')!.textContent!,
      };
    });
    ok(after.isFree && after.info.includes('Walk along'), JSON.stringify(after));
  },
  'guide 91: the road builder paves one street, once, and only if somebody asks him': async () => {
    const page = await newTown();
    const offer = await page.evaluate(() => {
      const { town } = game;
      town.state.money = 9000;
      town.pave(row(3, 24, 24));
      const story = town.state.story!;
      const steps = ['street', 'plots', 'well', 'food', 'plain', 'clay', 'wood', 'store', 'firing', 'sale'];
      story.seen.push(...steps.map((id) => `step-${id}`));
      const homes = Array.from({ length: 9 }, (_, i) => town.place('plot', 4 + i * 2, 22)).filter(Boolean);
      for (const home of homes) Object.assign(home!, { live: true, floors: 1, q: 1 }).got.food = 3;
      // The guide goes back to an older step when what it asked for is gone.
      for (const kind of ['well', 'food', 'claypit', 'forester', 'store'] as const) {
        const { x, y } = homes[0]!;
        town.state.blds.push({ ...structuredClone(homes[0]!), id: town.state.next++, kind, x, y });
      }
      game.refresh();
      const before = document.querySelector('.gift') !== null;
      story.delivered = 20;
      game.refresh();
      return { before, now: [...document.querySelectorAll('.gift')].map((one) => one.textContent).join(' ') };
    });
    equal(offer.before, false);
    ok(offer.now.includes('Before the homes'), `${offer.now} | ${await words(page, '#guide')}`);
    await page.click('[data-do="gift"][data-way="homes"]');
    const left = await page.evaluate(() => {
      const { town } = game;
      const { tiles } = town.state.story!.paving!;
      const count = tiles.length;
      for (let i = 0; i < 40 * (count + 1); i++) town.step();
      game.refresh();
      const paved = tiles.filter((tile) => town.state.roads[tile] === 3).length;
      return { isAll: count > 4 && paved === count, gift: document.querySelector('.gift') !== null };
    });
    deepEqual(left, { isAll: true, gift: false });
  },
  'mouse 92: a good street has no red tile, and each need has its sign': async () => {
    const page = await newTown();
    const colours = await page.evaluate(() => {
      const { town, view } = game;
      const drawn: number[] = [];
      const { top } = view.layers;
      const fill = top.fill.bind(top);
      top.fill = ((style: { color?: number }) => {
        if (style?.color !== undefined) drawn.push(style.color);
        return fill(style as never);
      }) as typeof top.fill;
      // From the street that is there from the start to the open field.
      view.hints = { streets: [...town.map.start, ...row(town.map.start.length, 24, 8)] };
      view.marks.key = '';
      step();
      top.fill = fill as typeof top.fill;
      return drawn;
    });
    // One colour only: that of a new street.
    equal(new Set(colours).size, 1, JSON.stringify(colours));
    const blank = await page.evaluate(() =>
      ['cloth', 'variety', 'pleasant'].filter((need) => !game.view.icons.has(need)),
    );
    deepEqual(blank, []);
  },
  'annals 75: each year a page with a picture of June, which stays, also when a year comes twice':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'arretium-open');
      await page.evaluate(() => turnPage('goals'));
      equal(await page.locator('#ledger [data-page=annals]').count(), 0);
      await page.evaluate(() => act('close-ledger'));
      deepEqual(await wholeYear(page), [1, 1]);
      ok((await page.locator('#notice').textContent())!.includes('Annals'));
      equal(await words(page, '#ledger h1'), '27 BCE');
      const size = () =>
        page.evaluate(async () => {
          const picture = document.querySelector<HTMLImageElement>('.annal img')!;
          await picture.decode();
          return [picture.naturalWidth, picture.naturalHeight];
        });
      deepEqual(await size(), [1200, 750]);
      deepEqual(await wholeYear(page), [2, 2]);
      // The town and nothing else: no lens, no sign, no half of the paper.
      const looks = await page.evaluate(async () => {
        const picture = document.querySelector<HTMLImageElement>('.annal img')!;
        await picture.decode();
        const pen = Object.assign(document.createElement('canvas'), { width: 60, height: 38 }).getContext(
          '2d',
        )!;
        pen.drawImage(picture, 0, 0, 60, 38);
        const { data } = pen.getImageData(0, 0, 60, 38);
        const tones = new Set<number>();
        for (let i = 0; i < data.length; i += 4)
          tones.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4));
        return tones.size;
      });
      ok(looks > 40, `${looks} tones`);
      const [first] = await Promise.all([
        page.evaluate(() => document.querySelector<HTMLImageElement>('.stamps img')!.src),
      ]);
      await page.locator('.stamps button').first().click();
      equal(await words(page, '#ledger h1'), '27 BCE');
      const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-do=save-annal]')]);
      equal(file.suggestedFilename(), 'arretium-open-27-bce.jpg');
      // After a new visit all is there.
      await toTitle(page);
      await reload(page);
      await goOn(page);
      await annals(page);
      equal(await page.locator('.stamps img').count(), 2);
      // Then the player goes back to the spring, and the second year goes another way: its picture is gone.
      await page.evaluate(() => {
        const { state } = game.town;
        state.freePlay!.annals!.pop();
        state.freePlay!.trade.year = -26;
        state.tick = 13 * 840;
      });
      await toTitle(page);
      await reload(page);
      await goOn(page);
      await page.waitForTimeout(150);
      deepEqual(
        await page.evaluate(() => (game as unknown as { picturedYears(): number[] }).picturedYears()),
        [-27],
      );
      deepEqual(await wholeYear(page), [2, 2]);
      ok(first.startsWith('blob:'));
    },
  'annals 76: two towns on two maps keep their own pictures, and a new town begins an empty book':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'arretium-open');
      await wholeYear(page);
      await toTitle(page);
      await freeTownOn(page, 'river-mouth');
      await page.evaluate(() => turnPage('goals'));
      equal(await page.locator('#ledger [data-page=annals]').count(), 0);
      deepEqual(await wholeYear(page), [1, 1]);
      const inDatabase = () =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const request = indexedDB.open('senate-annals', 1);
              request.onsuccess = () => {
                const count = request.result.transaction('pictures').objectStore('pictures').count();
                count.onsuccess = () => {
                  request.result.close();
                  resolve(count.result);
                };
              };
            }),
        );
      equal(await inDatabase(), 2);
      await toTitle(page);
      await page.evaluate(() => {
        (game as unknown as { open(map: string): void }).open('arretium-open');
        step();
      });
      await annals(page);
      equal(await page.locator('.stamps img').count(), 1);
      // The first town is gone for ever, and after a while its picture too.
      await freeTownOn(page, 'arretium-open');
      await page.evaluate(() => step());
      await page.waitForTimeout(3600);
      equal(await inDatabase(), 1);
    },
  'annals 77: a full or a closed storage costs a picture at most, and never the town': async () => {
    const visitor = await newVisitor();
    const page = await open(visitor, () => {
      if (sessionStorage.full)
        IDBObjectStore.prototype.put = () => {
          throw new DOMException('Full', 'QuotaExceededError');
        };
      if (sessionStorage.closed) {
        Object.defineProperty(window, 'indexedDB', {
          get() {
            throw new DOMException('Private', 'SecurityError');
          },
        });
        Object.defineProperty(window, 'Worker', { value: undefined });
      }
    });
    for (const problem of ['full', 'closed']) {
      await page.evaluate((name) => {
        sessionStorage.clear();
        sessionStorage.setItem(name, 'yes');
      }, problem);
      await reload(page);
      await freeTownOn(page, 'river-mouth');
      // In this visit the picture is there.
      deepEqual(await wholeYear(page), [1, 1], problem);
      await toTitle(page);
      equal(await screenNow(page), 'screen-title', problem);
      await reload(page);
      await page.evaluate(() => {
        // Not in January any more, else it would take the picture again.
        const save = JSON.parse(localStorage.getItem('senate-save-free-river-mouth')!);
        save.state.tick += 3 * 840;
        localStorage.setItem('senate-save-free-river-mouth', JSON.stringify(save));
      });
      await reload(page);
      await goOn(page);
      await annals(page);
      equal(await words(page, '.annal .frame'), 'No picture of this year', problem);
      equal(await words(page, '.stamps span'), await words(page, '#ledger h1'), problem);
      ok((await page.locator('.annal .frame').boundingBox())!.height < 48, problem);
      ok(await page.locator('[data-do=save-annal]').isDisabled(), problem);
      ok((await words(page, '.annal')).includes('people'), problem);
    }
    // Nothing at all is kept: no saves, no pictures. The game goes on.
    const lonely = await open(await newVisitor(), () => {
      for (const name of ['localStorage', 'indexedDB'])
        Object.defineProperty(window, name, {
          get() {
            throw new DOMException('Private', 'SecurityError');
          },
        });
    });
    await freeTownOn(lonely, 'arretium-open');
    deepEqual(await wholeYear(lonely), [1, 1]);
  },
  'review 15.1: a window that lost the town does not replace its pictures': async () => {
    const visitor = await newVisitor();
    const first = await open(visitor);
    await freeTownOn(first, 'arretium-open');
    await toTitle(first);
    const second = await open(visitor);
    for (const page of [first, second])
      await page.evaluate(() => {
        act('continue');
        game.setSpeed(0);
        step();
      });
    ok(await june(first));
    await newYear(first);
    await rest(first);
    const before = await picturesIn(first);
    deepEqual(
      before.map(([year]) => year),
      [-27],
    );
    // The second window sees another valley. It has its own picture on the screen, and nowhere else.
    await second.evaluate(() => {
      const { state } = game.town;
      state.blds = state.blds.filter((b) => b.kind !== 'plot' || b.x < 6);
      game.town.rebuild();
    });
    ok(await june(second));
    await rest(second);
    deepEqual(await picturesIn(second), before);
  },
  'review 15.2: a storage that cannot be read costs no other town its pictures': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    ok(await june(page));
    await newYear(page);
    await rest(page);
    const before = await picturesIn(page);
    equal(before.length, 1);
    await toTitle(page);
    /** Another town opens, and three seconds later the browser cleans up. */
    const openOther = async () => {
      await freeTownOn(page, 'river-mouth');
      await page.evaluate(() => step());
      await page.waitForTimeout(3600);
    };
    // A save that nobody can read may belong to any town.
    await page.evaluate(() => {
      const name = 'senate-save-free-arretium-open';
      Object.assign(window, { good: localStorage.getItem(name) });
      localStorage.setItem(name, '{ half a tex');
    });
    await openOther();
    deepEqual(await picturesIn(page), before, 'a damaged save');
    await page.evaluate(() => {
      localStorage.setItem('senate-save-free-arretium-open', (window as unknown as { good: string }).good);
      for (const name of ['getItem', 'setItem'] as const)
        Storage.prototype[name] = () => {
          throw new DOMException('Denied', 'SecurityError');
        };
    });
    await toTitle(page);
    await page.evaluate(() => {
      if (topScreen() !== 'screen-title') act('lose-town');
    });
    await openOther();
    deepEqual(await picturesIn(page), before, 'a closed storage');
  },
  'review 15.3: a picture that finds no room leaves the others where they are': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    for (let i = 0; i < 2; i++) {
      ok(await june(page));
      await newYear(page);
      await rest(page);
    }
    const before = await picturesIn(page);
    equal(before.length, 2);
    // Once the browser says so at once, and once only when it writes.
    for (const isLate of [false, true]) {
      await page.evaluate((late) => {
        const { add } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.put = function (one: { game: string }) {
          if (!late) throw new DOMException('Full', 'QuotaExceededError');
          return add.call(this, { ...one, year: -27 });
        };
      }, isLate);
      ok(await june(page));
      await rest(page);
      deepEqual(await picturesIn(page), before, `late: ${isLate}`);
      await newYear(page);
    }
    // In this visit all four are there, also when the town opens again.
    await toTitle(page);
    await goOn(page);
    await annals(page);
    equal(await page.locator('.stamps img').count(), 4);
  },
  'review 15.4: a worker that cannot draw is no reason to lose a picture': async () => {
    const page = await open(await newVisitor(), () => {
      const Real = Worker;
      const live = new Set<Worker>();
      Object.assign(window, {
        live,
        Worker: class extends Real {
          constructor(url: string) {
            const code = `self.OffscreenCanvas = undefined; importScripts(${JSON.stringify(url)});`;
            super(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
            live.add(this);
          }
          override terminate() {
            live.delete(this);
            super.terminate();
          }
        },
      });
    });
    await freeTownOn(page, 'arretium-open');
    ok(await june(page));
    await rest(page);
    equal((await picturesIn(page)).length, 1);
    // The one that paints Italy for the title may need another moment.
    await page.waitForFunction(() => (window as unknown as { live: Set<Worker> }).live.size === 0);
  },
  'review 15.14: closed settings are silent at speed 10': async () => {
    const page = await open(await newVisitor(), () => {
      const { start, stop } = AudioBufferSourceNode.prototype;
      const [begun, ended] = [new Set<AudioBufferSourceNode>(), new Set<AudioBufferSourceNode>()];
      Object.assign(window, { begun, ended });
      // Only the music has two sides.
      AudioBufferSourceNode.prototype.start = function (...when) {
        if (this.buffer?.numberOfChannels === 2) begun.add(this);
        start.apply(this, when);
      };
      AudioBufferSourceNode.prototype.stop = function (...when) {
        if (begun.has(this)) ended.add(this);
        stop.apply(this, when);
      };
    });
    const music = () =>
      page.evaluate(() => {
        const { begun, ended } = window as unknown as Record<'begun' | 'ended', Set<unknown>>;
        return [begun.size, ended.size];
      });
    await freeTownOn(page, 'arretium-open');
    await page.mouse.click(5, 5);
    await page.evaluate(() => {
      game.setSpeed(10);
      step();
    });
    await page.waitForFunction(() => (game as unknown as { isSoundReady(): boolean }).isSoundReady());
    /** Closes the settings after so many milliseconds. */
    const tryAndClose = async (after: number) => {
      await page.keyboard.press(',');
      await page.fill('[data-change=music]', after ? '75' : '50');
      await page.waitForTimeout(after);
      await page.keyboard.press('Escape');
      await page.evaluate(() => step());
      await page.waitForTimeout(1500);
      await page.evaluate(() => step());
    };
    // At once: the phrase is not even written.
    await tryAndClose(0);
    deepEqual(await music(), [0, 0]);
    await tryAndClose(2500);
    deepEqual(await music(), [1, 1]);
  },
  'review 15.19: the keyboard stays on the years of the annals': async () => {
    const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
    await freeTownOn(page, 'arretium-open');
    await wholeYear(page);
    await page.evaluate(() => act('close-ledger'));
    // The second year has no picture.
    await page.evaluate(() => {
      const { annals } = game.town.state.freePlay!;
      annals!.push({ ...annals![0], year: -26 });
      turnPage('annals');
      step();
    });
    const now = () =>
      page.evaluate(() => {
        step();
        const button = document.activeElement as HTMLElement;
        return [button.dataset.do, button.dataset.year, button.getAttribute('aria-pressed')];
      });
    for (const year of ['-27', '-26', '-27']) {
      await page.locator(`.stamps [data-year="${year}"]`).focus();
      await page.keyboard.press('Enter');
      deepEqual(await now(), ['annal', year, 'true']);
    }
  },
  'annals 78: the browser keeps fifty pictures of a town, and the first year is one of them': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    await page.evaluate(async () => {
      const save = JSON.parse(localStorage.getItem('senate-save-free-arretium-open')!);
      const database = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open('senate-annals', 1);
        request.onsuccess = () => resolve(request.result);
      });
      const store = () => database.transaction('pictures', 'readwrite').objectStore('pictures');
      const one = new Blob(['x']);
      for (let year = -90; year < -30; year++)
        store().put({ game: save.town, year, picture: one, small: one });
      Object.assign(window, { store });
    });
    ok(await june(page));
    await page.waitForTimeout(300);
    const kept = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const request = (window as unknown as { store(): IDBObjectStore }).store().getAllKeys();
          request.onsuccess = () => resolve((request.result as [string, number][]).map(([, year]) => year));
        }),
    );
    deepEqual([kept.length, kept[0], kept.at(-1)], [50, -90, -27]);
    // The open page keeps no more than that either.
    await toTitle(page);
    await page.evaluate(() => {
      const { store } = window as unknown as { store(): IDBObjectStore };
      const one = new Blob(['x']);
      const { town: name } = JSON.parse(localStorage.getItem('senate-save-free-arretium-open')!);
      for (let year = -90; year < -30; year++) store().put({ game: name, year, picture: one, small: one });
    });
    await goOn(page);
    await page.waitForTimeout(300);
    const inPage = () =>
      page.evaluate(() => (game as unknown as { picturedYears(): number[] }).picturedYears().length);
    ok((await inPage()) > 50);
    await newYear(page);
    ok(await june(page));
    await rest(page);
    equal(await inPage(), 50);
  },
  'annals 79: the picture shows the standing town from one side, whatever the player looks at': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    ok(await june(page));
    await newYear(page);
    // The town lies flat in a plan, the map is turned, and the player looks at a far corner.
    const before = await page.evaluate(() => {
      act('close-ledger');
      game.setLens('rounds');
      game.view.rotate(game.town, 2);
      game.view.centre(game.town, 55, 55);
      step();
      const { world, turn, lens } = game.view;
      return [world.x, world.y, turn, lens];
    });
    ok(await june(page));
    // The player saw nothing of it.
    deepEqual(
      await page.evaluate(() => {
        const { world, turn, lens, frame } = game.view;
        return [world.x, world.y, turn, lens, !!frame];
      }),
      [...before, false],
    );
    deepEqual(await newYear(page), [2, 2]);
    // The same land at the same place of the picture: only people and shades of the grass differ.
    const differs = await page.evaluate(async () => {
      const pens = [...document.querySelectorAll<HTMLImageElement>('.stamps img')].map(async (image) => {
        await image.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: 60, height: 38 });
        const pen = canvas.getContext('2d')!;
        pen.drawImage(image, 0, 0, 60, 38);
        return pen.getImageData(0, 0, 60, 38).data;
      });
      const [a, b] = await Promise.all(pens);
      return a!.reduce((sum, tone, i) => sum + Math.abs(tone - b![i]!), 0) / a!.length;
    });
    ok(differs < 8, `${differs}`);
  },
  'annals 81: the arrow keys go through the years, and the map stands still': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    for (let i = 0; i < 3; i++) await wholeYear(page);
    const now = () =>
      page.evaluate(() => {
        const image = document.querySelector<HTMLImageElement>('.annal img')!;
        // Ready at once: nothing white between two years.
        return [document.querySelector('#ledger h1')!.textContent, image.complete, game.view.world.x];
      });
    const [, , x] = await now();
    await page.evaluate(() => Object.assign(window, { shown: document.querySelector('.annal img') }));
    const seen: unknown[] = [];
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key);
      const [title, , place] = await now();
      seen.push(title);
      equal(place, x);
    }
    deepEqual(seen, ['26 BCE', '27 BCE', '27 BCE', '26 BCE']);
    // One frame on the page whose picture changes, and not a new one each time.
    ok(
      await page.evaluate(
        () => (window as unknown as { shown: Element }).shown === document.querySelector('.annal img'),
      ),
    );
    await page.evaluate(() => act('close-ledger'));
    await page.keyboard.press('ArrowLeft');
    ok((await page.evaluate(() => game.view.world.x)) !== x);
  },
  'level 82: a new town on a map begins with the level that the player chose': async () => {
    const page = await newTown();
    await toTitle(page);
    await openPlace(page, 'arretium-open');
    const sheet = '#screen-places > section';
    const chosen = (place: string) => words(page, `${place} [data-level][aria-pressed=true]`);
    // The prices and the rules fit the same two lines in either position of the sheet.
    const high = async (place: string) => (await page.locator(place).boundingBox())!.height;
    equal(await chosen(sheet), 'Steady');
    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 720 });
      // The page lays its sheet out again a moment after the window has changed.
      await page.waitForTimeout(300);
      const before = await high(sheet);
      for (const [level, ...does] of [
        ['roman', '2,400 coins', 'Repairs 5%', 'Fire warning 3 months', 'deep debt'],
        ['calm', '3,000 coins', 'Repairs 4%', 'Fire warning 5 months', 'may forgive a bad year'],
        ['stern', '2,000 coins', 'Repairs 6%', 'Fire warning 2 months', 'December to February'],
      ]) {
        await page.click(`${sheet} [data-level=${level}]`);
        const price = await words(page, `${sheet} .price`);
        for (const one of does) ok(price.includes(one), price);
        const lines = await page
          .locator(`${sheet} .price`)
          .evaluate(
            (line) =>
              line.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(line).lineHeight),
          );
        ok(lines <= 2.01, `${width}: ${price} takes ${lines} lines`);
        equal(await high(sheet), before);
      }
    }
    await page.click(`${sheet} [data-level=stern]`);
    equal(await chosen(sheet), 'Stern');
    // The level and the peace are two questions: each has its name, and the keyboard stays on the answer that it gives.
    const groups = page.locator(`${sheet} .levels[role=group]`);
    const names = await groups.evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
    equal(names.length, 2);
    ok(names.every(Boolean) && names[0] !== names[1], names.join());
    await page.focus(`${sheet} [data-level=stern]`);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    deepEqual(
      await page.evaluate(() => {
        const { dataset, ariaPressed } = document.activeElement as HTMLElement;
        return [dataset.setting, ariaPressed];
      }),
      ['raids', 'true'],
    );
    equal(await chosen(sheet), 'Stern');
    await page.click(`${sheet} [data-setting=peace]`);
    // The other land keeps its own choice.
    await openPlace(page, 'river-mouth');
    equal(await chosen(sheet), 'Steady');
    await openPlace(page, 'arretium-open');
    await page.click('[data-do=free-fresh][data-map=arretium-open]');
    await page.evaluate(() => {
      act('next-card');
      game.setSpeed(0);
      turnPage('goals');
    });
    const level = () => page.evaluate(() => [game.town.state.freePlay!.level, game.town.state.money]);
    deepEqual(await level(), ['stern', 2000]);
    equal(await words(page, '#ledger .rank small.level'), 'Stern');
    ok((await page.locator('#ledger .rank small.level').getAttribute('title'))!.includes('2,000 coins'));
    // A town that is there keeps its level, and the next one has its own.
    await page.evaluate(() => act('close-ledger'));
    await toTitle(page);
    await openPlace(page, 'arretium-open');
    equal(await page.locator(`${sheet} [data-do=level]`).count(), 0);
    await page.click(`${sheet} [data-do=new-town]`);
    await page.click(`${sheet} [data-level=calm]`);
    ok((await words(page, `${sheet} .price`)).includes('may forgive a bad year'));
    await page.click(`${sheet} [data-do=free-fresh]`);
    deepEqual(await level(), ['calm', 3000]);
    await page.evaluate(() => {
      act('next-card');
      game.setSpeed(0);
      // January pay day in an empty town, with unpaid running costs from December.
      game.town.state.tick = 10 * 840;
      game.town.state.money = -300;
      game.town.state.coins = { wages: Array.from({ length: 12 }, (_, i) => (i === 11 ? -300 : 0)) };
      game.town.step();
      turnPage('money');
    });
    const forgiven = page.locator('#ledger .coins tbody tr').filter({ hasText: 'Debts forgiven' });
    equal(await forgiven.locator('td').textContent(), '+300');
  },
  'favour 1: somebody asks once, on the panel or on the page, and a yes shows how far it is': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      Object.assign(town.state.freePlay!, { level: 'stern', levelRules: true });
      const shop = town.place('food', 9, 23)!;
      const month = town.month();
      town.state.freePlay!.favours = {
        past: [],
        now: { id: 'table', state: 'asked', asked: month, due: month + 24, wants: 12, bld: shop.id },
      };
      game.refresh();
    });
    const guide = () => words(page, '#guide');
    ok((await guide()).includes('Caesia asks a favour'));
    ok((await page.locator('#guide [data-key=favour-asked] p').count()) <= 4);
    equal(await outOfSight(page), 0, 'the whole question is in sight');
    ok((await guide()).includes('Keep her shop staffed, with 3 kinds of food, for 12 months.'));
    ok((await guide()).includes('Gaps are fine. 24 months left.'));
    ok((await guide()).includes('you may buy one Memorial for 30 coins'));
    const questions = () => page.locator('[data-do=answer-favour]:visible').count();
    equal(await questions(), 2);
    await page.evaluate(() => {
      turnPage('goals');
      game.refresh();
    });
    equal(await questions(), 2);
    await page.click('#ledger [data-do=answer-favour][data-yes]');
    equal(await questions(), 0);
    ok((await words(page, '#ledger')).includes('0 of 12 months'));
    ok((await words(page, '#ledger')).includes('Partner carts stop after November. They return in March.'));
    ok((await words(page, '#ledger')).includes('Caesia asked for it.'));
    // The line on the map leads to the page.
    await page.keyboard.press('Escape');
    await page.evaluate(() => game.refresh());
    ok((await guide()).includes('Three foods on one counter'));
    ok((await guide()).includes('24 months left'));
    await page.locator('#guide [data-key=favour-taken] [data-do=page]').click();
    ok((await words(page, '#ledger')).includes('Three foods on one counter'));
    // A no takes it away, and nothing else changes.
    const coins = await page.evaluate(() => {
      const { now } = game.town.state.freePlay!.favours!;
      now!.state = 'asked';
      act('close-ledger');
      game.refresh();
      return game.town.state.money;
    });
    await page.locator('#guide [data-do=answer-favour]:not([data-yes])').click();
    equal((await guide()).includes('Caesia'), false);
    equal(await page.evaluate(() => game.town.state.money), coins);
  },
  'welcome 80: Continue says in one line what goes on, and what comes next': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    // A new town has nothing to tell yet.
    await page.evaluate(() => {
      const { town } = game;
      town.state.tick = 14 * 840;
      town.state.freePlay!.trade.year = -26;
      town.place('store', 9, 21);
      const farm = town.place('farm', 34, 31);
      if (farm) farm.site = 0;
      for (const b of town.state.blds) if (b.kind === 'plot') b.pantry = { grain: 30 };
      town.state.blds.find((b) => b.kind === 'family')!.stock.grain = 300;
    });
    await toTitle(page);
    await reload(page);
    await page.evaluate(() => {
      act('continue');
      step();
    });
    const said = await words(page, '#notice');
    ok(said.includes('They are still building a store.'), said);
    ok(said.split(' ').length <= 25, said);
    // It is no notice for the wall.
    await page.keyboard.press('d');
    equal((await words(page, '#screen-wall')).includes('still building'), false);
  },
  'rank 75: a new rank gives one card with the town before and after, and the clock waits': async () => {
    const page = await newTown();
    await toTitle(page);
    await newFreeTown(page);
    /** The card comes after a calm look at the town. */
    const look = () =>
      page.evaluate(() => {
        step();
        const isCalm = document.body.classList.contains('calm');
        step(3800);
        return [isCalm, topScreen()];
      });
    const rise = () =>
      page.evaluate(() => {
        game.town.state.freePlay!.rank! += 1;
      });
    await page.evaluate(() => {
      game.town.pave(row(3, 24, 26));
      for (let i = 0; i < 9; i++)
        Object.assign(game.town.place('plot', 9 + 2 * i, 25)!, { live: true, floors: 2 });
    });
    deepEqual(await look(), [false, '']);
    await rise();
    // It waits until the hands of the player are free.
    await page.evaluate(() => game.setTool('well'));
    deepEqual(await look(), [false, '']);
    await page.evaluate(() => game.setTool('hand'));
    deepEqual(await look(), [true, 'screen-end']);
    const card = await words(page, '#screen-end');
    ok(card.includes('Vicus') && card.includes('Next: Forum'), card);
    const photos = page.locator('#screen-end .photos img');
    equal(await photos.count(), 2);
    const [before, after] = [
      await photos.first().getAttribute('src'),
      await photos.last().getAttribute('src'),
    ];
    ok(before!.length > 5000 && before !== after);
    ok((await words(page, '#screen-end figcaption >> nth=0')).includes('March, 27 BCE'));
    const tick = await page.evaluate(() => {
      const now = game.town.state.tick;
      game.setSpeed(4);
      step();
      step();
      game.setSpeed(0);
      return game.town.state.tick - now;
    });
    equal(tick, 0);
    await press(page, 'stay');
    // Once, and also not again after the town was closed.
    deepEqual(await look(), [false, '']);
    await toTitle(page);
    await reload(page);
    await press(page, 'continue');
    await page.evaluate(() => game.setSpeed(0));
    deepEqual(await look(), [false, '']);
    // The Goals and council page says what the next one asks.
    await page.evaluate(() => turnPage('goals'));
    const town = await words(page, '#ledger .rank');
    ok(town.includes('Vicus') && town.includes('180 of 450'), town);
    await page.keyboard.press('Escape');
    // The page closes before the card came: then it comes the next time.
    await rise();
    await toTitle(page);
    await press(page, 'continue');
    await page.evaluate(() => game.setSpeed(0));
    deepEqual(await look(), [true, 'screen-end']);
    ok((await words(page, '#screen-end')).includes('Forum'));
    await press(page, 'stay');
    // Back to 1 January: the rank goes back too, and its card may come again.
    await page.evaluate(() => {
      game.town.state.money = -1100;
      game.setSpeed(4);
      for (let i = 0; i < 10; i++) step();
      act('to-january');
      game.setSpeed(0);
    });
    equal(await page.evaluate(() => game.town.state.freePlay!.rank), 0);
    deepEqual(await look(), [false, '']);
    await rise();
    deepEqual(await look(), [true, 'screen-end']);
  },
  'review 15.8: two ranks while the ledger is open give two cards, and a full browser does not repeat one':
    async () => {
      const page = await newTown();
      await toTitle(page);
      await newFreeTown(page);
      /** What the card says, after a calm look at the town. */
      const nextCard = async () => {
        await page.evaluate(() => {
          step();
          step(3800);
        });
        return (await screenNow(page)) === 'screen-end' ? await words(page, '#screen-end h1') : '';
      };
      await page.evaluate(() => {
        turnPage('goals');
        for (let i = 0; i < 2; i++) {
          game.town.state.freePlay!.rank! += 1;
          step();
        }
        act('close-ledger');
      });
      ok((await nextCard()).startsWith('Vicus'));
      await press(page, 'stay');
      ok((await nextCard()).startsWith('Forum'));
      await press(page, 'stay');
      equal(await nextCard(), '');
      await page.evaluate(() => {
        breakSaves('senate-save-rank-arretium-open');
        game.town.state.freePlay!.rank! += 1;
      });
      ok((await nextCard()).startsWith('Praefectura'));
      await press(page, 'stay');
      await toTitle(page);
      await reload(page);
      await press(page, 'continue');
      await page.evaluate(() => game.setSpeed(0));
      equal(await nextCard(), '');
    },
  'review 15.15: the card of a rank waits until the settings are closed': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    await toTitle(page);
    await newFreeTown(page);
    await page.evaluate(() => {
      game.town.state.freePlay!.rank! += 1;
      step();
    });
    await page.keyboard.press(',');
    equal(await screenNow(page), 'screen-settings');
    await page.evaluate(() => step(3800));
    equal(await screenNow(page), 'screen-settings');
    await page.keyboard.press('Escape');
    await page.evaluate(() => step());
    equal(await screenNow(page), 'screen-end');
    await press(page, 'stay');
    equal(await screenNow(page), '');
  },
  'rank 76: an old town opens with its rank and without cards, and a full browser keeps the town':
    async () => {
      const page = await newTown();
      await toTitle(page);
      await newFreeTown(page);
      await toTitle(page);
      await page.evaluate(() => {
        const key = 'senate-save-free-arretium-open';
        const save = JSON.parse(localStorage.getItem(key)!);
        save.state.freePlay.rank = 2;
        delete save.state.freePlay.rankSeen;
        localStorage.setItem(key, JSON.stringify(save));
        localStorage.removeItem('senate-save-rank-arretium-open');
      });
      await reload(page);
      await press(page, 'continue');
      equal(
        await page.evaluate(() => {
          game.setSpeed(0);
          step();
          step(3800);
          return topScreen();
        }),
        '',
      );
      // No room for the picture of the last rank: the town itself is saved, and nothing complains.
      await page.evaluate(() => {
        breakSaves('senate-save-rank-arretium-open');
        game.town.state.freePlay!.rank = 3;
        game.town.pave(row(3, 24, 2));
        step();
        step(3800);
      });
      equal(await screenNow(page), 'screen-end');
      await press(page, 'stay');
      await page.evaluate(() => step());
      ok(await page.locator('#notice').isHidden());
      equal(JSON.parse(await saved(page, 'free-arretium-open')).state.freePlay.rank, 3);
    },
  'quiet 81: from the row of the next rank to a quiet street in four clicks, and one step back': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    // The weaver has his door at the end of a street that goes round, past three good homes and one plain one at the store.
    const isSet = await page.evaluate(() => {
      const { town } = game;
      const { size } = town.map;
      const line = (n: number, x: number, y: number, dx: number, dy: number) =>
        Array.from({ length: n }, (_, i) => (y + dy * i) * size + x + dx * i);
      town.pave([...line(12, 13, 24, 1, 0), ...line(4, 24, 23, 0, -1), ...line(7, 23, 20, -1, 0)]);
      const homes = [18, 20, 22].map((x) => town.place('plot', x, 18)!);
      const fountain = town.place('well', 25, 21)!;
      const all = [...homes, fountain, town.place('store', 10, 21)!, town.place('weaver', 17, 21)!];
      for (const b of all) b.site = 0;
      town.rebuild();
      fountain.kind = 'fountain';
      const got = { food: 9, bread: 9, goods: 9, yard: 9, watch: 9 };
      const at = { water: fountain.id, shrine: 1, baths: 1 };
      for (const home of homes)
        Object.assign(home, { live: true, floors: 1, q: 2, meals: ['bread', 'fish', 'bread'], got, at });
      town.state.freePlay!.rank = 3;
      turnPage('goals');
      return homes.every((home) => home.live);
    });
    ok(isSet, 'the town');
    const homesPassed = () =>
      page.evaluate(() => {
        const { town } = game;
        const weaver = town.state.blds.find((b) => b.kind === 'weaver')!;
        const way = new Set(town.carts.get(weaver.id));
        return town.state.blds.filter(
          (b) =>
            b.kind === 'plot' && b.y === 18 && [b.x, b.x + 1].some((x) => way.has(20 * town.map.size + x)),
        ).length;
      });
    equal(await homesPassed(), 3);
    await page.click('#ledger [data-step=homes]');
    equal((await words(page, '#ledger [data-key=why-0]')).trim(), '3 homes: loads go past the door');
    // The clock goes on, and the answer stays open.
    await page.evaluate(() => step());
    await page.click('#ledger [data-key=why-0] button');
    ok(await page.locator('#ledger').isHidden(), 'the ledger closes');
    equal(await page.evaluate(() => game.view.lens), 'busy');
    await page.click('#legend button:has-text("Weaver")');
    ok((await words(page, '#info')).includes('Its loads pass 4 homes.'), await words(page, '#info'));
    const money = () => page.evaluate(() => game.town.state.money);
    const before = await money();
    ok((await page.evaluate(() => game.view.proposed?.tiles.length ?? 0)) > 0, 'the street shows');
    // To look costs nothing.
    equal(await money(), before);
    await page.click('#info [data-do=quiet-street]');
    equal(await homesPassed(), 0);
    // The signs above the homes go away with the reason.
    ok(!(await page.evaluate(() => game.view.marks.signs)).includes('quiet'), 'no sign stays');
    ok((await words(page, '#info')).includes('Its loads pass no home.'), await words(page, '#info'));
    equal(await page.evaluate(() => game.view.proposed), undefined);
    ok((await money()) < before, 'it costs coins');
    await page.click('#plans [data-do=undo]');
    equal(await homesPassed(), 3);
    equal(await money(), before);
  },
  'fire 100: a roof smokes, burns low, and leaves a ruin with a family in tents; without movement nothing flickers':
    async () => {
      const burn = () => {
        const { town, view } = freeTown();
        game.setSpeed(1);
        while (town.month() < 30) town.state.tick += 100;
        const free = town.state.freePlay!;
        const home = town.place('plot', 10, 25)!;
        Object.assign(home, { live: true, q: 2, floors: 3, site: 0, heat: 100 });
        town.place('well', 14, 25)!.site = 0;
        town.rebuild();
        view.centre(town, 11, 25);
        const keys = (part: string) =>
          [...view.life.creatures.keys()].filter((key) => key.includes(part)).length;
        const warnedFor = (months: number) => {
          free.fire = { month: town.month() - months, id: home.id };
          step(300);
          for (let i = 0; i < 20; i++) step();
          const { state, flames } = view.buildings.get(home.id)!;
          return [
            state,
            !!flames,
            keys('haze') > 0,
            keys('smoke') > 0,
            keys('looks') > 0,
            keys('bucket') > 0,
          ];
        };
        const stages = [warnedFor(0), warnedFor(2), warnedFor(3)];
        const flamesNow = () =>
          view.buildings.get(home.id)!.flames!.map(({ alpha, texture }) => [alpha, texture.uid]);
        const before = JSON.stringify(flamesNow());
        for (let i = 0; i < 37; i++) step();
        const moves = JSON.stringify(flamesNow()) !== before;
        const { id, kind, x, y, q, floors } = home;
        town.state.blds = town.state.blds.filter((b) => b !== home);
        free.fire = { month: town.month() };
        free.ruins = [{ id, kind, x, y, q, floors, lost: {}, month: town.month() }];
        town.rebuild();
        step(300);
        const goes = view.buildings.has(id) && view.ruins.has(id);
        for (let i = 0; i < 60; i++) step(100);
        const stands = !view.buildings.has(id) && view.ruins.get(id)!.box.children.length === 3;
        return { stages, moves, goes, stands, tents: keys('tent') > 0, family: keys('family') };
      };
      const seen = (moves: boolean) => ({
        stages: [
          ['works', false, true, false, false, false],
          ['works', false, false, true, true, false],
          ['burns', true, false, true, true, true],
        ],
        moves,
        goes: true,
        stands: true,
        tents: true,
        family: 4,
      });
      deepEqual(await (await newTown()).evaluate(burn), seen(true));
      deepEqual(await (await newTown({ reducedMotion: 'reduce' })).evaluate(burn), seen(false));
    },
});

/** A street of homes wall to wall in its third summer, on pause. The first one warned some months ago. */
const hotStreet = async (months: number) => {
  const page = await newTown({ viewport: { width: 1440, height: 900 } });
  await page.evaluate((ago) => {
    const { town, view } = freeTown();
    while (town.month() < 30) town.state.tick += 100;
    town.state.tick -= town.state.tick % 840;
    const free = town.state.freePlay!;
    free.trade.year += 2;
    for (const x of [12, 14, 16, 18])
      Object.assign(town.place('plot', x, 25)!, { live: true, q: 2, floors: 3, site: 0, heat: 50 });
    const home = town.state.blds.find((b) => b.kind === 'plot')!;
    home.heat = 100;
    free.fire = { month: town.month() - ago, id: home.id };
    town.rebuild();
    view.centre(town, 14, 25);
    step();
    step();
  }, months);
  return page;
};
Object.assign(checks, {
  'fire 101: the plan "Safety" has a word, a reason and a help for each roof, and a watch post says what it saves':
    async () => {
      const page = await hotStreet(1);
      await page.keyboard.press('6');
      await page.evaluate(() => step());
      const legend = await words(page, '#legend');
      for (const part of ['Cool', 'Warm 3', 'Hot 0', 'Very hot 1', 'Nobody watches 4'])
        ok(legend.replace(/\s+/g, ' ').includes(part), legend);
      const [x, y] = await placeOf(page, 15, 26);
      await page.mouse.move(x!, y!, { steps: 3 });
      await page.waitForFunction(() => !document.getElementById('tip')!.hidden);
      const tip = (await words(page, '#tip')).split('\n');
      deepEqual([tip.length, tip[0]], [3, 'Warm']);
      await page.keyboard.press('6');
      // Today knows the roof and leads to its panel.
      await page.click('#tab-today');
      const smoke = page.locator('#subject-list [data-do=trouble]', {
        hasText: 'It smells of smoke near a roof',
      });
      if (!(await smoke.count())) await page.click('[data-do=more-trouble]');
      await smoke.click();
      await page.evaluate(() => step());
      ok((await words(page, '#info')).includes('In 2 months this roof burns'));
      const prices = await words(page, '#info');
      for (const part of ['Watch post: 80 coins', 'Wages: 96 a year.', 'Rebuild:', 'Tents for'])
        ok(prices.includes(part), prices);
      await page.click('#info [data-do=watch-site]');
      equal(await page.evaluate(() => game.tool), 'watch');
      const safe = await page.evaluate(async () => {
        for (let x = 8; x < 24; x++) {
          const [px, py] = at(x, 22);
          const canvas = game.view.app.canvas;
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: px, clientY: py, pointerId: 1 }));
          const { textContent } = document.getElementById('tip')!;
          if (textContent!.includes('4 roofs on the round. Safe after the first visit')) return true;
        }
        return document.getElementById('tip')!.textContent;
      });
      equal(safe, true);
    },
  'fire 102: a ruin says who waits and what a new roof costs, and Undo takes the new roof back': async () => {
    const page = await hotStreet(3);
    const ruins = () => page.evaluate(() => game.town.state.freePlay!.ruins?.length ?? 0);
    await page.evaluate(() => {
      const { town } = game;
      town.state.tick = (town.month() + 1) * 840 - 1;
      town.step();
      step();
      step(4000);
    });
    equal(await ruins(), 1);
    const [x, y] = await placeOf(page, 12, 26);
    await page.mouse.click(x!, y!);
    await page.evaluate(() => step());
    const without = await words(page, '#info');
    ok(without.includes('No store has a load of wood.'), without);
    equal(await page.locator('#info [data-do=build-again]').isDisabled(), true);
    await page.evaluate(() => {
      const { town } = game;
      const store = town.place('store', 10, 21)!;
      Object.assign(store, { site: 0, stock: { wood: 100 } });
      town.rebuild();
      store.staffed = true;
      step(300);
    });
    const panel = await words(page, '#info');
    for (const part of [
      'Burnt home',
      'A Decent home stood here',
      '30 people',
      'Build again: 45 coins and 1 wood',
      'Clear',
    ])
      ok(panel.includes(part), panel);
    // A Handsome house has its name over the door, and the ashes remember it.
    await page.evaluate(() => {
      Object.assign(game.town.state.freePlay!.ruins![0]!, { q: 4, family: 50 });
      step(300);
    });
    const named = await words(page, '#info');
    ok(named.includes('House of the Aquillii stood here until'), named);
    const money = await page.evaluate(() => game.town.state.money);
    await press(page, 'build-again');
    equal(await ruins(), 0);
    equal(await page.evaluate(() => game.town.state.money), money - 45);
    ok((await words(page, '#info')).includes('sleeps in the tents'));
    await press(page, 'undo');
    equal(await ruins(), 1);
    await page.mouse.click(x!, y!);
    await press(page, 'clear-ruin');
    equal(await ruins(), 0);
    equal(await page.locator('#info').isHidden(), true);
  },
  'fire 103: speed 10 stops once for a fire, at the smoke, and not again at the flames': async () => {
    const page = await hotStreet(1);
    const speeds = await page.evaluate(() => {
      const { town } = game;
      const pressed = () =>
        document.querySelector<HTMLElement>('#bar [data-speed][aria-pressed=true]')!.dataset.speed;
      const next = (key: string) => {
        game.setSpeed(10);
        for (let i = 0; i < 400; i++) {
          step(50);
          if (town.state.freePlay!.wall.at(-1)?.key === key) break;
        }
        step();
        return [town.state.freePlay!.wall.at(-1)?.key, pressed()];
      };
      const list = [next('fire-smoke'), next('fire-burning')];
      game.setSpeed(0);
      return list;
    });
    deepEqual(speeds, [
      ['fire-smoke', '1'],
      ['fire-burning', '10'],
    ]);
  },
});

// ---------- the cards of a right click ----------
/** A street with a home, a kiln and a store, and the stand-in words for them. */
const cardTown = async (options: BrowserContextOptions = {}) => {
  const page = await newTown({ viewport: { width: 1440, height: 900 }, ...options });
  await page.evaluate(
    ({ buildings, things }) => {
      const { cards } = game as unknown as { cards: Record<string, object> };
      Object.assign(cards.BUILDING_CARDS!, buildings);
      Object.assign(cards.THING_CARDS!, things);
      const { town, view } = freeTown();
      Object.assign(town.place('plot', 12, 25)!, { live: true, floors: 2, q: 1, site: 0 });
      for (const [kind, x] of [
        ['kiln', 15],
        ['bakery', 19],
      ] as const)
        Object.assign(town.place(kind, x, 25)!, { site: 0 });
      town.rebuild();
      view.centre(town, 16, 24);
      step();
      step();
    },
    { buildings: STANDINS.buildings, things: STANDINS.things },
  );
  return page;
};
const isCardOpen = (page: Page) =>
  page.evaluate(() => document.getElementById('card')!.classList.contains('open'));
const askAt = async (page: Page, x: number, y: number) => {
  await page.mouse.move(...(await placeOf(page, x, y)));
  await page.mouse.click(...(await placeOf(page, x, y)), { button: 'right' });
  await page.evaluate(() => step());
};
const quote = (page: Page) => page.locator('#card blockquote').innerText();
Object.assign(checks, {
  'cards 1: a right click opens a card, the next one gives another line, and an empty place closes it':
    async () => {
      const page = await cardTown();
      await askAt(page, 16, 26);
      const card = await words(page, '#card');
      ok(card.includes('Kiln') && card.includes('Clay and wood go in.') && card.includes('Arretium'), card);
      equal(await page.evaluate(() => document.activeElement?.id), 'card');
      const first = await quote(page);
      await askAt(page, 16, 26);
      const second = await quote(page);
      ok(first && second, card);
      await askAt(page, 20, 26);
      ok((await words(page, '#card')).startsWith('Bakery'));
      equal(await page.locator('#info').isHidden(), true);
      // The paper beside the map has no card. On the grass a hare may come by.
      const paper = await page.evaluate(() => {
        game.view.centre(game.town, 0, game.town.map.size - 1);
        step();
        step();
        const isPaper = (x: number, y: number) => game.view.tileUnder(game.town, x, y) < 0;
        for (let y = 100; y < innerHeight - 100; y += 20)
          for (let x = 40; x < innerWidth - 240; x += 20) {
            const around = [-60, 0, 60].flatMap((dx) => [-60, 0, 60].map((dy) => isPaper(x + dx, y + dy)));
            if (around.every(Boolean) && document.elementFromPoint(x, y)?.closest('#stage')) return [x, y];
          }
        throw new Error('No paper on the screen');
      });
      await page.mouse.click(paper[0]!, paper[1]!, { button: 'right' });
      equal(await isCardOpen(page), false);
    },
  'cards 2: Escape, a left click and a tool close it, and the left click opens the panel as before':
    async () => {
      const page = await cardTown();
      await askAt(page, 16, 26);
      await page.keyboard.press('Escape');
      equal(await isCardOpen(page), false);
      await askAt(page, 16, 26);
      const [x, y] = await placeOf(page, 20, 26);
      await page.mouse.click(x!, y!);
      await page.evaluate(() => step());
      equal(await isCardOpen(page), false);
      ok((await words(page, '#info')).startsWith('Bakery'));
      // The key asks what is chosen, and only one of the two is open.
      await page.keyboard.press('i');
      await page.evaluate(() => step());
      equal(await isCardOpen(page), true);
      equal(await page.locator('#info').isHidden(), true);
      await page.keyboard.press('h');
      await page.evaluate(() => step());
      equal(await isCardOpen(page), false);
      // With a tool in the hand the right button only puts it down.
      await askAt(page, 16, 26);
      deepEqual([await page.evaluate(() => game.tool), await isCardOpen(page)], ['hand', false]);
    },
  'first hour: wheel and pinch keep the tile under the mouse, a glide moves the map': async () => {
    const page = await newTown();
    const seen = await page.evaluate(async () => {
      const { view } = freeTown();
      const { world } = view;
      const read = () => [(620 - world.x) / world.scale.x, (330 - world.y) / world.scale.y];
      function send(deltaY: number, ctrlKey = false, wheelDeltaY = -3 * deltaY) {
        const turn = new WheelEvent('wheel', { clientX: 620, clientY: 330, deltaY, ctrlKey });
        Object.defineProperty(turn, 'wheelDeltaY', { value: wheelDeltaY });
        view.app.canvas.dispatchEvent(turn);
      }
      const start = read(),
        scale = world.scale.x;
      // Two fingers first: 420 pixels in one step are a glide in a game that missed some pictures.
      const before = world.y;
      send(6);
      send(420);
      const move = world.y - before;
      const isSame = world.scale.x === scale;
      world.y = before;
      await new Promise((done) => setTimeout(done, 450));
      // One notch of a mouse on a Mac.
      send(4.000244140625, false, -12);
      const far = read(),
        smaller = isSame && world.scale.x < scale;
      const at = read();
      send(-40, true);
      return { start, far, smaller, move, at, close: read(), back: world.scale.x === scale };
    });
    ok(seen.smaller && seen.back);
    deepEqual(seen.start, seen.far);
    deepEqual(seen.at, seen.close);
    equal(seen.move, -426);
  },
  'first hour: a tool that needs a certain ground shows the nearest places that lack only a street, with its price':
    async () => {
      const page = await newTown();
      const seen = await page.evaluate(() => {
        const { town, view } = freeTown();
        town.state.money = 3000;
        game.setTool('forester');
        // The best woods take some frames to find.
        for (let i = 0; i < 12; i++) step();
        const places = view.nearPlaces.map(({ street, coins }) => [street.length, coins] as const);
        const prices = view.layers.labels.children.length;
        game.setTool('hand');
        step();
        return { places, prices, after: view.nearPlaces.length };
      });
      equal(seen.places.length, 3);
      ok(seen.places.every(([tiles, coins]) => tiles > 0 && coins === tiles * 2));
      ok(seen.prices >= 3);
      equal(seen.after, 0);
    },
  'corner: the next rank stands there with one act, folds to a line, and warns also when it is folded':
    async () => {
      const page = await open(await newVisitor());
      await newFreeTown(page);
      const texts = () =>
        page.evaluate(() => {
          game.refresh();
          step();
          const box = document.querySelector('#guide')!;
          return { hidden: (box as HTMLElement).hidden, text: (box as HTMLElement).textContent ?? '' };
        });
      await page.evaluate(() => {
        const { town } = game;
        const { freePlay } = town.state;
        town.state.money = 3000;
        town.pave(row(3, 24, 16));
        const home = town.place('plot', 10, 22)!;
        Object.assign(home, { live: true, floors: 2, q: 2, site: 0 });
        // Its card was read, or it would cover the corner.
        Object.assign(freePlay!, { rank: 2, rankSeen: 2 });
        freePlay!.seen.push('step-decent');
        freePlay!.corner = { act: 'plots', month: 0, plots: 40 };
      });
      const shown = await texts();
      ok(
        !shown.hidden && shown.text.includes('Next: Praefectura') && shown.text.includes('of 650'),
        shown.text,
      );
      const fold = page.locator('[data-do=fold-rank]');
      await fold.click();
      const folded = await texts();
      equal(await fold.getAttribute('aria-expanded'), 'false');
      ok(folded.text.includes('Praefectura') && !folded.text.includes('house plots'), folded.text);
      await page.evaluate(() => {
        const { town } = game;
        for (const b of town.state.blds) b.stock = {};
        for (const b of town.state.blds) if (b.live) b.hungry = 2;
      });
      const hungry = await texts();
      ok(hungry.text.length > folded.text.length, hungry.text);
      await fold.click();
      equal(await fold.getAttribute('aria-expanded'), 'true');
    },
  'first hour: rows of the ledger keep their place under a moving pointer, and Remove on a street spares the trees':
    async () => {
      const page = await newTown();
      await page.evaluate(() => {
        const { town } = freeTown();
        for (const [kind, x] of [
          ['kiln', 12],
          ['bakery', 16],
          ['store', 20],
        ] as const)
          Object.assign(town.place(kind, x, 25)!, { site: 0 });
        Object.assign(town.place('plot', 24, 25)!, { live: true, floors: 2, q: 1, site: 0 });
        town.rebuild();
        for (const b of town.state.blds) b.heat = 30;
        turnPage('safety');
        step();
      });
      const rows = page.locator('#ledger article tbody tr');
      const names = () => rows.evaluateAll((all) => all.map((row) => row.textContent));
      const before = await names();
      ok(before.length > 1, String(before));
      await rows.nth(1).hover();
      const place = await rows.nth(1).boundingBox();
      // The first trouble goes, and two others come.
      const change = () =>
        page.evaluate(() => {
          const { town } = game;
          town.state.blds = town.state.blds.filter(({ kind }) => kind !== 'kiln' && kind !== 'plot');
          town.place('watch', 28, 25)!.site = 0;
          town.rebuild();
          step();
        });
      await change();
      equal((await names()).length, before.length);
      deepEqual(await rows.nth(1).boundingBox(), place);
      ok((await page.locator('#ledger tr.gone').count()) > 0);
      // Away from the ledger it tells the present again.
      await page.mouse.move(5, 700);
      await page.evaluate(() => step());
      equal(await page.locator('#ledger tr.gone').count(), 0);
      ok((await names()).join() !== before.join());
      await page.keyboard.press('Escape');
      // A drag along a street, and over a tree beside it.
      const found = await page.evaluate(() => {
        const { town, view } = game;
        const { size, terrain } = town.map;
        const wood = [...terrain.keys()].find((i) => {
          const isFree = (tile: number) => !town.buildingAt[tile] && terrain[tile] === 0;
          return (
            i >= size * 10 &&
            i % size >= 10 &&
            i % size < size - 10 &&
            terrain[i] === 2 &&
            isFree(i - 1) &&
            isFree(i - 2) &&
            town.map.height[i] === town.map.height[i - 2]
          );
        })!;
        town.state.money = 1000;
        town.pave([wood - 1, wood - 2]);
        const [x, y] = [wood % size, Math.floor(wood / size)];
        view.centre(town, x, y);
        view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
        step();
        return [x, y] as const;
      });
      const [x, y] = found;
      const state = () =>
        page.evaluate(([a, b]) => {
          const { town } = game;
          const tile = b! * town.map.size + a!;
          return [town.state.roads[tile - 1], town.state.cleared?.length ?? 0];
        }, found);
      await page.evaluate(() => game.setTool('remove'));
      await dragOver(page, [x - 2, y], [x, y]);
      deepEqual(await state(), [0, 0]);
      await page.evaluate(() => step());
      await page.mouse.click(...(await placeOf(page, x, y)));
      deepEqual(await state(), [0, 1]);
    },
  'cards 3: a right drag moves the map, and Control with a click or a long press opens a card too':
    async () => {
      const page = await cardTown();
      const [x, y] = await placeOf(page, 16, 26);
      const before = await page.evaluate(() => game.view.world.x);
      await page.mouse.move(x!, y!);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(x! + 60, y! + 20, { steps: 4 });
      await page.mouse.up({ button: 'right' });
      deepEqual([await page.evaluate(() => game.view.world.x), await isCardOpen(page)], [before + 60, false]);
      await page.keyboard.down('Control');
      await page.mouse.click(x! + 60, y! + 20);
      await page.keyboard.up('Control');
      equal(await isCardOpen(page), true);
      await page.keyboard.press('Escape');
      await page.mouse.down();
      await page.waitForFunction(() => document.getElementById('card')!.classList.contains('open'));
      await page.mouse.up();
      equal(await isCardOpen(page), true);
    },
  'cards 4: it never covers what it is about, stays in the window, and its round picture shows something':
    async () => {
      for (const [width, height] of [
        [1440, 900],
        [900, 640],
      ] as const) {
        const page = await cardTown({ viewport: { width, height } });
        const fold = page.locator('#guide .guide-fold[aria-expanded=true]');
        if (await fold.isVisible()) await fold.click();
        for (const [x, y] of [
          [13, 26],
          [16, 26],
          [20, 26],
        ] as const) {
          await page.evaluate(
            ([x, y]) => {
              const view = game.view;
              view.centre(game.town, x!, y!);
              view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
              step();
            },
            [x, y],
          );
          await askAt(page, x, y);
          ok(await page.isVisible('#card.open'), `${width} at ${x}, ${y}`);
          await page.evaluate(async () => {
            await artIsHere();
            for (let i = 0; i < 20; i++) step(100);
          });
          const [px, py] = await placeOf(page, x, y);
          const found = await page.evaluate(
            ([a, b]) => {
              const { left, right, top, bottom } = document.getElementById('card')!.getBoundingClientRect();
              const canvas = document.getElementById('card-picture') as HTMLCanvasElement;
              const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
              return {
                covers: a! > left && a! < right && b! > top && b! < bottom,
                isInside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
                // An empty picture has one colour. The art itself has few.
                colours: new Set(new Uint32Array(data.buffer)).size > 15,
              };
            },
            [px, py],
          );
          deepEqual(found, { covers: false, isInside: true, colours: true }, `${width} ${x}`);
          await page.keyboard.press('Escape');
        }
      }
    },
  'cards 6: a dry pool, a bridge without builders and a closed one speak about just that': async () => {
    const page = await gardenTown();
    await page.evaluate(() => game.setTool('pool'));
    await page.mouse.click(...(await placeOf(page, 16, 22)));
    await page.evaluate(() => game.setTool('hand'));
    await askAt(page, 16, 22);
    const isFrom = (list: string[] = []) => ok(list.includes(said), said);
    let said = (await quote(page)).split('\n').at(-1)!;
    equal(await words(page, '#card-name'), 'Garden pool');
    isFrom(PIECE_CARDS.pool!.says.waits);
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const { town, view } = game;
      town.pave(Array.from({ length: 11 }, (_, i) => (24 + i) * 64 + 31));
      view.centre(town, 31, 36);
      game.setTool('street');
      step();
    });
    await dragOver(page, [31, 34], [31, 41]);
    await page.click('[data-do=build-crossing]');
    await page.evaluate(() => {
      game.setTool('hand');
      Object.assign(game.town.state.freePlay!.crossings![0]!, { staffed: false });
      step();
    });
    await askAt(page, 31, 38);
    equal(await words(page, '#card-name'), 'Low bridge');
    said = (await quote(page)).split('\n').at(-1)!;
    isFrom(CROSSING_CARDS.timberLow!.says.nobody);
    await page.evaluate(() => {
      game.town.state.freePlay!.crossings![0]!.closed = true;
    });
    await askAt(page, 31, 38);
    said = (await quote(page)).split('\n').at(-1)!;
    isFrom(CROSSING_CARDS.timberLow!.says.paused);
  },
  'cards 7: open ground tells what it offers to somebody who wants to build': async () => {
    const page = await cardTown({ viewport: { width: 900, height: 640 } });
    await page.evaluate(() => {
      const { town } = game;
      Object.assign(town.place('well', 14, 23)!, { site: 0 });
      town.rebuild();
      step();
    });
    await askAt(page, 17, 23);
    const card = (await words(page, '#card')).replace(/\s+/g, ' ');
    for (const part of ['Open ground', 'Good for', 'Level', 'Well, 3 steps', 'Surroundings'])
      ok(card.includes(part), card);
  },
  'cards 8: the small card replaces the panel and leaves the guide and the strip clear': async () => {
    const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
    await newFreeTown(page);
    ok(await page.locator('#guide .guide-fold').isVisible());
    let shown = 0;
    for (const x of [340, 420, 500])
      for (const y of [160, 260, 360, 460, 560]) {
        await page.mouse.click(x, y, { button: 'right' });
        const seen = await page.evaluate(() => {
          step();
          const isShown = (box: HTMLElement) => getComputedStyle(box).visibility === 'visible';
          const card = document.getElementById('card')!;
          if (!card.classList.contains('open')) return { over: [], waits: 0 };
          // It slides to its place, and only the place matters here.
          for (const move of card.getAnimations()) move.finish();
          const { left, right, top, bottom } = card.getBoundingClientRect();
          const isOver = (id: string) => {
            const box = document.getElementById(id)!;
            const other = box.getBoundingClientRect();
            const isClear =
              left >= other.right || right <= other.left || top >= other.bottom || bottom <= other.top;
            return !isClear && isShown(box);
          };
          return {
            over: ['bar', 'rail', 'panel', 'plans', 'guide', 'notice'].filter(isOver),
            waits: Number(left === document.getElementById('panel')!.getBoundingClientRect().left),
          };
        });
        deepEqual(seen.over, [], `${x} ${y}`);
        shown += seen.waits;
        // Otherwise the next right click can hit this card and just ask it for another line.
        await page.keyboard.press('Escape');
        equal(await page.locator('.behind').count(), 0);
        ok(await page.locator('#guide').isVisible());
      }
    ok(shown > 0, 'the card was never in the place of the panel');
  },
  'cards 5: a fast town goes on slowly while somebody talks, and who looks longer at a person hears of the button once':
    async () => {
      const page = await cardTown();
      await page.evaluate(() => localStorage.removeItem('senate-knows-cards'));
      await page.evaluate(() => {
        const { town } = game;
        const path = row(14, 24, 2);
        const home = town.state.blds.find((b) => b.live)!;
        town.state.walkers = [{ id: 9001, job: 'resident', bld: home.id, path, i: 0, t: 0, wait: 9000 }];
        step();
      });
      const lesson = 'Right click to hear more';
      const tip = () =>
        page.evaluate(() => {
          const box = document.getElementById('tip')!;
          return box.hidden ? '' : box.textContent;
        });
      const rest = async () => {
        await page.mouse.move(...(await placeOf(page, 20, 21)));
        const [x, y] = await page.evaluate(() => {
          const { box } = game.view.figures.get(9001)!;
          return [game.view.world.x + box.x, game.view.world.y + box.y - 14] as const;
        });
        await page.mouse.move(x, y);
        // Who only passes hears nothing.
        ok((await tip()) !== lesson);
        await page.waitForTimeout(1100);
        return tip();
      };
      equal(await rest(), lesson);
      equal(await page.evaluate(() => localStorage.getItem('senate-knows-cards')), 'told');
      await page.waitForTimeout(4200);
      ok((await rest()) !== lesson);
      const ticks = async (speed: number) =>
        page.evaluate((n) => {
          game.setSpeed(n);
          const { tick } = game.town.state;
          for (let i = 0; i < 20; i++) step(50);
          return game.town.state.tick - tick;
        }, speed);
      const fast = await ticks(4);
      await askAt(page, 16, 26);
      const slow = await ticks(4);
      ok(fast > 3 * slow && slow > 0, `${fast} ${slow}`);
    },
});

// ---------- farmhouses and their fields ----------
const farmTown = async (options: BrowserContextOptions = {}) => {
  const page = await newTown({ viewport: { width: 1440, height: 900 }, ...options });
  await page.evaluate(() => {
    const { town, view } = freeTown();
    town.state.money = 3000;
    view.centre(town, 21, 26);
    game.setTool('farmhouse' as never);
    step();
  });
  return page;
};
const cropsOf = (page: Page) =>
  page.evaluate(() => {
    const { fields } = game.town.state.freePlay as unknown as { fields: Record<string, { crop: string }> };
    const count: Record<string, number> = {};
    for (const { crop } of Object.values(fields)) count[crop] = (count[crop] ?? 0) + 1;
    return count;
  });
/** Presses, jumps to the other corner without a step between, and lets go. */
const sow = async (page: Page, from: [number, number], to: [number, number]) => {
  await page.mouse.move(...(await placeOf(page, ...from)));
  await page.mouse.down();
  await page.mouse.move(...(await placeOf(page, ...to)));
  await page.evaluate(() => step());
};
/** After a click the map may bring the land of the farm out from under the panels. */
const settled = async (page: Page) => {
  await page.waitForFunction(() => {
    step();
    return !game.view.glide;
  });
};
const farmAt = async (page: Page) => {
  await page.mouse.move(...(await placeOf(page, 21, 26)));
  await page.evaluate(() => step());
  const note = await words(page, '#crossing');
  await page.mouse.down();
  await page.mouse.up();
  await settled(page);
  const { x, y } = await page.evaluate(
    () => game.town.state.blds.find((b) => String(b.kind) === 'farmhouse')!,
  );
  return { note, x, y };
};
/** A street up to the hill beside the gate, and a press in the hand. The best place there is tile 4, 11. */
const hillTown = async (tool: 'winePress' | 'olivePress') => {
  const page = await newTown({ viewport: { width: 1440, height: 900 } });
  await page.evaluate((kind) => {
    const { town, view } = freeTown();
    const { size } = town.map;
    town.rules.vines = true;
    town.state.money = 3000;
    const street = [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 4].map((x, i) => {
      const y = [23, 22, 21, 20, 19, 18, 17, 16, 15, 15, 14, 14][i]!;
      return y * size + x;
    });
    town.pave(street);
    view.centre(town, 7, 13);
    game.setTool(kind as never);
    step();
  }, tool);
  await page.mouse.move(...(await placeOf(page, 5, 12)));
  await page.evaluate(() => step());
  return page;
};
const grovesOf = (page: Page) =>
  page.evaluate(() => Object.keys(game.town.state.freePlay!.groves ?? {}).length);
/** The press is ready, and its plants are so many months older. */
const pressOpen = (page: Page, months: number) =>
  page.evaluate((older) => {
    const { town, view } = game;
    const b = town.state.blds.find(({ kind }) => String(kind).endsWith('Press'))!;
    b.site = 0;
    for (const grove of Object.values(town.state.freePlay!.groves!)) grove.since -= older;
    town.rebuild();
    game.setTool('hand');
    view.chosen = { bld: b.id };
    game.refresh();
    step();
  }, months);
Object.assign(checks, {
  'brewer 1: he waits at the granary, the page asks as the wall does, and a yes brings his house and his beer':
    async () => {
      const page = await newTown({ viewport: { width: 1440, height: 900 } });
      await freeTownOn(page, 'comum');
      const at = await page.evaluate(() => {
        const { town, view } = game;
        const { rules, state } = town;
        Object.assign(rules, { barley: true, news: true });
        const book = state.freePlay! as unknown as Record<string, unknown>;
        Object.assign(book, { barley: true, card: -1 });
        state.money = 5000;
        const { gate, size, start } = town.map;
        // At the far end of the street, so that the arch of the gate hides nobody. The homes would too.
        for (const b of [...state.blds]) if (b.kind === 'plot') town.remove(b.y * size + b.x);
        const [gx, gy] = [(gate % size) + 12 * Math.sign(start[1]! - gate), Math.floor(gate / size)];
        const put = (kind: string) => {
          for (let far = 1; far < 30; far++)
            for (let y = gy - far; y <= gy + far; y++)
              for (let x = gx - far; x <= gx + far; x++) {
                const b = x >= 0 && y >= 0 && town.place(kind as never, x, y);
                if (b) return Object.assign(b, { site: 0, staffed: true });
              }
          throw new Error(`no place for ${kind}`);
        };
        (window as unknown as { put: typeof put }).put = put;
        const granary = put('granary');
        Object.assign(granary.stock, { barley: 80 });
        const month = town.month();
        Object.assign(state.freePlay!, {
          news: {
            events: {
              brewer: {
                cycle: 0,
                state: 'said',
                at: month,
                until: month,
                partner: 'clavenna',
                bld: granary.id,
              },
            },
          },
        });
        state.tick = month * 840 + 20 + 400;
        town.rebuild();
        view.centre(town, granary.x, granary.y);
        for (let i = 0; i < 4; i++) step();
        return granary.id;
      });
      const man = () =>
        page.evaluate((id) => {
          const one = game.view.life.creatures.get(`crew ${id} brewer`);
          const { world } = game.view;
          return one && [world.x + one.body.x * world.scale.x, world.y + (one.body.y - 12) * world.scale.y];
        }, at);
      await settled(page);
      const [x, y] = (await man())!;
      // His pictures come with him, and nobody can click on him before they are unpacked.
      let card = '';
      for (let i = 0; i < 40 && !card.includes('this kettle'); i++) {
        await page.mouse.click(x!, y!, { button: 'right' });
        card = await words(page, '#card');
        if (!card.includes('this kettle')) await page.waitForTimeout(100);
      }
      ok(card.includes('He came over the pass with this kettle'), card);
      await page.keyboard.press('Escape');
      // The notice is gone after some seconds, and the page still asks.
      await page.evaluate(() => {
        turnPage('goods');
        step();
      });
      const page2 = await words(page, '#ledger');
      ok(page2.includes('You have barley, I have a kettle.'), page2);
      await page.locator('#ledger [data-do=answer-news][data-yes]').click();
      await page.evaluate(() => step());
      const after = await words(page, '#ledger');
      equal(await page.locator('#ledger [data-do=answer-news]').count(), 0);
      ok(!after.includes('A man with a kettle'), after);
      ok(await page.evaluate(() => game.town.rules.goods.map(String).includes('beer')));
      await page.keyboard.press('Escape');
      const house = await page.evaluate(() => {
        const { put } = window as unknown as { put: (kind: string) => { id: number; stock: object } };
        // His kettle wants water near.
        put('well');
        const b = put('brewhouse');
        Object.assign(b.stock, { beer: 20 });
        game.town.rebuild();
        game.view.chosen = { bld: b.id };
        for (let i = 0; i < 6; i++) step();
        return b.id;
      });
      const panel = await words(page, '#info');
      for (const part of ['Brewhouse', 'up to 4 loads', '15 coins', '160 coins for 2 loads'])
        ok(panel.includes(part), panel);
      equal(await man(), undefined);
      equal(await page.evaluate((id) => !!game.view.buildings.get(id)?.sprite, house), true);
    },
  'gold 1: the panel of the washers says what a winter brings, and hides the choice without a quarry':
    async () => {
      const page = await newTown({ viewport: { width: 1280, height: 800 } });
      await freeTownOn(page, 'comum');
      await page.evaluate(() => {
        const { town, view } = game;
        game.setSpeed(0);
        town.state.money = 9000;
        // January, and a hut below the third fall. Only the panel is asked here: test/gold.test.ts follows the coins.
        while (town.month() % 12 !== 10) town.state.tick += 840;
        const [x, y, size] = [97, 55, town.map.size];
        town.pave([0, 1, 2].map((i) => (y + i) * size + x + 2));
        const b = town.place('goldWasher', x, y)!;
        b.site = 0;
        b.helpers = 8;
        Object.assign(town.state.freePlay!.gold!, { sand: { 3: 300 }, last: town.month() });
        view.centre(town, x, y);
        view.chosen = { bld: b.id };
        game.refresh();
        step();
        return b.id;
      });
      const panel = await words(page, '#info');
      for (const part of ['Gold washers', '300 of 390 coins', '100 coins, wages 32'])
        ok(panel.includes(part), panel);
      // Nothing to choose without a quarry.
      equal(await page.locator('#info [data-do=winter-hands]').count(), 0);
    },
  'barley 1: who holds barley reads who eats it, before he lets go of the mouse': async () => {
    const page = await newTown({ viewport: { width: 1440, height: 900 } });
    await page.evaluate(() => {
      const { town, view } = freeTown();
      Object.assign(town.rules, { barley: true });
      Object.assign(town.state.freePlay!, { barley: true });
      town.state.money = 3000;
      view.centre(town, 22, 27);
      game.setTool('farmhouse');
      step();
    });
    const { x, y } = await farmAt(page);
    await page.locator('#subject-list [data-crop=barley]').click();
    const [from, to] = await Promise.all([placeOf(page, x + 3, y), placeOf(page, x + 6, y + 3)]);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 4 });
    await page.evaluate(() => step());
    const note = await words(page, '#crossing');
    ok(note.includes('Homes without bread cook it. Bakers take it only in need.'), note);
    await page.mouse.up();
  },
  'vines 1: one click builds the press with twenty plants, says when they bear, and is one Undo':
    async () => {
      for (const [tool, when, wait] of [
        [
          'winePress',
          'September next year: 2 loads',
          'First wine in April in 2 years. Until then 123 coins go out.',
        ],
        [
          'olivePress',
          'November in 2 years: 2 loads',
          'First oil in November in 2 years. Until then 88 coins go out.',
        ],
      ] as const) {
        const page = await hillTown(tool);
        const note = await words(page, '#crossing');
        for (const part of [
          when,
          wait,
          'Then 4 loads a year',
          'on the hill',
          'Too early: we have no bread yet.',
        ])
          ok(note.includes(part), note);
        equal(await page.locator('#crossing .state.warn').count(), 1);
        await page.mouse.down();
        await page.mouse.up();
        equal(await grovesOf(page), 20);
        // All hands are taken, so no brush comes.
        equal(await page.evaluate(() => String(game.tool)), 'hand');
        await page.keyboard.press('Meta+z');
        equal(await grovesOf(page), 0);
        equal(await countKind(page, tool), 0);
      }
    },
  'vines 2: the panel shows a harvest that is years away, then the age and the jars, and gives the brush':
    async () => {
      const page = await hillTown('winePress');
      await page.mouse.down();
      await page.mouse.up();
      await pressOpen(page, 0);
      equal(await page.locator('#info .year .later').count(), 2);
      equal(await page.locator('#info [data-do=lay-fields]').count(), 0);
      let text = await words(page, '#info');
      for (const part of ['20 of 20', 'September next year', 'All five pick']) ok(text.includes(part), text);
      await page.evaluate(() => {
        const { town } = game;
        const { groves } = town.state.freePlay!;
        for (const tile of Object.keys(groves!).slice(0, 6)) delete groves![Number(tile)];
        town.state.blds.at(-1)!.press = { tended: 0, work: 0, bits: 0, jars: 40 };
      });
      await pressOpen(page, 14 * 12);
      text = await words(page, '#info');
      for (const part of ['14 of 20', '14 years', 'Opens in April', '2 loads']) ok(text.includes(part), text);
      equal(await page.locator('#info .year .reap').count(), 2);
      await page.click('#info [data-do=lay-fields]');
      equal(await page.evaluate(() => String(game.tool)), 'field');
      equal(await page.locator('#subject-list [data-crop=vine][aria-pressed=true]').count(), 1);
      // Without a farmhouse no crop is in the list.
      equal(await page.locator('#subject-list [data-crop]').count(), 1);
      await settled(page);
      await page.evaluate(() => {
        game.view.centre(game.town, 7, 13);
        step();
      });
      const before = await grovesOf(page);
      await sow(page, [3, 9], [6, 10]);
      ok((await words(page, '#crossing')).includes('Vines'), await words(page, '#crossing'));
      await page.mouse.up();
      const after = await grovesOf(page);
      ok(after > before && after <= 20, `${before} ${after}`);
      await page.keyboard.press('Meta+z');
      equal(await grovesOf(page), before);
    },
  'vines 9: a press that he cannot pay with its plants says what is short, and a click takes nothing':
    async () => {
      const page = await hillTown('olivePress');
      await page.evaluate(() => {
        const { town } = game;
        town.state.money = town.creditLimit + 50;
        step();
      });
      // Away and back: the card is made when the pointer comes to a tile.
      await page.mouse.move(...(await placeOf(page, 7, 16)));
      await page.mouse.move(...(await placeOf(page, 5, 12)));
      await page.evaluate(() => step());
      const note = await words(page, '#crossing');
      ok(note.includes('30 coins short'), note);
      ok(!note.includes('go out'), note);
      const before = await page.evaluate(() => game.town.state.money);
      await page.mouse.down();
      await page.mouse.up();
      equal(await countKind(page, 'olivePress'), 0);
      equal(await page.evaluate(() => game.town.state.money), before);
    },
  'vines 3: who removes an old tree hears its age first': async () => {
    const page = await hillTown('olivePress');
    await page.mouse.down();
    await page.mouse.up();
    await pressOpen(page, 14 * 12);
    const [x, y] = await page.evaluate(() => {
      const tile = Number(Object.keys(game.town.state.freePlay!.groves!)[0]);
      game.setTool('remove');
      return [tile % game.town.map.size, Math.floor(tile / game.town.map.size)] as [number, number];
    });
    await page.mouse.move(...(await placeOf(page, x, y)));
    await page.evaluate(() => step());
    ok((await words(page, '#tip')).includes('This olive tree is 14 years old.'), await words(page, '#tip'));
    await page.mouse.down();
    await page.mouse.up();
    equal(await grovesOf(page), 19);
  },
  'vines 4: a press in the place of an old one takes its plants, and closed jars are named before they go':
    async () => {
      const page = await hillTown('winePress');
      await page.mouse.down();
      await page.mouse.up();
      await pressOpen(page, 40);
      const [x, y] = await page.evaluate(() => {
        const b = game.town.state.blds.at(-1)!;
        b.press = { tended: 0, work: 0, bits: 0, jars: 40 };
        game.setTool('remove');
        return [b.x + 1, b.y + 1] as [number, number];
      });
      await page.mouse.move(...(await placeOf(page, x, y)));
      await page.evaluate(() => step());
      ok((await words(page, '#tip')).includes('2 loads of wine'), await words(page, '#tip'));
      // One click asks, and the second one does it.
      for (let i = 0; i < 2; i++) {
        await page.mouse.down();
        await page.mouse.up();
      }
      equal(await countKind(page, 'winePress'), 0);
      equal(await grovesOf(page), 20);
      await page.evaluate(() => game.setTool('winePress' as never));
      await page.mouse.move(...(await placeOf(page, x, y)));
      await page.evaluate(() => step());
      const note = await words(page, '#crossing');
      // It pays for the house only, and picks in September of this year.
      for (const part of ['It takes 20 old vines', '40 coins', 'September: 3.5 loads', 'April next year'])
        ok(note.includes(part), note);
    },
});
Object.assign(checks, {
  'fields 1: one click lays a farm with its first field, says for how many people, and gives the brush':
    async () => {
      const page = await farmTown();
      const { note } = await farmAt(page);
      for (const part of ['Farmhouse', 'coins', 'Wheat in June', 'feeds']) ok(note.includes(part), note);
      // On grass its first field is larger than on good land.
      const { wheat } = await cropsOf(page);
      ok(wheat >= 20 && wheat <= 32, `${wheat}`);
      equal(await page.evaluate(() => String(game.tool)), 'field');
      // The months of every crop stand below each other, and what fills the year of the farm has a frame.
      equal(await page.locator('#subject-list [data-crop]').count(), 5);
      ok((await page.locator('#subject-list .farm .fills').count()) > 0);
      ok((await page.locator('#subject-list .farm .reap svg').count()) > 0, 'a harvest has a second sign');
      await page.keyboard.press('Meta+z');
      deepEqual(await cropsOf(page), {});
      equal(await countKind(page, 'farmhouse'), 0);
    },
  'fields 2: a stroke is a rectangle at every size, a click is one tile, Shift clears, and each is one Undo':
    async () => {
      for (const scale of [0.5, 1, 2]) {
        const page = await farmTown();
        await page.evaluate((size) => {
          game.view.world.scale.set(size);
          game.view.centre(game.town, 21, 27);
          step();
        }, scale);
        const { x, y } = await farmAt(page);
        await page.click('#subject-list [data-crop=millet]');
        // Below the house, on open ground.
        await page.evaluate(() => {
          game.town.state.freePlay!.fields = {};
          game.town.rebuild();
          step();
        });
        await sow(page, [x, y + 3], [x + 2, y + 5]);
        equal(await page.evaluate(() => game.view.hints.sowing!.sown.size), 9, `${scale}`);
        ok((await words(page, '#crossing')).includes('Millet'));
        await page.mouse.up();
        deepEqual(await cropsOf(page), { millet: 9 });
        await sow(page, [x - 1, y + 4], [x - 1, y + 4]);
        await page.mouse.up();
        deepEqual(await cropsOf(page), { millet: 10 });
        await page.keyboard.down('Shift');
        await sow(page, [x, y + 3], [x + 1, y + 4]);
        await page.mouse.up();
        await page.keyboard.up('Shift');
        deepEqual(await cropsOf(page), { millet: 6 });
        await page.keyboard.press('Meta+z');
        deepEqual(await cropsOf(page), { millet: 10 });
        // Another crop goes over it.
        await page.keyboard.press('v');
        await sow(page, [x, y + 3], [x + 2, y + 3]);
        await page.mouse.up();
        deepEqual(await cropsOf(page), { millet: 7, beans: 3 });
      }
    },
  'fields 10: who sows after the season hears before the click that its people are paid for nothing':
    async () => {
      const page = await farmTown();
      const { x, y } = await farmAt(page);
      /** The note over nine tiles in this month of the first year, with this crop on the rest of the land. */
      const says = async (month: number, others?: string) => {
        await page.evaluate(
          ([now, crop, a, b]) => {
            const { town } = game;
            const house = town.state.blds.find((one) => String(one.kind) === 'farmhouse')!;
            const { size } = town.map;
            house.site = 0;
            // The town began in March.
            town.state.tick = (Number(now) - 3) * 840 + 20;
            town.state.freePlay!.fields = crop
              ? {
                  [(Number(b) + 4) * size + Number(a) - 1]: {
                    crop: crop as 'wheat',
                    farm: house.id,
                    grown: 0,
                    made: 0,
                  },
                }
              : {};
            town.rebuild();
            step();
          },
          [month, others, x, y] as const,
        );
        await page.click('#subject-list [data-crop=millet]');
        await sow(page, [x, y + 3], [x + 2, y + 5]);
        const note = await words(page, '#crossing');
        await page.keyboard.press('Escape');
        await page.mouse.up();
        await page.evaluate(() => game.setTool('field' as never));
        return note;
      };
      const late = 'Too late for this harvest. 10 people are paid until October.';
      ok((await says(8)).includes(late), await says(8));
      ok((await says(8, 'wheat')).includes(late), 'the wheat is in, and nobody has work any more');
      ok(!(await says(8, 'millet')).includes('Too late'), 'they work on the other millet anyway');
      ok(!(await says(4)).includes('Too late'), 'in April there is time');
      ok(!(await says(10)).includes('Too late'), 'in October it only waits for the spring');
    },
  'fields 3: what cannot be sown says why, full hands say so, and a right click puts the brush away':
    async () => {
      const page = await farmTown();
      const { x, y } = await farmAt(page);
      await page.mouse.move(...(await placeOf(page, x + 8, y + 4)));
      await page.evaluate(() => step());
      const why = await words(page, '#tip');
      ok(why.includes('Too far from a farmhouse'), why);
      await page.click('#subject-list [data-crop=millet]');
      await sow(page, [x - 3, y + 3], [x + 5, y + 5]);
      await page.mouse.up();
      // The rest of its land is more than its people can work.
      await sow(page, [x - 3, y - 3], [x + 5, y + 2]);
      const note = `${await words(page, '#crossing')} ${await words(page, '#tip')}`;
      ok(note.includes('Hands are full'), note);
      await page.mouse.up();
      equal(
        Object.values(await cropsOf(page)).reduce((sum, n) => sum + n),
        40,
      );
      const count = await words(page, '#subject-list .farm');
      ok(count.includes('40 of 40'), count);
      equal(await page.evaluate(() => game.view.hints.sowing!.free.length), 0, 'full hands invite nobody');
      // Remove shows which fields nobody would work.
      await page.mouse.click(...(await placeOf(page, x + 8, y + 4)), { button: 'right' });
      equal(await page.evaluate(() => game.tool), 'hand');
      await page.evaluate(() => {
        for (const b of game.town.state.blds) b.site = 0;
        game.town.rebuild();
        game.setTool('remove');
      });
      await page.mouse.move(...(await placeOf(page, x + 1, y + 1)));
      await page.evaluate(() => step());
      equal(await page.evaluate(() => game.view.hints.alone!.length), 40);
      ok((await words(page, '#tip')).includes('Nobody works 40 tiles'));
    },
  'fields 6: after its first harvest a farm hears of millet, and of beans only when they pay': async () => {
    const page = await farmTown();
    const { x, y } = await farmAt(page);
    const offered = async () => {
      await page.keyboard.press('Escape');
      await page.evaluate(
        ([a, b]) => {
          const { town, view } = game;
          for (const one of town.state.blds) one.site = 0;
          const house = town.bld(town.buildingAt[b * town.map.size + a])!;
          house.bits = { grain: 1 };
          town.rebuild();
          view.chosen = { bld: house.id };
          game.refresh();
        },
        [x, y] as const,
      );
      await page.click('#info [data-do=lay-fields]');
      await settled(page);
      return page.getAttribute('#subject-list [data-crop][aria-pressed=true]', 'data-crop');
    };
    equal(await offered(), 'millet');
    await page.evaluate(() => {
      const { town } = game;
      town.pave(row(33, 24, 6));
      if (!town.place('farmhouse' as never, 34, 21)) throw Error('No second farmhouse');
    });
    equal(await offered(), 'beans');
  },
  'fields 7: a street says which crops lie under it before they go, and Undo brings them back': async () => {
    const page = await farmTown();
    const { x, y } = await farmAt(page);
    await page.evaluate(
      ([a, b]) => {
        const { fields } = game.town.state.freePlay!;
        const { size } = game.town.map;
        for (const key of Object.keys(fields!)) delete fields![Number(key)];
        for (let i = 0; i < 4; i++)
          fields![(b + 4) * size + a + i] = {
            crop: i < 3 ? 'wheat' : 'beans',
            farm: game.town.buildingAt[b * size + a],
            grown: 0,
            made: 0,
          };
        game.town.rebuild();
        game.setTool('street');
      },
      [x, y] as const,
    );
    await sow(page, [x - 1, y + 4], [x + 4, y + 4]);
    const note = await words(page, '#tip');
    ok(note.includes('3 tiles of wheat and 1 of beans go'), note);
    equal(await page.evaluate(() => game.view.hints.alone!.length), 4);
    await page.mouse.up();
    deepEqual(await cropsOf(page), {});
    await page.keyboard.press('Meta+z');
    deepEqual(await cropsOf(page), { wheat: 3, beans: 1 });
  },
  'fields 8: who goes to the fields is asked in a town with farmhouses too, until its last harvest':
    async () => {
      const page = await farmTown();
      await farmAt(page);
      await page.evaluate(() => {
        const { town } = game;
        const house = town.state.blds.find((b) => String(b.kind) === 'farmhouse')!;
        house.site = 0;
        const { size } = town.map;
        // Wheat for all its hands, so that June and July want help.
        const { fields } = town.state.freePlay!;
        for (let i = 0; Object.keys(fields!).length < 40; i++)
          fields![(house.y + 3 + Math.floor(i / 9)) * size + house.x - 3 + (i % 9)] ??= {
            crop: 'wheat',
            farm: house.id,
            grown: 0,
            made: 0,
          };
        town.pave(row(9, 24, 6));
        Object.assign(town.place('plot', 9, 25)!, { live: true, floors: 1, site: 0 });
        town.rebuild();
      });
      const asks = (months: number) =>
        page.evaluate((n) => {
          const { ask } = game as unknown as { ask: { forecast: unknown } };
          game.town.state.tick = n * 840 + 5;
          const cast = (grain: number) => ({ grain, months: grain / 2, pisae: 0 });
          ask.forecast = () => ({ help: cast(24), work: cast(12) });
          turnPage('food');
          game.refresh();
          const inputs = [...document.querySelectorAll<HTMLInputElement>('#ledger .harvest input')];
          inputs.at(-1)?.click();
          act('close-ledger');
          return inputs.length;
        }, months);
      const answers: number[] = [];
      // The second June comes after the answer "work".
      for (const months of [3, 4, 5, 9, 15]) answers.push(await asks(months));
      deepEqual(answers, [2, 2, 0, 0, 2]);
      equal(await page.evaluate(() => game.town.state.policy.harvest), 'work');
    },
  'fields 9: the panel promises what the town can bring in, and says why it is less': async () => {
    const page = await farmTown();
    await farmAt(page);
    const says = async (crop: string) => {
      await page.evaluate((one) => {
        const { town, view } = game;
        const house = town.state.blds.find((b) => String(b.kind) === 'farmhouse')!;
        house.site = 0;
        for (const field of Object.values(town.state.freePlay!.fields!)) field.crop = one as 'wheat';
        town.rebuild();
        view.chosen = { bld: house.id };
        game.refresh();
      }, crop);
      return words(page, '#info dl.crops');
    };
    const wheat = await says('wheat');
    ok(/Wheat, \d+ tiles/.test(wheat) && !wheat.includes('0 loads'), wheat);
    const dry = await says('vegetables');
    ok(dry.includes('The beds are dry'), dry);
    ok(/\b0 loads/.test(dry), dry);
    // One crop for all its hands wants many people of the town, and nobody lives here yet.
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const { town } = game;
      const house = town.state.blds.find((b) => String(b.kind) === 'farmhouse')!;
      const { fields } = town.state.freePlay!;
      for (const key of Object.keys(fields!)) delete fields![Number(key)];
      for (let i = 0; i < 40; i++)
        fields![(house.y + 3 + Math.floor(i / 9)) * town.map.size + house.x - 3 + (i % 9)] = {
          crop: 'wheat',
          farm: house.id,
          grown: 0,
          made: 0,
        };
      town.rebuild();
    });
    const short = await says('wheat');
    ok(short.includes('Too few free people'), short);
  },
  'fields 5: no panel lies over the land of a new farm, and only wet land invites vegetables': async () => {
    for (const [dx, dy] of [
      [-6, 4],
      [6, -4],
      [8, 8],
    ]) {
      const page = await farmTown();
      await page.evaluate(
        ([x, y]) => {
          game.view.centre(game.town, 21 + x, 26 + y);
          game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
          step();
        },
        [dx, dy] as const,
      );
      const { x: left, y: top } = await farmAt(page);
      // The map glided away from under the panels, and the mouse did not: it can stand on the list of the crops now.
      await page.mouse.move(...(await placeOf(page, left + 1, top + 3)));
      await page.evaluate(() => step());
      const tiles = await page.evaluate(() => {
        const { size } = game.town.map;
        return game.view.hints.sowing!.reach.map((tile) => [tile % size, Math.floor(tile / size)] as const);
      });
      ok(tiles.length > 40);
      const boxes = await page.evaluate(() =>
        ['subject-list', 'tools', 'bar', 'guide', 'plans'].map((id) => {
          const { left, right, top, bottom } = document.getElementById(id)!.getBoundingClientRect();
          return { id, left, right, top, bottom };
        }),
      );
      for (const [x, y] of tiles) {
        const [px, py] = await placeOf(page, x, y);
        ok(px > 0 && px < 1440 && py > 0 && py < 900, `${x},${y} is off the screen`);
        const over = boxes.find((b) => px > b.left && px < b.right && py > b.top && py < b.bottom);
        ok(!over, `${over?.id} lies over ${x},${y}`);
      }
      await page.click('#subject-list [data-crop=vegetables]');
      await page.mouse.move(...(await placeOf(page, 21, 30)));
      await page.evaluate(() => step());
      equal(
        await page.evaluate(() => game.view.hints.sowing!.free.length),
        0,
        'dry land invites no vegetables',
      );
      await page.close();
    }
  },
  'fields 4: the list of the crops fits the smallest window, and Copy takes a farm with its fields':
    async () => {
      const page = await farmTown({ viewport: { width: 900, height: 640 } });
      const { x, y } = await farmAt(page);
      const fits = await page.evaluate(() => {
        const [list, tools, bar] = ['subject-list', 'rail', 'bar'].map((id) =>
          document.getElementById(id)!.getBoundingClientRect(),
        );
        const box = document.getElementById('subject-list')!;
        return (
          list!.right <= tools!.left &&
          list!.top >= bar!.bottom &&
          box.scrollWidth <= box.clientWidth + 1 &&
          [...box.querySelectorAll('[data-crop]')].every((row) => {
            row.scrollIntoView({ block: 'nearest' });
            const r = row.getBoundingClientRect();
            return r.top >= list.top - 1 && r.bottom <= list.bottom + 1;
          })
        );
      });
      ok(fits);
      await page.keyboard.press('Escape');
      await page.evaluate(() => {
        for (const b of game.town.state.blds) b.site = 0;
        game.town.rebuild();
        game.setTool('copy');
        // The new copy must land on the map, left of the tools at 900 px.
        game.view.centre(game.town, 25, 26);
        step();
      });
      await dragOver(page, [x, y], [x + 2, y + 2]);
      await page.evaluate(() => {
        game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
        step();
      });
      await page.mouse.move(...(await placeOf(page, x + 9, y + 1)));
      await page.evaluate(() => step());
      ok((await words(page, '#block')).includes('tiles of crops'), await words(page, '#block'));
      ok((await page.locator('#block .year .work').count()) > 0);
    },
});

// ---------- gardens ----------
/** A town with goods in a store and three homes, and what the checks count in it. */
const gardenTown = async () => {
  const page = await newTown({ viewport: { width: 1440, height: 900 } });
  await page.evaluate(() => {
    const { town, view } = freeTown();
    const store = town.place('store', 10, 21)!;
    Object.assign(store, { site: 0, stock: { pottery: 100, wood: 100 } });
    for (const x of [12, 14, 16]) Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1, q: 1 });
    town.rebuild();
    view.centre(town, 14, 24);
    step();
    step();
  });
  return page;
};
const placeOf = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => at(a!, b!), [x, y]);
/** Drags with the real mouse from one tile to another one. */
const dragOver = async (page: Page, from: [number, number], to: [number, number], isDone = true) => {
  await page.mouse.move(...(await placeOf(page, ...from)));
  await page.mouse.down();
  await page.mouse.move(...(await placeOf(page, ...to)), { steps: 6 });
  await page.evaluate(() => step());
  if (isDone) await page.mouse.up();
  await page.evaluate(() => step());
};
const pieces = (page: Page) =>
  page.evaluate(() => (game.town.state.freePlay!.pieces ?? []).map(({ kind }) => kind as string));

Object.assign(checks, {
  'gardens 1: one drag shows its price and its homes, builds a garden, and one Undo takes it back':
    async () => {
      const page = await gardenTown();
      await page.evaluate(() => game.setTool('garden'));
      await dragOver(page, [15, 19], [19, 22], false);
      const tip = await words(page, '#tip');
      ok(/homes? (become|come)/.test(tip) && tip.includes('coins') && tip.includes('gardeners'), tip);
      ok(tip.split('\n').length <= 4, tip);
      equal((await pieces(page)).length, 0);
      const money = await page.evaluate(() => game.town.state.money);
      await page.mouse.up();
      equal((await pieces(page)).length, 20);
      equal(await page.evaluate(() => game.tool), 'hand');
      await press(page, 'undo');
      equal((await pieces(page)).length, 0);
      equal(await page.evaluate(() => game.town.state.money), money);
    },
  'gardens 2: Escape in the middle of a drag builds nothing': async () => {
    const page = await gardenTown();
    await page.evaluate(() => game.setTool('square'));
    await dragOver(page, [15, 19], [18, 22], false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    equal((await pieces(page)).length, 0);
    equal(await page.evaluate(() => game.tool), 'hand');
  },
  'gardens 3: V takes the next form, a wall stands on a border, and Remove takes it from there': async () => {
    const page = await gardenTown();
    await page.evaluate(() => game.setTool('border'));
    await page.keyboard.press('v');
    equal(await page.locator('#subject-list [data-form][aria-pressed=true]').innerText(), 'Garden wall');
    await dragOver(page, [15, 21], [18, 21]);
    deepEqual(await pieces(page), ['wall', 'wall', 'wall', 'wall']);
    equal(await page.evaluate(() => game.tool), 'border');
    await page.keyboard.press('x');
    // The border between two rows of tiles, in the middle of the second wall.
    const spot = await page.evaluate(() => {
      const [p] = game.town.state.freePlay!.pieces!.slice(1);
      const { size } = game.town.map;
      const [a, b] = [p!.tile, p!.across!].map((tile) => at(tile % size, Math.floor(tile / size)));
      return [(a![0] + b![0]) / 2, (a![1] + b![1]) / 2] as [number, number];
    });
    await page.mouse.move(...spot);
    await page.mouse.click(...spot);
    equal((await pieces(page)).length, 3);
  },
  'gardens 4: beds come in rows and keep the tool, a tree goes out of the hand': async () => {
    const page = await gardenTown();
    await page.evaluate(() => game.setTool('herbs'));
    await dragOver(page, [14, 22], [17, 22]);
    deepEqual(await pieces(page), ['herbs', 'herbs', 'herbs', 'herbs']);
    equal(await page.evaluate(() => game.tool), 'herbs');
    await page.evaluate(() => game.setTool('plane'));
    await page.mouse.click(...(await placeOf(page, 19, 22)));
    equal((await pieces(page)).at(-1), 'plane');
    equal(await page.evaluate(() => game.tool), 'hand');
    // Copy takes one more of what lies under the pointer.
    await page.mouse.move(...(await placeOf(page, 15, 22)));
    await page.keyboard.press('c');
    equal(await page.evaluate(() => game.tool), 'herbs');
  },
  'gardens 5: a click opens the panel of a piece, and the plan "Beauty" says why a place has its word':
    async () => {
      const page = await gardenTown();
      await page.evaluate(() => game.setTool('pool'));
      await page.mouse.click(...(await placeOf(page, 16, 22)));
      await page.evaluate(() => game.setTool('hand'));
      await page.mouse.click(...(await placeOf(page, 16, 22)));
      await page.evaluate(() => step());
      const panel = await words(page, '#info');
      ok(panel.startsWith('Garden pool') && panel.includes('Dry') && panel.includes('Surroundings'), panel);
      await page.keyboard.press('Escape');
      await page.keyboard.press('5');
      await page.mouse.move(...(await placeOf(page, 18, 22)));
      await page.waitForTimeout(400);
      const tip = await words(page, '#tip');
      ok(tip.startsWith('Plain') && tip.split('\n').length <= 3, tip);
      ok((await words(page, '#legend')).includes('Splendid'));
    },
  'gardens 6: a home says what its surroundings miss, and gives the tool': async () => {
    const page = await gardenTown();
    const panel = await page.evaluate(() => {
      const { town, view } = game;
      const home = town.state.blds.find((b) => b.kind === 'plot')!;
      Object.assign(home, { q: 2, cloth: 9, meals: ['bread', 'bread', 'fish'], hungry: 0 });
      Object.assign(home.got, { food: 9, goods: 9, bread: 9, watch: 9 });
      const well = town.place('fountain', 11, 25) ?? town.place('well', 18, 25)!;
      Object.assign(home.at, { water: well.id, shrine: well.id, baths: well.id });
      well.kind = 'fountain';
      view.chosen = { bld: home.id };
      game.refresh();
      return document.getElementById('info')!.textContent ?? '';
    });
    ok(panel.includes('This place is Plain') && !panel.includes('SurroundingsPlain'), panel);
    await page.locator('#info [data-tool=herbs]').click();
    equal(await page.evaluate(() => game.tool), 'herbs');
  },
  'gardens 9: what stops the rank names Pleasant, and leads to the plan Beauty with a tool': async () => {
    const page = await gardenTown();
    await page.evaluate(() => {
      const { town } = game;
      const fountain = town.place('fountain', 11, 25) ?? town.place('well', 18, 25)!;
      fountain.kind = 'fountain';
      // Decent homes that miss only a Pleasant place.
      for (const home of town.state.blds.filter((b) => b.kind === 'plot')) {
        Object.assign(home, { q: 2, cloth: 9, meals: ['bread', 'bread', 'fish'], hungry: 0 });
        Object.assign(home.got, { food: 9, goods: 9, bread: 9, watch: 9 });
        Object.assign(home.at, { water: fountain.id, shrine: fountain.id, baths: fountain.id });
      }
      town.state.freePlay!.rank = 3;
      turnPage('goals');
    });
    await page.click('#ledger [data-step=homes] button');
    const why = await words(page, '#ledger [data-key=why-0]');
    ok(why.includes('3 homes') && why.includes('Pleasant'), why);
    await page.click('#ledger [data-key=why-0] button');
    ok(await page.locator('#ledger').isHidden(), 'the ledger closes');
    equal(await page.evaluate(() => game.view.lens), 'beauty');
    ok(['herbs', 'plane', 'urn'].includes(await page.evaluate(() => game.tool)), 'a tool in the hand');
    await page.evaluate(() => step());
    const signs = await page.evaluate(() => game.view.marks.signs);
    equal(signs.split('pleasant').length - 1, 3);
    const legend = await words(page, '#legend');
    ok(legend.includes('Splendid') && legend.includes('Pleasant'), legend);
  },
  'gardens 7: the episodes have no gardens and eight plans': async () => {
    const page = await newTown();
    equal(await page.locator('#subject [data-do=lens]').count(), 8);
    equal(await page.locator('[data-group=gardens]').count(), 0);
  },
  'gardens 8: all tools fit in a small window, and the open group stays above the plans': async () => {
    const page = await gardenTown();
    await page.setViewportSize({ width: 900, height: 640 });
    await page.evaluate(() => step());
    const list = await page.evaluate(() => {
      const box = document.getElementById('rail')!;
      return box.scrollHeight - box.clientHeight;
    });
    ok(list <= 1, String(list));
    if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
    await page.locator('[data-group=gardens]').click();
    await press(page, 'more-tools');
    const [panelList, plans] = await page.evaluate(() =>
      ['subject-list', 'plans'].map(
        (id) => document.getElementById(id)!.getBoundingClientRect().toJSON() as DOMRect,
      ),
    );
    ok(panelList!.bottom <= plans!.top, `${panelList!.bottom} ${plans!.top}`);
    equal(await page.locator('#subject-list [data-tool]').count(), 23);
  },
  'page 110: the start waits only for the pictures of the town, and a free town brings its own': async () => {
    const page = await open(await newVisitor(), () => {
      // At the moment at which the game is ready.
      let ready: unknown;
      Object.defineProperty(window, 'game', {
        configurable: true,
        get: () => ready,
        set(now) {
          ready = now;
          Object.assign(window, {
            packedAtStart: document.querySelectorAll('script[data-part^=sheet]').length,
          });
        },
      });
    });
    /** So many sheets stay packed when these themes are open. A new theme is packed until a town asks for it. */
    const without = (...opened: string[]) => sheetsInPage.filter((n) => !opened.includes(themes[n]!)).length;
    equal(
      await page.evaluate(() => (window as unknown as { packedAtStart: number }).packedAtStart),
      without('town'),
    );
    await page.evaluate(() => void freeTown());
    const packed = await page.evaluate(() => document.querySelectorAll('script[data-part^=sheet]').length);
    // The valley of Arretium has tufa, and needs no picture of the other three rocks. What it may not build stays packed too.
    const { fire, bigTown, pit, water, fields, brick } = await page.evaluate(() => game.town.rules);
    const allowed = Object.entries({ fire, aqueduct: bigTown, pit, water, fields, bricks: brick });
    equal(
      packed,
      without(
        'town',
        'soon',
        'free',
        'stone',
        'stone0',
        ...allowed.flatMap(([theme, on]) => (on ? theme : [])),
      ),
    );
  },
  'page 112: a sheet takes one byte for a pixel on the graphics card, and the page forgets its pixels':
    async () => {
      const page = await newTown();
      const seen = await page.evaluate(async () => {
        const { town, view } = freeTown();
        town.place('well', 6, 25);
        step();
        const sources = new Set(
          [...view.buildings.values()].flatMap(({ sprite }) => sprite?.texture.source ?? []),
        );
        // The theme "soon" comes with this town, and the page forgets the pixels a second after that.
        await artIsHere();
        const isForgotten = () => [...sources].every(({ resource }) => resource instanceof HTMLImageElement);
        for (let i = 0; i < 400 && !isForgotten(); i++) await new Promise((done) => setTimeout(done, 25));
        return [...sources].map(({ format, resource, pixelWidth }) => [
          format,
          (resource as object).constructor.name,
          pixelWidth,
        ]);
      });
      ok(seen.length > 0);
      // An image that nobody has unpacked, and no bitmap with 16 MB.
      for (const [format, kind, width] of seen) {
        deepEqual([format, kind], ['r8unorm', 'HTMLImageElement']);
        ok(Number(width) > 1, 'the sheet is there');
      }
    },
  'page 111: without helpers beside the page the game still starts, and a browser that is too old says so':
    async () => {
      // open() waits until the game stands there.
      await open(await newVisitor(), () => {
        window.Worker = class {
          constructor() {
            throw new Error('No worker');
          }
        } as never;
      });
      const old = await (await newVisitor()).newPage();
      await old.addInitScript(() => Reflect.deleteProperty(window, 'DecompressionStream'));
      await old.goto(GAME_PAGE);
      ok((await old.locator('#stage').innerText()).startsWith('This browser cannot open the game'));
    },
});

// ---------- building with the mouse ----------
/** What the tool shows now. */
const hintsNow = (page: Page) =>
  page.evaluate(() => {
    const { hints } = game.view;
    return {
      wall: hints.wall,
      remove: hints.remove,
      kinds: hints.design?.pieces.map(({ kind }) => kind as string),
      first: hints.design?.pieces[0],
      loses: hints.loses ?? [],
      closes: hints.closes ?? [],
    };
  });
/** The pointer goes to this place of the map, in tiles and parts of a tile. */
const pointAt = async (page: Page, x: number, y: number) => {
  const [px, py] = await page.evaluate(
    ([a, b]) => {
      const spot = at(Math.floor(a!), Math.floor(b!));
      const [u, w] = [(a! % 1) - 0.5, (b! % 1) - 0.5];
      const { scale } = game.view.world;
      // The view is not turned: one tile to the right is 40 pixels right and 20 down.
      return [spot[0]! + 40 * (u - w) * scale.x, spot[1]! + 20 * (u + w) * scale.y];
    },
    [x, y],
  );
  await page.mouse.move(px!, py!);
  await page.evaluate(() => step());
};
/** One tile of garden wall with one click, on the border that is nearest to this place. */
const wallAt = async (page: Page, x: number, y: number) => {
  await page.evaluate(() => game.setTool('border'));
  await page.click('[data-form=wall]');
  await pointAt(page, x, y);
  await page.mouse.down();
  await page.mouse.up();
  deepEqual(await pieces(page), ['wall']);
  await page.evaluate(() => game.setTool('remove'));
};
const tipNow = (page: Page) => page.locator('#tip').innerText();
Object.assign(checks, {
  'build 1: Remove shows and takes what is under the pointer: the wall at the border, the home in the middle':
    async () => {
      const page = await gardenTown();
      await wallAt(page, 14.08, 25.5);
      await pointAt(page, 14.08, 25.5);
      ok((await hintsNow(page)).wall !== undefined, 'the wall is red');
      await pointAt(page, 14.6, 25.5);
      const middle = await hintsNow(page);
      equal(middle.wall, undefined);
      ok(middle.remove !== undefined, 'the home is red');
      // On the wall a click takes the wall, and a hand that shakes does not take the home.
      await pointAt(page, 14.08, 25.5);
      await page.mouse.down();
      await pointAt(page, 14.6, 25.5);
      await pointAt(page, 14.6, 26.5);
      await page.mouse.up();
      equal((await pieces(page)).length, 0);
      equal(await page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'plot').length), 3);
    },
  'build 5: what is not shown is not built: a garden that is pulled off the map costs nothing': async () => {
    const page = await gardenTown();
    await page.evaluate(() => {
      game.view.centre(game.town, 3, 21);
      game.setTool('garden');
      step();
    });
    const from = await page.evaluate(() => at(3, 19));
    const out = await page.evaluate(() => at(-3, 21));
    await page.mouse.move(from[0]!, from[1]!);
    await page.mouse.down();
    await page.mouse.move(...(await placeOf(page, 6, 21)), { steps: 4 });
    ok((await hintsNow(page)).kinds!.length > 0);
    await page.mouse.move(out[0]!, out[1]!, { steps: 4 });
    equal((await hintsNow(page)).kinds, undefined);
    await page.mouse.up();
    equal((await pieces(page)).length, 0);
  },
  'build 6: V in the middle of a drag changes what stands there at once': async () => {
    const page = await gardenTown();
    await page.evaluate(() => game.setTool('square'));
    await dragOver(page, [15, 19], [17, 21], false);
    ok((await hintsNow(page)).kinds!.includes('urn'));
    await page.keyboard.press('v');
    ok((await hintsNow(page)).kinds!.includes('plane'));
    await page.mouse.up();
    const built = await pieces(page);
    ok(built.includes('plane') && !built.includes('urn'), built.join());
  },
  'build 7: a fountain says which basins run dry and which homes lose by it': async () => {
    const page = await gardenTown();
    const homes = await page.evaluate(() => {
      const { town } = game;
      town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
      const { size } = town.map;
      const place = (kind: 'trough' | 'herbs' | 'plane', x: number, y: number) =>
        ({ id: town.state.next++, kind, tile: y * size + x }) as const;
      const free = town.state.freePlay!;
      // The oldest basins take the water first, so the one beside the homes is the last.
      free.pieces = Array.from({ length: 31 }, (_, i) =>
        place('trough', 30 + (i % 8), 4 + Math.floor(i / 8)),
      );
      free.pieces.push(place('herbs', 14, 27), place('plane', 15, 27), place('trough', 16, 27));
      free.gardeners = 3;
      town.rebuild();
      free.gardeners = 3;
      game.setTool('fountain');
      return town.state.blds.filter((b) => b.kind === 'plot').map(({ id }) => id);
    });
    await pointAt(page, 18.5, 25.5);
    const tip = await tipNow(page);
    ok(/pieces? gets? no water/.test(tip), tip);
    ok((await hintsNow(page)).closes.length > 0, 'the dry basins are red');
    ok((await hintsNow(page)).loses.every((id) => homes.includes(id)));
  },
  'build 8: a garden on a meadow says what the herd loses': async () => {
    const page = await gardenTown();
    // Little meadow lies near this fold, so it cannot go anywhere else.
    await page.evaluate(() => {
      const { town } = game;
      town.remove(22 * town.map.size + 11);
      town.place('sheep', 11, 22)!.site = 0;
      town.rebuild();
      game.setTool('garden');
    });
    await dragOver(page, [15, 19], [19, 23], false);
    const tip = await tipNow(page);
    ok(tip.includes('Sheepfold'), tip);
    equal((await hintsNow(page)).loses.length, 1);
  },
  'build 10: one drag is one Undo, for beds, for plots and for Remove': async () => {
    const page = await gardenTown();
    const count = () =>
      page.evaluate(() => [
        game.town.state.freePlay!.pieces?.length ?? 0,
        game.town.state.blds.filter((b) => b.kind === 'plot').length,
      ]);
    const before = await count();
    await page.evaluate(() => game.setTool('herbs'));
    await dragOver(page, [14, 21], [19, 21]);
    deepEqual(await count(), [6, before[1]]);
    ok(!(await tipNow(page)).includes('taken'), await tipNow(page));
    await page.keyboard.press('x');
    await dragOver(page, [14, 21], [19, 21]);
    deepEqual(await count(), [0, before[1]]);
    await press(page, 'undo');
    deepEqual(await count(), [6, before[1]]);
    await press(page, 'undo');
    deepEqual(await count(), before);
  },
  'build 15: a wall beside a store with goods goes with one click, and the goods stay': async () => {
    const page = await gardenTown();
    await wallAt(page, 11.5, 21.08);
    await pointAt(page, 11.5, 21.08);
    await page.mouse.down();
    await page.mouse.up();
    equal((await pieces(page)).length, 0);
    equal(await page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'store').length), 1);
  },
  'build 16: a basin without a conduit says to mend the conduit, and shows it': async () => {
    const page = await gardenTown();
    await page.evaluate(() => {
      const { town, view } = game;
      const id = town.state.next++;
      town.state.freePlay!.pieces = [{ id, kind: 'trough', tile: 22 * town.map.size + 17 }];
      town.rebuild();
      view.chosen = { piece: id };
      game.refresh();
    });
    const panel = await words(page, '#info');
    ok(panel.includes('Mend the Old conduit'), panel);
    await page.click('#info [data-do=show-building]');
    equal(await page.evaluate(() => game.town.bld(game.view.chosen.bld)?.kind), 'conduit');
  },
  'build 9 and 20: the card of a bridge says what the gardens lose, and the keyboard goes with the choice':
    async () => {
      const page = await open(await newVisitor());
      await page.setViewportSize({ width: 900, height: 640 });
      await page.evaluate(() => {
        const { town, view } = freeTown();
        town.pave(Array.from({ length: 24 }, (_, i) => at24(3 + i)));
        function at24(x: number) {
          return 24 * town.map.size + x;
        }
        town.pave(Array.from({ length: 13 }, (_, i) => (24 + i) * town.map.size + 26));
        Object.assign(town.place('store', 18, 25)!, { site: 0, stock: { wood: 160, pottery: 160 } });
        for (const x of [20, 22]) Object.assign(town.place('plot', x, 22)!, { live: true, floors: 2, q: 2 });
        town.state.money = 5000;
        town.rebuild();
        view.centre(town, 22, 21);
        view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
        game.setTool('garden');
        step();
      });
      await dragOver(page, [20, 18], [24, 21]);
      await page.evaluate(() => {
        game.town.rebuild();
        game.view.centre(game.town, 27, 38);
        // Keep both banks in the map, clear of the permanent right panel.
        game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
        game.setTool('street');
        step();
      });
      equal(await page.evaluate(() => game.town.state.freePlay!.gardeners), 3);
      await dragOver(page, [26, 34], [26, 41]);
      const card = await words(page, '#crossing');
      const bridge = (await page.locator('#crossing').boundingBox())!;
      const plans = (await page.locator('#plans').boundingBox())!;
      ok(bridge.y + bridge.height <= plans.y, 'the bridge leaves the plans free');
      // It is ready before a garden runs wild, so it costs no home anything.
      ok(!card.includes('gardeners'), card);
      const focused = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.kind ?? '');
      const chosen = () => page.locator('#crossing [aria-pressed=true]').getAttribute('data-kind');
      equal(await focused(), await chosen());
      const first = await chosen();
      await page.keyboard.press('Tab');
      ok((await chosen()) !== first);
      equal(await focused(), await chosen());
      // A ferry keeps its hands for ever.
      await page.evaluate(() => {
        game.town.state.blds.filter((b) => b.kind === 'plot')[1].floors = 1;
        game.town.rebuild();
        game.refresh();
      });
      while ((await chosen()) !== 'ferry') await page.keyboard.press('Tab');
      const ferry = await words(page, '#crossing');
      ok(
        ferry.includes('This takes the gardeners. In 3 months') && ferry.includes('pleasant surroundings'),
        ferry,
      );
      ok((await hintsNow(page)).loses.length > 0, 'these homes are red');
      const says = await page.locator('#crossing [role=status]').textContent();
      const price = await words(page, '#crossing [data-do=build-crossing]');
      const total = await words(page, '#crossing [aria-pressed=true] b:last-of-type');
      equal(/\d+/.exec(total)![0], /\d+/.exec(price)![0]);
      ok(says!.includes(/\d+/.exec(price)![0]), `${says} ${price}`);
      await page.keyboard.press('Escape');
      ok(await page.locator('#crossing').isHidden());
      equal(await page.evaluate(() => document.activeElement === document.body), true);
      equal(await page.evaluate(() => game.town.state.freePlay!.crossings?.length ?? 0), 0);
    },
  'build 21: a wall shows the edge under the pointer, its size while you draw, and no warning afterwards':
    async () => {
      const page = await gardenTown();
      await page.evaluate(() => {
        game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
        game.setTool('border');
      });
      await page.keyboard.press('v');
      const { size } = await page.evaluate(() => ({ size: game.town.map.size }));
      const tile = 20 * size + 16;
      await pointAt(page, 16.1, 20.5);
      let { first } = await hintsNow(page);
      deepEqual([first!.tile, first!.across], [tile - 1, tile]);
      await pointAt(page, 16.5, 20.1);
      first = (await hintsNow(page)).first;
      deepEqual([first!.tile, first!.across], [tile - size, tile]);
      await page.mouse.down();
      await pointAt(page, 19.5, 20.1);
      ok((await tipNow(page)).includes('4 tiles'), await tipNow(page));
      await page.mouse.up();
      await page.evaluate(() => step());
      equal((await pieces(page)).length, 4);
      ok(!(await tipNow(page)).includes('taken'), await tipNow(page));
      await page.evaluate(() => game.setTool('garden'));
      await dragOver(page, [14, 18], [18, 21], false);
      ok((await tipNow(page)).includes('5 × 4 tiles'), await tipNow(page));
    },
  'build 22: a courtyard is one drag': async () => {
    const page = await gardenTown();
    await page.evaluate(() => {
      Object.assign(game.town.state.blds.find((b) => b.kind === 'store')!.stock, { pottery: 160 });
      game.setTool('garden');
    });
    await page.click('[data-form=courtyard]');
    await dragOver(page, [14, 19], [18, 22]);
    const built = await pieces(page);
    // Eighteen sides, and one of them is open.
    equal(built.filter((kind) => kind === 'paintedWall').length, 17);
    await press(page, 'undo');
    equal((await pieces(page)).length, 0);
  },
});

Object.assign(checks, {
  'table 1: a named house keeps its pin, and its supper leads to the shop': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    const shop = await page.evaluate(() => {
      const { town, view } = freeTown();
      const home = town.place('plot', 12, 25)!;
      Object.assign(home, {
        live: true,
        site: 0,
        floors: 3,
        q: 2,
        family: 3,
        pantry: { bread: 6, beans: 2, pork: 2 },
        meals: ['bread', 'bread'],
      });
      home.got.food = 4;
      const shop = town.place('food', 15, 25)!;
      const store = town.place('granary', 9, 21)!;
      Object.assign(store, { site: 0 });
      Object.assign(shop, { site: 0, stock: { pork: 1 } });
      town.rebuild();
      view.centre(town, 14, 24);
      view.chosen = { bld: home.id };
      game.refresh();
      step();
      return shop.id;
    });
    const panel = await words(page, '#info');
    const order = [
      'House of the Annii',
      'Decent',
      'No well',
      'Take: well',
      'Next meal: bread.',
      'They need 1 more unit of pork for a full dish.',
      'Show the shop',
      'To stay Decent',
    ];
    let last = -1;
    for (const part of order) {
      const index = panel.indexOf(part);
      ok(index > last, panel);
      last = index;
    }
    ok(!panel.includes('(15, 25)') && !panel.includes('Bread, bread'), panel);
    // The full list of wishes can scroll. The remedy for tonight's meal must be visible immediately.
    ok(
      await page
        .locator('#info')
        .evaluate(
          (box) =>
            box.scrollWidth <= box.clientWidth &&
            [...box.querySelectorAll('button')].some(
              (b) =>
                b.textContent?.includes('Show the shop') &&
                b.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom,
            ),
        ),
      panel,
    );
    const pin = page.locator('#info .house-name [data-do=pin-family]');
    await pin.click();
    equal(await pin.getAttribute('aria-pressed'), 'true');
    // From the keyboard the place stays on the button, and a reader hears one name with two states.
    await pin.focus();
    const said = () =>
      pin.evaluate((one) => [one.ariaLabel, one.ariaPressed, one === document.activeElement]);
    deepEqual(await said(), ['Follow in the annals', 'true', true]);
    await page.keyboard.press('Enter');
    deepEqual(await said(), ['Follow in the annals', 'false', true]);
    await page.keyboard.press('Space');
    deepEqual(await said(), ['Follow in the annals', 'true', true]);
    equal(await page.evaluate(() => game.town.state.freePlay!.pin?.family), 3);
    const before = await page.evaluate(() => at(15, 25));
    await page.click(`#info .supper [data-do=show-building][data-id="${shop}"]`);
    equal(await page.evaluate(() => game.view.chosen.bld), shop);
    const after = await page.evaluate(() => {
      step(2000);
      return at(15, 25);
    });
    ok(before[0] !== after[0] || before[1] !== after[1], 'The camera moves to the shop');
    await page.evaluate(() => {
      const book = game.town.state.freePlay!;
      book.rank = book.rankSeen = 4;
      turnPage('goals');
      game.refresh();
    });
    const ledger = await words(page, '#ledger');
    ok(ledger.includes('0 Comfortable or Handsome homes') && !ledger.includes('no higher rank'), ledger);
    ok(await page.locator('#ledger [data-do=rank-why]').count());
  },
  'table 2: the smaller pledge on the trade page': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      const { town } = freeTown();
      town.place('store', 9, 21);
      const book = town.state.freePlay!;
      book.order = {
        partner: 'pisae',
        good: 'cloth',
        units: 60,
        sent: 0,
        due: town.month() + 9,
        state: 'asked',
      };
      turnPage('goods');
      game.refresh();
    });
    await page.click('#ledger [data-do=answer-order][data-take=small]');
    equal(await page.evaluate(() => game.town.state.freePlay!.order!.units), 40);
  },
  'handsome 1: the house has the name of its family, and nobody has to become Handsome': async () => {
    const page = await gardenTown();
    const [house, plain, people] = await page.evaluate(() => {
      const { town, view } = game;
      const [first, second] = town.state.blds.filter((b) => b.kind === 'plot');
      const all = { cloth: 12, floors: 4, meals: ['bread', 'bread', 'fish', 'bread', 'bread', 'beans'] };
      Object.assign(first!, all, { q: 4, family: 3 });
      Object.assign(second!, all, { q: 3 });
      const panel = (id: number) => {
        view.chosen = { bld: id };
        game.refresh();
        step();
        return document.getElementById('info')!.textContent ?? '';
      };
      const texts = [panel(first!.id), panel(second!.id)];
      view.chosen = {};
      turnPage('people');
      return [...texts, document.getElementById('ledger')!.textContent ?? ''];
    });
    ok(house!.includes('House of the Annii') && house!.includes('Handsome. 40 people'), house);
    ok(plain!.includes('Comfortable home') && !plain!.includes('House of'), plain);
    ok(people!.includes('Handsome') && people!.includes('Comfortable'), people);
  },
});

// ---------- scenarios ----------
/** Opens the title, begins this scenario and reads its cards. The clock stands still. */
async function beginScenario(page: Page, id: string) {
  await openLetter(page, id);
  await page.click(`[data-do=begin-scenario][data-scenario=${id}]`);
  await page.evaluate(() => {
    while (topScreen() === 'screen-cards') act('next-card');
    game.setSpeed(0);
  });
}
const readCards = (page: Page) =>
  page.evaluate(() => {
    while (topScreen() === 'screen-cards') act('next-card');
    game.setSpeed(0);
    step();
  });
async function beginSaga(page: Page) {
  await openLetter(page, 'saga-the-rivers');
  await page.click('[data-do=begin-scenario][data-scenario=saga-the-rivers]');
  await readCards(page);
}
/** The present episode is counted now. */
const countSaga = (page: Page, state: 'won' | 'lost') =>
  page.evaluate((how) => {
    const { saga } = game.town.state.freePlay!;
    Object.assign(saga!.book, { state: how, letter: null, result: { months: 9, people: 210, coins: 300 } });
    step();
    step(3800);
    step();
  }, state);
Object.assign(checks, {
  'guide: the task and its button are whole at every size, then the goals, then the sentence': async () => {
    const page = await open(await newVisitor());
    await beginSaga(page);
    const shot = process.env.SAGA_SHOTS;
    for (const [width, height] of [
      [1440, 900],
      [1180, 820],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      for (const voices of [1, 2, 3, 4]) {
        const bad = await page.evaluate((many) => {
          const { town } = game;
          const free = town.state.freePlay!;
          town.state.blds = town.state.blds.filter((b) => b.kind !== 'plot' || b.live);
          // The longest task of the three episodes, with its own sentence.
          (game as unknown as { ask: { guide(): object } }).ask.guide = () => ({
            id: 'longest',
            say: 'The gate is at one end and the water at the other. Between them are six doors and a dog, and he counts too.',
            task: 'Place more House plots. Then look at what the new homes lack, and open Goods and trade.',
            tool: 'port',
            done: false,
          });
          delete free.order;
          delete free.favours;
          const due = town.month() + 8;
          if (many > 1)
            free.order = {
              partner: 'cortona',
              good: 'fish',
              units: 40,
              sent: 0,
              due,
              state: 'taken',
            } as never;
          if (many > 2)
            free.favours = {
              now: { id: 'kilns', state: 'taken', asked: town.month(), due, wants: 1 },
              past: [],
            } as never;
          for (let i = 0; i < 30; i++) step(900);
          // The fourth time he opens the list himself: four goals, each on a line of its own.
          if (many > 3)
            document.querySelector<HTMLButtonElement>('#guide [data-do=goals][aria-expanded=false]')?.click();
          step();
          const box = document.getElementById('guide')!;
          const task = box.querySelector('.task')!;
          const told = box.querySelector('.told')!;
          const [outside, mine, text] = [box, task, told].map((one) => one.getBoundingClientRect());
          const button = box.querySelector('footer button')!.getBoundingClientRect();
          const wrong: string[] = [];
          if (
            task.textContent !==
            'Place more House plots. Then look at what the new homes lack, and open Goods and trade.'
          )
            wrong.push(`task: ${task.textContent}`);
          if (
            task.scrollHeight > task.clientHeight + 1 ||
            mine!.bottom > outside!.bottom ||
            mine!.top < text!.bottom - 1
          )
            wrong.push('the task is cut');
          if (button.bottom > outside!.bottom + 1 || button.bottom > innerHeight)
            wrong.push('the button is cut');
          // Nothing stands half behind the edge: a goal and a sentence are whole lines, or not there.
          for (const one of told.querySelectorAll('.fold, .count, .marks li, .writer p'))
            if (
              one.getClientRects().length &&
              one.getBoundingClientRect().top < text!.bottom - 13 &&
              one.getBoundingClientRect().bottom > text!.bottom + 1
            )
              wrong.push(`half: ${one.textContent!.slice(0, 40)}`);
          return wrong;
        }, voices);
        if (shot) await page.screenshot({ path: `${shot}/guide-${width}-${voices}.png` });
        deepEqual(bad, [], `${width} x ${height}, ${voices} lines`);
      }
    }
  },
  'saga: a loss offers the saved month, the episode again and the next one, also after January and a reload':
    async () => {
      const page = await open(await newVisitor());
      await beginSaga(page);
      await countSaga(page, 'won');
      await press(page, 'next-episode');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/2');
      await readCards(page);
      // A year later the January of this town lies over its first day.
      await page.evaluate(() => {
        for (let i = 0; i < 840 * 11; i++) {
          if (game.town.state.freePlay!.saga!.book.letter)
            game.town.answerLetter('own') || game.town.answerLetter('house') || game.town.answerLetter('me');
          game.town.step();
          if (i % 840 === 0) step();
        }
        game.town.state.money = 777;
      });
      await countSaga(page, 'lost');
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      await reload(page);
      await press(page, 'continue');
      await page.evaluate(() => step());
      equal(await screenNow(page), 'screen-ruin');
      for (const name of ['to-january', 'restart-episode', 'next-episode'])
        equal(await page.locator(`#screen-ruin [data-do=${name}]`).count(), 1, name);
      await press(page, 'restart-episode');
      await page.waitForSelector('#screen-fresh');
      await press(page, 'lose-town');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.state === 'open');
      const now = await page.evaluate(() => {
        const { saga, card } = game.town.state.freePlay!;
        return { id: saga!.book.id, month: game.town.month() - saga!.began, card };
      });
      deepEqual(now, { id: 'the-rivers/2', month: 0, card: 0 });
    },
  'saga: at the end of March the clock says why it waits, with the next episode beside it': async () => {
    for (const button of ['stay', 'next-episode']) {
      const page = await open(await newVisitor());
      await beginSaga(page);
      await page.evaluate(() => {
        const { town } = game;
        town.state.freePlay!.years![0]!.add += 2;
        step();
      });
      await countSaga(page, 'won');
      if (button === 'stay') {
        await press(page, 'stay');
        await page.evaluate(() => dispatchEvent(new Event('pagehide')));
        await reload(page);
        await press(page, 'continue');
        const before = await page.evaluate(() => {
          game.setSpeed(1);
          const { tick } = game.town.state;
          for (let i = 0; i < 20; i++) step();
          return tick - game.town.state.tick;
        });
        equal(before, 0);
        ok((await words(page, '#guide')).includes('The next part begins today'), await words(page, '#guide'));
        equal(await page.locator('#bar [data-do=next-episode]').count(), 1);
        await page.click('#bar [data-do=next-episode]');
      } else await press(page, button);
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/2');
    }
  },
  'windows 14: an answer and goods that were set aside are never replaced without a question': async () => {
    const visitor = await newVisitor();
    const first = await open(visitor);
    await beginSaga(first);
    await first.evaluate(() => {
      game.town.state.freePlay!.saga!.book.letter = 'boat';
      dispatchEvent(new Event('pagehide'));
    });
    const second = await open(visitor);
    await press(second, 'continue');
    await isAway(second);
    await second.evaluate(() => {
      step();
      game.setSpeed(0);
      document.querySelector<HTMLButtonElement>('[data-do=answer][data-answer=sold]')!.click();
    });
    await first.evaluate(() => {
      game.town.state.money += 5;
      dispatchEvent(new Event('pagehide'));
    });
    await press(second, 'play-here');
    await second.waitForSelector('#screen-which');
  },
  'saga: from its letter through two doors, also after a loss and a reload, in a place of its own':
    async () => {
      const page = await open(await newVisitor({ viewport: { width: 1440, height: 900 } }));
      const shot = async (name: string) => {
        const folder = process.env.SAGA_SHOTS;
        if (folder) await page.screenshot({ path: `${folder}/${name}.png` });
      };
      const now = () =>
        page.evaluate(() => {
          const { saga, ruined } = game.town.state.freePlay!;
          return { id: saga!.book.id, state: saga!.book.state, scar: saga!.scar, ruined };
        });
      /** The count as if it had come now. */
      const count = (state: 'won' | 'lost') =>
        page.evaluate((how) => {
          const { town } = game;
          const { saga } = town.state.freePlay!;
          // One live family is enough for the door.
          const plot = town.state.blds.find((b) => b.kind === 'plot')!;
          Object.assign(plot, { live: true, floors: Math.max(1, plot.floors) });
          Object.assign(saga!.book, {
            state: how,
            letter: null,
            result: { months: 9, people: 210, coins: 300 },
          });
          step();
          step(3800);
          step();
        }, state);
      await openLetter(page, 'saga-the-rivers');
      await page.waitForTimeout(2500);
      await shot('1-letter');
      await page.click('[data-do=begin-scenario][data-scenario=saga-the-rivers]');
      await shot('2-card');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
        step();
      });
      await shot('3-town');
      equal((await now()).id, 'the-rivers/1');
      await count('won');
      equal(await screenNow(page), 'screen-end');
      await shot('4-won');
      // Who keeps building finds the door beside the guide, also after a reload.
      await press(page, 'stay');
      await page.evaluate(() => step());
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      ok((await saved(page, 'scenario-saga-the-rivers')).length > 100);
      equal(await saved(page, 'free-river-mouth'), '');
      await reload(page);
      await shot('5-title');
      await press(page, 'continue');
      await page.evaluate(() => step());
      equal((await now()).state, 'won');
      await press(page, 'next-episode');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/2');
      await shot('6-second');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
        step();
      });
      await shot('7-second-town');
      equal(
        JSON.parse(await saved(page, 'scenario-saga-the-rivers')).state.freePlay.saga.book.id,
        'the-rivers/2',
      );
      await count('lost');
      equal(await screenNow(page), 'screen-ruin');
      ok((await words(page, '#screen-ruin')).includes('We have no port.'));
      await shot('8-lost');
      await press(page, 'next-episode');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/3');
      const third = await now();
      equal(third.scar, 'the-rivers/2');
      equal(third.state, 'open');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
      });
      await count('won');
      // To the other town. The one at home keeps its save, and the saga goes on in a place of its own.
      await press(page, 'next-episode');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id.startsWith('the-rivers/4'));
      equal(
        JSON.parse(await saved(page, 'scenario-saga-the-rivers')).state.freePlay.saga.book.id,
        'the-rivers/3',
      );
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
      });
      await count('won');
      // He sees at the end that his own town waits, and the door leads there.
      ok((await words(page, '#screen-end')).includes('Home waits until you come back'));
      await shot('9-away');
      await press(page, 'next-episode');
      await page.waitForFunction(() => game.town.state.freePlay!.saga!.book.id === 'the-rivers/5');
      equal(await page.evaluate(() => game.town.map.key), 'river-mouth');
      // The mole lies in the middle of the picture while the first card is open. Nobody has sent anything, so these are its stakes.
      const light = await page.evaluate(() => {
        step();
        const b = game.town.state.blds.find(({ kind }) => kind === 'lighthouse')!;
        return [topScreen(), b.work!.done];
      });
      deepEqual(light, ['screen-cards', 0]);
      await shot('9-home');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
      });
      await count('won');
      ok((await words(page, '#screen-end')).includes('One more part belongs on this wall'));
      await shot('9-last');
      // A copy goes free. The town of the saga stays as it is.
      await press(page, 'play-free');
      await page.waitForFunction(() => !game.town.state.freePlay!.saga);
      await page.evaluate(() => {
        step();
        dispatchEvent(new Event('pagehide'));
      });
      equal(JSON.parse(await saved(page, 'scenario-saga-the-rivers')).state.freePlay.saga.book.state, 'won');
      equal(JSON.parse(await saved(page, 'free-river-mouth')).state.freePlay.saga, undefined);
      await shot('10-free');
    },
  'the mark: the next episode keeps the final count and leaves the old town at home': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      game.town.startEpisode(2);
      const story = game.town.state.story!;
      story.card = -1;
      story.ended = true;
      story.result = { months: 21, coins: 700, people: 350, food: 8 };
      story.goals = { order: 'done', opening: 'done' };
      step();
      step(3800);
    });
    await press(page, 'next-episode');
    const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
    equal(book.home?.people, 350);
    equal(book.home?.templeOpen, true);
    equal(book.home?.orderMet, true);
    equal(JSON.parse(await saved(page)).state.story.episode, 2);
    equal(JSON.parse(await saved(page, 'scenario-the-mark')).state.freePlay.scenario.home.people, 350);
  },
  'the mark: even when saving fails the count comes from the town on screen': async () => {
    const page = await newTown();
    await page.evaluate(() => {
      breakSaves('senate-save-game', 'senate-save-end-2');
      game.town.startEpisode(2);
      Object.assign(game.town.state.story!, {
        card: -1,
        ended: true,
        result: { months: 21, coins: 700, people: 420, food: 8 },
      });
      step();
      step(3800);
    });
    await press(page, 'next-episode');
    equal(await screenNow(page), 'screen-fresh');
    await press(page, 'lose-town');
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.home?.people), 420);
  },
  'the mark: opening an old completed town cannot invent a final count': async () => {
    const page = await newTown();
    await toTitle(page);
    await spoilSave(
      page,
      `Object.assign(state.story, {
      episode: 2, ended: true, card: -1,
      result: { months: 21, coins: 700, people: 350, food: 8 }
    });`,
    );
    await reload(page);
    await goOn(page);
    await page.evaluate(() => {
      step(3800);
      if (topScreen() === 'screen-end') act('stay');
      step();
    });
    equal(await saved(page, 'end-2'), '');
    ok(!(await words(page, '#guide')).includes('last episode'));
    await press(page, 'next-episode');
    const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
    equal(book.id, 'the-mark');
    equal(book.home, undefined);
  },
  'the mark: the third plate opens a separate town without a count from home': async () => {
    const page = await open(await newVisitor());
    // Nobody begins with the third one.
    await openEpisode(page, 3);
    ok((await words(page, '#screen-places > section')).includes('Finish episode 2 first'));
    equal(await page.locator('[data-do=begin-scenario]').count(), 0);
    await page.evaluate(() => localStorage.setItem('senate-plate-2', '[true,false,false]'));
    await reload(page);
    await openEpisode(page, 3);
    equal(await page.locator('#screen-places .dish').count(), 5);
    equal(await page.locator('#screen-places .letter').count(), SCENARIOS.length + SAGAS.length);
    ok((await words(page, '#screen-places > section')).includes('The mark'));
    await press(page, 'begin-scenario');
    await page.evaluate(() => {
      while (topScreen() === 'screen-cards') act('next-card');
      game.setSpeed(0);
      step();
    });
    const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
    equal(book.id, 'the-mark');
    equal(book.home, undefined);
    ok((await saved(page, 'scenario-the-mark')).length > 100);
    await reload(page);
    await press(page, 'continue');
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.id), 'the-mark');
  },
  'the second handle: the river report opens the next town and keeps both saves': async () => {
    const page = await open(await newVisitor());
    await page.evaluate(() => localStorage.setItem('senate-plate-2', '[true]'));
    await reload(page);
    await openEpisode(page, 3);
    await press(page, 'begin-scenario');
    await page.evaluate(() => {
      while (topScreen() === 'screen-cards') act('next-card');
      game.setSpeed(0);
      const book = game.town.state.freePlay!.scenario!;
      book.state = 'won';
      book.answers = ['whose/both'];
      book.told.whose = 27;
      game.town.state.tick = book.ends * 840;
      book.result = { months: book.ends, people: 350, coins: 700, plainPeople: 300, byBoat: 12 };
      step();
      step(3800);
    });
    await page.click('#screen-end [data-do=next-episode]');
    equal(await page.evaluate(() => game.town.state.freePlay!.scenario?.river?.gate), 'both');
    equal(JSON.parse(await saved(page, 'scenario-the-mark')).state.freePlay.scenario.state, 'won');
    equal(
      JSON.parse(await saved(page, 'scenario-the-second-handle')).state.freePlay.scenario.river.gate,
      'both',
    );
  },
  'the second handle: the fourth plate waits for the third and works without its count': async () => {
    const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
    await openEpisode(page, 4);
    ok((await words(page, '#screen-places > section')).includes('Finish episode 3 first'));
    equal(await page.locator('[data-do=begin-scenario]').count(), 0);
    await page.evaluate(() => localStorage.setItem('senate-plate-3', '[true]'));
    await reload(page);
    await openEpisode(page, 4);
    await press(page, 'begin-scenario');
    ok((await words(page, '#screen-cards')).includes('The second handle'));
    const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
    equal(book.id, 'the-second-handle');
    equal(book.river, undefined);
    ok((await saved(page, 'scenario-the-second-handle')).length > 100);
    await reload(page);
    await press(page, 'continue');
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.id), 'the-second-handle');
  },
  'the poet: the fifth plate needs the fourth, but no saved answers': async () => {
    const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
    await openEpisode(page, 5);
    ok((await words(page, '#screen-places > section')).includes('Finish episode 4 first'));
    equal(await page.locator('[data-do=begin-scenario]').count(), 0);
    await page.evaluate(() => localStorage.setItem('senate-plate-4', '[true]'));
    await reload(page);
    await openEpisode(page, 5);
    await press(page, 'begin-scenario');
    ok((await words(page, '#screen-cards')).includes('The poet does not like noise'));
    const book = await page.evaluate(() => game.town.state.freePlay!.scenario!);
    equal(book.id, 'the-poet');
    equal(book.poet?.gate, undefined);
    equal(book.poet?.cups, undefined);
    await reload(page);
    await press(page, 'continue');
    equal(await page.evaluate(() => game.town.state.freePlay?.scenario?.id), 'the-poet');
  },
  'places 1: a new player sees where to start, and on the map each thing says what it is before he chooses':
    async () => {
      const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
      equal(await page.locator('#screen-title nav button.main').getAttribute('data-do'), 'new-game');
      await press(page, 'places');
      for (const [width, height] of [
        [900, 640],
        [1440, 900],
        [2560, 1300],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(350);
        const outside = await page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>('#screen-places :is(.room,.board,.letter,.dish)'),
          ].flatMap((thing) => {
            const { left, right, top, bottom } = thing.getBoundingClientRect();
            const isIn = left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
            return isIn ? [] : [thing.textContent];
          }),
        );
        deepEqual(outside, [], `${width} x ${height}`);
      }
      await page.setViewportSize({ width: 900, height: 640 });
      await page.waitForTimeout(350);
      // The story is open from the start, and nothing else is red.
      equal(await words(page, '#screen-places > section button.main'), 'Begin here');
      equal(await page.locator('#screen-places .begin').count(), 1);
      equal(await page.locator('.room .paint').count(), 0);
      equal(await page.locator('.room').count(), 4);
      equal(await page.locator('.letter.sealed').count(), SCENARIOS.length + SAGAS.length);
      // The second plate lies on its face, and says why.
      ok((await page.locator('.dish.shut').first().textContent())!.includes('Finish episode 1 first'));
      await openLetter(page, 'cook-at-the-far-end');
      ok((await words(page, '#screen-places > section')).includes('Chreste'));
      // Escape closes the sheet first, and then the map.
      await page.keyboard.press('Escape');
      equal(await page.locator('#screen-places > section').count(), 0);
      await page.keyboard.press('Escape');
      equal(await screenNow(page), 'screen-title');
      await openLetter(page, 'cook-at-the-far-end');
      await press(page, 'begin-scenario');
      equal(await screenNow(page), 'screen-cards');
    },
  'places labels: all five plates and the letters can be read beside the sheet': async () => {
    const page = await newTown();
    await toTitle(page);
    await openPlace(page, 'river-mouth');
    for (const [width, height] of ITALY_SIZES) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(450);
      const sheet = await page.locator('#screen-places > section').boundingBox();
      ok(sheet);
      equal(await page.locator('#screen-places .dish').count(), 5);
      equal(await page.locator('#screen-places .letter').count(), SCENARIOS.length + SAGAS.length);
      for (const item of await page.locator('#screen-places :is(.letter,.dish)').all()) {
        await item.hover();
        const label = item.locator('.label');
        const box = await label.boundingBox();
        ok(box);
        const { x, y } = box;
        const right = x + box.width;
        const bottom = y + box.height;
        const text = await label.innerText();
        ok(x >= 0 && y >= 0 && right <= width && bottom <= height, text);
        ok(
          right <= sheet.x || x >= sheet.x + sheet.width || bottom <= sheet.y || y >= sheet.y + sheet.height,
          text,
        );
      }
    }
  },
  'places 15: four towns at every place leave names, pictures and letters clear': async () =>
    fullItaly(await open(await newVisitor())),
  'places 5: a sheet covers no board, also with long names, and its button is in sight': async () => {
    const page = await open(await newVisitor());
    for (const map of ['arretium-open', 'river-mouth', 'comum', 'faesulae']) {
      await freeTownOn(page, map);
      await page.evaluate(() => {
        game.town.state.freePlay!.names = { town: 'Mmmmmmmmmm Mmmmmmm' };
      });
      await toTitle(page);
    }
    await press(page, 'places');
    const things = await page.locator('#screen-places :is(.board, .letter, .dish)').evaluateAll((all) =>
      all
        .map((one) => (one as HTMLElement).dataset)
        .map(({ do: act, place, scenario, episode }) => ({
          act,
          of: place
            ? `[data-place="${place}"]`
            : scenario
              ? `[data-scenario="${scenario}"]`
              : `[data-episode="${episode}"]`,
        })),
    );
    for (const [width, height] of [
      [900, 640],
      [1140, 760],
      [1280, 720],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(350);
      for (const { act: does, of } of things) {
        await onMap(page, `[data-do=${does}]${of}`);
        await page.mouse.move(width / 2, 2);
        await page.waitForTimeout(260);
        const bad = await page.evaluate(() => {
          const sheet = document.querySelector('#screen-places > section')!.getBoundingClientRect();
          const covered = [...document.querySelectorAll('#screen-places :is(.board, .letter, .dish)')].filter(
            (one) => {
              const { left, right, top, bottom } = one.getBoundingClientRect();
              const isOut = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight;
              return (
                isOut ||
                (left < sheet.right && right > sheet.left && top < sheet.bottom && bottom > sheet.top)
              );
            },
          );
          const last = document.querySelector('#screen-places > section .buttons')!.getBoundingClientRect();
          return [
            ...covered.map((one) => one.textContent),
            ...(last.bottom > sheet.bottom ? ['button'] : []),
          ];
        });
        deepEqual(bad, [], `${width} x ${height}: ${of}`);
      }
    }
  },
  'places 2: a town stands on the land as he built it, goes on with one click, and is drawn once for each save':
    async () => {
      const page = await newTown();
      await toTitle(page);
      await newFreeTown(page, 'arretium-open');
      await page.evaluate(() => {
        const { town } = game;
        town.pave(row(3, 24, 26));
        for (let x = 8; x < 26; x += 2) town.place('plot', x, 22);
        for (const b of town.state.blds)
          if (b.kind === 'plot') Object.assign(b, { live: true, floors: 1, site: 0 });
        town.rebuild();
        town.state.money = 1234;
      });
      await toTitle(page);
      await press(page, 'places');
      const picture = () => page.locator('#screen-places .town img').getAttribute('src');
      await page.waitForSelector('#screen-places .town img');
      const first = await picture();
      ok((await words(page, '.board[data-place=arretium-open]')).startsWith('Arretium'));
      await page.hover('#screen-places .town');
      ok((await words(page, '.board[data-place=arretium-open]')).includes('First year, 80 people'));
      await page.keyboard.press('Escape');
      await press(page, 'places');
      equal(await picture(), first);
      await page.click('#screen-places .town');
      deepEqual(await page.evaluate(() => [game.town.map.key, game.town.state.money]), [
        'arretium-open',
        1234,
      ]);
    },
  'places 3: the family and the town get their names, and carry them everywhere': async () => {
    const page = await open(await newVisitor());
    await openPlace(page, 'river-mouth');
    await page.click('[data-do=take-family][data-name=Statilius]');
    equal(await page.inputValue('[data-change=name-family]'), 'Statilius');
    await page.click('[data-change=name-town]');
    await page.keyboard.type('Willow  Ford 3 and much more');
    await page.click('[data-do=free-fresh]');
    ok((await words(page, '#screen-cards')).includes('Statilius Hilarus'));
    await page.evaluate(() => {
      act('next-card');
      game.setSpeed(0);
      turnPage('goals');
    });
    deepEqual(await page.evaluate(() => game.town.state.freePlay!.names), {
      family: 'Statilius',
      town: 'Willow Ford and',
    });
    ok((await words(page, '#ledger')).includes('Willow Ford and, the family of Statilius'));
    await page.evaluate(() => act('close-ledger'));
    await toTitle(page);
    await reload(page);
    ok((await words(page, '[data-do=continue]')).startsWith('Continue · Willow Ford and'));
    await press(page, 'places');
    ok((await words(page, '.board[data-place=river-mouth]')).startsWith('Willow Ford and'));
    // The question before it goes calls it by its name. Without a clear yes it stays.
    await openPlace(page, 'river-mouth');
    ok((await words(page, '#screen-places .towns')).includes('Willow Ford and'));
    await page.click('#screen-places [data-do=remove-town]');
    await page.waitForSelector('#screen-fresh');
    ok((await words(page, '#screen-fresh')).includes('Remove “Willow Ford and”?'));
    await page.keyboard.press('Enter');
    equal(await screenNow(page), 'screen-places');
    equal(await page.locator('#screen-places .towns li').count(), 1);
  },
  'places 6: with the keyboard alone he writes both names, and Enter never founds one': async () => {
    const page = await open(await newVisitor());
    await press(page, 'places');
    const focus = () =>
      page.evaluate(() => {
        const now = document.activeElement as HTMLElement;
        return now.dataset.change ?? now.dataset.do ?? now.localName;
      });
    // The sheet that is open from the start has the keyboard. Escape gives it back to its board.
    equal(await focus(), 'section');
    await page.keyboard.press('Escape');
    equal(await focus(), 'episode');
    const board = page.locator('.board[data-place=river-mouth]');
    await board.focus();
    await page.keyboard.press('Enter');
    equal(await focus(), 'section');
    await page.keyboard.press('Escape');
    ok(await board.evaluate((one) => one === document.activeElement));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    equal(await focus(), 'name-family');
    await page.keyboard.type('Rufius');
    await page.keyboard.press('Enter');
    equal(await focus(), 'name-town');
    await page.keyboard.type('Reed');
    // With the mouse, and with Tab over the three names.
    await page.click('#screen-places [data-change=name-family]');
    await page.keyboard.press('End');
    await page.keyboard.type('n');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    equal(await focus(), 'name-town');
    await page.keyboard.press('End');
    await page.keyboard.type(' Bank');
    await page.keyboard.press('Enter');
    equal(await focus(), 'level');
    await page.click('#screen-places [data-do=free-fresh]');
    const names = () => page.evaluate(() => game.town.state.freePlay!.names);
    deepEqual(await names(), { family: 'Rufiusn', town: 'Reed Bank' });
    // From inside a town he comes to the same sheet. Nothing of the last time is written there.
    await page.evaluate(() => {
      act('next-card');
      act('settings');
      act('new-game');
    });
    equal(await screenNow(page), 'screen-places');
    equal(await page.inputValue('[data-change=name-family]'), '');
    equal(await page.inputValue('[data-change=name-town]'), '');
    await page.click('[data-change=name-family]');
    await page.keyboard.type('Oppius');
    await page.click('[data-change=name-town]');
    await page.keyboard.type('Alder');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
    equal(await screenNow(page), 'screen-places');
    equal(await focus(), 'level');
    await page.click('#screen-places [data-do=free-fresh]');
    deepEqual(await names(), { family: 'Oppius', town: 'Alder' });
    // The first one waits where it was.
    await toTitle(page);
    await openPlace(page, 'river-mouth');
    deepEqual(await page.locator('#screen-places .towns b').allTextContents(), ['Alder', 'Reed Bank']);
  },
  'places 8: he renames, copies, removes and deletes a town, and the others keep every letter': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'river-mouth');
    await toTitle(page);
    const first = await saved(page, 'free-river-mouth');
    const rows = () => page.locator('#screen-places .towns b').allTextContents();
    await openPlace(page, 'river-mouth');
    // A copy gets its name at once.
    await page.click('#screen-places [data-do=copy-town]');
    await page.waitForSelector('#screen-places .naming input');
    ok(await page.evaluate(() => document.activeElement?.matches('.naming input')));
    await page.keyboard.type('Reed Bank');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('.naming'));
    deepEqual((await rows()).sort(), ['Pisae', 'Reed Bank']);
    equal(await saved(page, 'free-river-mouth'), first);
    await page.click('#screen-places .towns [data-save^="free-river-mouth."][data-do=pick-town]');
    await page.click('#screen-places [data-do=free-play][data-save^="free-river-mouth."] >> visible=true');
    equal(await page.evaluate(() => game.town.state.freePlay!.names!.town), 'Reed Bank');
    // What he builds there reaches only that town, also after a reload and in its January.
    await page.evaluate(() => {
      game.town.state.money = 4321;
      dispatchEvent(new Event('pagehide'));
    });
    await reload(page);
    ok((await words(page, '[data-do=continue]')).includes('Reed Bank'));
    await press(page, 'continue');
    equal(await page.evaluate(() => game.town.state.money), 4321);
    equal(await saved(page, 'free-river-mouth'), first);
    await toTitle(page);
    await openPlace(page, 'river-mouth');
    equal(await page.locator('.board[data-place=river-mouth] small').textContent(), '2 towns');
    // Removed: out of the lists, and still in the settings.
    await page.click('#screen-places [data-do=remove-town]');
    await page.waitForSelector('#screen-fresh');
    ok((await words(page, '#screen-fresh')).includes('Remove “Reed Bank”?'));
    await press(page, 'lose-town');
    await page.waitForFunction(() => document.querySelectorAll('#screen-places .towns li').length === 1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    ok(!(await words(page, '[data-do=continue]')).includes('Reed Bank'));
    const aside = async () => {
      await press(page, 'settings');
      await press(page, 'show-aside');
      await page.waitForSelector('#screen-disk');
    };
    await aside();
    await press(page, 'open-from-file');
    await page.waitForFunction(() => !topScreen() && game.town.state.money === 4321);
    // And gone for good, after a second question.
    await toTitle(page);
    await openPlace(page, 'river-mouth');
    await page.click('#screen-places [data-do=remove-town]');
    await page.waitForSelector('#screen-fresh');
    await press(page, 'lose-town');
    await page.waitForFunction(() => document.querySelectorAll('#screen-places .towns li').length === 1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await aside();
    await press(page, 'delete-town');
    ok((await words(page, '#screen-fresh')).includes('Delete “Reed Bank”?'));
    await press(page, 'lose-town');
    await page.waitForFunction(() => topScreen() !== 'screen-disk' && topScreen() !== 'screen-fresh');
    deepEqual(
      await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('river-mouth.'))),
      [],
    );
    equal(await saved(page, 'free-river-mouth'), first);
    // The first town has a name that an older version of the game knows. It can be removed, and never deleted.
    await openPlace(page, 'river-mouth');
    await page.click('#screen-places [data-do=remove-town]');
    await page.waitForSelector('#screen-fresh');
    await press(page, 'lose-town');
    await page.waitForSelector('#screen-places .founding');
    equal(await saved(page, 'free-river-mouth'), first);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await aside();
    equal(await page.locator('[data-do=delete-town]').count(), 0);
  },
  'places 9: a town from a file stands beside the one that is there, and a new town begins only when this one is safe':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'comum');
      const path = await fileFrom(page, 'keep-on-disk');
      await page.evaluate(() => {
        game.town.state.money = 1234;
      });
      await toTitle(page);
      const mine = await saved(page, 'free-comum');
      await fromDisk(page, path);
      await press(page, 'open-from-file');
      await page.waitForFunction(() => !topScreen() && game.town.state.money !== 1234);
      equal(await saved(page, 'free-comum'), mine);
      await toTitle(page);
      await openPlace(page, 'comum');
      equal(await page.locator('#screen-places .towns li').count(), 2);
      await page.locator('#screen-places [data-do=free-play]').last().click();
      // The browser is full: this town cannot be saved, and so he does not lose it for a new one.
      await page.evaluate(() => {
        game.town.state.money = 777;
        Storage.prototype.setItem = () => {
          throw new Error('full');
        };
        act('settings');
        act('new-game');
      });
      equal(await screenNow(page), 'screen-fresh');
      await press(page, 'keep-town');
      equal(await page.evaluate(() => game.town.state.money), 777);
      equal(await saved(page, 'free-comum'), mine);
    },
  'places 10: a browser that is nearly full says so once, and one that is full founds nothing and loses nothing':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'comum');
      await toTitle(page);
      const mine = await saved(page, 'free-comum');
      /** Fills the memory until only so many characters are free. */
      const leave = (free: number) =>
        page.evaluate((left) => {
          for (const key of ['filler', 'hole']) localStorage.removeItem(key);
          localStorage.setItem('hole', 'x'.repeat(left));
          let text = '';
          for (let part = 4_000_000; part > 100; part = Math.floor(part / 2))
            try {
              localStorage.setItem('filler', text + 'x'.repeat(part));
              text += 'x'.repeat(part);
            } catch {
              // A smaller part may fit.
            }
          localStorage.removeItem('hole');
        }, free);
      await leave(400_000);
      await openPlace(page, 'comum');
      await page.click('#screen-places [data-do=new-town]');
      ok((await words(page, '#screen-places section .warn')).includes('nearly full'));
      equal(await page.locator('#screen-places [data-do=free-fresh]').count(), 1);
      await page.click('#screen-places [data-do=all-towns]');
      await page.click('#screen-places [data-do=new-town]');
      equal(await page.locator('#screen-places section .warn').count(), 0);
      await page.click('#screen-places [data-do=all-towns]');
      await leave(100_000);
      await page.click('#screen-places [data-do=new-town]');
      ok((await words(page, '#screen-places section .warn')).includes('This browser is full'));
      equal(await page.locator('#screen-places [data-do=free-fresh]').count(), 0);
      await page.click('#screen-places [data-do=copy-town]');
      await page.waitForTimeout(200);
      equal(await page.locator('#screen-places .towns li').count(), 1);
      equal(await saved(page, 'free-comum'), mine);
      deepEqual(
        await page.evaluate(() => Object.keys(localStorage).filter((key) => /room-test|set-/.test(key))),
        [],
      );
    },
  'places 11: the pictures of a further town lie where an older version of the game does not clean up':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'comum');
      await toTitle(page);
      await openPlace(page, 'comum');
      await page.click('#screen-places [data-do=new-town]');
      await page.click('#screen-places [data-do=free-fresh]');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        const { town } = game;
        const { gate, size } = town.map;
        town.state.money = 9000;
        const x = gate % size;
        const y = Math.floor(gate / size);
        for (let tile = 0; tile < size * size && town.state.blds.length < 5; tile++) {
          const near = Math.hypot((tile % size) - x, Math.floor(tile / size) - y) < 24;
          const plot = near && town.place('plot', tile % size, Math.floor(tile / size));
          if (plot) Object.assign(plot, { live: true, floors: 1, site: 0 });
        }
        town.rebuild();
      });
      ok(await june(page));
      await rest(page);
      const [game1, inOld, inOwn] = await page.evaluate(async () => {
        const keysIn = async (name: string) => {
          const db = await new Promise<IDBDatabase>((done) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = () =>
              request.result.createObjectStore('pictures', { keyPath: ['game', 'year'] });
            request.onsuccess = () => done(request.result);
          });
          return new Promise<[string, number][]>((done) => {
            const request = db.transaction('pictures').objectStore('pictures').getAllKeys();
            request.onsuccess = () => done(request.result as [string, number][]);
          });
        };
        const key = Object.keys(localStorage).find((one) => one.startsWith('senate-save-free-comum.'))!;
        const { town } = JSON.parse(localStorage.getItem(key)!);
        return [town as string, await keysIn('senate-annals'), await keysIn('senate-annals-files')] as const;
      });
      deepEqual(inOld, []);
      deepEqual(
        inOwn.map(([name]) => name),
        [game1],
      );
    },
  'places 12: a town that came from a file and was played on is not missing, and nothing is put back twice':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'comum');
      await toTitle(page);
      await openPlace(page, 'comum');
      await page.click('#screen-places [data-do=new-town]');
      await page.click('#screen-places [data-do=free-fresh]');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
      });
      await toTitle(page);
      const path = await fileFrom(page, 'keep-all');
      const other = await open(await newVisitor());
      await fromDisk(other, path);
      await press(other, 'put-back');
      await other.waitForFunction(() =>
        document.getElementById('screen-disk')?.textContent?.includes('are back'),
      );
      await other.keyboard.press('Escape');
      const rows = other.locator('#screen-places .towns li');
      for (const n of [0, 1]) {
        await openPlace(other, 'comum');
        equal(await rows.count(), 2);
        await other.locator('#screen-places [data-do=pick-town]').nth(n).click();
        await other.click('#screen-places section [data-do=free-play]');
        await other.evaluate(() => {
          while (topScreen() === 'screen-cards') act('next-card');
          for (let i = 0; i < 850; i++) game.town.step();
        });
        await toTitle(other);
      }
      await fromDisk(other, path);
      equal(await other.locator('[data-do=put-back]').count(), 0);
      // He can still open one of them as it was that day.
      equal(await other.locator('[data-do=open-from-file]').count(), 2);
      await other.keyboard.press('Escape');
      // Removed is not missing either: it waits in the settings.
      await openPlace(other, 'comum');
      await other.click('#screen-places [data-do=remove-town]');
      await other.waitForSelector('#screen-fresh');
      await press(other, 'lose-town');
      await other.waitForFunction(() => document.querySelectorAll('#screen-places .towns li').length === 1);
      await other.keyboard.press('Escape');
      await other.keyboard.press('Escape');
      await fromDisk(other, path);
      equal(await other.locator('[data-do=put-back]').count(), 0);
    },
  'places 13: the sheet says what happened with a file, copies once for a double click, and keeps the keyboard':
    async () => {
      const page = await open(await newVisitor());
      await freeTownOn(page, 'comum');
      await toTitle(page);
      await openPlace(page, 'comum');
      const sheet = '#screen-places > section';
      const file = page.waitForEvent('download');
      await page.click(`${sheet} [data-do=keep-on-disk]`);
      await file;
      await page.waitForFunction(() =>
        document
          .querySelector('#screen-places section [role=status]')
          ?.textContent?.includes('saves the file'),
      );
      // The database does not answer, so the pictures are not in the file, and he hears that.
      await page.evaluate(() => {
        IDBFactory.prototype.open = () => {
          throw new Error('no database');
        };
      });
      await reload(page);
      await page.addInitScript(() => {
        IDBFactory.prototype.open = () => {
          throw new Error('no database');
        };
      });
      await reload(page);
      await openPlace(page, 'comum');
      await page.click(`${sheet} [data-do=keep-on-disk]`);
      await page.waitForFunction(() =>
        document
          .querySelector('#screen-places section [role=status]')
          ?.textContent?.includes('not in the file'),
      );
      // A new choice takes the old news away.
      const copy = page.locator(`${sheet} [data-do=copy-town]`);
      await copy.dblclick();
      await page.waitForSelector('#screen-places .naming input');
      await page.waitForTimeout(400);
      equal(await page.locator('#screen-places .towns li').count(), 2);
      equal(await page.locator(`${sheet} [role=status]`).count(), 0);
      await page.keyboard.type('Reed Bank');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.querySelector('.naming'));
      await page.click(`${sheet} [data-do=copy-town]`);
      await page.waitForSelector('#screen-places .naming input');
      await page.keyboard.type('Alder');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.querySelector('.naming'));
      const all = await page.locator('#screen-places .towns b').allTextContents();
      equal(all.length, 3);
      await page.locator('#screen-places [data-do=pick-town]').nth(1).click();
      await page.click(`${sheet} [data-do=remove-town]`);
      await page.waitForSelector('#screen-fresh');
      await press(page, 'lose-town');
      await page.waitForFunction(() => document.querySelectorAll('#screen-places .towns li').length === 2);
      // The keyboard stands on the town that came after it.
      equal(await page.evaluate(() => document.activeElement?.querySelector('b')?.textContent), all[2]);
    },
  'places 14: Remove works at once beside another window, says why if it cannot, and the first town says why it stays':
    async () => {
      const visitor = await newVisitor();
      const first = await open(visitor);
      await freeTownOn(first, 'comum');
      const page = await open(visitor);
      await openPlace(page, 'comum');
      const sheet = '#screen-places > section';
      // Time goes by in the other window. Its town is saved first, and the question is about that one.
      await first.evaluate(() => {
        for (let i = 0; i < 850; i++) game.town.step();
      });
      await page.click(`${sheet} [data-do=remove-town]`);
      await page.waitForSelector('#screen-fresh');
      ok((await words(page, '#screen-fresh')).includes('April'), await words(page, '#screen-fresh'));
      // It goes on there before he says yes. Then he is asked again, and reads why.
      await isAway(first);
      await press(first, 'play-here');
      await plays(first);
      await first.evaluate(() => {
        for (let i = 0; i < 850; i++) game.town.step();
      });
      await press(page, 'lose-town');
      await page.waitForFunction(() => document.getElementById('screen-fresh')?.textContent?.includes('May'));
      ok((await words(page, '#screen-fresh')).includes('played it on'));
      await press(page, 'lose-town');
      await page.waitForSelector('#screen-places .founding');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await press(page, 'settings');
      await press(page, 'show-aside');
      await page.waitForSelector('#screen-disk');
      equal(await page.locator('[data-do=delete-town]').count(), 0);
      ok((await words(page, '#screen-disk li')).includes('Kept for older versions'));
      await press(page, 'open-from-file');
      await page.waitForFunction(() => !topScreen());
      await first.close();
      await toTitle(page);
      // Full to the last character, and without anything that the game can do without.
      await page.evaluate(() => {
        localStorage.removeItem('senate-last-order');
        // The black box gives its room to the towns, so Remove would work.
        localStorage.removeItem('senate-blackbox');
        let text = '';
        for (let part = 6_000_000; part >= 1; part = Math.floor(part / 2))
          for (;;)
            try {
              localStorage.setItem('filler', text + 'x'.repeat(part));
              text += 'x'.repeat(part);
            } catch {
              break;
            }
      });
      await openPlace(page, 'comum');
      await page.click(`${sheet} [data-do=remove-town]`);
      await page.waitForSelector('#screen-fresh');
      await press(page, 'lose-town');
      await page.waitForFunction(() =>
        document
          .querySelector('#screen-places section [role=status]')
          ?.textContent?.includes('browser is full'),
      );
      equal(await page.locator('#screen-places .towns li').count(), 1);
    },
  'places 7: the handbook opens over the start page and the map, Escape closes only the book, and the keyboard goes back':
    async () => {
      const page = await open(await newVisitor());
      const focus = () =>
        page.evaluate(() => {
          const now = document.activeElement as HTMLElement;
          return now.dataset.do ?? now.localName;
        });
      await page.locator('#screen-title [data-do=handbook]').focus();
      await page.keyboard.press('Enter');
      equal(await screenNow(page), 'screen-handbook');
      await page.keyboard.press('Escape');
      equal(await screenNow(page), 'screen-title');
      equal(await focus(), 'handbook');
      await page.locator('#screen-title [data-do=places]').focus();
      await page.keyboard.press('Enter');
      equal(await focus(), 'section');
      await page.keyboard.press('?');
      equal(await screenNow(page), 'screen-handbook');
      // The arrows belong to the page that he reads, and not to the map below it.
      const isTaken = await page.evaluate(() => {
        const key = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(key);
        return key.defaultPrevented;
      });
      equal(isTaken, false);
      await page.keyboard.press('Escape');
      equal(await screenNow(page), 'screen-places');
      equal(await focus(), 'section');
      equal(await words(page, '#screen-places > section h2'), 'Cold kiln');
      // In a name it is only a sign.
      await openPlace(page, 'comum');
      await page.click('[data-change=name-town]');
      await page.keyboard.press('?');
      equal(await screenNow(page), 'screen-places');
    },
  'places 4: the arrow keys go over the map, and Enter opens what they found': async () => {
    const page = await open(await newVisitor());
    await press(page, 'places');
    // From the open sheet he goes on where its plate lies.
    await page.keyboard.press('ArrowDown');
    ok(await page.evaluate(() => !!document.activeElement?.closest('#screen-places .site')));
    // From everywhere he comes everywhere.
    const reached = await page.evaluate(() => {
      const things = [
        ...document.querySelectorAll<HTMLElement>(
          '#screen-places :is(.town,.room,.board[data-do],.letter,.dish)',
        ),
      ];
      const known = new Set([things[0]]);
      for (const from of known)
        for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
          from.focus();
          from.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
          known.add(document.activeElement as HTMLElement);
        }
      return things.filter((thing) => !known.has(thing)).map((thing) => thing.textContent);
    });
    deepEqual(reached, []);
    await page.locator('[data-key=letter-creditor]').focus();
    await page.keyboard.press('Enter');
    ok((await words(page, '#screen-places > section')).includes('Cominius'));
  },
  'scenario 90: from the title to the first letter, which waits, says what it costs, and is there after a reload':
    async () => {
      const page = await open(await newVisitor());
      await beginScenario(page, 'creditor');
      ok((await words(page, '#guide')).includes('Pay back the loan'));
      // The town is there on the first day, and it is in the middle of the screen.
      ok((await page.evaluate(() => game.town.state.blds.length)) > 20);
      await page.evaluate(() => {
        while (!game.town.state.freePlay!.scenario!.letter) game.town.step();
        step();
      });
      equal(await screenNow(page), 'screen-letter');
      const text = await words(page, '#screen-letter');
      ok(text.includes('Nike') && text.includes('400 coins'), text);
      // Escape is no answer, and the clock waits.
      const { tick } = await page.evaluate(() => ({ tick: game.town.state.tick }));
      await page.keyboard.press('Escape');
      await page.evaluate(() => step(500));
      equal(await screenNow(page), 'screen-letter');
      equal(await page.evaluate(() => game.town.state.tick), tick);
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      await reload(page);
      await press(page, 'continue');
      await page.evaluate(() => step());
      equal(await screenNow(page), 'screen-letter');
      await page.click('[data-answer=wait]');
      await page.evaluate(() => step());
      equal(await screenNow(page), '');
    },
  'scenario 91: the loan stands under Money, its street can be bought, and free play keeps its own town':
    async () => {
      const page = await open(await newVisitor());
      await newFreeTown(page);
      await page.evaluate(() => step(10));
      await toTitle(page);
      const free = await saved(page, 'free-arretium-open');
      await beginScenario(page, 'creditor');
      await page.evaluate(() => turnPage('money'));
      ok((await words(page, '#ledger')).includes('Loan of Cominius'));
      await page.click('#ledger [data-do=buy-street]');
      equal(await page.locator('#ledger [data-do=buy-street]').count(), 0);
      equal(await page.evaluate(() => game.town.state.freePlay!.scenario!.loan!.holdsStreet), false);
      await page.click('#ledger [data-do=pay-loan]');
      equal(await page.evaluate(() => game.town.state.freePlay!.scenario!.loan!.left), 3000);
      await toTitle(page);
      equal(await saved(page, 'free-arretium-open'), free);
      ok(await saved(page, 'scenario-creditor'));
    },
  'scenario 92: who wins sees the town on both days, and the title says so; who loses reads why and begins again':
    async () => {
      const page = await open(await newVisitor());
      await beginScenario(page, 'creditor');
      await page.evaluate(() => {
        game.town.state.money = 9000;
        for (let i = 0; i < 7; i++) game.town.payLoan();
        step();
        step(6000);
        step(6000);
      });
      equal(await screenNow(page), 'screen-end');
      ok((await words(page, '#screen-end')).includes('The door is ours'));
      equal(await page.locator('#screen-end .photos img').count(), 2);
      await press(page, 'to-title');
      await openLetter(page, 'creditor');
      equal(await page.locator('.letter.won').count(), 1);
      ok((await words(page, '#screen-places > section')).includes('Won'));
      // Again, and this time nothing is paid until the last day.
      await page.click('[data-do=begin-scenario]');
      await press(page, 'lose-town');
      await page.evaluate(() => {
        while (topScreen() === 'screen-cards') act('next-card');
        game.setSpeed(0);
        const { scenario } = game.town.state.freePlay!;
        scenario!.ends = 1;
        for (let i = 0; i < 900; i++) game.town.step();
        step();
      });
      equal(await screenNow(page), 'screen-ruin');
      const why = await words(page, '#screen-ruin');
      ok(why.includes('The door is his') && why.includes('0 of 3,500'), why);
      await press(page, 'fresh-after-ruin');
      equal(await screenNow(page), 'screen-fresh');
      await press(page, 'lose-town');
      equal(await page.evaluate(() => game.town.state.freePlay!.scenario!.state), 'open');
      equal(await screenNow(page), 'screen-cards');
    },
  'scenario orders: a win belongs to its save when the player starts another story': async () => {
    const page = await open(await newVisitor());
    await beginScenario(page, 'creditor');
    await page.evaluate(() => {
      game.town.state.money = 9000;
      for (let i = 0; i < 7; i++) game.town.payLoan();
      step();
      step(6000);
      step(6000);
    });
    equal(await screenNow(page), 'screen-end');
    await press(page, 'to-title');
    await begin(page);
    await toTitle(page);
    await openLetter(page, 'creditor');
    await page.click('[data-do=go-on-scenario][data-scenario=creditor]');
    await page.evaluate(() => {
      game.setSpeed(0);
      step();
      step(6000);
      step(6000);
    });
    equal(await screenNow(page), '');
  },
  'scenario orders: each button names its town when both towns have saves': async () => {
    const page = await open(await newVisitor());
    for (const id of ['creditor', 'bread-for-rome']) {
      await beginScenario(page, id);
      await toTitle(page);
    }
    for (const [id, name] of [
      ['creditor', 'The Creditor'],
      ['bread-for-rome', 'Bread for Rome'],
    ]) {
      await openLetter(page, id);
      const sheet = page.locator('#screen-places > section');
      equal(await sheet.locator('h2').innerText(), name);
      for (const action of ['go-on-scenario', 'begin-scenario'])
        equal(await sheet.locator(`[data-do=${action}][data-scenario=${id}]`).count(), 1);
    }
    equal(await page.locator('.letter.open').count(), 2);
    ok(/Yours\. \w+, \d+ BCE/.test((await page.locator('[data-key=letter-creditor]').textContent())!));
  },
  'scenario orders: the brothers keep the earlier date and buy the loan': async () => {
    const page = await open(await newVisitor());
    await beginScenario(page, 'creditor');
    await page.evaluate(() => {
      const book = game.town.state.freePlay!.scenario!;
      book.ends = 60;
      book.letter = 'sold';
      step();
    });
    ok((await words(page, '#screen-letter')).includes('1 March 22 BCE'));
    await page.click('#screen-letter [data-do=answer]');
    await page.evaluate(() => {
      step();
      turnPage('money');
    });
    ok((await words(page, '#ledger')).includes('The Cluvius brothers'));
  },
  'scenario orders: a late picture sheet reaches a paused map without a mouse move': async () => {
    const visitor = await newVisitor();
    await visitor.addInitScript(
      (free: number[]) => {
        let parts: typeof pageParts;
        let release!: () => void;
        const wait = new Promise<void>((resolve) => {
          release = resolve;
        });
        Object.assign(window, { release });
        Object.defineProperty(window, 'pageParts', {
          get: () => parts,
          set(value: NonNullable<typeof pageParts>) {
            parts = value;
            const { takeSheet } = value;
            value.takeSheet = async (n) => {
              const sheet = await takeSheet(n);
              if (free.includes(n)) await wait;
              return sheet;
            };
          },
        });
      },
      themes.flatMap((theme, n) => (theme === 'free' ? [n] : [])),
    );
    const page = await open(visitor);
    const painted = await page.evaluate(async () => {
      const { town, view } = freeTown();
      const home = town.place('plot', 14, 25)!;
      Object.assign(home, { live: true, q: 4, floors: 4, family: 38 });
      town.rebuild();
      view.centre(town, 14, 24);
      step();
      step(2000);
      const sprite = view.buildings.get(home.id)!.sprite!;
      const draw = () => {
        view.app.render();
        return view.app.canvas.toDataURL();
      };
      const before = draw();
      if (sprite.texture.source.width !== 1) throw new Error('The picture was not held.');
      (window as unknown as { release(): void }).release();
      for (let i = 0; i < 200 && sprite.texture.source.width === 1; i++)
        await new Promise((resolve) => setTimeout(resolve, 25));
      if (sprite.texture.source.width === 1) throw new Error('The picture did not arrive.');
      const after = draw();
      // Asking this sprite to paint again must not change a pixel.
      const anchor = sprite.anchor.x;
      sprite.anchor.x = anchor + 1;
      sprite.anchor.x = anchor;
      return before !== after && after === draw();
    });
    ok(painted, 'the house shows as soon as the sheet is ready');
  },
  'scenario orders: a nearer store opens while the weaver shows the price of a street': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    const prices = await page.evaluate(() => {
      const { town, view } = game;
      const { size } = town.map;
      town.pave([
        ...row(13, 24, 12),
        ...Array.from({ length: 4 }, (_, i) => (23 - i) * size + 24),
        ...row(17, 20, 7),
      ]);
      for (const x of [18, 20, 22])
        Object.assign(town.place('plot', x, 18)!, { live: true, floors: 1, q: 2 });
      town.place('store', 10, 21)!.site = 0;
      const weaver = town.place('weaver', 17, 21)!;
      weaver.site = 0;
      town.rebuild();
      town.place('store', 13, 21)!.site = 1;
      town.state.tick = 200;
      game.setLens('busy');
      view.chosen = { bld: weaver.id };
      const price = () => {
        game.refresh();
        return document.querySelector('#info [data-do=quiet-street]')?.textContent;
      };
      const before = price();
      town.step();
      return [before, price()];
    });
    ok(prices[0]?.includes('10 coins'), prices[0]);
    ok(prices[1]?.includes('2 coins'), prices[1]);
  },
  'scenario orders: a good table needs food today and a Plain home needs a shrine': async () => {
    const page = await open(await newVisitor());
    await page.evaluate(() => {
      const { town } = freeTown();
      const home = town.place('plot', 14, 25)!;
      Object.assign(home, { live: true, q: 3, floors: 4, meals: ['bread', 'fish', 'bread'] });
      home.got.food = 0;
      town.state.freePlay!.rank = 2;
      turnPage('goals');
    });
    await page.click('#ledger [data-step=table]');
    ok((await words(page, '#ledger')).includes('no food at the door'));
    await page.evaluate(() => {
      const { town } = game;
      town.state.freePlay!.rank = 3;
      for (const home of town.state.blds.filter((b) => b.kind === 'plot')) {
        Object.assign(home, { live: true, q: 1, cloth: 12, meals: ['grain', 'grain', 'grain'] });
        Object.assign(home.got, { goods: 9, food: 9, watch: 9 });
        home.at = { water: 1, baths: 1 };
      }
      game.refresh();
    });
    await page.click('#ledger [data-step=homes]');
    ok((await words(page, '#ledger')).includes('no shrine near'));
    await page.click('#ledger [data-step=comfort]');
    ok((await words(page, '#ledger')).includes('no shrine near'));
  },
  'council 121: small coins run short, he chooses a picture, places the mint, and his coin stands beside Money':
    async () => {
      const page = await open(await newVisitor());
      await newFreeTown(page);
      await page.evaluate(() => {
        const { town } = game;
        town.pave(row(3, 24, 26));
        for (let i = 0; i < 9; i++)
          Object.assign(town.place('plot', 9 + 2 * i, 25)!, { live: true, floors: 6, q: 1 });
        Object.assign(town.state, { money: 3000 });
        Object.assign(town.state.freePlay!, { rank: 4, rankSeen: 4 });
        town.rebuild();
        while (!town.state.freePlay!.council) town.step();
        town.state.freePlay!.coin = { state: 'short', since: town.month() };
        town.rebuild();
        game.setSpeed(0);
        turnPage('goals');
      });
      ok((await words(page, '#ledger')).includes('Small coins run short'));
      await page.click('#ledger [data-do=coin]');
      equal(await screenNow(page), 'screen-coin');
      await page.click('#screen-coin [data-do=choose-coin]');
      await page.click('#screen-coin [data-face=ox]');
      equal(await page.locator('#screen-coin [data-face=ox]').first().getAttribute('aria-pressed'), 'true');
      ok((await words(page, '#screen-coin figure')).includes('An ox'));
      await page.click('#screen-coin [data-do=strike-coin]');
      equal(await page.evaluate(() => game.tool), 'mint');
      // It strikes with a full crew for two months. Then the coin is out, and nobody can choose another one.
      const at = await page.evaluate(() => {
        const { town } = game;
        for (let y = 19; y < 30; y++)
          for (let x = 8; x < 30; x++) {
            const mint = town.place('mint', x, y);
            if (!mint) continue;
            mint.site = 0;
            town.rebuild();
            for (let i = 0; i < 3 * 840 && town.state.freePlay!.coin!.state !== 'struck'; i++) town.step();
            game.setTool('hand');
            game.refresh();
            return mint.id;
          }
        return 0;
      });
      ok(at, 'the mint has a place');
      equal(await page.evaluate(() => game.town.state.freePlay!.coin!.state), 'struck');
      equal(await page.locator('.stat .coin.money').count(), 1);
      await page.evaluate(() => turnPage('goals'));
      ok((await words(page, '#ledger')).includes('An ox'));
      equal(await page.locator('#ledger [data-do=coin]').count(), 0);
      // Nobody works in the mint any more, so nobody can pause it.
      await page.evaluate((id) => {
        game.view.chosen = { bld: id };
        game.refresh();
      }, at);
      ok((await words(page, '#info')).includes('The fire is out'), await words(page, '#info'));
      equal(await page.locator('#info [data-do=pause]').count(), 0);
    },
  ...twoStreetChecks({ newVisitor, open, reload, goOn }),
  ...wayChecks({ newVisitor, open }),
  'council 93: a notice leads to the card, "we do it" builds it, the stone has the name, and it is there after a reload':
    async () => {
      const page = await open(await newVisitor());
      await newFreeTown(page);
      await page.evaluate(() => {
        const { town } = game;
        town.pave(row(3, 24, 26));
        Object.assign(town.place('store', 10, 21)!, { site: 0, stock: { pottery: 200, wood: 100 } });
        for (let i = 0; i < 9; i++)
          Object.assign(town.place('plot', 9 + 2 * i, 25)!, { live: true, floors: 2, q: 1 });
        Object.assign(town.state.freePlay!, { rank: 4, rankSeen: 4 });
        town.state.tick = 2 * 840 + 580;
        town.rebuild();
        while (!town.state.freePlay!.council) town.step();
        // They sit on the next quiet day.
        town.state.freePlay!.council!.since = 0;
        while (town.state.freePlay!.council!.state !== 'asked') town.step();
        while (!town.state.freePlay!.wall.some(({ key }) => key.startsWith('council-asked'))) town.step();
        // Other news goes first.
        for (let i = 0; i < 60 && !document.querySelector('#notice [data-do=council]'); i++) step(1000);
      });
      const notice = await words(page, '#notice');
      ok(notice.includes('The council meets for the first time'), notice);
      const { asks, money } = await page.evaluate(() => ({
        asks: game.town.state.freePlay!.council!.asks,
        money: game.town.state.money,
      }));
      await page.click('#notice [data-do=council]');
      equal(await screenNow(page), 'screen-council');
      const card = await words(page, '#screen-council');
      ok(card.includes('Marcus Petronius') && card.includes('become') && card.includes('coins'), card);
      // "Show me" puts it away and answers nothing. The row on the page Goals and council brings it back.
      await page.click('#screen-council [data-do=show-council]');
      equal(await screenNow(page), '');
      await page.evaluate(() => turnPage('goals'));
      ok((await words(page, '#ledger')).includes('Petronius asks for a garden'));
      await page.click('#ledger [data-do=council]');
      await page.keyboard.press('Escape');
      equal(await page.evaluate(() => game.town.state.freePlay!.council!.state), 'asked');
      await page.click('#ledger [data-do=council]');
      await page.click('#screen-council [data-do=do-council]');
      equal(await screenNow(page), '');
      const now = await page.evaluate(() => ({
        state: game.town.state.freePlay!.council!.state,
        money: game.town.state.money,
        pieces: game.town.state.freePlay!.pieces!.length,
      }));
      equal(now.state, 'taken');
      ok(now.money < money && now.pieces > 5 && asks.length === 1);
      await page.evaluate(() => {
        while (game.town.state.freePlay!.council!.state !== 'done') game.town.step();
        dispatchEvent(new Event('pagehide'));
      });
      await reload(page);
      await press(page, 'continue');
      await page.evaluate(() => {
        game.setSpeed(0);
        game.view.chosen = { piece: game.town.state.freePlay!.council!.stones[0].ids[0] };
        step();
        turnPage('goals');
      });
      ok((await words(page, '#info')).includes('PETRONIVS'));
      ok((await words(page, '#ledger')).includes('Garden, as Petronius asked'));
    },
});

// ---------- touch screens ----------
async function fillLedger(page: Page) {
  await page.evaluate(() => {
    const { town } = game;
    town.place('store', 9, 21);
    const book = town.state.freePlay!;
    book.districts = [{ name: 'Olives', tiles: row(11, 25, 5) }];
    book.annals = [{ year: 0, people: 20, coins: 100, sold: 0, line: 'plain' }];
    town.rebuild();
    game.refresh();
    turnPage('goods');
    document.querySelector<HTMLButtonElement>('#ledger [data-do=open-good] button')!.click();
    document.querySelector<HTMLInputElement>('#ledger [data-partner]:not(:checked)')?.click();
  });
}

/** Long ledger pages scroll. Each button must fit when reached, with nothing over its centre. */
async function checkTouchButtons(page: Page, selector: string) {
  const result = await page.locator(selector).evaluateAll((boxes) => {
    const bad: string[] = [];
    let count = 0;
    for (const box of boxes) {
      for (const button of box.querySelectorAll('button')) {
        if (!button.offsetHeight || getComputedStyle(button).visibility !== 'visible') continue;
        count++;
        if (button.closest('#ledger article, #subject-list, #info, #screen-settings'))
          button.scrollIntoView({ block: 'center', inline: 'nearest' });
        const { left, right, top, bottom, height } = button.getBoundingClientRect();
        const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        if (
          height < 44 ||
          left < 0 ||
          top < 0 ||
          right > document.documentElement.clientWidth ||
          bottom > document.documentElement.clientHeight ||
          !button.contains(hit)
        )
          bad.push(`${button.textContent || button.dataset.do} at ${left},${top} to ${right},${bottom}`);
      }
    }
    return { count, bad };
  });
  const subject = await page.locator('#panel').getAttribute('data-subject');
  ok(result.count, `${selector} empty on ${subject}`);
  deepEqual(result.bad, [], `${selector} on ${subject}: ${result.bad.join(', ')}`);
}

for (const [width, height] of [
  [1024, 768],
  [768, 1024],
  [1180, 820],
]) {
  const viewport = { width, height };
  const tablet = () => blockTown({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  checks[`touch screen: tablet ${width} × ${height} bars, groups, panels and ledger`] = async () => {
    const page = await tablet();
    await page.evaluate(() => document.fonts.ready);
    for (const box of ['#bar', '#tools', '#plans', '#guide']) await checkTouchButtons(page, box);
    for (const group of await page.locator('#tools .group').all()) {
      await group.tap();
      // A subject may have facts and a report before it has a building.
      await checkTouchButtons(page, '#panel');
      const more = page.locator('#subject-list [data-do=more-tools]');
      if (await more.isVisible()) {
        await more.tap();
        await checkTouchButtons(page, '#subject-list');
      }
    }
    await page.keyboard.press('Escape');
    await page.locator('#plans [data-do=find]').tap();
    await checkTouchButtons(page, '#subject-list');
    await page.keyboard.press('Escape');
    await page.locator('#bar [data-do=settings]').tap();
    await checkTouchButtons(page, '#screen-settings');
    await page.keyboard.press('Escape');
    await fillLedger(page);
    for (const name of ['goods', 'goals', 'people', 'districts', 'food', 'money', 'annals']) {
      await page.evaluate((name) => {
        turnPage(name);
        if (name === 'districts') act('open-district');
      }, name);
      ok(
        await page.locator('#ledger article').evaluate((box) => box.scrollWidth <= box.clientWidth + 1),
        name,
      );
      equal(await page.locator('#ledger article').getAttribute('data-key'), name);
      await checkTouchButtons(page, '#ledger');
    }
    await page.locator('#ledger .close').tap();
    await page.evaluate(() => {
      game.view.chosen = { bld: game.town.state.blds.find((b) => b.kind === 'store')!.id };
      game.refresh();
    });
    await checkTouchButtons(page, '#info');
  };
  checks[`touch screen: tablet ${width} × ${height} tap, hold, street, pan and pinch`] = async () => {
    const page = await tablet();
    const session = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const well = await placeOf(page, 15, 25);
    await page.touchscreen.tap(...well);
    ok((await words(page, '#info')).includes('Well'));
    await checkTouchButtons(page, '#info');
    await page.locator('#info .close').tap();
    await touch('touchStart', well);
    await page.locator('#card.open').waitFor();
    await touch('touchEnd');
    ok((await words(page, '#card-name')).includes('Well'));
    await checkTouchButtons(page, '#card');
    await page.locator('#card .close').tap();
    await page.locator('#plans [data-tool=street]').tap();
    await touch('touchStart', await placeOf(page, 13, 22));
    await touch('touchMove', await placeOf(page, 16, 22));
    await touch('touchEnd');
    ok(await page.evaluate(() => row(13, 22, 4).every((tile) => game.town.state.roads[tile])), 'street');
    await page.locator('#plans [data-tool=street]').tap();
    equal(await page.evaluate(() => game.tool), 'hand');
    const x = (await page.locator('#tools').boundingBox())!.x / 2;
    const y = height / 2;
    const before = await page.evaluate(() => game.view.world.x);
    await touch('touchStart', [x, y]);
    await touch('touchMove', [x + 60, y]);
    await touch('touchEnd');
    equal(await page.evaluate(() => game.view.world.x), before + 60);
    const scale = () => page.evaluate(() => game.view.world.scale.x);
    const start = await scale();
    await touch('touchStart', [x - 40, y], [x + 40, y]);
    await touch('touchMove', [x - 80, y], [x + 80, y]);
    await touch('touchEnd');
    ok((await scale()) > start, 'pinch');
  };
}

// ---------- blocks and districts ----------
/** A street with two homes and a well, in a town with water in its tower. */
async function blockTown(options?: BrowserContextOptions) {
  const page = await newTown(options);
  await page.evaluate(() => {
    const { town, view } = freeTown();
    town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
    Object.assign(town.place('well', 15, 25)!, { site: 0 });
    for (const x of [11, 13]) Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1, q: 1 });
    town.rebuild();
    view.centre(town, 16, 24);
    // Leave space to put the copy east of the street.
    view.world.x -= 120;
    step();
  });
  return page;
}
const plotsIn = (page: Page) =>
  page.evaluate(() => game.town.state.blds.filter((b) => b.kind === 'plot').length);
Object.assign(checks, {
  'blocks 1: Copy takes one building with a click and a block with a drag; the card stands beside it':
    async () => {
      const page = await blockTown();
      const tool = () => page.evaluate(() => game.tool);
      const money = () => page.evaluate(() => game.town.state.money);
      const before = await money();
      // One name for both.
      equal(await page.locator('[data-do=copy]').count(), 1);
      await page.click('[data-do=copy]');
      await page.mouse.click(...(await placeOf(page, 15, 25)));
      equal(await tool(), 'well');
      await page.keyboard.press('Escape');
      await page.click('[data-do=copy]');
      // The frame says what it takes before the button goes up.
      await page.mouse.move(...(await placeOf(page, 11, 24)));
      await page.mouse.down();
      await page.mouse.move(...(await placeOf(page, 15, 26)), { steps: 4 });
      equal(await words(page, '#tip'), '2 homes and a well');
      equal(await page.evaluate(() => game.view.hints.marks!.length), 3);
      await page.mouse.up();
      equal(await tool(), 'copy');
      await page.mouse.move(...(await placeOf(page, 19, 20)));
      await page.keyboard.press('r');
      await page.evaluate(() => step());
      const card = await words(page, '#block');
      ok(card.includes('coins') && card.includes('2 homes and a well'), card);
      // It lies beside the block and not on it.
      const [hidden, room] = await page.evaluate(() => {
        const { left, right, top, bottom } = document.querySelector('#block')!.getBoundingClientRect();
        const homes = game.view.hints.ghosts!.map(({ x, y }) => at(x, y));
        return [
          homes.filter(([x, y]) => x > left && x < right && y > top && y < bottom).length,
          left >= 0 && right <= innerWidth,
        ];
      });
      deepEqual([hidden, room], [0, true]);
      await page.mouse.click(...(await placeOf(page, 19, 20)));
      deepEqual([await plotsIn(page), await tool()], [4, 'hand']);
      ok(await page.locator('#block').isHidden());
      await page.keyboard.press('Control+z');
      deepEqual([await plotsIn(page), await money()], [2, before]);
    },
  'blocks 2: what is wrong stands on the card and on the map, and too few coins build nothing': async () => {
    const page = await blockTown();
    await page.keyboard.press('Escape');
    await page.click('[data-do=copy]');
    await dragOver(page, [11, 24], [15, 26]);
    // On the block itself nothing has room.
    await page.mouse.move(...(await placeOf(page, 14, 25)));
    await page.evaluate(() => step());
    ok((await words(page, '#block')).includes('taken'));
    ok(await page.evaluate(() => game.view.hints.ghosts!.some(({ bad }) => bad)));
    // Far from every street no family finds the homes.
    await page.mouse.move(...(await placeOf(page, 19, 20)));
    await page.evaluate(() => step());
    ok((await words(page, '#block')).includes('No street from the gate'));
    equal(await page.evaluate(() => game.view.hints.lacks!.length), 2);
    await page.evaluate(() => {
      game.town.state.money = game.town.creditLimit + 5;
      step();
    });
    ok((await words(page, '#block')).includes('coins short'));
    await page.mouse.click(...(await placeOf(page, 19, 20)));
    equal(await plotsIn(page), 2);
  },
  'answers 1: whoever asks for an answer has all his buttons in his box, in the window and on top, at each size':
    async () => {
      const page = await newTown({ viewport: { width: 1440, height: 900 } });
      const wrong: string[] = [];
      /** The buttons of this box that a player cannot see whole, or cannot click in their middle. */
      const look = async (
        box: string,
        what: string,
        wanted: string,
        sizes: [number, number][] = ANSWER_SIZES,
      ) => {
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          const found = await page.evaluate(
            ([box, wanted]) => {
              const guide = document.getElementById('guide')!;
              guide.classList.add('expanded');
              step();
              const one = document.querySelector<HTMLElement>(box!);
              if (!one?.getClientRects().length) return ['no box'];
              if (!one.querySelector(wanted!)) return [`no ${wanted}`];
              const { left, right, top, bottom } = one.getBoundingClientRect();
              return [...one.querySelectorAll<HTMLElement>('button')]
                .filter((button) => button.getClientRects().length && !button.closest('.told .goals, .faces'))
                .filter((button) => {
                  const at = button.getBoundingClientRect();
                  const isIn = (l: number, r: number, t: number, b: number) =>
                    at.left >= l - 1 && at.right <= r + 1 && at.top >= t - 1 && at.bottom <= b + 1;
                  const top1 = document.elementFromPoint((at.left + at.right) / 2, (at.top + at.bottom) / 2);
                  return (
                    !isIn(left, right, top, bottom) ||
                    !isIn(0, innerWidth, 0, innerHeight) ||
                    !button.contains(top1)
                  );
                })
                .map((button) => button.textContent!);
            },
            [box, wanted],
          );
          if (found.length) wrong.push(`${what} at ${width} x ${height}: ${found.join(' / ')}`);
          if (process.env.ANSWER_SHOTS)
            await page.screenshot({
              path: `${process.env.ANSWER_SHOTS}/${what.replace(/\W+/g, '-')}-${width}x${height}.png`,
            });
        }
      };
      // The order of the year, from each partner that writes long words, with a rank above it and without.
      await page.evaluate(() => {
        const { town } = freeTown();
        Object.assign(town.place('store', 9, 21)!, { site: 0, stock: { pottery: 200 } });
        town.rebuild();
      });
      for (const [good, units] of [
        ['fish', 60],
        ['pottery', 160],
      ] as const) {
        await page.evaluate(
          ([good, units]) => {
            const { town } = game;
            const book = town.state.freePlay!;
            book.queue = [];
            book.order = { partner: 'cortona', good, units, sent: 0, due: town.month() + 9, state: 'asked' };
            step();
          },
          [good, units] as const,
        );
        await look('#guide', `order of ${good}`, '[data-do=answer-order]');
        ok((await words(page, '#guide')).includes(good === 'fish' ? 'fish' : 'pottery'));
      }
      await page.evaluate(() => {
        delete game.town.state.freePlay!.order;
        step();
      });
      // The council, with one voice and with two.
      for (const works of [['food'], ['food', 'garden']] as const) {
        await page.evaluate((works) => {
          const { town } = game;
          const { size } = town.map;
          const asks = works.map((work, i) => ({
            member: (['avillius', 'herennia'] as const)[i]!,
            work,
            place: 21 * size + 14 + 4 * i,
            nth: 0,
          }));
          town.state.freePlay!.council = {
            state: 'asked',
            met: 0,
            since: town.month(),
            chosen: 0,
            from: town.state.next,
            asks,
            made: [],
            stones: [],
            memory: {},
            asked: asks.map((ask) => ({ ...ask, month: 0 })),
          };
          step();
          turnPage('goals');
          act('council');
          step();
        }, works);
        await look('#screen-council', `council of ${works.length}`, 'button.main');
        await page.keyboard.press('Escape');
      }
      // The coin: the question, and the pictures.
      await page.evaluate(() => {
        const { town } = game;
        const book = town.state.freePlay!;
        Object.assign(book, { rank: 4, rankSeen: 4 });
        book.council!.state = 'done';
        book.coin = { state: 'short', since: town.month() };
        town.state.money = 3000;
        town.rebuild();
        step();
        turnPage('goals');
        act('coin');
        step();
      });
      // A town with much of its own has three rows of pictures.
      await page.evaluate(() => {
        const { town } = game;
        const { size } = town.map;
        for (const kind of ['kiln', 'landing', 'quarry', 'sheep', 'farmhouse'])
          for (let tile = 0; tile < size * size; tile++) {
            const b = town.place(kind as never, tile % size, Math.floor(tile / size));
            if (!b) continue;
            b.site = 0;
            break;
          }
        game.refresh();
      });
      await look('#screen-coin', 'coin', '[data-do=choose-coin]');
      await page.click('#screen-coin [data-do=choose-coin]');
      // Nine pictures are three rows, as high as this in a lower window.
      await look('#screen-coin', 'coin pictures', '[data-do=strike-coin]', [...ANSWER_SIZES, [900, 480]]);
      await page.keyboard.press('Escape');
      // The brewer at the pass and the snake at the granary come as notices.
      for (const [id, button] of [
        ['brewer', '[data-do=answer-news]'],
        ['snake', 'button:not(.close)'],
      ] as const) {
        await page.evaluate((id) => {
          act('close-ledger');
          document.querySelector<HTMLElement>('[data-do=close-notice]')?.click();
          const { town } = game;
          const book = town.state.freePlay!;
          const at = town.month();
          const { id: bld, x, y } = town.state.blds.find(({ kind }) => kind === 'store')!;
          book.news = {
            events: { [id]: { cycle: 0, state: 'said', at, until: at, partner: 'clavenna', bld } },
          };
          const key = `news-${id}-0`;
          book.wall.push({
            key,
            kind: 'important',
            tick: town.state.tick,
            text: 'A man came down from the pass with a kettle on his back. He asks for a roof and for barley. The council prefers wine.',
            place: y * town.map.size + x,
          } as never);
          town.news.push({ what: 'notice', id: 0, key });
          for (let i = 0; i < 40 && !document.querySelector('#notice .box'); i++) step(1000);
        }, id);
        await look('#notice', id, button);
      }
      deepEqual(wrong, []);
    },
  'answers 2: each letter of a scenario, and what is said on its first day': async () => {
    const wrong: string[] = [];
    for (const { id, moments } of SCENARIOS) {
      const page = await open(await newVisitor({ viewport: { width: 1440, height: 900 } }));
      await beginScenario(page, id);
      for (const [width, height] of ANSWER_SIZES) {
        await page.setViewportSize({ width, height });
        const found = await page.evaluate(
          ([letters]) => {
            const hidden = (box: Element, from: string) => {
              const { left, right, top, bottom } = box.getBoundingClientRect();
              return [...box.querySelectorAll<HTMLElement>(from)]
                .filter((button) => button.getClientRects().length)
                .filter((button) => {
                  const at = button.getBoundingClientRect();
                  return (
                    at.top < Math.max(0, top) - 1 ||
                    at.bottom > Math.min(innerHeight, bottom) + 1 ||
                    at.left < Math.max(0, left) - 1 ||
                    at.right > Math.min(innerWidth, right) + 1
                  );
                })
                .map((button) => button.textContent!);
            };
            document.getElementById('guide')!.classList.add('expanded');
            step();
            const guide = document.getElementById('guide')!;
            const all = guide.hidden ? [] : hidden(guide, 'footer button').map((one) => `guide: ${one}`);
            const book = game.town.state.freePlay!.scenario!;
            for (const letter of letters!) {
              book.letter = letter;
              step();
              const box = document.getElementById('screen-letter');
              all.push(
                ...(box ? hidden(box, 'footer button') : ['no letter']).map((one) => `${letter}: ${one}`),
              );
              book.letter = null as never;
              step();
            }
            return all;
          },
          [moments.filter(({ from }) => from).map((one) => one.id)],
        );
        wrong.push(...found.map((one) => `${id} at ${width} x ${height}, ${one}`));
        if (process.env.ANSWER_SHOTS)
          await page.screenshot({
            path: `${process.env.ANSWER_SHOTS}/first-day-${id}-${width}x${height}.png`,
          });
      }
    }
    deepEqual(wrong, []);
  },
  'answers 3: at the top of a page of the ledger no button lies on another one': async () => {
    const page = await blockTown();
    await page.evaluate(() => {
      const { town } = game;
      Object.assign(town.place('store', 9, 21)!, { site: 0 });
      town.state.freePlay!.annals = [27, 26].map((year) => ({
        year: 27 - year,
        people: 20,
        coins: 100,
        sold: 0,
        line: 'plain',
      })) as never;
      town.rebuild();
      step();
    });
    const wrong: string[] = [];
    for (const [width, height] of ANSWER_SIZES) {
      await page.setViewportSize({ width, height });
      wrong.push(
        ...(await page.evaluate(() => {
          const all: string[] = [];
          const pages = [
            ...new Set(
              [...document.querySelectorAll<HTMLElement>('#ledger [data-page]')].map((b) => b.dataset.page!),
            ),
          ];
          for (const name of ['goals', 'people', 'districts', 'food', 'goods', 'money', 'annals', ...pages]) {
            turnPage(name as never);
            step();
            const buttons = [...document.querySelectorAll<HTMLElement>('#ledger button')].filter(
              (b) => b.getClientRects().length,
            );
            for (const top of document.querySelectorAll<HTMLElement>('#ledger>:is(.book-help,.close)')) {
              const a = top.getBoundingClientRect();
              for (const other of buttons) {
                const b = other.getBoundingClientRect();
                if (
                  other !== top &&
                  a.left < b.right &&
                  b.left < a.right &&
                  a.top < b.bottom &&
                  b.top < a.bottom
                )
                  all.push(
                    `${name}, ${innerWidth} wide: ${top.textContent || top.ariaLabel} lies on ${other.textContent}`,
                  );
              }
            }
          }
          return all;
        })),
      );
    }
    deepEqual(wrong, []);
  },
  'night notices: a street letter and a gift from Hilarus have no milestone heading': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    const notices = await page.evaluate(() => {
      const { town } = freeTown();
      return ['street-return', 'river-2', 'deed-years'].map((key) => {
        town.state.freePlay!.wall.push({ key, kind: 'deed', tick: town.state.tick, text: key });
        town.news.push({ what: 'notice', id: 0, key });
        step();
        const box = document.querySelector('#notice .box')!;
        const shown = [box.querySelector('p')!.textContent, !!box.querySelector('h2')];
        act('close-notice');
        return shown;
      });
    });
    deepEqual(notices, [
      ['street-return', false],
      ['river-2', false],
      ['deed-years', true],
    ]);
  },
  'night notices: the anniversary stays while the player answers two requests': async () => {
    const page = await newTown();
    const seen = await page.evaluate(() => {
      const { town } = freeTown();
      const book = town.state.freePlay!;
      const post = (key: string, kind: 'deed' | 'important') => {
        book.wall.push({ key, kind, tick: town.state.tick, text: key });
        town.news.push({ what: 'notice', id: 0, key });
      };
      const visible = () => document.querySelector('#notice')!.textContent!;
      post('deed-years', 'deed');
      step();
      const first = visible();
      const month = town.month();
      book.order = { partner: 'cortona', good: 'fish', units: 80, sent: 0, due: month + 9, state: 'asked' };
      const ask = { member: 'avillius', work: 'food', place: 1, nth: 0 } as const;
      book.council = {
        state: 'asked',
        met: 0,
        since: month,
        chosen: 0,
        from: town.state.next,
        asks: [ask],
        made: [],
        stones: [],
        memory: {},
        asked: [{ ...ask, month }],
      };
      post('order-asked--27', 'important');
      post(`council-asked-${month}`, 'important');
      for (let i = 0; i < 6; i++) step(1000);
      const during = visible();
      book.order.state = 'taken';
      book.council.state = 'refused';
      const after = [];
      for (let i = 0; i < 22; i++) {
        step(1000);
        after.push(visible());
      }
      return { first, during, after };
    });
    ok(seen.first.includes('deed-years'), seen.first);
    ok(seen.during.includes('deed-years'), seen.during);
    ok(!seen.after.some((text) => text.includes('asked-')));
    ok(!seen.after.at(-1)?.includes('deed-years'));
  },
  'touch screen: the phone message comes before the title, once in either orientation': async () => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ]) {
      const page = await open(
        await newVisitor({ viewport: { width, height }, hasTouch: true, isMobile: true }),
      );
      const card = page.getByRole('dialog', { name: /best on a desktop/ });
      ok(await card.isVisible());
      equal(await page.evaluate(() => visualViewport?.scale), 1);
      ok(
        await card.evaluate((box) => {
          const { left, right, top, bottom } = box.getBoundingClientRect();
          return (
            left >= 0 &&
            top >= 0 &&
            right <= screen.width &&
            bottom <= screen.height &&
            box.scrollHeight <= box.clientHeight
          );
        }),
      );
      equal(await card.getByRole('button').count(), 1);
      ok(await page.locator('#screen-title nav').isHidden());
      const button = card.getByRole('button', { name: 'Play anyway' });
      await checkTouchButtons(page, 'dialog');
      if (width < height) {
        await page.keyboard.press('Tab');
        ok(await button.evaluate((b) => document.activeElement === b));
        await page.keyboard.press('Enter');
      } else await button.tap();
      ok(await page.locator('#screen-title nav').isVisible());
      await reload(page);
      ok(await page.locator('#screen-title nav').isVisible());
      ok(await card.isHidden());
    }
  },
  'touch screen: a small mouse window and a 600 pixel tablet go straight to the title': async () => {
    for (const hasTouch of [false, true]) {
      const viewport = { width: hasTouch ? 600 : 390, height: 844 };
      const page = await open(await newVisitor({ viewport, hasTouch }));
      ok(await page.locator('#screen-title nav').isVisible());
    }
  },
  'touch screen: Escape works even when the browser cannot remember the answer': async () => {
    const page = await open(await newVisitor({ viewport: { width: 390, height: 844 }, hasTouch: true }));
    await page.evaluate(() => breakSaves('senate-settings'));
    await page.keyboard.press('Escape');
    ok(await page.locator('#screen-title nav').isVisible());
    await reload(page);
    ok(await page.getByRole('button', { name: 'Play anyway' }).isVisible());
  },
  'phone ledger: all pages fit and buttons are at least 40 pixels high': async () => {
    const page = await blockTown();
    await fillLedger(page);
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      for (const name of ['goods', 'goals', 'people', 'districts', 'food', 'money', 'annals']) {
        const sizes = await page.evaluate(async (name) => {
          turnPage(name);
          if (name === 'districts') act('open-district');
          await document.fonts.ready;
          const ledger = document.getElementById('ledger')!;
          const article = ledger.querySelector('article')!;
          const buttons = [...ledger.querySelectorAll('button')].filter((b) => b.offsetHeight);
          const { left, right } = ledger.getBoundingClientRect();
          return {
            page: article.dataset.key,
            inside: left >= 0 && right <= innerWidth,
            extra: article.scrollWidth - article.clientWidth,
            shortest: Math.min(...buttons.map((b) => b.offsetHeight)),
          };
        }, name);
        const label = `${width} × ${height} ${name}`;
        equal(sizes.page, name, label);
        if (name === 'goods')
          ok(await page.locator('#ledger .trade .detail [role=switch]').first().isVisible());
        ok(sizes.inside, label);
        ok(sizes.extra <= 1, `${label} needs ${sizes.extra} extra pixels`);
        ok(sizes.shortest >= 40, `${label} has a ${sizes.shortest}px button`);
      }
    }
  },
  'night ledger: full district, people and trade rows fit at 720 by 480': async () => {
    const page = await blockTown();
    await page.setViewportSize({ width: 720, height: 480 });
    await page.evaluate(() => {
      const { town } = game;
      town.place('store', 9, 21);
      const book = town.state.freePlay!;
      book.districts = [{ name: 'Olives', tiles: row(11, 25, 5) }];
      for (const b of town.state.blds)
        if (b.kind === 'plot') Object.assign(b, { live: true, q: 3, floors: 3, hungry: 1 });
      town.rebuild();
      game.refresh();
      turnPage('districts');
      act('open-district');
    });
    const check = async (name: string) => {
      const sizes = await page.evaluate(async () => {
        await document.fonts.ready;
        const article = document.querySelector('#ledger article')!;
        return [article.scrollWidth, article.clientWidth];
      });
      ok(sizes[0] <= sizes[1] + 1, `${name} needs ${sizes[0] - sizes[1]} extra pixels`);
    };
    ok(await page.locator('#ledger .quarters .detail').isVisible());
    await check('Districts');
    await page.evaluate(() => turnPage('people'));
    ok(await page.locator('#ledger .people').first().isVisible());
    await check('People');
    await page.evaluate(() => turnPage('goods'));
    await page.locator('#ledger [data-do=open-good]').first().click();
    ok(await page.locator('#ledger .trade .detail').first().isVisible());
    await check('Goods and trade');
  },
  'districts 1: propose, name, see it on the map, make it better, change it, and each is one Undo':
    async () => {
      const page = await blockTown();
      const button = (name: string) => page.locator(`#ledger [data-do="${name}"]`).first();
      const names = () =>
        page.evaluate(() => game.town.state.freePlay!.districts?.map(({ name }) => name) ?? []);
      // The page comes with a town that is too large for one look.
      await page.evaluate(() => turnPage('goals'));
      equal(await page.locator('[data-page=districts]').count(), 0);
      await page.evaluate(() => {
        for (const b of game.town.state.blds) if (b.kind === 'plot') b.floors = 25;
        game.refresh();
      });
      await page.click('[data-page=districts]');
      await button('suggest-district').click();
      equal(await page.locator('#district-name').inputValue(), 'Velabrus');
      await page.click('[data-do=save-district]');
      deepEqual(await names(), ['Velabrus']);
      const seen = () => page.evaluate(() => game.view.quarters.map(({ name }) => name));
      // The row of the new district is open. Closed, it shows on the map while the pointer is on it.
      deepEqual(await seen(), ['Velabrus']);
      await button('open-district').click();
      await page.mouse.move(5, 700);
      await page.evaluate(() => step());
      deepEqual(await seen(), []);
      await button('open-district').hover();
      deepEqual(await seen(), ['Velabrus']);
      // What it does and for how many homes stands there before anybody pays.
      await button('open-district').click();
      ok((await words(page, '#ledger .better')).includes('A well becomes a fountain, for 2 homes'));
      const before = await page.evaluate(() => game.town.state.money);
      await button('better-wells').click();
      equal(await page.evaluate(() => game.town.state.blds.find((b) => b.kind === 'fountain')?.x), 15);
      await page.evaluate(() => game.town.undo());
      equal(await page.evaluate(() => game.town.state.money), before);
      // The worst door is one click away.
      await page.evaluate(() => game.refresh());
      await page.locator('#ledger .door').first().click();
      equal(await page.evaluate(() => game.town.bld(game.view.chosen.bld)?.kind), 'plot');
      await page.evaluate(() => turnPage('districts'));
      await button('change-district').click();
      await page.locator('#district-name').fill('Lower street');
      await page.keyboard.press('Enter');
      deepEqual(await names(), ['Lower street']);
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      await button('remove-district').click();
      deepEqual(await names(), []);
      await page.evaluate(() => game.town.undo());
      deepEqual(await names(), ['Lower street']);
    },
});

// ---------- the great works of a bigger town ----------
/** A street, a ready old channel, homes and two pairs of shops, with the rules of the bigger town. */
async function bigTown(page: Page) {
  await newFreeTown(page);
  await page.evaluate(() => {
    const { town } = game;
    town.state.freePlay!.seen.push('aqueduct', 'marketHall', 'largeBaths');
    Object.assign(town.state, { money: 9000 });
    town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
    town.pave(row(3, 24, 38));
    for (let x = 14; x < 32; x += 2) town.place('plot', x, 22);
    const line = (from: number, to: number) => {
      const tiles = row(from, 24, to - from + 1);
      town.addBeat([...tiles, ...tiles.slice(1, -1).reverse()]);
    };
    line(14, 22);
    line(24, 32);
    for (const x of [15, 28]) {
      town.place('food', x, 25);
      town.place('goods', x + 1, 25);
    }
    for (const b of town.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, q: 2, floors: 3 });
    for (const b of town.state.blds) b.site = 0;
    town.rebuild();
    game.refresh();
    const { world, app } = game.view;
    const [x, y] = at(20, 27);
    world.position.set(world.x + app.screen.width / 2 - 60 - x, world.y + app.screen.height / 2 - y);
    step();
  });
}
/** Real mouse and real keys: the pointer goes to the middle of this tile. */
async function holdOver(page: Page, x: number, y: number) {
  const [a, b] = await page.evaluate(([x, y]) => at(x, y), [x, y] as const);
  await page.mouse.move(a - 30, b - 14);
  await page.mouse.move(a, b, { steps: 3 });
  await page.evaluate(() => step());
  return [a, b] as const;
}
const countKind = (page: Page, kind: string) =>
  page.evaluate((kind) => game.town.state.blds.filter((b) => b.kind === kind).length, kind);

Object.assign(checks, {
  'great works 1: the card compares the springs, the click waits, and only the button marks out the line':
    async () => {
      const page = await open(await newVisitor({ viewport: { width: 900, height: 640 } }));
      await bigTown(page);
      await page.evaluate(() => game.setTool('aqueduct'));
      equal(await page.evaluate(() => game.view.hints.springs?.filter(({ name }) => name).length), 2);
      const [x, y] = await holdOver(page, 20, 26);
      equal(await page.locator('#crossing [data-spring]').count(), 2);
      // The long River Mouth name must wrap before it reaches the price.
      const spill = await page
        .locator('#crossing [data-spring] b:first-child')
        .first()
        .evaluate((label) => {
          const name = label.textContent;
          label.textContent = 'The small spring at the foot of the hill';
          const extra = label.scrollWidth - label.clientWidth;
          label.textContent = name;
          return extra;
        });
      ok(spill <= 1, `Spring name outside its column by ${spill}px`);
      const lineNow = () => page.evaluate(() => game.view.hints.line?.[0]);
      const first = await lineNow();
      ok(first !== undefined, 'the line shows before the click');
      await page.keyboard.press('Tab');
      const second = await lineNow();
      ok(second !== undefined && second !== first, 'Tab takes the other spring');
      await page.mouse.click(x, y);
      await page.evaluate(() => step());
      equal(await countKind(page, 'aqueduct'), 0);
      const card = (await page.locator('#crossing').boundingBox())!;
      ok(card.x >= 0 && card.y >= 0 && card.x + card.width <= 900 && card.y + card.height <= 640);
      // Escape lets go, and the tool stays in the hand.
      await page.keyboard.press('Escape');
      ok(await page.locator('#crossing').isHidden());
      equal(await page.evaluate(() => game.tool), 'aqueduct');
      await holdOver(page, 20, 26);
      await page.mouse.click(x, y);
      await page.locator(`#crossing [data-spring="${second}"]`).click();
      await page.click('[data-do=build-aqueduct]');
      equal(await page.evaluate(() => game.town.state.blds.at(-1)!.line?.[0]), second);
      ok((await words(page, '#info')).includes('Brings now'));
      equal(await page.evaluate(() => game.tool), 'hand');
      await page.keyboard.press('Meta+z');
      equal(await countKind(page, 'aqueduct'), 0);
    },
  'great works 2: a stage with a question waits for the answer, and the panel keeps it': async () => {
    const page = await open(await newVisitor());
    await bigTown(page);
    await page.evaluate(() => {
      const { town, view } = game;
      const b = town.place('aqueduct', 20, 25)!;
      b.site = 0;
      b.work!.done = 3;
      town.place('fountain', 24, 25)!.site = 0;
      town.rebuild();
      view.chosen = { bld: b.id };
      game.refresh();
    });
    ok(await page.locator('[data-do=start-stage]').isDisabled());
    ok((await words(page, '#info')).includes('Saves 1 water now'));
    await page.click('#info input[value=streets]');
    await page.click('[data-do=start-stage]');
    equal(
      await page.evaluate(() => game.town.state.blds.find((b) => b.kind === 'aqueduct')!.work!.answer),
      'streets',
    );
    ok((await words(page, '#info .answer')).includes('The streets'));
  },
  'great works 3: the ghost of a hall marks its homes and the shops that can go': async () => {
    const page = await open(await newVisitor());
    await bigTown(page);
    await page.evaluate(() => game.setTool('marketHall'));
    const [x, y] = await holdOver(page, 21, 27);
    const { marks, spares } = await page.evaluate(() => ({
      marks: game.view.hints.marks?.length,
      spares: game.view.hints.spares?.length,
    }));
    deepEqual([marks, spares], [9, 4]);
    ok((await words(page, '#tip')).includes('4 small shops can go'));
    await page.mouse.click(x, y);
    equal(await countKind(page, 'marketHall'), 1);
  },
  'great works 5: the council asks for an aqueduct, the player chooses the place, and the stage is the work of the year':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      await page.evaluate(() => {
        const { town } = game;
        const book = town.state.freePlay!;
        Object.assign(book, { rank: 4, rankSeen: 4 });
        book.council = {
          since: 0,
          met: 0,
          asks: [{ member: 'herennia', work: 'aqueduct', place: 25 * town.map.size + 20, nth: 0 }],
          state: 'asked',
          chosen: 0,
          from: town.state.next,
          made: [],
          memory: {},
          stones: [],
        };
        const store = town.place('store', 9, 25)!;
        Object.assign(store, { site: 0, stock: { wood: 60, pottery: 60 } });
        town.rebuild();
        turnPage('goals');
      });
      await page.click('#ledger [data-do=council]');
      ok((await words(page, '#screen-council')).includes('coins in all'));
      await page.click('#screen-council [data-do=do-council]');
      equal(await page.evaluate(() => game.tool), 'aqueduct');
      equal(await countKind(page, 'aqueduct'), 0);
      await holdOver(page, 20, 26);
      await page.mouse.click(...(await holdOver(page, 20, 26)));
      await page.click('[data-do=build-aqueduct]');
      await page.evaluate(() => {
        game.town.state.blds.at(-1)!.site = 0;
        game.town.rebuild();
        game.refresh();
      });
      equal(await page.evaluate(() => game.town.state.freePlay!.council!.state), 'asked');
      await page.click('#info [data-do=start-stage]');
      await page.evaluate(() => {
        for (let i = 0; i < 60; i++) game.town.step();
        turnPage('goals');
        game.refresh();
      });
      equal(await page.evaluate(() => game.town.state.freePlay!.council!.state), 'taken');
      ok(
        (await words(page, '#ledger .council')).includes('An aqueduct') ||
          (await words(page, '#ledger .council')).includes('Aqueduct'),
      );
      // What a stage waits for may be long, and the table stays on its page.
      const isWide = await page.evaluate(() => {
        turnPage('works');
        const table = document.querySelector('#ledger .works')!;
        return table.scrollWidth > table.parentElement!.clientWidth + 1;
      });
      equal(isWide, false);
    },
  'great works 4: cold baths and dry baths say what they miss, on the map and in the ledger': async () => {
    const page = await open(await newVisitor());
    await bigTown(page);
    await page.evaluate(() => {
      const { town, view } = game;
      town.state.freePlay!.fuel = true;
      const b = town.place('largeBaths', 20, 25)!;
      b.site = 0;
      town.rebuild();
      b.staffed = true;
      view.chosen = { bld: b.id };
      game.refresh();
    });
    ok((await words(page, '#info')).includes('The water is cold'));
    await page.evaluate(() => {
      game.town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 0;
      game.town.rebuild();
      game.refresh();
    });
    ok((await words(page, '#info')).includes('No water comes here'));
    await page.evaluate(() => turnPage('water'));
    ok((await words(page, '#ledger')).toLowerCase().includes('no water comes here'));
  },
});

Object.assign(checks, {
  'visual 19.1: water, the fountain and a new roof stand still with reduced motion': async () => {
    const page = await newTown({ reducedMotion: 'reduce' });
    const still = await page.evaluate(() => {
      const { view, town } = freeTown();
      view.centre(town, 56, 43);
      for (let i = 0; i < 12; i++) step();
      const water = () =>
        view.ground.blocks
          .filter((b) => b.isAwake)
          .flatMap((b) => [
            ...b.glints.map((g) => [g.sprite.visible, g.sprite.texture.uid]),
            ...b.moving.map((m) => m.sprite.texture.uid),
          ]);
      const first = water();
      const same = Array.from({ length: 5 }, () => {
        step(380);
        return JSON.stringify(first) === JSON.stringify(water());
      });
      view.centre(town, 12, 24);
      const fountain = Object.assign(town.place('well', 12, 25)!, { kind: 'fountain', site: 0 });
      step();
      const picture = view.buildings.get(fountain.id)!;
      view.pop(town, fountain.id, view.lastDraw);
      const frames = Array.from({ length: 5 }, () => {
        step(50);
        return [picture.sprite!.texture.uid, picture.box.y - picture.foot[1], view.dust.length];
      });
      view.goTo(town, town.map.gate);
      return { water: first.length, same, frames, moves: !!view.glide };
    });
    ok(still.water > 0 && still.same.every(Boolean));
    for (const frame of still.frames) deepEqual(frame, [still.frames[0]![0], 0, 0]);
    ok(!still.moves);
  },
  'visual 19.3: the cart hands over its load after the stock has arrived, then fades': async () => {
    const page = await newTown();
    const delivery = await page.evaluate(() => {
      const { view, town } = freeTown();
      view.centre(town, 12, 24);
      const shop = Object.assign(town.place('goods', 12, 25)!, { site: 0 });
      const { state } = town;
      const id = state.next++;
      state.walkers.push({
        id,
        job: 'cart',
        bld: shop.id,
        path: row(11, 24, 2),
        i: 0,
        t: 15,
        wait: 0,
        carry: 'pottery',
        units: 4,
      });
      step(50);
      town.step();
      step(50);
      const before = [shop.stock.pottery ?? 0, state.walkers.some((w) => w.id === id)];
      town.step();
      // The hands move only while the town does.
      game.setSpeed(1);
      const frames = [4, 12, 12, 18, 14].map((times) => {
        for (let i = 0; i < times; i++) step(20);
        const f = view.figures.get(id);
        return (
          f && [
            f.box.x,
            f.box.y,
            f.box.alpha,
            f.bodies.map((b) => b.texture.uid).join(),
            f.transfer?.people
              .map(({ box }) => (box.children[0] as unknown as { texture: { uid: number } }).texture.uid)
              .join(),
          ]
        );
      });
      return {
        before,
        after: [shop.stock.pottery, state.walkers.some((w) => w.id === id)],
        frames,
      };
    });
    deepEqual(delivery.before, [0, true]);
    deepEqual(delivery.after, [4, false]);
    const [full, half, empty, fading, gone] = delivery.frames;
    ok(full && half && empty && fading && !gone);
    for (const frame of [half, empty, fading]) deepEqual(frame.slice(0, 2), full.slice(0, 2));
    ok(full[3] !== empty[3] && Number(fading[2]) > 0 && Number(fading[2]) < 1);
    ok(full[3] !== half[3] || full[4] !== half[4]);
  },
  'visual 19.5: three equal wishes share one count until pointed at, focused or seen nearer': async () => {
    const page = await newTown();
    const count = () =>
      page.evaluate(() => {
        step(16);
        return JSON.parse(game.view.marks.signs).filter((s: { home?: number }) => s.home).length;
      });
    await page.evaluate(() => {
      const { town, view } = freeTown();
      const ids = [8, 10, 12, 16, 18].map(
        (x) => Object.assign(town.place('plot', x, 25)!, { live: true, floors: 1, q: 0 }).id,
      );
      view.asked = { ids, need: 'baths' };
      view.zoom(0.5);
      view.centre(town, 12, 25);
      step(16);
    });
    equal(await count(), 3);
    const target = page.locator('#stage .wish');
    equal(await target.getAttribute('aria-label'), 'Baths 3');
    const box = (await target.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    equal(await count(), 5);
    await page.mouse.move(10, 10);
    equal(await count(), 3);
    await target.focus();
    equal(await count(), 5);
    await target.blur();
    equal(await count(), 3);
    await page.evaluate(() => game.view.zoom(2));
    equal(await count(), 5);
    equal(await target.count(), 0);
  },
  'visual 19.10: a finished June picture survives a late read from the graphics card': async () => {
    const page = await open(await newVisitor());
    await freeTownOn(page, 'arretium-open');
    const kept = await page.evaluate(async () => {
      const { state } = game.town;
      const { picturedYears } = game as unknown as { picturedYears(): number[] };
      const proto = WebGL2RenderingContext.prototype;
      const read = proto.clientWaitSync;
      let waiting = false;
      proto.clientWaitSync = function () {
        waiting = true;
        return this.TIMEOUT_EXPIRED;
      };
      state.tick = 3 * 840 + 30;
      game.setSpeed(0);
      try {
        for (let i = 0; i < 400 && !waiting; i++) {
          step(50);
          await new Promise((resolve) => setTimeout(resolve, 8));
        }
        state.tick = 4 * 840;
        step(50);
      } finally {
        proto.clientWaitSync = read;
      }
      for (let i = 0; i < 120 && !picturedYears().length; i++) {
        step(50);
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      return { waiting, years: picturedYears() };
    });
    deepEqual(kept, { waiting: true, years: [-27] });
  },
  'visual 19.4: the family kiln keeps its name until the first street is complete, even on pause':
    async () => {
      const page = await newTown();
      const names = await page.evaluate(() => {
        const { town, view } = game;
        const labelled = () => {
          step();
          return view.marks.labels.includes('Your house');
        };
        const first = labelled();
        town.pave(row(3, 24, 3));
        const part = labelled();
        town.pave(row(6, 24, 15));
        return [first, part, labelled()];
      });
      deepEqual(names, [true, true, false]);
    },
});

// ---------- run them ----------
const start = performance.now();
const secondsSince = (from: number) => ((performance.now() - from) / 1000).toFixed(1);
/** A store with a street before it, a shop that owns the carts, and "cart" that puts one on that street. Speed 1. */
const deliveryTown = async (page: Page, porters = false) => {
  await page.evaluate((onFoot) => {
    const { view, town } = freeTown();
    // Its loads are small, and most of these checks are about carts.
    town.rules.porters = onFoot;
    town.pave(row(4, 24, 34));
    const store = Object.assign(town.place('store', 12, 25)!, { site: 0 });
    const shop = Object.assign(town.place('goods', 34, 25)!, { site: 0 });
    const { state } = town;
    const cart = (from: number, more: object) => {
      const w = {
        ...{ id: state.next++, job: 'cart' as const, bld: shop.id, i: 0, t: 0, wait: 0 },
        ...{ path: row(from, 24, 13 - from), carry: 'pottery' as const, units: 4, place: store.id },
        ...more,
      };
      state.walkers.push(w as never);
      return w;
    };
    const placeOf = (id: number) => {
      const figure = view.figures.get(id);
      return figure?.box.parent ? figure.x : undefined;
    };
    const pictures = (id: number) => view.figures.get(id)?.transfer?.people.length ?? 0;
    Object.assign(window, { deliver: { store, shop, cart, placeOf, pictures } });
    view.centre(town, 13, 24);
    game.setSpeed(1);
    step(50);
  }, porters);
  return page;
};
interface Deliver {
  store: Bld;
  shop: Bld;
  cart(from: number, more: object): Walker;
  placeOf(id: number): number | undefined;
  pictures(id: number): number;
}
declare const deliver: Deliver;
Object.assign(checks, {
  'handover 1: a cart that unloaded outside the screen is not back at the door when you look': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      const { id } = deliver.cart(10, {});
      for (let i = 0; i < 8; i++) step(50);
      const first = deliver.placeOf(id);
      view.centre(town, 13, 50);
      // It arrives, unloads for 30 ticks and goes some tiles back.
      for (let i = 0; i < 24 + 32 + 26; i++) step(50);
      const away = deliver.placeOf(id);
      view.centre(town, 13, 24);
      step(50);
      return { first, away, back: deliver.placeOf(id), units: deliver.store.stock.pottery };
    });
    ok(seen.first! > 10 && seen.away === undefined && seen.units === 4, JSON.stringify(seen));
    ok(seen.back! < 11.6, JSON.stringify(seen));
  },
  'handover 2: a store with room for a part leaves the rest in the cart': async () => {
    const page = await deliveryTown(await newTown());
    const empty = [0, 1, 2, 3].map((side) => {
      const [, x, y] = sprites[`Pcart_empty_0_${side}` as 'Pcart_empty_0_0'];
      return `${x},${y}`;
    });
    const seen = await page.evaluate((places) => {
      const { town, view } = game;
      const { store } = deliver;
      store.stock.clay = town.rules.sharedRoom.store! - 2;
      const w = deliver.cart(11, { units: 4 });
      while (w.place !== undefined) step(50);
      let [stops, wrong] = [0, 0];
      for (let i = 0; i < 25; i++) {
        step(50);
        const { trip, box } = view.figures.get(w.id)!;
        if (trip?.stop) stops++;
        for (const child of box.children) {
          const { frame } = (child as unknown as { texture: { frame: { x: number; y: number } } }).texture;
          if (places.includes(`${frame.x},${frame.y}`)) wrong++;
        }
      }
      return { units: w.units, stops, wrong };
    }, empty);
    deepEqual([seen.units, seen.stops > 5, seen.wrong], [2, true, 0], JSON.stringify(seen));
  },
  'handover 3: nobody hands anything to a store that is gone': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town } = game;
      const w = deliver.cart(11, {});
      while (w.place !== undefined) step(50);
      step(50);
      const during = deliver.pictures(w.id);
      town.remove(deliver.store.y * town.map.size + deliver.store.x);
      step(50);
      return {
        during,
        after: deliver.pictures(w.id),
        alive: town.state.walkers.some(({ id }) => id === w.id),
      };
    });
    deepEqual(seen, { during: 2, after: 0, alive: true });
  },
  'handover 4: carts in a row unload where they stand, and none jumps to the door': async () => {
    const page = await deliveryTown(await newTown());
    const jumps = await page.evaluate(() => {
      const carts = [0, 1, 2].map((n) => deliver.cart(6, { i: 0, t: 12 - n * 2 }));
      let most = 0;
      let least = 9;
      const last = new Map<number, number>();
      for (let i = 0; i < 320; i++) {
        step(50);
        const now = carts.map(({ id }) => deliver.placeOf(id));
        now.forEach((x, n) => {
          const old = last.get(n);
          if (x !== undefined && old !== undefined) most = Math.max(most, Math.abs(x - old));
          if (x === undefined) last.delete(n);
          else last.set(n, x);
        });
        // On the way to the store they keep their distance.
        const there = carts.flatMap((w, n) => (w.place === undefined ? [] : [now[n]!]));
        for (let n = 1; i > 80 && n < there.length; n++) least = Math.min(least, there[n - 1]! - there[n]!);
      }
      return { most, least };
    });
    // A tile takes 16 ticks. Who catches up walks 1.4 times so quick.
    ok(jumps.most < 0.2, JSON.stringify(jumps));
    ok(jumps.least > 1.2, JSON.stringify(jumps));
  },
  'handover 5: a click hits the cart where you see it hand over its load': async () => {
    const page = await deliveryTown(await newTown());
    const hits = await page.evaluate(() => {
      const { town, view } = game;
      const carts = [0, 1].map((n) => deliver.cart(6, { t: 12 - n * 2 }));
      game.setSpeed(4);
      const seen: boolean[] = [];
      for (let i = 0; i < 400; i++) {
        step(16);
        for (const { id } of carts) {
          const figure = view.figures.get(id);
          if (!figure?.trip?.stop || !town.state.walkers.some((w) => w.id === id)) continue;
          const { world } = view;
          const x = world.x + figure.box.x * world.scale.x;
          const y = world.y + (figure.box.y - 14) * world.scale.y;
          seen.push(view.walkerUnder(town, x, y)?.id === id);
        }
      }
      return seen;
    });
    ok(hits.length > 10 && hits.every(Boolean), `${hits.filter(Boolean).length} of ${hits.length}`);
  },
  'handover 6: at speed 10 no cart lags behind and no ghost stays at a door': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      game.setSpeed(10);
      let ghosts = 0;
      let lag = 0;
      for (let i = 0; i < 900; i++) {
        // To the store and back, and carts of the store itself that come home.
        if (i % 40 === 0) deliver.cart(6, {});
        if (i % 40 === 20) deliver.cart(6, { bld: deliver.store.id, place: undefined });
        // Important news stops speed 10.
        game.setSpeed(10);
        deliver.store.stock = {};
        step(16);
        const alive = new Set(town.state.walkers.map((w) => w.id));
        for (const [id, figure] of view.figures) if (figure.role && !alive.has(id)) ghosts++;
        for (const { back } of view.carts.values()) lag = Math.max(lag, back);
      }
      return { ghosts, lag };
    });
    equal(seen.ghosts, 0, JSON.stringify(seen));
    ok(seen.lag <= 3.3, JSON.stringify(seen));
  },
  'handover 8: on a bridge nobody stands beside the cart in the water': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      const { size } = town.map;
      // The river of "bridge 93". The cart waits in a row on the bridge, and its store is on the bank.
      const [x, y, width] = [31, 35, 4];
      const [from, to] = [y * size + x, (y + width + 1) * size + x];
      const way = Array.from({ length: width + 2 }, (_, i) => from + i * size);
      const state = { ticksLeft: 0, staffed: true, closed: false, laid: [], month: 0, carts: 0, people: 0 };
      town.state.freePlay!.crossings = [{ id: 9000, kind: 'timberHigh', from, to, ...state }];
      for (const tile of way) town.state.roads[tile] = 1;
      town.rebuild(true);
      view.centre(town, x, y + 2);
      const w = deliver.cart(11, { path: way.slice(0, 4), i: 2 });
      while (w.place !== undefined) step(50);
      let [stops, people] = [0, 0];
      for (let i = 0; i < 12; i++) {
        step(50);
        const { trip, transfer } = view.figures.get(w.id)!;
        if (trip?.stop) stops++;
        people = Math.max(people, transfer?.people.length ?? 0);
      }
      return { stops, people };
    });
    ok(seen.stops > 5 && seen.people === 0, JSON.stringify(seen));
  },
  'handover 9: who walks along with a cart stays with it at the door': async () => {
    const page = await deliveryTown(await newTown());
    const far = await page.evaluate(() => {
      const { view } = game;
      const carts = [0, 1].map((n) => deliver.cart(6, { t: 12 - n * 2 }));
      game.setSpeed(4);
      for (let i = 0; i < 20; i++) step(16);
      const { id } = carts[1]!;
      const middle: [number, number] = [500, 350];
      view.walkAlong(id, middle);
      let [most, stops] = [0, 0];
      for (let i = 0; i < 260 && view.follow; i++) {
        step(16);
        const figure = view.figures.get(id);
        if (!figure) break;
        const { box, trip } = figure;
        const { world } = view;
        if (trip?.stop) stops++;
        if (i > 60) most = Math.max(most, Math.abs(world.x + box.x * world.scale.x - middle[0]));
      }
      return { most, stops };
    });
    // The camera is a quarter of a second behind him.
    ok(far.stops > 5 && far.most < 60, JSON.stringify(far));
  },
  'handover 10: another town, a fire and the picture of June know nothing of an open handover': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      const home = () => {
        const w = deliver.cart(11, { bld: deliver.store.id, place: undefined });
        while (game.town.state.walkers.some(({ id }) => id === w.id)) step(50);
        step(50);
        return w.id;
      };
      const first = home();
      const open = !!view.figures.get(first)?.trip?.stop;
      view.isPhoto = true;
      step(50);
      const inPhoto = view.figures.has(first);
      view.isPhoto = false;
      const second = home();
      // As burnDown() does: the building is gone from the list.
      town.state.blds = town.state.blds.filter((b) => b !== deliver.store);
      town.rebuild();
      step(50);
      const afterFire = view.figures.has(second);
      const other = freeTown();
      game.setSpeed(1);
      step(50);
      return {
        open,
        inPhoto,
        afterFire,
        figures: [...other.view.figures.values()].some((f) => f.trip?.stop),
      };
    });
    deepEqual(seen, { open: true, inPhoto: false, afterFire: false, figures: false });
  },
  'handover 11: a thousand deliveries leave nothing behind': async () => {
    const page = await deliveryTown(await newTown());
    const left = await page.evaluate(() => {
      const { town, view } = game;
      const things = () => [view.figures.size, view.carts.size, view.layers.things.children.length];
      game.setSpeed(4);
      // All ground gets ready first, with its plants.
      for (let i = 0; i < 1500; i++) step(50);
      const before = things();
      for (let i = 0; i < 1000; i++) {
        deliver.cart(11, i % 2 ? {} : { bld: deliver.store.id, place: undefined });
        deliver.store.stock = {};
        for (let k = 0; k < 6; k++) step(50);
      }
      for (let i = 0; i < 400; i++) step(100);
      const after = things();
      const walkers = town.state.walkers.length;
      return { before, after, walkers };
    });
    ok(left.after[0]! <= left.walkers && left.after[1]! <= left.walkers, JSON.stringify(left));
    ok(left.after[2]! < left.before[2]! + 10, JSON.stringify(left));
  },
  'handover 7: a pause stops the hands too': async () => {
    const page = await deliveryTown(await newTown());
    const same = await page.evaluate(() => {
      const w = deliver.cart(11, {});
      while (w.place !== undefined) step(50);
      step(50);
      const look = () => {
        const { box, transfer } = game.view.figures.get(w.id)!;
        return [box, ...transfer!.people.map((one) => one.box)]
          .flatMap((one) => one.children.map((c) => [one.x, one.y, c.visible, textureOf(c)].join()))
          .join('|');
      };
      const textureOf = (c: unknown) => (c as { texture: { uid: number } }).texture.uid;
      const before = look();
      game.setSpeed(0);
      for (let i = 0; i < 20; i++) step(100);
      return before === look();
    });
    ok(same);
  },
});

// ---------- the theatre ----------
/** A slope at the edge of the big town, in the middle of the screen, see src/sim/theatrePlan.ts. */
const overSlope = (page: Page) =>
  page.evaluate(() => {
    const { town, view } = game;
    // Large enough for the tool.
    for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 5;
    town.rebuild();
    game.setTool('theatre');
    view.centre(town, 21, 30);
    step();
    return [23, 32] as const;
  });
/** The theatre stands there, with so many stages done. */
const withTheatre = (page: Page, done: number) =>
  page.evaluate((done) => {
    const { town, view } = game;
    const b = town.state.blds.find((one) => one.kind === 'theatre')!;
    b.site = 0;
    Object.assign(b.work!, { done, running: false, ticksLeft: 0 });
    town.rebuild();
    view.chosen = { bld: b.id };
    game.refresh();
    step();
  }, done);
Object.assign(checks, {
  'theatre 1: white ground shows the slopes, the card says the price of a year before he pays, one step back':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      const place = await overSlope(page);
      const [x, y] = await holdOver(page, ...place);
      ok(await page.evaluate(() => game.view.hints.better!.length >= 25));
      const card = await words(page, '#crossing');
      for (const part of ['coins', 'Room for 40', 'Shows cost up to 50 coins a year', 'The hill saves'])
        ok(card.includes(part), card);
      const money = () => page.evaluate(() => game.town.state.money);
      const before = await money();
      await page.mouse.click(x, y);
      equal(await countKind(page, 'theatre'), 1);
      ok(await page.locator('#crossing').isHidden());
      await page.keyboard.press('Meta+z');
      deepEqual([await countKind(page, 'theatre'), await money()], [0, before]);
    },
  'theatre 2: the year in one row, one click opens a day, one click chooses, and the row stands still':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      const [x, y] = await holdOver(page, ...(await overSlope(page)));
      await page.mouse.click(x, y);
      await withTheatre(page, 1);
      const day = page.locator('#info [data-do=show-day][data-month="6"]');
      equal(await page.locator('#info .year button').count(), 4);
      // A crop has twelve months. A theatre has four days, each with room for its whole name.
      ok(
        await page
          .locator('#info .year button')
          .evaluateAll((days) => days.every((day) => day.clientWidth >= day.scrollWidth)),
      );
      // The workshops of this town have no work yet, and the panel gives that one reason.
      ok((await words(page, '#info')).includes('Too many workshops stand still'));
      await page.evaluate(() => {
        for (const b of game.town.state.blds) if (b.kind !== 'plot' && b.kind !== 'theatre') b.paused = true;
        game.town.rebuild();
        game.refresh();
      });
      const year = await words(page, '#info');
      ok(year.includes('The street hopes for') && !year.includes('stand still'), year);
      const { y: high } = (await day.boundingBox())!;
      await day.click();
      equal((await day.boundingBox())!.y, high);
      await page.locator('#info [data-show=mime]').click();
      const programme = () =>
        page.evaluate(() => game.town.state.blds.find((b) => b.kind === 'theatre')!.theatre!.programme);
      deepEqual(await programme(), ['nothing', 'mime', 'street', 'street']);
      ok((await words(page, '#info')).includes('up to 70 coins'), await words(page, '#info'));
      await page.keyboard.press('Meta+z');
      deepEqual(await programme(), ['nothing', 'nothing', 'street', 'street']);
      // No day of the street is left, so one button gives the year back.
      await page.evaluate(() => {
        game.town.state.blds.find((b) => b.kind === 'theatre')!.theatre!.programme.fill('nothing');
      });
      await withTheatre(page, 1);
      await page.locator('#info [data-do=street-chooses]').click();
      deepEqual(await programme(), ['nothing', 'nothing', 'street', 'street']);
    },
  'theatre 3: a stage says first what it brings, then asks, and only what is missing stands open':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      const [x, y] = await holdOver(page, ...(await overSlope(page)));
      await page.mouse.click(x, y);
      await withTheatre(page, 1);
      await page.locator('#info [data-do=theatre-stage][data-stage="1"]').click();
      const start = page.locator('#info [data-do=start-theatre]');
      ok(await start.isDisabled());
      equal(await page.locator('#info dl').count(), 0);
      await page.locator('#info input[value=stone]').click();
      equal(await start.innerText(), 'Pay 350 coins');
      const panel = await words(page, '#info');
      ok(panel.includes('of 5 loads') && panel.includes('ready'), panel);
    },
  'theatre 4: the day stands under the date, changes no speed, opens no window, and a click goes there':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      const [x, y] = await holdOver(page, ...(await overSlope(page)));
      await page.mouse.click(x, y);
      await withTheatre(page, 1);
      await page.evaluate(() => {
        const { town, view } = game;
        const b = town.state.blds.find((one) => one.kind === 'theatre')!;
        const { tick } = town.state;
        const last = {
          tick,
          show: 'play',
          run: 1,
          feeling: 'glad',
          locals: 40,
          strangers: 3,
          sales: 2,
        } as const;
        b.theatre!.last = { ...last, districts: [{ name: '', people: 40 }] };
        view.chosen = {};
        game.setSpeed(2);
        game.refresh();
        step();
      });
      equal(await words(page, '#bar .today'), 'A play today');
      equal(await words(page, '#bar [data-do=speed][aria-pressed=true]'), '2×');
      ok(await page.locator('#info').isHidden());
      await page.locator('#bar .today').click();
      // Without districts nothing is said about them.
      ok((await words(page, '#info')).includes('43 came.'), await words(page, '#info'));
      equal(await words(page, '#bar [data-do=speed][aria-pressed=true]'), '2×');
    },
});

// ---------- stone ----------
/** The middle of the first yard that a quarry can take, in the middle of the screen. */
const nearFace = (page: Page) =>
  page.evaluate(() => {
    const { town, view } = game;
    game.setTool('quarry');
    const { size } = town.map;
    // The field of rock south of the town, see src/data/rockFields.ts.
    const [x, y] = [29, 30];
    if (town.map.terrain[y * size + x] === undefined) throw new Error('Another map');
    view.centre(town, x, y);
    step();
    return [x, y] as const;
  });
Object.assign(checks, {
  'stone 23: the button to the rock covers no panel, also on a small window, and the keyboard never falls from it on Pause':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      for (const [width, height] of [
        [900, 640],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        let shown = 0;
        // From all sides of the map, so that the button comes to each edge.
        for (const at of CORNERS) {
          const under = await page.evaluate(([a, b]) => {
            game.setTool('quarry');
            game.view.centre(game.town, a, b);
            step();
            step();
            const button = document.getElementById('rock-way')!;
            if (button.hidden) return undefined;
            const one = button.getBoundingClientRect();
            return ['bar', 'notice', 'guide', 'plans', 'tools', 'small'].filter((id) => {
              const other = document.getElementById(id)?.getBoundingClientRect();
              const isApart =
                !other?.width ||
                one.left >= other.right ||
                one.right <= other.left ||
                one.top >= other.bottom ||
                one.bottom <= other.top;
              return !isApart;
            });
          }, at);
          if (!under) continue;
          shown++;
          deepEqual(under, [], `${width}: ${at}`);
        }
        ok(shown >= 3, `the button shows from ${shown} places`);
      }
      // A yard at work, and its rock not on the screen.
      const yard = await page.evaluate(() => {
        const { town } = game;
        game.setTool('hand');
        town.state.money = 5000;
        for (let y = 24; y < 40; y++)
          for (let x = 18; x < 42; x++) {
            const b = town.place('quarry', x, y);
            if (!b) continue;
            b.site = 0;
            town.rebuild();
            game.view.chosen = { bld: b.id };
            game.view.centre(town, 7, 10);
            step();
            game.refresh();
            return b.id;
          }
        return 0;
      });
      ok(yard, 'a yard stands there');
      await page.locator('#info [data-key=rock]').focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Enter');
      for (let i = 0; i < 60; i++) await page.evaluate(() => step());
      await page.evaluate(() => game.refresh());
      equal(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.key), 'rock');
      await page.keyboard.press('Enter');
      equal(await page.evaluate((id) => !!game.town.bld(id)!.paused, yard), false);
    },
  'stone 1: rings show the faces, the card says price and stone, and one click builds street and quarry':
    async () => {
      const page = await open(await newVisitor({ viewport: { width: 1440, height: 900 } }));
      await bigTown(page);
      await page.evaluate(() => {
        game.town.place('store', 11, 25)!.site = 0;
        game.town.rebuild();
      });
      const face = await nearFace(page);
      const [x, y] = await holdOver(page, ...face);
      equal(await page.evaluate(() => game.view.hints.faces!.length), 5);
      // Its own field glows, and the ones that are too far away are pale.
      deepEqual(
        await page.evaluate(() => {
          const { near, far } = game.view.hints.rock!;
          return [near.length >= 32, far.length > 60, near.some((tile) => far.includes(tile))];
        }),
        [true, true, false],
      );
      ok(await page.locator('#small').isVisible(), 'the small map shows the others');
      const card = await words(page, '#crossing');
      for (const part of ['coins', 'tiles of street', 'Tufa, ', ' loads', 'a year, for about'])
        ok(card.includes(part), card);
      // A good place has no warning.
      equal(await page.locator('#crossing .warn').count(), 0);
      equal(await page.evaluate(() => game.view.hints.loses!.length), 0);
      const price = await page.evaluate(() =>
        Number.parseInt(document.querySelector('#crossing h2')!.textContent!, 10),
      );
      const money = () => page.evaluate(() => game.town.state.money);
      const before = await money();
      await page.mouse.click(x, y);
      equal(await countKind(page, 'quarry'), 1);
      equal(before - (await money()), price);
      ok(await page.locator('#crossing').isHidden());
      equal(await page.evaluate(() => game.tool), 'hand');
      await page.keyboard.press('Meta+z');
      deepEqual([await countKind(page, 'quarry'), await money()], [0, before]);
      // From the field in the east its carts would pass a home, and that is the only bad thing.
      await page.evaluate(() => {
        game.setTool('quarry');
        game.view.centre(game.town, 35, 23);
        step();
      });
      await holdOver(page, 35, 23);
      ok((await words(page, '#crossing .warn')).includes('1 home that is quiet now'));
      equal(await page.evaluate(() => game.view.hints.loses!.length), 1);
      // Far from any rock there is no card. A button at the edge of the screen says where the rock is, and goes there.
      await page.evaluate(() => {
        game.setTool('quarry');
        game.view.centre(game.town, 7, 28);
        step();
      });
      await holdOver(page, 7, 28);
      ok(await page.locator('#crossing').isHidden());
      ok((await words(page, '#rock-way')).includes('tiles away'));
      await page.click('#rock-way');
      for (let i = 0; i < 40 && (await page.locator('#rock-way').isVisible()); i++)
        await page.evaluate(() => step());
      ok(await page.locator('#rock-way').isHidden(), 'the rock is on the screen');
      equal(await page.evaluate(() => game.tool), 'quarry');
      // Too few coins: one line says it, and a click builds nothing.
      await page.evaluate(() => {
        game.town.state.money = game.town.creditLimit + 100;
      });
      const again = await nearFace(page);
      const [a, b] = await holdOver(page, ...again);
      ok((await words(page, '#crossing .warn')).includes('coins short'));
      await page.mouse.click(a, b);
      equal(await countKind(page, 'quarry'), 0);
    },
  'stone 6: a quarry that rests orders more room with one press, and the card says when hands are short':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      const face = await nearFace(page);
      await page.evaluate(() => {
        const { town } = game;
        const store = town.place('store', 11, 25)!;
        Object.assign(store, { site: 0, stock: { stone: 80 } });
        // Everybody has work now.
        for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 1;
        town.rebuild();
      });
      await holdOver(page, ...face);
      ok((await words(page, '#crossing')).includes('It needs 4 hands'), await words(page, '#crossing'));
      await page.evaluate(() => {
        const { town, view } = game;
        for (const b of town.state.blds) if (b.kind === 'plot') b.floors = 3;
        town.rebuild();
        game.refresh();
        view.hints = {};
      });
      const [x, y] = await holdOver(page, ...face);
      await page.mouse.click(x, y);
      await page.evaluate(() => {
        const { town, view } = game;
        const quarry = town.state.blds.at(-1)!;
        // A new block lies in the yard, and there is no room for its loads.
        Object.assign(quarry, { site: 0, stock: { stone: 40 }, dig: { cut: 0, block: 0 } });
        town.rebuild();
        view.chosen = { bld: quarry.id };
        game.refresh();
      });
      const panel = await words(page, '#info');
      ok(panel.includes('The stores have the stone that you ordered.') && !panel.includes('..'), panel);
      const more = page.locator('#info [data-good=stone]');
      equal(await more.innerText(), 'Keep 8 loads');
      await more.click();
      equal(
        await page.evaluate(() => game.town.state.blds.find((b) => b.kind === 'store')!.orders!.stone!.loads),
        8,
      );
    },
  'stone 2: the street tool has a second surface only with stone, and a drag goes as far as the stone':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      await page.keyboard.press('s');
      equal(await page.locator('#subject-list [data-surface]').count(), 0);
      await page.evaluate(() => {
        const { town } = game;
        const store = town.place('store', 11, 25)!;
        Object.assign(store, { site: 0, staffed: true, stock: { stone: 40 } });
        town.rebuild();
        game.refresh();
        step();
      });
      ok((await words(page, '#subject-list')).includes('Quiet stone'));
      await page.keyboard.press('v');
      equal(await words(page, '#subject-list [data-surface][aria-pressed=true]'), 'Quiet stone');
      const stones = () => page.evaluate(() => game.town.state.roads.filter((road) => road === 4).length);
      const paved = () => page.evaluate(() => game.town.state.roads.filter(Boolean).length);
      const streets = await paved();
      // Six tiles want three loads, and there are two.
      await dragOver(page, [18, 24], [23, 24], false);
      ok((await words(page, '#tip')).includes('The stone ends here'), await words(page, '#tip'));
      ok((await words(page, '#tip')).includes('12 coins and 2 loads of stone'), await words(page, '#tip'));
      await page.mouse.up();
      deepEqual([await stones(), await paved()], [4, streets]);
      await page.keyboard.press('Meta+z');
      equal(await stones(), 0);
      // Off the street nothing is laid, and no new street comes.
      await dragOver(page, [18, 24], [18, 28]);
      deepEqual([await stones(), await paved()], [0, streets]);
      // The next time the tool is common again.
      await page.keyboard.press('Escape');
      await page.keyboard.press('s');
      equal(await words(page, '#subject-list [data-surface][aria-pressed=true]'), 'Common');
    },
  'stone 3: an old bridge is mended from its notice, and a broken one is a line in Today': async () => {
    const page = await open(await newVisitor());
    await page.evaluate(() => {
      const { town } = freeTown();
      const { size } = town.map;
      const [from, to] = [35 * size + 31, 40 * size + 31];
      town.pave(Array.from({ length: 11 }, (_, i) => (24 + i) * size + 31));
      const store = town.place('store', 28, 25)!;
      Object.assign(store, { site: 0, stock: { wood: 80 } });
      // Somebody must keep it.
      Object.assign(town.place('plot', 25, 25)!, { site: 0, live: true, floors: 6 });
      const state = { ticksLeft: 0, staffed: false, closed: false, laid: [], month: 0, carts: 0, people: 0 };
      const { state: town_ } = town;
      while (town.month() < 8 * 12) town_.tick += 100;
      town_.freePlay!.crossings = [
        { id: 9000, kind: 'timberLow', from, to, since: town.month() - 84, ...state },
      ];
      for (let i = 0; i < 6; i++) town_.roads[from + i * size] = 1;
      town.rebuild(true);
      town_.freePlay!.wall.push({
        ...{ key: `deck-9000-${town.month() - 84}`, kind: 'important', text: 'It moves.' },
        ...{ tick: town_.tick, place: from },
      });
      town.news.push({ what: 'notice', id: 0, key: `deck-9000-${town.month() - 84}` });
      step();
      step();
    });
    const since = () => page.evaluate(() => game.town.state.freePlay!.crossings![0].since);
    const before = await since();
    const button = page.locator('#notice [data-do=mend-crossing]');
    equal(await button.innerText(), 'Mend for 40 coins');
    await button.click();
    equal((await since())! - before!, 84);
    ok(await page.locator('#notice .main').isHidden());
    // A bay is gone.
    await page.evaluate(() => {
      const { town, view } = game;
      const [c] = town.state.freePlay!.crossings!;
      c.damagedBay = 1;
      delete c.since;
      town.rebuild(true);
      view.chosen = {};
      game.refresh();
      step();
    });
    await page.click('#tab-today');
    const deck = page.locator('#subject-list [data-trouble^="deck"]');
    if (!(await deck.count())) await page.click('[data-do=more-trouble]');
    ok((await deck.innerText()).includes('a bay gave way'));
    await deck.click();
    ok((await words(page, '#info')).includes('Only people can pass'));
    await page.click('#info [data-do=mend-crossing]');
    ok(await page.evaluate(() => game.town.state.freePlay!.crossings![0].ticksLeft > 0));
  },
  'stone 5: masons build below a timber bridge that stays open, and the panel says when it is of stone':
    async () => {
      const page = await open(await newVisitor());
      await bigTown(page);
      await page.evaluate(() => {
        const { town, view } = game;
        const { size } = town.map;
        const [from, to] = [35 * size + 31, 40 * size + 31];
        town.pave(Array.from({ length: 11 }, (_, i) => (24 + i) * size + 31));
        Object.assign(town.place('store', 11, 25)!, { site: 0, staffed: true, stock: { stone: 40 } });
        const state = {
          ticksLeft: 0,
          staffed: false,
          closed: false,
          laid: [],
          month: 0,
          carts: 0,
          people: 0,
        };
        town.state.freePlay!.crossings = [{ id: 9000, kind: 'timberHigh', from, to, ...state }];
        for (let i = 0; i < 6; i++) town.state.roads[from + i * size] = 1;
        town.rebuild(true);
        view.chosen = { crossing: 9000 };
        game.refresh();
      });
      const button = page.locator('#info [data-do=call-masons]');
      ok(await button.isDisabled());
      ok((await words(page, '#info section .warn')).includes('stone short'));
      await page.evaluate(() => {
        game.town.state.blds.at(-1)!.stock.stone = 200;
        game.refresh();
      });
      await button.click();
      const bridge = () => page.evaluate(() => ({ ...game.town.state.freePlay!.crossings![0] }));
      ok((await bridge()).masons! > 0);
      ok((await words(page, '#info')).includes('Of stone in'));
      ok(await button.isHidden());
      await page.keyboard.press('Meta+z');
      equal((await bridge()).masons, undefined);
    },
  'stone 4: the water bridge stands on timber or on stone, and the panel compares them': async () => {
    const page = await open(await newVisitor());
    await bigTown(page);
    await page.evaluate(() => {
      const { town, view } = game;
      const b = town.place('aqueduct', 20, 25)!;
      b.site = 0;
      b.work!.done = 2;
      town.rebuild();
      view.chosen = { bld: b.id };
      game.refresh();
    });
    equal(await page.locator('#info input[name=answer]:checked').getAttribute('value'), 'timber');
    const needs = () => words(page, '#info dl:last-of-type');
    ok((await needs()).includes('Wood'));
    await page.click('#info input[value=stone]');
    ok((await needs()).includes('Stone') && !(await needs()).includes('Wood'), await needs());
    await page.click('[data-do=start-stage]');
    ok(await page.evaluate(() => game.town.state.blds.at(-1)!.work!.stone));
  },
});
Object.assign(checks, {
  'cart turn 1: a cart turns round slowly at speed 1, without one step aside, and not at all at speed 10':
    async () => {
      const page = await deliveryTown(await newTown());
      const seen = await page.evaluate(() => {
        const { view } = game;
        const look = (speed: number) => {
          // The second one waits in a row, so it turns in the middle of the street.
          const carts = [0, 1].map((n) => deliver.cart(8, { t: 12 - n * 2 }));
          let [turns, most] = [0, 0];
          const last = new Map<number, [x: number, y: number]>();
          for (let i = 0; i < 1500 / speed; i++) {
            game.setSpeed(speed);
            step(16);
            for (const { id } of carts) {
              const figure = view.figures.get(id);
              if (!figure?.box.parent) {
                last.delete(id);
                continue;
              }
              if (figure.turning) turns++;
              const old = last.get(id);
              if (old) most = Math.max(most, Math.hypot(figure.x - old[0], figure.y - old[1]));
              last.set(id, [figure.x, figure.y]);
            }
          }
          return { turns, most };
        };
        return [look(1), look(4), look(10)];
      });
      const [calm, quick, none] = seen;
      // Two turns of 520 milliseconds.
      ok(calm!.turns > 55 && calm!.turns < 75, JSON.stringify(seen));
      ok(quick!.turns > 18 && quick!.turns < 30, JSON.stringify(seen));
      equal(none!.turns, 0);
      // A tile takes 800 milliseconds, and to the side it goes a little quicker. Before this it was 0.36 at once.
      ok(calm!.most < 0.06, JSON.stringify(seen));
    },
  'cart turn 2: what a store had no room for shows on the cart until it is home': async () => {
    const page = await deliveryTown(await newTown());
    const seen = await page.evaluate(() => {
      const { town, view } = game;
      deliver.store.stock.clay = town.rules.sharedRoom.store! - 2;
      const w = deliver.cart(6, { units: 4 });
      const carts = new Set<string>();
      const others = new Set<string>();
      for (let i = 0; i < 230; i++) {
        step(50);
        const [cart, ...rest] = view.figures.get(w.id)?.parts ?? [];
        if (cart) carts.add(cart);
        for (const one of rest) others.add(one);
      }
      return { carts: [...carts], others: [...others] };
    });
    // Empty only when it is home.
    deepEqual(seen.carts, ['cart_pottery', 'cartless_pottery', 'cart_empty']);
    // The same donkey and the same man all the way, and both have a picture.
    equal(seen.others.length, 2);
    for (const part of [...seen.carts, ...seen.others])
      for (const picture of [0, 7]) ok(`P${part}_${picture}_1` in sprites, part);
  },
});

Object.assign(checks, {
  'porter 1: a small load goes on a man, who hands it over at the door and walks home with empty hands':
    async () => {
      const page = await deliveryTown(await newTown(), true);
      const seen = await page.evaluate(() => {
        const { town, view } = game;
        const w = deliver.cart(8, { units: 4 });
        const parts = new Set<string>();
        let [hands, rows, holes] = [0, 0, 0];
        for (let i = 0; i < 190; i++) {
          step(50);
          const figure = view.figures.get(w.id);
          if (!figure?.box.parent) continue;
          parts.add(figure.parts.join());
          const people = figure.transfer?.people.length ?? 0;
          hands = Math.max(hands, people);
          // One of the two is always there: himself, or the picture in which he gives.
          if (!figure.bodies[0]!.visible && !figure.transfer?.people.some((one) => one.gives)) holes++;
          if (view.carts.get(w.id)?.back && !figure.trip?.stop && w.place !== undefined) rows++;
        }
        return {
          parts: [...parts],
          hands,
          rows,
          holes,
          stock: deliver.store.stock.pottery,
          tick: town.state.tick > 0,
        };
      });
      // Which of the two goes depends on the number of the house. He is the same man there and back.
      const isFirst = seen.parts[0] === 'carrier_pottery';
      deepEqual(seen, {
        parts: isFirst ? ['carrier_pottery', 'carrierA'] : ['carrier_pottery_F', 'carrierF'],
        hands: 2,
        rows: 0,
        holes: 0,
        stock: 4,
        tick: true,
      });
      for (const part of seen.parts)
        for (const picture of [0, 7])
          for (const side of [0, 1, 2, 3]) ok(`P${part}_${picture}_${side}` in sprites, part);
    },
  'snow 1: it lies still on a roof and on open ground when the map moves, at each step of the zoom':
    async () => {
      const page = await newTown();
      // Some days before the last of it is gone: it lies in patches, and none falls.
      const winter = new Town(VALLEY, 'freePlay');
      winter.state.freePlay!.snow = true;
      winter.state.tick = Math.round((SNOW.usual.from + SNOW.usual.lasts - SNOW.goes * 0.65) * MONTH);
      const start = Array.from({ length: 200 }, (_, i) => i * 7919).find((day) => {
        winter.state.freePlay!.start = day;
        return snowNow(winter) > 0;
      })!;
      const found = await page.evaluate(
        async ({ start, tick }) => {
          const { town, view } = freeTown();
          const free = town.state.freePlay!;
          Object.assign(free, { start, snow: true });
          town.state.tick = tick;
          const ground = town.place('store', 12, 25)!;
          ground.site = 200;
          const bakery = town.place('bakery', 17, 25)!;
          bakery.site = 0;
          town.rebuild(true);
          // A new building comes down softly, and the picture of the roofs is read when the first snow falls.
          step();
          step(3000);
          view.app.render();
          await new Promise((done) => setTimeout(done, 500));
          await artIsHere();
          const { canvas } = view.app;
          const copy = document.createElement('canvas');
          const pen = copy.getContext('2d', { willReadFrequently: true })!;
          /** The ground round this building, wherever it is on the screen now. */
          const look = (b: typeof ground, right = 0, down = 0) => {
            view.centre(town, b.x + 2, b.y + 2);
            view.world.position.set(view.world.x + right, view.world.y + down);
            step(1);
            view.app.render();
            // Each step of the zoom has a sharpness of its own.
            const sharp = canvas.width / canvas.clientWidth;
            copy.width = canvas.width;
            copy.height = canvas.height;
            pen.drawImage(canvas, 0, 0);
            const [wide, high] = [240, 130].map((side) => Math.round(side * sharp));
            const at = view.buildings.get(b.id)!.box.getGlobalPosition();
            return pen.getImageData(
              Math.round(at.x * sharp - wide / 2),
              Math.round(at.y * sharp - high / 2),
              wide,
              high,
            ).data;
          };
          const differ = (one: Uint8ClampedArray, other: Uint8ClampedArray) => {
            let count = 0;
            for (let i = 0; i < one.length; i += 4)
              // A cloud makes the light a little less. Snow on brown earth is far more.
              if (Math.abs(one[i + 2] - other[i + 2]) > 30) count++;
            return count;
          };
          const sizes: { scale: number; moved: number[]; snowy: number }[] = [];
          for (let i = 0; i < 4; i++) view.zoom(0.5);
          for (let scale = 0; scale !== view.world.scale.x; view.zoom(1.5)) {
            scale = view.world.scale.x;
            const moved = [ground, bakery].map((b) => {
              const before = look(b);
              return Math.max(differ(before, look(b, 47, -20)), differ(before, look(b, -60, 31)));
            });
            const white = look(ground);
            delete free.snow;
            const snowy = differ(white, look(ground));
            free.snow = true;
            sizes.push({ scale, moved, snowy });
          }
          return sizes;
        },
        { start, tick: winter.state.tick },
      );
      ok(found.length > 1, 'there is more than one step of the zoom');
      for (const { scale, moved, snowy } of found) {
        ok(snowy > 500, `snow lies there at ${scale}: ${snowy}`);
        // A bird may pass. When the snow followed the screen, some thousand pixels were others.
        ok(Math.max(...moved) < 400, `nothing moves at ${scale}: ${moved}`);
      }
    },
  'porter 3: the plan of the carts has wheel tracks where carts go, and only colour where men go':
    async () => {
      const page = await newTown();
      const found = await page.evaluate((track) => {
        const { town, view } = freeTown();
        town.rules.porters = true;
        const street = row(5, 24, 14);
        town.pave(street);
        const weaver = town.place('weaver', 6, 25)!;
        const store = town.place('store', 11, 25)!;
        const { canvas } = view.app;
        const copy = Object.assign(document.createElement('canvas'), {
          width: canvas.width,
          height: canvas.height,
        });
        const pen = copy.getContext('2d', { willReadFrequently: true })!;
        const look = (sender?: number) => {
          town.carts.clear();
          town.busy.fill(0);
          if (sender !== undefined) {
            town.carts.set(sender, street);
            for (const tile of street) town.busy[tile] = 1;
          }
          view.centre(town, 11, 24);
          step();
          view.app.render();
          pen.drawImage(canvas, 0, 0);
          return pen.getImageData(0, 0, copy.width, copy.height).data;
        };
        game.setLens('busy');
        const quiet = look();
        const looks = [look(weaver.id), look(store.id)];
        return looks.map((now) => {
          let changed = 0;
          let tracks = 0;
          for (let i = 0; i < now.length; i += 4) {
            if (now[i] === quiet[i] && now[i + 1] === quiet[i + 1]) continue;
            changed++;
            if (now[i] * 65536 + now[i + 1] * 256 + now[i + 2] === track) tracks++;
          }
          return { changed, tracks };
        });
      }, COLOURS.cartStreet);
      const [men, carts] = found;
      ok(men.changed > 2000 && men.tracks < 50, JSON.stringify(men));
      ok(carts.tracks > 500, JSON.stringify(carts));
    },
  'porter 2: his card and his words are about a man': async () => {
    const page = await deliveryTown(await newTown(), true);
    const at = await page.evaluate(() => {
      const { town, view } = game;
      game.setSpeed(0);
      const w = deliver.cart(9, { units: 4 });
      for (let i = 0; i < 3; i++) step(50);
      const { world } = view;
      const { box } = view.figures.get(w.id)!;
      const canvas = view.app.canvas.getBoundingClientRect();
      town.revision++;
      return [canvas.x + world.x + box.x * world.scale.x, canvas.y + world.y + (box.y - 14) * world.scale.y];
    });
    await page.mouse.click(at[0]!, at[1]!, { button: 'right' });
    await page.evaluate(() => step());
    const card = await words(page, '#card');
    ok(card.includes('Porter') && !card.includes('Carter') && !card.includes('driver'), card);
    // The card is for meeting him. How much a man carries stands one click away.
    await page.click('#card .book-help');
    ok((await words(page, '#screen-handbook article')).includes('A porter carries small deliveries'));
    await page.keyboard.press('Escape');
  },
});

// ---------- water in the fields ----------
/** The river mouth with a field beside the river, see test/players/fieldWater.ts. */
/** A farmhouse near the river, with its first field. */
async function fieldTown() {
  const page = await open(await newVisitor());
  await freeTownOn(page, 'river-mouth');
  await page.evaluate(() => {
    const { town, view } = game;
    town.state.money = 5000;
    town.pave([23 * town.map.size + 41]);
    view.centre(town, 38, 27);
    view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
    game.setTool('farmhouse' as never);
    step();
  });
  await page.mouse.click(...(await placeOf(page, 42, 25)));
  await page.evaluate(() => {
    const { town, view } = game;
    for (const b of town.state.blds) b.site = 0;
    town.rebuild();
    game.setTool('hand');
    // The map glides to the land of the new farm first.
    for (let i = 0; i < 30; i++) step(100);
    view.centre(town, 38, 27);
    view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
    step();
  });
  return page;
}
const ditchesIn = (page: Page) =>
  page.evaluate(() => game.town.state.freePlay!.irrigation?.ditches.map(({ tiles }) => tiles.length) ?? []);
Object.assign(checks, {
  'field water 1: the first ditch says before it is paid what turns green, what a field gains and what it costs':
    async () => {
      const page = await fieldTown();
      const money = () => page.evaluate(() => game.town.state.money);
      const before = await money();
      await page.evaluate(() => game.setTool('ditch'));
      // Far from the water it is no mistake, only a way to go.
      await holdOver(page, 38, 29);
      equal(await words(page, '#tip'), 'Begin at the water and drag to your fields');
      ok(await page.locator('#tip.bad').isHidden());
      // What is in the way has a name, and only its own tile is red.
      await dragOver(page, [36, 24], [43, 24], false);
      equal(await words(page, '#tip.bad'), 'The farmhouse is in the way');
      equal(await page.evaluate(() => game.view.hints.closes!.length), 1);
      await page.mouse.up();
      deepEqual(await ditchesIn(page), []);
      await dragOver(page, [36, 24], [38, 24], false);
      equal(await words(page, '#crossing h2'), '12 coins');
      const says = await words(page, '#crossing');
      ok(/\d+ tiles give .+ more each year/.test(says) && says.includes('Vegetables can grow'), says);
      const { wet, gains } = await page.evaluate(() => ({
        wet: game.view.hints.ditch!.wet.length,
        gains: game.view.hints.gains!.map((one) => one.words),
      }));
      ok(wet > 15);
      equal(gains.length, 1);
      ok(/^\+[\d.]+ loads?$/.test(gains[0]), gains[0]);
      equal(await money(), before);
      await page.mouse.up();
      deepEqual([await ditchesIn(page), before - (await money())], [[3], 12]);
      ok(await page.locator('#crossing').isHidden());
      // The panel of the ditch says the same.
      await page.keyboard.press('Escape');
      await page.mouse.click(...(await placeOf(page, 37, 24)));
      const panel = await words(page, '#info');
      ok(/Wheat, \d+ tiles/.test(panel) && panel.includes(`${gains[0]} a year`), panel);
      await page.click('[data-do=remove-ditch]');
      deepEqual(await ditchesIn(page), []);
      ok(await page.locator('#info').isHidden());
      await page.keyboard.press('Meta+z');
      deepEqual(await ditchesIn(page), [3]);
      await page.keyboard.press('Meta+z');
      equal(await money(), before);
      // Along a street it cannot go, and only the street is red.
      await page.evaluate(() => {
        const { town } = game;
        town.pave([37, 38].map((x) => 24 * town.map.size + x));
        game.setTool('ditch');
      });
      await dragOver(page, [36, 24], [39, 24], false);
      equal(await words(page, '#tip.bad'), 'Cross the street straight');
      equal(await page.evaluate(() => game.view.hints.closes!.length), 2);
      await page.mouse.up();
    },
  'field water 5: a ditch and the line of an aqueduct say which crops go for them, before he pays':
    async () => {
      const page = await fieldTown();
      const sow = (tiles: number[][]) =>
        page.evaluate((list) => {
          const { town } = game;
          const { fields } = town.state.freePlay!;
          for (const [x, y] of list)
            fields![y * town.map.size + x] = { crop: 'wheat', farm: 0, grown: 500, made: 0 };
          town.rebuild();
          step();
        }, tiles);
      const wheat = [37, 38, 39].map((x) => [x, 24]);
      await sow(wheat);
      const standing = () =>
        page.evaluate(
          (list) =>
            list.filter(([x, y]) => game.town.state.freePlay!.fields![y * game.town.map.size + x]).length,
          wheat,
        );
      equal(await standing(), 3);
      await page.evaluate(() => game.setTool('ditch'));
      await dragOver(page, [36, 24], [39, 24], false);
      equal(await words(page, '#crossing .warn'), '3 tiles of wheat go');
      ok((await words(page, '#crossing')).includes('No gain here'));
      equal(await page.evaluate(() => game.view.hints.alone!.length), 3);
      await page.mouse.up();
      equal(await standing(), 0);
      await page.keyboard.press('Meta+z');
      equal(await standing(), 3);
      await page.close();

      const big = await open(await newVisitor());
      await bigTown(big);
      await big.evaluate(() => game.setTool('aqueduct'));
      await holdOver(big, 20, 26);
      ok(await big.locator('#crossing .warn').isHidden());
      const count = await big.evaluate(() => {
        const { town, view } = game;
        const book = town.state.freePlay!;
        book.fields = {};
        for (const tile of view.hints.line!.slice(-8))
          book.fields[tile] = { crop: 'beans', farm: 0, grown: 0, made: 0 };
        town.rebuild();
        step();
        return view.hints.line!.filter((tile) => book.fields![tile]).length;
      });
      ok(count > 1);
      await holdOver(big, 22, 26);
      await holdOver(big, 20, 26);
      equal(await words(big, '#crossing .warn'), `${count} tiles of beans go.`);
    },
  'field water 2: a marsh asks before it dries, and Escape or a click beside the question leaves it':
    async () => {
      const page = await fieldTown();
      await page.evaluate(() => {
        game.view.centre(game.town, 29, 39);
        game.setTool('ditch');
        step();
      });
      const drain = () => dragOver(page, [26, 39], [29, 37]);
      await drain();
      deepEqual(await ditchesIn(page), []);
      ok((await words(page, '#crossing')).includes('they do not come back'));
      await page.keyboard.press('Escape');
      ok(await page.locator('#crossing').isHidden());
      equal(await page.evaluate(() => game.tool), 'ditch');
      await drain();
      await page.mouse.click(...(await placeOf(page, 32, 42)));
      deepEqual(await ditchesIn(page), []);
      await drain();
      await page.click('[data-do=drain-marsh]');
      equal((await ditchesIn(page)).length, 1);
    },
  'field water 6: the question about a marsh names the vines that go for the ditch, with their number':
    async () => {
      const page = await fieldTown();
      await page.evaluate(() => {
        const { town, view } = game;
        const { size } = town.map;
        town.rules.vines = true;
        const plant = (x: number, y: number) => [y * size + x, { plant: 'vine', press: 0, since: 0 }];
        town.state.freePlay!.groves = Object.fromEntries([plant(26, 39), plant(27, 39)]);
        town.rebuild();
        view.centre(town, 29, 39);
        game.setTool('ditch');
        step();
      });
      await dragOver(page, [26, 39], [29, 37]);
      const says = await words(page, '#crossing');
      ok(says.includes('they do not come back'), says);
      // The other one stands on the bank, where the ditch begins.
      ok(says.includes('1 tile of vines goes'), says);
      equal(await grovesOf(page), 2);
      await page.click('[data-do=drain-marsh]');
      equal(await grovesOf(page), 1);
    },
  'field water 4: on and beside each white place one click builds the wheel with its street, and the ditch follows':
    async () => {
      const page = await farmTown();
      await page.evaluate(() => {
        const { town, view } = game;
        town.state.money = 5000;
        view.centre(town, 20, 31);
        step();
      });
      // The farmhouse stands above the river, and its street comes over the hill.
      await page.evaluate(() => {
        const { town } = game;
        town.pave(Array.from({ length: 6 }, (_, i) => (i + 23) * town.map.size + 21));
      });
      await page.mouse.click(...(await placeOf(page, 21, 29)));
      equal(await countKind(page, 'farmhouse'), 1);
      const take = () =>
        page.evaluate(() => {
          for (const b of game.town.state.blds) b.site = 0;
          game.town.rebuild();
          // Keep the hill at (27, 26) on the map beside the full-height panel.
          game.view.centre(game.town, 21, 32);
          game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
          game.setTool('pump' as never);
          step();
        });
      await take();
      // Over a field, over the river and on the hill: always the same words, and no mistake.
      for (const [x, y] of [
        [24, 30],
        [22, 39],
        [27, 26],
      ]) {
        await page.evaluate(
          ([x, y]) => {
            game.view.centre(game.town, x, y);
            game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
            step();
          },
          [x, y] as const,
        );
        await holdOver(page, x, y);
        equal(await words(page, '#tip'), 'Put it on a white place', `${x},${y}`);
        ok(await page.locator('#tip.bad').isHidden());
      }
      const places = await page.evaluate(() => {
        const { size } = game.town.map;
        const tiles = game.view.hints.better!;
        return tiles
          .filter((_, i) => i % 4 === 0)
          .map((tile) => [tile % size, Math.floor(tile / size)] as const);
      });
      ok(places.length >= 2, String(places.length));
      // Near its upper corner, in the middle, and near its lower corner.
      for (const [x, y] of places)
        for (const inside of [0.25, 1, 1.75]) {
          await take();
          const [a, b] = await page.evaluate(
            ([x, y]) => {
              game.view.centre(game.town, x, y);
              game.view.world.x -= document.getElementById('tools')!.offsetWidth / 2;
              step();
              return at(x, y);
            },
            [x, y] as const,
          );
          const [c, d] = await page.evaluate(([x, y]) => at(x, y), [x + 1, y + 1] as const);
          // at() is the middle of a tile, and the place has two on each side.
          const part = inside - 0.5;
          const point = [a + (c - a) * part, b + (d - b) * part] as const;
          await page.mouse.move(point[0] - 20, point[1] - 9);
          await page.mouse.move(...point, { steps: 3 });
          await page.evaluate(() => step());
          ok((await words(page, '#tip')).includes('Its ditch waters'), await words(page, '#tip'));
          await page.mouse.down();
          await page.mouse.up();
          equal(await countKind(page, 'pump'), 1, `${x}, ${y} at ${inside}`);
          deepEqual(
            await page.evaluate(() => {
              const b = game.town.state.blds.at(-1)!;
              return [b.x, b.y];
            }),
            [x, y],
          );
          equal(await page.evaluate(() => String(game.tool)), 'ditch');
          await page.keyboard.press('Meta+z');
          equal(await countKind(page, 'pump'), 0);
        }
      // The panel of a wheel says what is still missing, and the ditch sends him to a wheel that stands still.
      const [x, y] = places[0];
      await take();
      await holdOver(page, x, y);
      await page.mouse.down();
      await page.mouse.up();
      const wheel = () =>
        page.evaluate(() => {
          const b = game.town.state.blds.at(-1)!;
          b.site = 0;
          game.town.rebuild();
          game.setTool('hand');
          game.view.chosen = { bld: b.id };
          game.refresh();
        });
      await wheel();
      ok((await words(page, '#info')).includes('No ditch begins here yet'), await words(page, '#info'));
      await page.click('#info [data-do=take][data-tool=ditch]');
      const head = await page.evaluate(
        ([x, y]) => {
          const { size } = game.town.map;
          // The free tile beside the wheel that lies away from the river.
          return [
            [x - 1, y],
            [x + 2, y],
            [x, y - 1],
            [x + 1, y - 1],
          ].find(([a, b]) => !game.town.state.roads[b * size + a] && !game.town.buildingAt[b * size + a])!;
        },
        [x, y] as const,
      );
      await dragOver(page, [head[0], head[1]], [head[0], head[1]]);
      equal((await ditchesIn(page)).length, 1);
      await wheel();
      ok(!(await words(page, '#info')).includes('No ditch begins here yet'), await words(page, '#info'));
      await page.evaluate(() => {
        const { town, view } = game;
        view.chosen = { ditch: town.state.freePlay!.irrigation!.ditches[0].tiles[0] };
        game.refresh();
      });
      ok((await words(page, '#info')).includes('The wheel stands still'), await words(page, '#info'));
      await page.click('#info [data-do=show-building]');
      ok((await words(page, '#info')).includes('Water wheel'));
      // Without the wheel, the ditch says so and shows itself.
      const head0 = await page.evaluate(() => {
        const { town, view } = game;
        const b = town.state.blds.find(({ kind }) => kind === 'pump')!;
        town.remove(b.y * town.map.size + b.x);
        const [ditch] = town.state.freePlay!.irrigation!.ditches;
        view.chosen = { ditch: ditch.tiles[0] };
        game.refresh();
        return ditch.tiles[0];
      });
      ok((await words(page, '#info')).includes('The wheel is gone'), await words(page, '#info'));
      await page.click(`#info [data-do=show-place][data-place="${head0}"]`);
      ok((await words(page, '#info')).includes('The wheel is gone'));
    },
  'field water 3: a street goes over a ditch on planks and never along it, and a trough finds its flock':
    async () => {
      const page = await fieldTown();
      await page.evaluate(() => {
        const { town, view } = game;
        view.centre(town, 34, 37);
        game.setTool('ditch');
        step();
      });
      await dragOver(page, [31, 36], [34, 36]);
      deepEqual(await ditchesIn(page), [4]);
      const isStreet = (x: number, y: number) =>
        page.evaluate(([a, b]) => game.town.state.roads[b! * game.town.map.size + a!] > 0, [x, y]);
      await page.evaluate(() => game.setTool('street'));
      await dragOver(page, [33, 35], [33, 37], false);
      ok((await words(page, '#tip')).includes('planks over the ditch'), await words(page, '#tip'));
      await page.mouse.up();
      ok(await isStreet(33, 36));
      // Along the ditch there is no room for a street.
      await dragOver(page, [30, 36], [35, 36], false);
      ok(await page.locator('#tip.bad').isVisible());
      await page.mouse.up();
      equal(await isStreet(32, 36), false);
      await page.evaluate(() => {
        const { town } = game;
        const { next } = town.state;
        town.state.next++;
        town.state.blds.push({
          ...town.state.blds[0],
          id: next,
          kind: 'sheep',
          x: 31,
          y: 38,
          site: 0,
          beats: [],
        });
        town.rebuild();
        game.setTool('fieldTrough');
        step();
      });
      await page.mouse.move(...(await placeOf(page, 31, 37)));
      ok((await words(page, '#tip')).includes('This flock then needs 8 tiles'), await words(page, '#tip'));
      await page.mouse.click(...(await placeOf(page, 31, 37)));
      equal(await page.evaluate(() => game.town.state.freePlay!.irrigation!.troughs.length), 1);
    },
});

// ---------- the same handbook in a file and over the town ----------
async function bookPicture(page: Page, name: string) {
  const directory = process.env.HANDBOOK_SHOTS;
  if (!directory) return;
  const size = page.viewportSize()!;
  await page.waitForFunction(
    () =>
      !document.querySelector('.book-scene canvas:not([data-scene])') &&
      [...document.querySelectorAll<HTMLImageElement>('.book img')].every(
        (img) => img.complete && img.naturalWidth > 0,
      ),
    undefined,
    { timeout: 5000 },
  );
  await page.evaluate(() => {
    // The test clock stops the renderer between steps. Show the frame behind the panel too.
    if (typeof game !== 'undefined') game.view.app.render();
  });
  await page.screenshot({
    path: `${directory}/${name}-${size.width}x${size.height}.png`,
    animations: 'disabled',
  });
}
const reading = (page: Page, id: string) =>
  page.locator(`.book article[data-page="${id}"]`).waitFor({ state: 'visible', timeout: 3000 });
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 900, height: 640 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  checks[`handbook file ${size}: contents, questions, links, history and paper`] = async () => {
    const context = await newVisitor({ viewport, offline: true });
    const page = await context.newPage();
    const { errors } = runs.getStore()!;
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(GAME_PAGE.replace('index.html', 'handbook.html'));
    await reading(page, 'first');
    await page.waitForSelector('canvas[data-scene=first]');
    ok(await page.locator('#book-list label .paint.tools').isVisible());
    await bookPicture(page, 'first-year');
    await page.click('nav > a[data-id=stuck]');
    await reading(page, 'stuck');
    await bookPicture(page, 'stuck');
    for (const id of [
      'first-free',
      'quiet',
      'rounds',
      'fire',
      'carts',
      'fields',
      'ditches',
      'quarry',
      'b-quarry',
      't-pit',
      'p-woodman',
      'great-block',
      'old-pit',
      'rock-marble',
      'money',
      'families',
      'levels',
      'saving',
      'capacity',
      'news',
      'hole',
      'lamp',
      'buckets',
      'work',
    ]) {
      await page.locator(`nav a[data-id="${id}"]`).evaluate((a) => (a as HTMLElement).click());
      await reading(page, id);
      if (['money', 'families', 'levels', 'saving'].includes(id))
        equal(await page.locator('article :is(figure, canvas, img)').count(), 0);
      if (await page.locator('article canvas').count()) await page.waitForSelector('canvas[data-scene]');
      await bookPicture(page, id);
    }
    equal(await page.locator('nav [data-id^="letter-"],nav [data-id^="event-episode"]').count(), 0);
    await page.locator('input').fill('a wedding in Pisae');
    equal(await page.locator('nav a').count(), 0);
    const input = page.getByRole('searchbox');
    await input.fill('level up');
    await input.press('Enter');
    await reading(page, 'growth');
    await bookPicture(page, 'growth');
    equal(await page.locator('.book-step img').count(), 5);
    equal(await page.locator('.book-houses a').count(), 5);
    ok(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.book h1')!).fontFamily ===
          getComputedStyle(document.querySelector('.book p')!).fontFamily,
      ),
    );
    await page
      .locator('.book-step')
      .nth(3)
      .evaluate((e) => e.scrollIntoView());
    await bookPicture(page, 'comfortable');
    await page.locator('.book article footer').evaluate((e) => e.scrollIntoView());
    await bookPicture(page, 'town-ranks');
    await input.fill('why does nobody come');
    await input.press('Enter');
    await reading(page, 'home-0');
    await input.fill('bakery');
    await input.press('Enter');
    await reading(page, 'b-bakery');
    await bookPicture(page, 'bakery');
    ok(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.book blockquote')!).fontFamily ===
          getComputedStyle(document.querySelector('.book p')!).fontFamily,
      ),
    );
    await page.click('article [data-id=g-grain]');
    await reading(page, 'g-grain');
    await page.click('[data-do=book-back]');
    await reading(page, 'b-bakery');
    await page.click('[data-do=book-forward]');
    await reading(page, 'g-grain');
    await page.goBack();
    await reading(page, 'b-bakery');
    await page.emulateMedia({ media: 'print' });
    ok(await page.locator('.book nav').isHidden());
    ok(await page.locator('.book article').isVisible());
  };
  checks[`handbook game ${size}: title, clock, tool, building, ledger and walker`] = async () => {
    const page = await open(await newVisitor({ viewport }));
    await bookPicture(page, 'title');
    await page.click('#screen-title [data-do=handbook]');
    await reading(page, 'contents');
    equal(await page.locator('[data-do=book-show]').count(), 0);
    await page.keyboard.press('Escape');
    equal(await screenNow(page), 'screen-title');
    await begin(page);
    await page.keyboard.press('?');
    await reading(page, 'contents');
    await page.click('[data-do=book-close]');
    await page.evaluate(() => {
      const { town, view } = freeTown();
      Object.assign(town.place('plot', 12, 25)!, { live: true, floors: 2, q: 1, site: 0 });
      Object.assign(town.place('bakery', 19, 25)!, { site: 0 });
      town.rebuild();
      view.centre(town, 16, 24);
      step();
      step();
      game.setTool('well');
    });
    await bookPicture(page, 'tool');
    await page.click('#tools .book-help');
    await reading(page, 'b-well');
    ok(await page.locator('.book aside').isHidden());
    await page.click('[data-do=book-fold]');
    ok(await page.locator('.book aside').isVisible());
    await bookPicture(page, 'open-contents');
    await page.click('.book nav > a[data-id=stuck]');
    await reading(page, 'stuck');
    await page.click('.book article [data-id=growth]');
    await reading(page, 'growth');
    await page.click('[data-do=book-fold]');
    ok(await page.locator('.book aside').isHidden());
    await page.waitForSelector('.book canvas[data-scene=growth]');
    await bookPicture(page, 'growth-in-town');
    const fullHeight = await page
      .locator('#screen-handbook')
      .evaluate((box) => box.getBoundingClientRect().height);
    ok(Math.abs(fullHeight - Math.min(820, viewport.height * 0.94)) <= 1);
    ok(await page.locator('.book main').evaluate((main) => main.scrollHeight > main.clientHeight));
    await page.click('[data-do=book-fold]');
    const search = page.getByRole('searchbox');
    await search.fill('stone yard');
    await search.press('Enter');
    await reading(page, 'quarry');
    await page.waitForSelector('canvas[data-scene=quarry]');
    await bookPicture(page, 'quarry-in-town');
    await page.click('.book article [data-id=old-pit]');
    await reading(page, 'old-pit');
    await search.fill('pale marble');
    await search.press('Enter');
    await reading(page, 'rock-marble');
    await page.waitForSelector('.book article img[src]');
    await bookPicture(page, 'short-page');
    ok(
      await page.locator('.book nav').evaluate((nav) => {
        const area = nav.getBoundingClientRect();
        const link = nav.querySelector('[aria-current]')!.getBoundingClientRect();
        return link.top >= area.top - 1 && link.bottom <= area.bottom + 1;
      }),
      'the selected page must stay in view when the sheet shrinks',
    );
    const fits = () =>
      page
        .locator('.book main')
        .evaluate((main) => Math.abs(main.clientHeight - main.firstElementChild!.clientHeight) <= 1);
    ok(await fits(), 'the open contents made the sheet taller than the page');
    await page.click('[data-do=book-fold]');
    await bookPicture(page, 'short-folded');
    ok(await fits(), 'the closed contents left empty paper');
    ok(
      (await page.locator('#screen-handbook').evaluate((box) => box.getBoundingClientRect().height)) <
        fullHeight,
    );
    await page.keyboard.press('Escape');
    equal(await page.evaluate(() => game.tool), 'well');
    await page.keyboard.press('?');
    await reading(page, 'b-well');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    for (const [tool, topic] of [
      ['garden', 'design-garden'],
      ['remove', 'remove'],
    ] as const) {
      await page.evaluate((tool) => {
        game.setTool(tool);
        step();
      }, tool);
      await page.click('#tools .book-help');
      await reading(page, topic);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }
    await page.mouse.click(...(await placeOf(page, 20, 26)));
    await page.evaluate(() => step());
    await bookPicture(page, 'building');
    await page.click('#info .book-help');
    await reading(page, 'b-bakery');
    await bookPicture(page, 'building-help');
    await page.click('.book article [data-id=g-grain]');
    await reading(page, 'g-grain');
    await page.click('[data-do=book-back]');
    await reading(page, 'b-bakery');
    await page.click('[data-do=book-forward]');
    await reading(page, 'g-grain');
    await page.keyboard.press('Escape');
    ok(await page.locator('#info').isVisible());
    await page.keyboard.press('?');
    await reading(page, 'b-bakery');
    await page.click('[data-do=book-show]');
    equal(await screenNow(page), '');
    equal(await page.evaluate(() => game.town.bld(game.view.chosen.bld)?.kind), 'bakery');
    await page.evaluate(() => {
      act('close-info');
      turnPage('money');
      step();
    });
    await bookPicture(page, 'ledger');
    await page.click('#ledger .book-help');
    await reading(page, 'money');
    await page.keyboard.press('Escape');
    for (const [name, topic] of Object.entries({
      town: 'growth',
      people: 'work',
      food: 'food',
      goods: 'trade',
      districts: 'districts',
      annals: 'families',
    })) {
      const tab = page.locator(`#ledger [data-page="${name}"]`);
      if (!(await tab.count())) continue;
      await tab.click();
      await page.click('#ledger .book-help');
      await reading(page, topic);
      await page.keyboard.press('Escape');
    }
    await page.evaluate(() => {
      act('close-ledger');
      game.setSpeed(4);
      step(50);
    });
    await page.keyboard.press('?');
    await reading(page, 'contents');
    equal(
      await page.evaluate(() => {
        const before = game.town.state.tick;
        for (let i = 0; i < 20; i++) step(50);
        return game.town.state.tick - before;
      }),
      0,
    );
    await page.keyboard.press('Escape');
    const person = await page.evaluate(() => {
      const { town, view } = game;
      const before = town.state.tick;
      for (let i = 0; i < 10; i++) step(50);
      if (town.state.tick <= before) throw Error('The town did not resume');
      game.setSpeed(0);
      const home = town.state.blds.find((b) => b.live)!;
      town.state.walkers = [
        { id: 9001, job: 'resident', bld: home.id, path: row(14, 24, 2), i: 0, t: 0, wait: 9000 },
      ];
      view.centre(town, 16, 24);
      step();
      step();
      const { box } = view.figures.get(9001)!;
      return [
        view.world.x + box.x * view.world.scale.x,
        view.world.y + (box.y - 14) * view.world.scale.y,
      ] as const;
    });
    await page.mouse.click(...person, { button: 'right' });
    await page.evaluate(() => step());
    ok(await isCardOpen(page));
    const says = await quote(page);
    ok(says);
    ok(await page.locator('#card-name span').isVisible());
    equal(await page.locator('#card header p').count(), 0);
    ok(await page.locator('#card [data-do=card-walk]').isVisible());
    await bookPicture(page, 'walker-card');
    await page.click('#card .book-help');
    await reading(page, 'p-resident');
    await page.evaluate(() => step());
    await bookPicture(page, 'walker-help');
    await page.keyboard.press('Escape');
    ok(await isCardOpen(page));
    equal(await quote(page), says);
    await page.keyboard.press('?');
    await reading(page, 'p-resident');
    await page.click('[data-do=book-show]');
    equal(await page.evaluate(() => game.view.follow?.walker), 9001);
    ok(!(await isCardOpen(page)));
    await page.evaluate(() => {
      delete game.town.state.freePlay!.pit;
      game.setTool('quarry');
      step();
    });
    await page.click('#tools .book-help');
    await reading(page, 'b-quarry');
    equal(await page.locator('.book-scope').innerText(), 'Older free towns');
    equal(await page.locator('.book [data-id=old-pit]').count(), 0);
  };
  checks[`handbook farm and rank ${size}: the year and the new rank`] = async () => {
    const page = await farmTown({ viewport });
    await farmAt(page);
    await bookPicture(page, 'farm');
    await page.click('#subject-list .book-help');
    await reading(page, 'fields');
    await page.waitForSelector('canvas[data-scene=fields]');
    equal(await page.locator('.book .year i').count(), 24);
    await bookPicture(page, 'farm-year');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      game.setTool('hand');
      game.town.state.freePlay!.rank! += 1;
      step();
      step(3800);
    });
    await bookPicture(page, 'rank');
    await page.click('#screen-end .book-help');
    await reading(page, 'rank-vicus');
    await page.keyboard.press('Escape');
    equal(await screenNow(page), 'screen-end');
  };
}

checks['trust: winter hiring and the way from People to the family'] = async () => {
  const page = await newTown();
  const id = await page.evaluate((month) => {
    const { town } = freeTown();
    const homes = [4, 6, 8, 10, 12].map((x) => town.place('plot', x, 25)!);
    for (const home of homes) {
      Object.assign(home, { live: true, site: 0, floors: 1 });
      home.got.food = 1;
    }
    town.state.tick = 12 * month;
    Object.assign(town.state.freePlay!.trust!, { months: 11, unpaid: 5 });
    town.rebuild();
    town.step();
    step();
    return homes[0].id;
  }, MONTH);
  // The book of the first year is ready on the same day, and its note comes first. The warning has the next turn, within the month.
  await page.click('#notice [data-do=close-notice]');
  const waited = await page.evaluate((month) => {
    const isWarned = () => !!document.querySelector('#notice [data-do=page][data-page=people]');
    let ticks = 0;
    for (; ticks < month && !isWarned(); ticks++) {
      game.town.step();
      step();
    }
    return ticks;
  }, MONTH);
  ok(waited < MONTH, `the warning came after ${waited} ticks`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/trust-warning.png` });
  await page.click('#notice [data-do=page][data-page=people]');
  equal(await page.locator('#ledger [data-do=potters]').count(), 0);
  await page.evaluate((month) => {
    game.town.state.tick = 21 * month + 1;
    game.town.state.blds.find((b) => b.kind === 'family')!.fire = { ticksLeft: 2 * month };
    game.town.rebuild();
    game.refresh();
  }, MONTH);
  const button = page.locator('#ledger [data-do=potters]');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/trust-people.png` });
  await button.click();
  equal(await page.evaluate(() => game.town.state.freePlay!.trust?.hired), true);
  await page.evaluate(() => game.town.step());
  equal(await page.evaluate(() => game.town.state.freePlay!.trust?.shift), 1);
  await button.click();
  equal(await page.evaluate(() => game.town.state.freePlay!.trust?.hired), undefined);
  await page.click('#ledger p [data-do=go]');
  deepEqual(await page.evaluate(() => game.view.chosen), { bld: id });
};

Object.assign(checks, {
  'hunt page 1: a switch gives one order per click': async () => {
    const page = await newTown();
    const changed = await page.evaluate(() => {
      act('settings');
      const { town } = game;
      const before = town.state.auto;
      const real = town.setAuto.bind(town);
      let orders = 0;
      town.setAuto = (on) => {
        orders++;
        real(on);
      };
      document.querySelector<HTMLInputElement>('[data-change=auto]')!.click();
      return [orders, town.state.auto !== before];
    });
    deepEqual(changed, [1, true]);
  },
  'hunt page 2: held keys and browser shortcuts leave the next screen alone': async () => {
    const page = await newTown();
    await page.keyboard.down(',');
    await page.keyboard.down(',');
    await page.keyboard.up(',');
    equal(await screenNow(page), 'screen-settings');
    await page.evaluate(() =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: ',', metaKey: true, bubbles: true }),
      ),
    );
    equal(await screenNow(page), 'screen-settings');
    await page.focus('#screen-settings input[type=checkbox]');
    await page.keyboard.press('?');
    equal(await screenNow(page), 'screen-handbook');
    await page.keyboard.press(',');
    await page.keyboard.down('Escape');
    await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    equal(await screenNow(page), 'screen-settings');
    await page.keyboard.press('Escape');
    equal(await screenNow(page), '');
    await page.keyboard.down('s');
    await page.keyboard.down('s');
    await page.keyboard.up('s');
    equal(await page.evaluate(() => game.tool), 'street');
    const before = await page.evaluate(() => game.town.state.tick);
    await page.keyboard.down('Space');
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    ok(
      await page.evaluate((tick) => {
        step();
        return game.town.state.tick > tick;
      }, before),
    );
  },
  'hunt page 3: ledger and empty tool search give the keyboard back': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    await page.evaluate(() => {
      freeTown();
      game.refresh();
    });
    const focused = (selector: string) => page.evaluate((s) => document.activeElement?.matches(s), selector);
    await page.focus('#bar [data-do=ledger]');
    await page.keyboard.press('Enter');
    ok(await focused('#ledger article[aria-label]'));
    await page.keyboard.press('Escape');
    ok(await focused('#bar [data-do=ledger]'));
    await page.keyboard.press('t');
    await page.fill('#subject-list input', 'zzzzzzz');
    equal(await page.locator('#subject-list input').getAttribute('aria-activedescendant'), null);
    ok(await page.locator('#subject-list [role=status]').isVisible());
    await page.keyboard.press('Escape');
    ok(await focused('#bar [data-do=ledger]'));
  },
  'hunt page 4: a ditch follows the release even when another finger leaves': async () => {
    const page = await fieldTown();
    await page.evaluate(() => game.setTool('ditch'));
    await dragOver(page, [36, 24], [37, 24], false);
    await page.evaluate(() => {
      const canvas = game.view.app.canvas;
      canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 99 }));
      canvas.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 99 }));
      const [clientX, clientY] = at(38, 24);
      canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX, clientY }));
    });
    await page.mouse.up();
    deepEqual(await ditchesIn(page), [3]);
  },
  'hunt page 5: a late file answer belongs to the settings that asked': async () => {
    const page = await open(await newVisitor());
    await press(page, 'settings');
    async function startRead() {
      await page.evaluate(() => {
        const read = Blob.prototype.text;
        Blob.prototype.text = () => {
          Blob.prototype.text = read;
          return new Promise((resolve) => Object.assign(window, { finishRead: () => resolve('not a town') }));
        };
      });
      const chooser = page.waitForEvent('filechooser');
      await page.click('[data-do=choose-file]');
      await (await chooser).setFiles({
        name: 'cut.emperor',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from('cut'),
      });
      await page.waitForFunction(() => 'finishRead' in window);
    }
    const finish = () =>
      page.evaluate(() => {
        const here = window as unknown as { finishRead?: () => void };
        here.finishRead!();
        delete here.finishRead;
      });
    await startRead();
    await page.keyboard.press('Escape');
    await press(page, 'settings');
    await finish();
    equal(await screenNow(page), 'screen-settings');
    equal(await page.locator('#screen-settings [role=status]').count(), 0);
    await startRead();
    await page.keyboard.press('?');
    await finish();
    equal(await screenNow(page), 'screen-handbook');
    equal(await page.locator('#screen-settings [role=status]').count(), 0);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#screen-settings [role=status]');
  },
  'hunt page 6: eighteen wide letters fit at 900 by 640 and two clicks open one town': async () => {
    const options = { viewport: { width: 900, height: 640 } };
    const page = await open(await newVisitor(options));
    const name = 'W'.repeat(18);
    await freeTownOn(page, 'comum');
    await page.evaluate((town) => {
      game.town.state.freePlay!.names = { town };
    }, name);
    await toTitle(page);
    const fits = async (on: Page, selector: string) => {
      const box = on.locator(selector);
      ok((await box.innerText()).includes(name));
      ok(
        await box.evaluate((one) => {
          const { top, bottom } = one.getBoundingClientRect();
          return top >= 0 && bottom <= innerHeight && one.scrollWidth <= one.clientWidth + 1;
        }),
      );
    };
    await page.addStyleTag({ content: '#screen-title .goes-on span { font-size: 24px }' });
    await fits(page, '#screen-title');
    const path = await fileFrom(page, 'keep-all');
    const other = await open(await newVisitor(options));
    await fromDisk(other, path);
    await other.addStyleTag({ content: '#screen-disk .file b { font-size: 24px }' });
    await fits(other, '#screen-disk .file li');
    await other.evaluate(() => {
      act('open-from-file');
      if (!document.querySelector('#screen-disk [data-do=open-from-file]:disabled'))
        throw new Error('The second click still looks available');
      act('open-from-file');
    });
    await other.waitForFunction(() => !document.getElementById('screen-disk'));
    deepEqual(
      await other.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith('senate-place-free-comum')),
      ),
      ['senate-place-free-comum'],
    );
  },
  'hunt page 7: changing reduced motion stills bridge foam on all four turns': async () => {
    const page = await open(await newVisitor({ reducedMotion: 'no-preference' }));
    await page.evaluate(() => {
      const { town, view } = freeTown();
      const { size } = town.map;
      const from = 35 * size + 31;
      const to = from + 5 * size;
      const state = { ticksLeft: 0, staffed: true, closed: false, laid: [], month: 0, carts: 0, people: 0 };
      town.state.freePlay!.crossings = [{ id: 9000, kind: 'timberHigh', from, to, ...state }];
      for (let tile = from; tile <= to; tile += size) town.state.roads[tile] = 1;
      town.rebuild(true);
      view.centre(town, 31, 37);
      step();
    });
    const foam = () =>
      page.evaluate(() => {
        const { view, town } = game;
        view.centre(town, 31, 37);
        return [0, 500, 1000, 1500].map((clock) => {
          view.life.clock = clock;
          step();
          return view.crossings.get(9000)!.foam[0]!.texture.uid;
        });
      });
    ok(new Set(await foam()).size > 1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (let turn = 0; turn < 4; turn++) {
      equal(new Set(await foam()).size, 1);
      await page.evaluate(() => game.view.rotate(game.town, 1));
    }
  },
  'hunt page 8: the calm look before a rank cannot take a hidden tool': async () => {
    const page = await newTown();
    await toTitle(page);
    await newFreeTown(page);
    await page.evaluate(() => {
      game.town.pave(row(3, 24, 12));
      game.town.state.freePlay!.rank! += 1;
      step();
    });
    ok(await page.evaluate(() => document.body.classList.contains('calm')));
    ok(await page.evaluate(() => game.town.canUndo));
    const money = await page.evaluate(() => game.town.state.money);
    await page.keyboard.press('s');
    await page.keyboard.press('l');
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Meta+z');
    equal(await page.evaluate(() => game.town.state.money), money);
    equal(await page.evaluate(() => game.tool), 'hand');
    ok(await page.locator('#ledger').isHidden());
    await page.keyboard.press('?');
    equal(await screenNow(page), 'screen-handbook');
    await page.evaluate(() => step(3800));
    equal(await screenNow(page), 'screen-handbook');
    await page.keyboard.press('Escape');
    await page.evaluate(() => step());
    equal(await screenNow(page), 'screen-end');
  },
  'hunt page 9: an old window can keep a file but cannot undo removal': async () => {
    const visitor = await newVisitor();
    const first = await open(visitor, noLocks);
    await freeTownOn(first, 'comum');
    await first.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const before = await saved(first, 'free-comum');
    ok(before);
    const other = await open(visitor, noLocks);
    await openPlace(other, 'comum');
    await other.click('#screen-places [data-do=remove-town]');
    await other.waitForSelector('#screen-fresh');
    await press(other, 'lose-town');
    await other.waitForFunction(() => !!localStorage.getItem('senate-gone-free-comum'));
    await first.evaluate(() => {
      game.town.state.money = 1234;
      window.dispatchEvent(new Event('pagehide'));
      step();
    });
    equal(await saved(first, 'free-comum'), before);
    ok(await first.locator('#notice [data-do=keep-on-disk]').isVisible());
    await reload(other);
    equal(await other.locator('#screen-title [data-do=continue]').count(), 0);
  },
  'hunt page 10: a visit to Settings ends G but a fresh G M still opens Money': async () => {
    const page = await newTown();
    const result = await page.evaluate(() => {
      freeTown();
      const key = (key: string) =>
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      const small = document.getElementById('small')!;
      const before = small.hidden;
      key('g');
      act('settings');
      key('Escape');
      key('m');
      const changed = small.hidden !== before && document.getElementById('ledger')!.hidden;
      key('g');
      key('m');
      return [changed, document.querySelector<HTMLElement>('#ledger article')?.dataset.key];
    });
    deepEqual(result, [true, 'money']);
  },
  'hunt page 11: a question waits for a fresh Enter after typing an accent or holding a key': async () => {
    const page = await newTown();
    await press(page, 'settings');
    await press(page, 'new-game');
    equal(await screenNow(page), 'screen-fresh');
    await page.evaluate(() => {
      for (const flags of [{ isComposing: true }, { repeat: true }])
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...flags }),
        );
    });
    equal(await screenNow(page), 'screen-fresh');
    await page.keyboard.press('Enter');
    equal(await screenNow(page), '');
  },
  'hunt page 12: a new town gets a whole first tick': async () => {
    const page = await newTown();
    const ticks = await page.evaluate((tick) => {
      freeTown();
      game.setSpeed(1);
      step(tick / 2);
      const { town } = freeTown();
      const start = town.state.tick;
      game.setSpeed(1);
      step(tick / 2);
      const half = town.state.tick - start;
      step(tick / 2);
      return [half, town.state.tick - start];
    }, TICK_MS);
    deepEqual(ticks, [0, 1]);
  },
  'hunt page 13: a file still finishes after leaving Settings but its message stays behind': async () => {
    const page = await newTown();
    await press(page, 'settings');
    const keep = async (leave: boolean) => {
      await page.evaluate((leave) => {
        delete document.body.dataset.exportedFile;
        const click = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          HTMLAnchorElement.prototype.click = click;
          document.body.dataset.exportedFile = this.download;
        };
        act('keep-on-disk');
        if (leave) {
          document.querySelector<HTMLButtonElement>('#screen-settings .close')!.click();
          act('settings');
        }
      }, leave);
      await page.waitForFunction(() => document.body.dataset.exportedFile?.endsWith('.senate'));
      return page.locator('#screen-settings [role=status]').count();
    };
    equal(await keep(true), 0);
    equal(await keep(false), 1);
  },
  'hunt page 14: a second finger waits for the small map to let go': async () => {
    const page = await newTown();
    const left = () => page.evaluate(() => game.view.world.x);
    await page.keyboard.press('m');
    await page.hover('#small canvas');
    await page.mouse.down();
    const before = await left();
    await page.evaluate(() => {
      const finger = { pointerId: 99, pointerType: 'touch', buttons: 1, clientX: 450, clientY: 320 };
      const canvas = game.view.app.canvas;
      canvas.dispatchEvent(new PointerEvent('pointerdown', finger));
      canvas.dispatchEvent(new PointerEvent('pointermove', { ...finger, clientX: 490 }));
      canvas.dispatchEvent(new PointerEvent('pointercancel', finger));
    });
    equal(await left(), before);
    await page.mouse.up();
    await page.mouse.move(450, 320);
    await page.mouse.down();
    await page.mouse.move(490, 320);
    await page.mouse.up();
    equal(await left(), before + 40);
  },
  'hunt page 15: the search gives up the keyboard on every way out': async () => {
    const page = await newTown({ viewport: { width: 900, height: 640 } });
    await page.evaluate(() => {
      game.town.startEpisode(2);
      Object.assign(game.town.state.story!, { card: -1, allTools: true });
      game.refresh();
    });
    const find = async () => {
      await page.keyboard.press('t');
      ok(await page.evaluate(() => document.activeElement?.matches('#subject-list input')));
    };
    const left = async () => {
      ok(await page.evaluate(() => !document.activeElement?.closest('#subject-list, [hidden]')));
      ok(await page.locator('#subject-list input').isHidden());
    };
    await find();
    await page.keyboard.type('GRA');
    await page.keyboard.press('Enter');
    await left();
    equal(await page.evaluate(() => game.tool), 'granary');
    await find();
    await page.click('#subject-list [data-tool=well]');
    await left();
    equal(await page.evaluate(() => game.tool), 'well');
    await page.keyboard.press('Escape');
    equal(await page.evaluate(() => game.tool), 'hand');
    await find();
    await page.mouse.click(450, 320);
    await left();
    await find();
    if (await page.isVisible('[data-do=all-subjects]')) await page.click('[data-do=all-subjects]');
    await page.click('#tools [data-group=food]');
    await left();
    ok(await page.locator('#subject-list [data-tool=farm]').isVisible());
    await page.keyboard.press('Escape');
    await find();
    // Click without moving focus first. The dialog must not return to a hidden field.
    await press(page, 'settings');
    equal(await screenNow(page), 'screen-settings');
    await page.keyboard.press('Escape');
    await left();
    await find();
    await press(page, 'find');
    await left();
    await page.keyboard.press('l');
    ok(await page.locator('#ledger').isVisible());
    await find();
    ok(await page.locator('#ledger').isHidden());
    await page.keyboard.press('Escape');
    await left();
    // Narrowing the window in the middle of a word must not hide the field either.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press('l');
    await find();
    await page.keyboard.type('gr');
    ok(await page.locator('#ledger').isVisible());
    await page.setViewportSize({ width: 900, height: 640 });
    await page.waitForSelector('#ledger', { state: 'hidden' });
    await page.keyboard.type('a');
    equal(await page.inputValue('#subject-list input'), 'gra');
    ok(await page.locator('#subject-list input').isVisible());
    await page.keyboard.press('Escape');
    await left();
    await page.keyboard.press('h');
    equal(await page.evaluate(() => game.tool), 'plot');
  },
  'hunt page 16: a district name and folded handbook contents release the keyboard': async () => {
    const page = await blockTown();
    await page.evaluate(() => {
      for (const b of game.town.state.blds) if (b.kind === 'plot') b.floors = 25;
      turnPage('districts');
      act('suggest-district');
    });
    await page.focus('#district-name');
    await page.keyboard.press('Escape');
    ok(await page.evaluate(() => !document.activeElement?.closest('#district')));
    await page.keyboard.press('d');
    equal(await screenNow(page), 'screen-wall');
    await page.focus('#screen-wall .close');
    await page.keyboard.press('Escape');
    await page.keyboard.press('?');
    if (await page.locator('#book-list').isHidden()) await press(page, 'book-fold');
    await page.focus('#book-list input');
    await press(page, 'book-fold');
    ok(await page.evaluate(() => document.activeElement?.matches('.book-fold')));
    await page.keyboard.press('Escape');
    await page.keyboard.press('t');
    ok(await page.evaluate(() => document.activeElement?.matches('#subject-list input')));
  },
});

const args = process.argv.slice(2);
const atOnce = Number(args.find((a) => a.startsWith('--at-once='))?.split('=')[1] ?? 3);
const filters = args.filter((a) => !a.startsWith('--'));
/** The small part that GitHub plays on each change, in some minutes: the title, a free town, a story, save and open again, touch, keys. */
const SMALL = [
  'title: Continue names',
  'free play 61:',
  'story: both menus',
  'save 1: an older',
  'disk 2:',
  'touch screen: tablet 1024',
  'touch screen: the phone message',
  'mended:',
];
const parts = args.includes('--small') ? SMALL : filters.length ? filters : [''];
const waiting = Object.entries(checks).filter(([name]) => parts.some((word) => name.includes(word)));
let failed = 0;
// A word that fits nothing checks nothing, and that is not good.
for (const word of parts.filter((one) => !waiting.some(([name]) => name.includes(one)))) {
  failed++;
  console.error(`BAD   No check has "${word}" in its name.`);
}

async function runOne(name: string, check: () => Promise<void>) {
  const { contexts, errors } = runs.getStore()!;
  const began = performance.now();
  try {
    await check();
    deepEqual(errors, [], 'errors in the page');
    for (const page of contexts.flatMap((context) => context.pages()))
      deepEqual(await leftOut(page), [], 'pictures that the build left out');
    console.log(`good  ${secondsSince(began).padStart(5)} s  ${name}`);
  } catch (e) {
    failed++;
    const why = String(e).split('\n').slice(0, 14);
    const source = e instanceof Error && e.stack?.split('\n').find((line) => line.includes('tools/check-'));
    if (source) why.push(source);
    if (errors.length) why.push(`in the page: ${errors.join(' | ')}`);
    console.error(`BAD   ${name}\n      ${why.join('\n      ')}`);
  }
  for (const context of contexts) await context.close();
}
/** Takes the next check until none is left. */
async function work() {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const [name, check] = next;
    await runs.run({ contexts: [], errors: [] }, () => runOne(name, check));
  }
}
try {
  await Promise.all(Array.from({ length: atOnce }, work));
} finally {
  await browser.close();
}
console.log(`${failed} bad, ${secondsSince(start)} seconds`);
process.exitCode = failed ? 1 : 0;
