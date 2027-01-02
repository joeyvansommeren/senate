// The notices of the sign writer, one at a time. The story says when the next one comes. It counts in game time, which
// runs faster at speed 4, so this file gives each notice enough real seconds to read it, and no more while others wait.

import { isEliteQuestion } from '../data/elite';
import { isFavourPriorityNotice } from '../data/favours';
import { isPatronQuestion } from '../data/patron';
import { NEWS_LIFE } from '../data/story';
import {
  BUILDING_NAMES,
  CLOSE,
  COUNCIL_NAMES,
  COUNCIL_WORDS,
  CROSSING_PANEL,
  DISK,
  GUIDE_WORDS,
  NOT_SAVED,
  NOTICE_HEADS,
  PAGE_NAMES,
  type PageName,
  PLAY_HERE,
  SLOWED,
} from '../data/text';
import { EVENT_WORDS, NEWS_WORDS } from '../data/text/events';
import { FAVOUR } from '../data/text/favours';
import { CROP_NAMES, FIELD_TOOL, LOAF_WORDS } from '../data/text/fields';
import { PLATE } from '../data/text/plate';
import { POST_WORDS } from '../data/text/posts';
import { councilOf, isCouncilNotice } from '../sim/council';
import { deckOf, repairOf } from '../sim/crossingSites';
import { isNewsNotice, offerOf } from '../sim/events';
import { isFavourNotice, isKilnReminder } from '../sim/favours';
import { idleAfterHarvest } from '../sim/fields';
import { tileAt } from '../sim/ground';
import { answerLoaf, loafAsked } from '../sim/loaf';
import { buyFromPedlar, pedlarOffer, pedlarProblem } from '../sim/pedlar';
import type { Town } from '../sim/town';
import type { Notice } from '../sim/types';
import { answerButtons } from './answers';
import { ask } from './ask';
import { coinButton } from './coinPictures';
import { $, asText, html, onAction, paint } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { gardenWaits, roofWarning } from './roofWarning';
import { savingProblem } from './saves';

/** Milliseconds that a notice stays: when nothing waits, when one waits, and when more wait. */
const STAYS = [14000, 7000, 5000];
/** What waits longest is not always what matters most. */
const ORDER: Notice['kind'][] = ['important', 'deed', 'hint', 'news'];
/** When more than this wait, small news goes only to the wall. */
const QUEUE = 2;

let queue: Notice[] = [];
let now: Notice | null = null;
/** Time since the last one appeared. It stands still under the pointer and while a screen covers it. */
let age = 0;
/** The pointer came to this notice. One that appears under a pointer that stands still does not wait for it. */
let isHeld = false;
let lastLook = 0;
/** A panel told the player already what the notice with this key says. */
let saidKey = '';
export const wasSaid = (key: string) => {
  saidKey = key;
};

/** For how many milliseconds the line that speed 10 stopped still stays. */
let slowed = 0;
/** Call this when speed 10 stopped by itself. The important notice that waits then does not wait for its turn. */
export function saySlowed(waits: boolean) {
  slowed = STAYS[0];
  if (waits && now?.key !== 'deed-years') age = Number.POSITIVE_INFINITY;
}

/** The sign writer says something that does not belong on the wall. It goes before what waits. "opens" is a page of the
 * ledger, and the words of the button that opens it. "place" is a tile for "Show me". */
export function sayNow(text: string, opens?: { page: PageName; words: string }, place?: number) {
  if (now && now.key !== 'said') queue.unshift(now);
  now = {
    key: 'said',
    kind: 'news',
    text,
    tick: game.town.state.tick,
    ...(place !== undefined && { place }),
  };
  age = 0;
  isHeld = false;
  leadsTo = opens;
  refreshNotice();
}
let leadsTo: { page: PageName; words: string } | undefined;

/** He painted something new. Its key comes with the news. Gives the notice, if the player has not heard it yet. */
export function takeNotice(key = ''): Notice | undefined {
  const isSaid = key === saidKey;
  if (isSaid) saidKey = '';
  const notice = ask
    .wall(game.town)
    .filter((other) => other.key === key)
    .at(-1);
  if (!notice || isSaid || queue.includes(notice)) return undefined;
  queue.push(notice);
  const priority = (n: Notice) =>
    n.key === 'fire-smoke' || n.key === 'fire-burning' ? -1 : ORDER.indexOf(n.kind);
  queue.sort((a, b) => priority(a) - priority(b));
  if (queue.length > QUEUE) queue = queue.filter((notice) => notice.kind !== 'news');
  return notice;
}
const nameOf = ({ key, tick }: Notice) => `${key}-${tick}`;
/** The names of the notices that nobody has seen yet. They go into the save. */
export const waitingNotices = () => queue.map(nameOf);
/** Another town comes, with the notices that waited when it was saved. */
export function clearNotices(waiting: string[] = []) {
  queue = ask.wall(game.town).filter((notice) => waiting.includes(nameOf(notice)));
  saidKey = '';
  slowed = 0;
  closeNotice();
}
export function closeNotice() {
  now = null;
  refreshNotice();
}
export const hasNotice = () => !!now;
/** These notices get the sign writer's place before a neighbour's question. */
export const hasFavourPriorityNotice = () =>
  (now !== null && isFavourPriorityNotice(now.key)) ||
  queue.some(({ key }) => isFavourPriorityNotice(key)) ||
  game.town.state.freePlay?.queue.some(({ key }) => isFavourPriorityNotice(key));

