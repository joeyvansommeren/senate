// bun run build && bun tools/random-page.ts <seed> [seconds, 1..600] [--size=900x640]
// With no size, divide the time between the three windows. Use a fresh browser profile each time.
import { deepStrictEqual, ok } from 'node:assert/strict';
import { copyFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright-core';
import { COMUM, FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { RUIN } from '../src/data/rules';
import { scenarioOf } from '../src/data/scenarios';
import { BUILDING_NAMES } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { LARGE_KINDS } from '../src/sim/bigPlans';
import { nameDistrict, suggestDistrict } from '../src/sim/districts';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import type { Kind } from '../src/sim/types';
import { sendRaid } from '../src/sim/war/raids';
import { openBank, settledTown } from '../test/players/stone';
import { giveMarines, giveShip, seaTown, untilMonth } from '../test/war/sea-town';
import { GAME_PAGE, openBrowser } from './browser';
import {
  banks,
  councilStarts,
  dice,
  familyTown,
  stoneStart,
  storyChoices,
  theatreStart,
} from './random-openings';
import { PANEL_ACTIONS } from './random-panels';
import {
  buttonPoint,
  canvasPoint,
  mapPoint,
  readPage,
  saveText,
  snapshot,
  visibleBanks,
  watchPage,
} from './random-screen';

const sizes = ['900x640', '1100x720', '1440x900'];
const seed = Number(Bun.argv[2] ?? 944805);
const seconds = Number(Bun.argv[3] ?? 180);
const size = Bun.argv[4]?.replace('--size=', '');
if (
  !Number.isSafeInteger(seed) ||
  !Number.isInteger(seconds) ||
  seconds < 1 ||
  seconds > 600 ||
  (size && !sizes.includes(size))
)
  throw Error('Use an integer seed, 1 to 600 seconds and optionally --size=900x640, 1100x720 or 1440x900');
const windows = size ? [size] : sizes;
/** The first town: before the council, before a quarry, or with a theatre and a family that has made a bench. */
const start = (['quiet', 'council', 'hall'] as const)[Math.abs(seed) % 3];
const rivers = new Map(FREE_MAPS.map((map) => [map.key, banks(map)]));
const keys = [
  ...'Escape Escape Escape Enter Tab Shift+Tab Space Meta+z ArrowLeft ArrowUp ArrowDown ArrowRight Home'.split(
    ' ',
  ),
  ...'=-,lnqehxtcimrssvd123456789',
  ...[...'tfdgmpa'].map((key) => `g ${key}`),
];

/** One seed in four goes to a town with ships of war, and men in boats who wait for an answer. */
const isSea = (seed >>> 0) % 4 === 3;
function shipsStart() {
  const sea = seaTown();
  const { t } = sea;
  for (const kind of ['guardboat', 'liburna'] as const) giveShip(sea, kind);
  untilMonth(t, 5);
  giveMarines(t);
  sendRaid(t, 6, 32, 'crews')!.seen = true;
  return loadTown(saveTown(t, { town: 'river', revision: 1, waiting: [] }));
}

// Begin with a real town old enough for the council, orders, districts and the annals, and an episode to continue.
function openings() {
  const town =
    start === 'council'
      ? loadTown(councilStarts()[0]).town
      : start === 'hall'
        ? loadTown(theatreStart(familyTown(), 1 + (Math.floor(Math.abs(seed) / 3) % 3))).town
        : settledTown(VALLEY, 'mixed');
  ok(town);
  if (start === 'quiet') openBank(town, 'quiet');
  // As in the great works page checks, these mayors have already heard about the three large tools.
  const river = isSea ? shipsStart() : loadTown(stoneStart(RIVER_MOUTH));
  ok(river.town);
  for (const t of [town, river.town]) {
    const seen = t.state.freePlay!.seen;
    for (const kind of LARGE_KINDS) if (!seen.includes(kind)) seen.push(kind);
    for (const name of ['East', 'West']) {
      const tiles = suggestDistrict(t);
      if (tiles.length) nameDistrict(t, name, tiles);
    }
  }
  const stamp = { town: 'story', revision: 1, waiting: [] };
  const choice = ['next-episode', 'pay', 'gift', 'count-now'][(seed >>> 0) % 4];
  let story = '';
  storyChoices(seed, (name, t) => {
    if (name === choice) story = saveTown(t, stamp);
  });
  ok(story, `Could not reach ${choice}`);
  const { town: creditor } = buildScenario(scenarioOf('creditor'));
  while (creditor.state.freePlay!.card >= 0) creditor.nextCard();
  for (let n = 0; n < 4 * MONTH && !creditor.state.freePlay!.scenario?.letter; n++) creditor.step();
  const lake = stoneStart(COMUM);
  const lost = loadTown(lake);
  ok(lost.town);
  lost.town.state.money = RUIN - 1;
  lost.town.state.freePlay!.ruined = true;
  return {
    'senate-save-game': story,
    'senate-save-free-arretium-open': saveTown(town, { ...stamp, town: 'valley' }),
    'senate-save-free-river-mouth': saveTown(river.town, river.stamp),
    'senate-save-scenario-creditor': saveTown(creditor, { ...stamp, town: 'creditor' }),
    'senate-save-january-comum': lake,
    'senate-save-free-comum': saveTown(lost.town, { ...lost.stamp, revision: 2 }),
  };
}

async function begin(page: Page) {
  await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 15000 });
  await page.evaluate(watchPage);
}

