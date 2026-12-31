// Bundled in memory by play-all.ts. Only the hidden browser gets this script.
import { RETURN } from '../src/data/episodes/four';
import { homeCount } from '../src/sim/homeCount';
import { poetBook } from '../src/sim/poetBook';
import { riverYard } from '../src/sim/riverYard';
import type { Town } from '../src/sim/town';
import type { ask } from '../src/ui/ask';
import type { buildPlan } from '../src/ui/gardens';
import type { View } from '../src/view/view';
import { varied } from '../test/players/starts';
import { patronChoice, pilot, result } from './play-pilot';
import type { Plays } from './play-routes';

declare const game: {
  town: Town;
  view: View;
  ask: typeof ask;
  buildPlan: typeof buildPlan;
  frame(now: number): void;
};

const top = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
const visible = (e: Element) =>
  !e.closest('#card:not(.open)') &&
  e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
  !!e.getClientRects().length;

/** Can the reader scroll the whole button into the window? A long ledger is allowed to scroll. */
function outside(button: Element) {
  const { top, bottom, left, right } = button.getBoundingClientRect();
  let up = top;
  let down = bottom - innerHeight;
  let start = left;
  let end = right - innerWidth;
  for (let box = button.parentElement; box && box !== document.body; box = box.parentElement) {
    const style = getComputedStyle(box);
    if (/auto|scroll/.test(style.overflowY)) {
      up += box.scrollTop;
      down -= box.scrollHeight - box.clientHeight - box.scrollTop;
    }
    if (/auto|scroll/.test(style.overflowX)) {
      start += box.scrollLeft;
      end -= box.scrollWidth - box.clientWidth - box.scrollLeft;
    }
  }
  return up < -1 || down > 1 || start < -1 || end > 1;
}

// biome-ignore lint/performance/useDomNodeTextContent: check only rendered words, never the scripts inside the offline file.
const wordsIn = (e: HTMLElement) => e.innerText.trim();

function checkTown() {
  if (document.querySelector('#screen-recovery, [data-do=resume-town]'))
    throw Error('Black box stopped the game');
  // A repeated fault can replace the town without opening the recovery screen again.
  if (actual && actual !== game.town) throw Error('Town replaced during play (possible black box stop)');
}

function inspect() {
  checkTown();
  const scope = top() ?? document.body;
  const issues: string[] = [];
  const broken = wordsIn(scope).matchAll(/.{0,30}\b(?:undefined|NaN|Infinity)\b.{0,30}|\[object Object\]/g);
  for (const match of broken) issues.push(`${scope.id || 'town'} text "${match[0]}"`);
  const panels = scope.querySelectorAll<HTMLElement>(
    '#ledger, #ledger article, #info, #info > div, #drawer, #guide, #guide .writer, #bar, #tools, .report, .book article, #screen-places > section, #screen-cards > p, #screen-letter > p',
  );
  for (const panel of [scope, ...panels]) {
    if (panel !== document.body && visible(panel) && !wordsIn(panel))
      issues.push(`empty panel ${panel.id || panel.className || panel.localName}`);
  }
  for (const button of scope.querySelectorAll<HTMLButtonElement>('button')) {
    if (!visible(button)) continue;
    const r = button.getBoundingClientRect();
    if (r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight) continue;
    if (!outside(button)) continue;
    const words = button.textContent || button.getAttribute('aria-label') || button.title;
    issues.push(
      `${scope.id || 'town'} button ${button.dataset.do ?? ''} "${words.trim().slice(0, 60)}" outside ${innerWidth}x${innerHeight} at ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`,
    );
  }
  return issues;
}

let clock = performance.now();
let actual: Town | undefined;
let play: ReturnType<typeof pilot> | undefined;

// As in check-page.ts, the game processes news, saves and paints its own panels. A second frame
// finishes the quiet look at the town before a plate. Neither frame advances the town.
function draw(elapsed = 300) {
  const start = performance.now();
  clock += elapsed;
  game.frame(clock);
  checkTown();
  game.view.app.render();
  return performance.now() - start;
}

function advance(until: number) {
  checkTown();
  const { town } = game;
  const move = play!(until);
  const drawing = draw();
  if (!top() && document.body.classList.contains('calm')) draw(4000);
  const { tick } = town.state;
  const ended = result(town);
  if (
    !move.choice &&
    !top() &&
    document.querySelector('#guide:not([hidden]) :is([data-do=keep-land],[data-do=pay-walk])')
  )
    move.choice = patronChoice(town);
  return {
    ...move,
    drawing,
    tick,
    ended,
    task:
      document.querySelector('#guide:not([hidden]) .writer .task')?.textContent?.trim() ||
      document.querySelector('#guide:not([hidden]) .writer:not(.terms) p')?.textContent?.trim() ||
      '',
    title: ended === 'lost' ? game.ask.ruin(town)?.title : game.ask.report(town)?.title,
    screen: top()?.id,
    issues: inspect(),
  };
}

const player = {
  inspect,
  draw,
  advance,
  watch() {
    checkTown();
    actual = game.town;
  },
  start(lose: boolean, start = 0, plays: Plays = {}) {
    checkTown();
    actual = game.town;
    if (!actual.state.tick) varied(actual, start);
    play = pilot(actual, lose, plays, game.buildPlan);
  },
  leave() {
    actual = undefined;
    play = undefined;
  },
  promises() {
    const { town } = game;
    const { story, freePlay } = town.state;
    if (story) return { home: homeCount(town, story.episode) };
    if (freePlay?.scenario?.id === RETURN) return { poet: poetBook(town) };
    return { river: riverYard(town) };
  },
  /** Move only the camera. The mouse still has to hit the right tile through the actual canvas. */
  points(tiles: [number, number][]) {
    const { town, view } = game;
    const [x, y] = tiles[0];
    const [lastX, lastY] = tiles.at(-1)!;
    view.glide = undefined;
    view.centre(town, (x + lastX) / 2, (y + lastY) / 2);
    draw();
    return tiles.map(([x, y]) => {
      const tile = y * town.map.size + x;
      const { world } = view;
      const left = world.x + 40 * (x - y) * world.scale.x;
      const top = world.y + (20 * (x + y + 1) - town.map.height[tile] * 36) * world.scale.y;
      if (
        view.tileUnder(town, left, top) !== tile ||
        document.elementFromPoint(left, top) !== view.app.canvas
      )
        throw Error(`Cannot reach tile ${x},${y} at ${left},${top}`);
      return { x: left, y: top };
    });
  },
};

export type PagePlayer = typeof player;
game.view.app.stop();
Object.assign(window, { player });