/** Once in each refresh. */
export function ageNotice(time: number, isCovered: boolean) {
  const passed = Math.min(1000, time - lastLook);
  lastLook = time;
  const { town } = game;
  if (!isCovered && !isHeld && !$('notice').matches(':focus-within')) age += passed;
  // When the player goes on, he has read it.
  if (game.speed > 1) slowed = 0;
  else if (!isCovered) slowed = Math.max(0, slowed - passed);
  if (now && gardenWaits(town, now)) {
    queue.push(now);
    now = null;
  }
  if (queue.length)
    queue = queue.filter((notice) =>
      notice.key === 'gardens'
        ? !town.state.freePlay?.pieces?.length
        : isFresh(town, notice) && ask.isStillTrue(town, notice),
    );
  // What the player answered or solved needs no notice any more.
  const isPassing = (key: string) =>
    ['fire-smell', 'fire-smoke', 'fire-burning', 'fire-jumped'].includes(key) ||
    key.startsWith('news-army-') ||
    isCouncilNotice(key) ||
    isPatronQuestion(key) ||
    isEliteQuestion(key) ||
    isFavourNotice(key) ||
    isKilnReminder(key) ||
    key.startsWith('order-asked-') ||
    key.startsWith('pedlar-') ||
    key.startsWith('trust-warn-') ||
    key.startsWith('news-boatman-') ||
    key.startsWith('news-wolf-') ||
    (key === 'quayWinter' && town.state.freePlay?.visits) ||
    key === 'foodFirst' ||
    key === 'foodLast';
  if (now && isPassing(now.key) && !ask.isStillTrue(town, now)) now = null;
  const stay = now?.key === 'deed-years' ? STAYS[0] : STAYS[Math.min(queue.length, STAYS.length - 1)];
  if (now && age > stay) now = null;
  const ready = queue.findIndex((n) => !gardenWaits(town, n));
  if (!now && ready >= 0 && !isCovered) {
    now = queue.splice(ready, 1)[0];
    leadsTo = undefined;
    age = 0;
    isHeld = false;
  }
  refreshNotice();
}

/** Small news of last month stands on the wall, and nobody has to hear it any more. */
const isFresh = (town: Town, { kind, tick }: Notice) =>
  kind === 'important' || kind === 'deed' || town.state.tick - tick <= NEWS_LIFE;

/** The tile for "Show me". The opening and the feast are worth a look. */
function placeOf({ key, place }: Notice) {
  if (place !== undefined) return Number(place);
  if (!/^(beam|deed-temple|feast-\d+)$/.test(key)) return undefined;
  const temple = game.town.state.blds.find((b) => b.kind === 'temple');
  return temple && tileAt(game.town, temple.x, temple.y);
}

function refreshNotice() {
  const problem = savingProblem();
  paint(
    $('notice'),
    html(
      // This stays: a player must know it before he closes the window.
      problem &&
        `<div class="box unsaved" data-key="unsaved"><p class="warn">${NOT_SAVED[problem]}</p>${problem === 'failed' ? `<button data-do="keep-on-disk">${DISK.keep}</button>` : `<button data-do="play-here">${PLAY_HERE}</button>`}</div>`,
      slowed > 0 && `<div class="box unsaved" data-key="slowed"><p>${SLOWED}</p></div>`,
      now && noticeHtml(now),
    ),
  );
}
/** Under a notice about a question that is still open. */
function councilButton(key: string): string {
  const council = councilOf(game.town);
  if (!isCouncilNotice(key) || council?.state !== 'asked') return '';
  const [{ member }, other] = council.asks;
  return `<button data-do="council">${other ? COUNCIL_WORDS.hearBoth : COUNCIL_NAMES[member].hear}</button>`;
}