// A successful save has to contain the town we left, and Continue must actually take us back to it.
async function resume(page: Page, slot: string) {
  const before = await page.evaluate(snapshot);
  await page.reload();
  await begin(page);
  const text = await page.evaluate(saveText, slot);
  ok(text, `Lost ${slot} on reload`);
  deepStrictEqual(JSON.parse(text).state, JSON.parse(before), 'Reload saved a different town');
  const opened = loadTown(text).town;
  ok(opened, `Cannot reopen ${slot}`);
  await page.locator('[data-do=continue]').click();
  deepStrictEqual(
    JSON.parse(await page.evaluate(snapshot)),
    JSON.parse(JSON.stringify(opened.state)),
    'Continue changed the town',
  );
}

type Screen = ReturnType<typeof readPage>;
/** The list at the side is always there, and nobody has to find a way out of it. */
const panelOf = ({ panel }: Screen) => (panel === 'subject-list' ? '' : panel);
async function play(browser: Browser, size: string, initial: ReturnType<typeof openings>) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('crash', () => errors.push('Page crashed'));
  const slots = ['free-arretium-open', 'free-river-mouth', 'game', 'scenario-creditor', 'free-comum'];
  const firstSlot = isSea
    ? slots[1]
    : start === 'hall'
      ? slots[0]
      : slots[((seed >>> 0) + sizes.indexOf(size)) % slots.length];
  await page.addInitScript(
    (initial) => {
      if (sessionStorage.getItem('visited')) return;
      sessionStorage.setItem('visited', '1');
      for (const [k, v] of Object.entries(initial)) localStorage.setItem(k, v);
    },
    { ...initial, 'senate-last-save': firstSlot },
  );
  const roll = dice(seed);
  const pick = <T>(list: T[]) => list[roll(list.length)];
  let step = 0,
    reloads = 0,
    visits = 0;
  const acts = new Set<string>();
  const pages = new Set<string>();
  const tools = new Set<string>();
  const modals = new Set<string>();
  const panels = new Set<string>();
  const choices = new Set<string>();
  const layout = new Set<string>();
  const trace: string[] = [];
  const saved = new Map<string, { town: string; revision: number }>();
  const expected = new Set(Object.keys(initial).filter((key) => !key.includes('january-')));
  let last = '',
    quiet = 0,
    leaving = 0,
    nextReload = 170;
  const context = () => `seed ${seed}, ${size}, step ${step}: ${trace.join(' / ')}`;
  function check(screen: Screen) {
    if (errors.length) throw Error(errors.join('\n'));
    const { modal, ledger, tool, issues, heard, saves } = screen;
    quiet = screen.calm ? quiet + 1 : 0;
    if (quiet > 20) throw Error('Panels never returned after the report');
    // Only a town with a tail behind its name can go for good, and only after a yes.
    for (const key of expected)
      if (!screen.keys.includes(key) && heard.includes('lose-town') && /\.\w+$/.test(key))
        expected.delete(key);
      else ok(screen.keys.includes(key), `Lost ${key}`);
    for (const action of heard) acts.add(action);
    if (modal) modals.add(modal);
    if (screen.panel) panels.add(screen.panel);
    if (ledger) pages.add(ledger);
    tools.add(tool);
    for (const [key, text] of Object.entries(saves)) {
      expected.add(key);
      const read = loadTown(text);
      ok(read.town, `Cannot open ${key}`);
      const { stamp } = read;
      const old = saved.get(key);
      const restarted =
        key === `senate-save-${screen.slot}` &&
        heard.some((a) => ['lose-town', 'fresh-after-ruin'].includes(a));
      if (old && !restarted) {
        ok(old.town === stamp.town && old.revision <= stamp.revision, `Lost ${key}`);
      }
      saved.set(key, stamp);
    }
    for (const issue of issues) {
      if (!layout.has(issue) && layout.size < 30) console.error(`${context()}\n${issue}`);
      layout.add(issue);
    }
    const open = modal || panelOf(screen) || '';
    if (open && open === last) visits++;
    else {
      visits = 0;
      leaving = 0;
      last = open;
    }
    if (open && visits > 12 && ++leaving > 8) throw Error(`No way out of ${open}`);
  }
  async function move(screen: Screen) {
    const { modal, slot, controls, calm } = screen;
    if (calm) return 'wait';
    // The page Defence has the ships and the band that may go on board.
    if (isSea && step % 60 === 1 && !modal && slot === 'free-river-mouth') {
      await page.keyboard.press('g');
      await page.keyboard.press('x');
      return 'g x';
    }
    if (step === 1 && !modal && slot === 'free-arretium-open') {
      const key = { council: 't', quiet: 'd', hall: 'a' }[start];
      await page.keyboard.press('g');
      await page.keyboard.press(key);
      return `g ${key}`;
    }
    if (!modal && leaving) {
      const key = screen.typing ? 'Tab' : 'Escape';
      await page.keyboard.press(key);
      return key;
    }
    if (!modal && !screen.typing && screen.large && !roll(4)) {
      const kind = pick(LARGE_KINDS.filter((name) => !tools.has(name)));
      if (kind) {
        await page.keyboard.press('t');
        await page.keyboard.type(BUILDING_NAMES[kind]);
        await page.keyboard.press('Enter');
        return `find ${kind}`;
      }
    }
    const portrait = modal === 'card';
    if (!leaving && (portrait ? !roll(4) : !modal && screen.small && !roll(12))) {
      const point = await page.evaluate(canvasPoint, [
        portrait ? '#card-picture' : '#small canvas',
        (roll(80) + 10) / 100,
        (roll(80) + 10) / 100,
      ] as [string, number, number]);
      if (point) {
        const button = portrait && roll(2) ? 'right' : 'left';
        await page.mouse.click(point.x, point.y, { button });
        return `${button} ${portrait ? 'portrait' : 'small map'}`;
      }
    }
    if (!modal && screen.tool === 'district' && !roll(4)) {
      const input = page.locator('#district-name');
      await input.click();
      await page.keyboard.press('Meta+a');
      await page.keyboard.type(pick(['River bank', 'WWW WWW WWW WWW WWW', 'West', '<houses>']));
      return 'name district';
    }
    if (slot && step >= nextReload && !modal) {
      await resume(page, slot);
      reloads++;
      nextReload = step + 170 + roll(100);
      return 'reload';
    }
    // One of a hundred buildings, and with a whole year of choices.
    if (!modal && !leaving && start === 'hall' && screen.tool === 'hand' && !roll(step < 1500 ? 4 : 12)) {
      const point = await page.evaluate(mapPoint, [0, 'theatre'] as [number, Kind]);
      if (point) {
        await page.mouse.click(point.x, point.y);
        return 'click theatre';
      }
    }
    const offers = controls.some((b) => b.panel === 'crossing');
    const pairs = rivers.get(screen.map);
    if (!modal && !offers && screen.tool === 'street' && pairs && !roll(3)) {
      const drag = pick(await page.evaluate(visibleBanks, pairs));
      if (drag) {
        const [from, to] = drag;
        await page.mouse.move(...from);
        await page.mouse.down();
        await page.mouse.move(...to, { steps: 6 });
        await page.mouse.up();
        return `banks ${from} to ${to}`;
      }
    }
    if (!modal && !offers && roll(10) < 3) {
      const key = pick(keys);
      for (const k of key.split(' ')) await page.keyboard.press(k);
      return key;
    }
    if (!modal && !offers && roll(10) < (screen.tool === 'hand' ? 3 : 5)) {
      const { x, y } = (screen.tool === 'hand' &&
        roll(2) &&
        (await page.evaluate(mapPoint, [roll(100000)] as [number]))) || {
        x: width / 4 + roll(width / 2),
        y: 90 + roll(height - 180),
      };
      if (!roll(4)) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        const a = x + roll(400) - 200,
          b = y + roll(240) - 120;
        await page.mouse.move(a, b, { steps: 4 });
        await page.mouse.up();
        return `drag ${x},${y} to ${a},${b}`;
      }
      const button = roll(2) ? 'left' : 'right';
      await page.mouse.click(x, y, { button });
      return `${button} ${x},${y}`;
    }
    if (step && modal && !leaving && !roll(6)) {
      const key = pick(['Tab', 'Shift+Tab', 'Enter', 'Escape']);
      await page.keyboard.press(key);
      return key;
    }
    let buttons = controls.filter((b) => PANEL_ACTIONS.includes(b.action));
    // First he looks around in the town that was made for him. A new town would take its place.
    if (start === 'hall' && step < 1500)
      buttons = buttons.filter((b) => !['to-title', 'lose-town'].includes(b.action));
    if (modal === 'card')
      buttons = buttons.filter(
        (b) => b.action.startsWith('card-') || b.action === 'close-card' || b.action === 'handbook',
      );
    const exit = [
      'continue',
      'close-screen',
      'book-close',
      'close-card',
      'stay',
      'next-card',
      'answer',
      'keep-town',
      'play-anyway',
      'to-january',
      'back-to-january',
      'refuse-council',
      'to-title',
      'next-episode',
      'fresh-after-ruin',
    ];
    if (leaving) buttons = buttons.filter((b) => exit.includes(b.action));
    const first = buttons.filter((b) => !acts.has(b.action));
    const rare = first.filter((b) =>
      [
        'council',
        'do-council',
        'show-council',
        'coin',
        'choose-coin',
        'strike-coin',
        'halve-coins',
        'next-episode',
        'open-district',
        'better-beds',
        'better-wells',
        'change-district',
        'remove-district',
        'save-district',
        'crossing',
        'mend-crossing',
        'show-fire',
        'answer-stage',
        'call-masons',
        'order',
        'pay',
        'gift',
        'count-now',
        'offer',
        'spring',
        'build-aqueduct',
        'build-crossing',
        'answer-order',
        'watch-site',
        'fountain-site',
        'late-again',
        'late-back',
        'aims',
        'aim-others',
        'aim-next',
        'aim-take',
        'aim-away',
        'put-aside',
        'take-aside',
        'pin-family',
        'read-plate',
        'give-bench',
        'see-bench',
        'show-day',
        'choose-show',
        'street-chooses',
        'theatre-stage',
        'theatre-year',
        'theatre-answer',
        'start-theatre',
        'ship-guard',
        'open-band',
        'board-band',
      ].includes(b.action),
    );
    const more = buttons.filter((b) => !choices.has(b.key));
    const inside = buttons.filter((b) =>
      ['subject-list', 'info', 'ledger', 'crossing', 'district', 'notice'].includes(b.panel ?? ''),
    );
    function chooseButton() {
      if (step === 0) return buttons.find((b) => b.action === 'continue');
      if (rare.length) return pick(rare);
      if (first.length && roll(5)) return pick(first);
      if (more.length && roll(4)) return pick(more);
      if (inside.length && roll(2)) return pick(inside);
      return pick(buttons);
    }
    const b = chooseButton();
    const point = b && (await page.evaluate(buttonPoint, b.index));
    if (!point) {
      await page.keyboard.press('Escape');
      return 'Escape';
    }
    const departing = slot && b.action === 'to-title' && (await page.evaluate(snapshot));
    await page.mouse.click(point.x, point.y);
    // The news of a file can come between the look and the click, and then the button has moved: he is still in his town.
    if (departing && (await page.evaluate(() => !!document.querySelector('#screen-title')))) {
      const text = await page.evaluate(saveText, slot);
      ok(text && Bun.deepEquals(JSON.parse(text).state, JSON.parse(departing)), `Lost ${slot} on leaving`);
    }
    choices.add(b.key);
    if (b.text) {
      await page.keyboard.press('Meta+a');
      await page.keyboard.type(
        pick(['stone', 'well', 'garden', 'River bank', 'West', 'bridge', 'a', 'clay']),
      );
    }
    return b.key;
  }
  try {
    await page.goto(gameFile.href);
    await begin(page);
    const began = performance.now();
    const until = began + (seconds * 1000) / windows.length;
    /** From one town straight to the next the browser gives the lock back a moment late, and for some milliseconds the page says
     * that another window plays. It heals by itself: see oneWindow.ts. If it does not, the game cannot save. */
    const look = async () => {
      const seen = await page.evaluate(readPage);
      if (!seen.unsaved) return seen;
      await page.waitForTimeout(500);
      const again = await page.evaluate(readPage);
      if (again.unsaved) throw Error('The game cannot save');
      return { ...again, saves: { ...seen.saves, ...again.saves }, heard: [...seen.heard, ...again.heard] };
    };
    let screen = await look();
    check(screen);
    let extra = 0;
    do {
      // Do not let the timer or the last reload rescue the player from a stuck window.
      if (performance.now() >= until && step) {
        if (++extra > 40) throw Error('Cannot return to the town');
        leaving = Math.max(1, leaving);
      }
      trace.push(await move(screen));
      if (trace.length > 12) trace.shift();
      step++;
      screen = await look();
      check(screen);
      if (step === 1) ok(screen.slot === firstSlot, `Continue opened ${screen.slot} instead of ${firstSlot}`);
      if (step % 500 === 0)
        console.log({
          seed,
          size,
          step,
          seconds: Math.floor((performance.now() - began) / 1000),
          reloads,
          errors: layout.size,
        });
    } while (performance.now() < until || screen.modal || screen.calm || panelOf(screen));
    if (screen.slot) {
      await resume(page, screen.slot);
      reloads++;
      check(await look());
    }
    console.log(
      JSON.stringify({
        seed,
        size,
        step,
        seconds: (performance.now() - began) / 1000,
        reloads,
        windows: [...modals],
        panels: [...panels],
        pages: [...pages],
        tools: [...tools],
        stone: [...choices].filter((name) => name.includes('stone') || name.startsWith('surface ')),
        actions: acts.size,
        unseen: PANEL_ACTIONS.filter((a) => !acts.has(a)),
        layout: layout.size,
      }),
    );
    if (layout.size || errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(context());
    if (errors.length) console.error(errors.join('\n'));
    throw error;
  } finally {
    await page.close();
  }
}
const towns = openings();
// A build may replace dist/index.html between two reloads. Play one immutable copy from start to finish.
const gameFile = pathToFileURL(join(tmpdir(), `senate-random-${crypto.randomUUID()}.html`));
await copyFile(new URL(GAME_PAGE), gameFile);
try {
  const browser = await openBrowser();
  try {
    for (const size of windows) await play(browser, size, towns);
  } finally {
    await browser.close();
  }
} finally {
  await unlink(gameFile);
}