/** Somebody offers us something, and the town answers him on the wall. */
function offerButtons(key: string): string {
  const id = offerOf(game.town, key);
  const answers = id && id !== 'order' && EVENT_WORDS[id].answers;
  if (!answers) return '';
  return answerButtons(id, answers);
}

/** An old bridge is mended from the notice itself: who reads it has no reason to look for the bridge first. */
function deckButton(key: string): string {
  const { town } = game;
  const c = deckOf(town, key);
  if (!c) return '';
  return `<button class="main" data-do="mend-crossing" data-id="${c.id}">${svg('repair')}${CROSSING_PANEL.mend(repairOf(town, c).coins)}</button>`;
}

/** The first lesson of a farmhouse: the brush comes into the hand with the crop that he speaks about. */
function cropButton(key: string): string {
  if (key === 'hillVines')
    return `<button class="main" data-do="take" data-tool="winePress">${svg('winePress')}${BUILDING_NAMES.winePress}</button>`;
  const idle = key === 'secondCrop' && idleAfterHarvest(game.town);
  if (!idle) return '';
  return `<button class="main" data-do="lay-fields" data-id="${idle.farm}" data-crop="${idle.crop}">${FIELD_TOOL.sow(CROP_NAMES[idle.crop])}</button>`;
}

/** The baker asks once, and his notice has both answers. */
function loafButtons(key: string): string {
  if (key !== 'mixedLoaf' || !loafAsked(game.town)) return '';
  return `<button class="main" data-do="mix-loaf">${LOAF_WORDS.yes}</button><button data-do="refuse-loaf">${LOAF_WORDS.no}</button>`;
}

/** What the pedlar has is told once, and he takes an answer until he goes. */
function pedlarButtons(key: string): string {
  const offer = key.startsWith('pedlar-') && pedlarOffer(game.town);
  if (!offer) return '';
  const why = pedlarProblem(game.town);
  return `${why && `<p class="dim">${why}</p>`}<button class="main" data-do="buy-pedlar"${why ? ' disabled' : ''}>${POST_WORDS.pedlar.buy(offer.coins)}</button><button data-do="close-notice">${POST_WORDS.pedlar.no}</button>`;
}

/** A street writes, or Hilarus sends a cart. That is good news, but nobody earned a milestone with it. */
const isPost = (key: string) => key === 'street-return' || /^river-\d+$/.test(key);

function noticeHtml(notice: Notice) {
  const head = !isPost(notice.key) && NOTICE_HEADS[notice.kind];
  const place = placeOf(notice);
  return html(
    `<div class="box" data-key="${asText(nameOf(notice))}">`,
    head && `<h2>${head}</h2>`,
    `<p${notice.kind === 'important' ? ' class="warn"' : ''}>${asText(roofWarning(game.town, notice) ?? ask.noticeNow(game.town, notice))}</p>`,
    leadsTo && `<button data-do="page" data-page="${leadsTo.page}">${leadsTo.words}</button>`,
    // Who comes in person is on the map, and not on a page.
    isNewsNotice(notice.key) &&
      place === undefined &&
      `<button data-do="page" data-page="goods">${NEWS_WORDS.open}</button>`,
    isFavourNotice(notice.key) && `<button data-do="page" data-page="goals">${FAVOUR.open}</button>`,
    notice.key.startsWith('trust-warn-') &&
      `<button data-do="page" data-page="people">${PAGE_NAMES.people}</button>`,
    notice.key.startsWith('plate-') && `<button data-do="read-plate">${PLATE.open}</button>`,
    councilButton(notice.key),
    offerButtons(notice.key),
    coinButton(notice.key),
    deckButton(notice.key),
    cropButton(notice.key),
    loafButtons(notice.key),
    pedlarButtons(notice.key),
    place !== undefined &&
      `<button data-do="${notice.key.startsWith('fire-') ? 'show-fire' : isNewsNotice(notice.key) ? 'show-visit' : 'show-place'}" data-place="${place}">${svg('pin')}${GUIDE_WORDS.show}</button>`,
    `<button class="flat icon close" data-do="close-notice" aria-label="${CLOSE}">${svg('close')}</button></div>`,
  );
}

const answer = (yes: boolean) => () => {
  answerLoaf(game.town, yes);
  closeNotice();
  commands.refresh();
};
onAction({
  'close-notice': closeNotice,
  'mix-loaf': answer(true),
  'refuse-loaf': answer(false),
  'buy-pedlar': () => {
    buyFromPedlar(game.town);
    closeNotice();
    commands.refresh();
  },
});
export function wireNotices() {
  $('notice').addEventListener('pointermove', () => {
    isHeld = true;
  });
  $('notice').addEventListener('pointerleave', () => {
    isHeld = false;
  });
}
