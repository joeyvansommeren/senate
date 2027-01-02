// The ledger: a few pages about the whole town. It lies over the middle of the map and time goes on. Each page has one
// question. Its first line is the answer, then comes one table. A row leads to its place on the map.
import { box as boxLog } from '../blackbox/box';
import { PEOPLE_FOR_DISTRICTS } from '../data/districts';
import { FARM } from '../data/goods';
import { CLOSE, FREE_EARN, GROUP_NAMES, HUNGER_WORDS, PAGE_NAMES, type PageName } from '../data/text';
import { today } from '../sim/calendar';
import { districtsOf } from '../sim/districts';
import { countPeople } from '../sim/homes';
import { orderOfYear } from '../sim/townOrder';
import type { Bld } from '../sim/types';
import { annalsPage, choosePlateYear, hasAnnals } from './annals';
import { ask } from './ask';
import { $, html, onAction, paint, setHidden } from './dom';
import { showBench } from './extraPlate';
import { commands, dropDrag, game } from './game';
import { helpButton, ledgerTopics } from './handbook/topics';
import { svg } from './icons';
import { showInfo } from './info';
import { showBuilding } from './look';
import { districtsPage } from './pageDistricts';
import { foodPage } from './pageFood';
import { goalsPage } from './pageGoals';
import { goodsPage, hasShelves } from './pageGoods';
import { moneyPage } from './pageMoney';
import { peoplePage } from './pagePeople';
import { adviser } from './reportFacts';
import { keepRows, letGo, watchPointer } from './steady';
import { subjectPage } from './subjectPages';
import { closeFind, hasTool } from './tools';
import { defencePage, hasDefence } from './war/defence';
import { forgetRefusal } from './workplace';

interface Page {
  name: PageName;
  /** After G on the keyboard. */
  key: string;
  /** A page comes with the first thing that it can tell about. */
  exists(): boolean;
  html(): PageHtml;
}
/** The answer, and what stands below it. */
export interface PageHtml {
  says: string;
  body: string;
}

/** A town that shrinks keeps the page as long as it has a district. */
const hasDistricts = () =>
  game.town.rules.blocks &&
  (districtsOf(game.town).length > 0 || countPeople(game.town) >= PEOPLE_FOR_DISTRICTS);
const has = (kind: Bld['kind']) => game.town.state.blds.some((b) => b.kind === kind);
/** In the order of the list. */
const PAGES: Page[] = [
  { name: 'goals', key: 't', exists: () => true, html: goalsPage },
  {
    name: 'people',
    key: 'p',
    exists: () => countPeople(game.town) > 0,
    html: peoplePage,
  },
  { name: 'districts', key: 'd', exists: hasDistricts, html: districtsPage },
  {
    name: 'food',
    key: 'f',
    exists: () =>
      !game.town.isTest && (hasTool('farm') || hasTool('farmhouse') || has('farm') || has('granary')),
    html: foodPage,
  },
  {
    name: 'goods',
    key: 'g',
    // The last store can go while an order still needs an answer or a receipt.
    exists: () =>
      !game.town.isTest && (hasShelves() || !!orderOfYear(game.town) || !!game.town.state.freePlay?.atGate),
    html: goodsPage,
  },
  { name: 'money', key: 'm', exists: () => !game.town.isTest, html: moneyPage },
  { name: 'defence', key: 'x', exists: hasDefence, html: defencePage },
  {
    name: 'water',
    key: 'w',
    exists: () => hasTool('well') || has('well') || has('fountain'),
    html: () => subjectPage('water'),
  },
  {
    name: 'safety',
    key: 's',
    exists: () => game.town.rules.fire || hasDefence() || hasTool('watch'),
    html: () => subjectPage('safety'),
  },
  {
    name: 'culture',
    key: 'c',
    exists: () => hasTool('shrine') || hasTool('theatre') || has('shrine'),
    html: () => subjectPage('culture'),
  },
  {
    name: 'works',
    key: 'b',
    exists: () => hasTool('temple') || game.town.state.blds.some((b) => !!b.work),
    html: () => subjectPage('works'),
  },
  { name: 'annals', key: 'a', exists: hasAnnals, html: annalsPage },
];
const pagesNow = () => PAGES.filter((page) => page.exists());

/** The page that is open, and the one that was open last. */
let now: PageName | null = null;
let last: PageName = 'goals';
let beforeLedger: HTMLElement | null = null;
export const isLedgerOpen = () => now !== null;
export const isPageOpen = (name: PageName) => now === name;

/** The page for a number in the top bar. Before the first field all about food stands with the goods. */
export function pageFor(name: PageName): PageName | undefined {
  const names = pagesNow().map((page) => page.name);
  if (names.includes(name)) return name;
  return name === 'food' && names.includes('goods') ? 'goods' : undefined;
}
export const pageOfKey = (key: string) => {
  const page = PAGES.find((one) => one.key === key)?.name;
  return page && pageFor(page);
};
/** The page that the sign writer talks about now. */
export function pageOfGuide(): PageName | undefined {
  const step = ask.guide(game.town);
  if (step?.id === 'street-fetch') return;
  if (step?.id === 'street-hands') return pageFor('people');
  if (step?.id === 'story-pay') return pageFor('money');
  if (step?.id === 'harvest' && today(game.town).month >= FARM.cutIn[0]) return pageFor('food');
  const task = step?.task ?? '';
  const isAboutTrade =
    task.endsWith(FREE_EARN.sell) ||
    step?.good !== undefined ||
    // The lines of a saga name the subject.
    (!!game.town.state.freePlay?.saga && new RegExp(`\\b${GROUP_NAMES.trade}\\b`).test(task)) ||
    task === HUNGER_WORDS.buy;
  return isAboutTrade ? pageFor('goods') : undefined;
}

export function openPage(name: PageName) {
  const page = pageFor(name);
  if (!page) return;
  const from = document.activeElement;
  if (!now && from instanceof HTMLElement) beforeLedger = from;
  if (game.tool === 'district' || game.tool === 'copy') commands.setTool('hand');
  if (game.drag) dropDrag();
  if (now !== page) forgetRefusal();
  closeFind();
  if (Object.keys(game.view.chosen).length) {
    game.view.chosen = {};
    showInfo();
  }
  letGo();
  boxLog.note('ledger', page);
  now = page;
  last = page;
  // The question of a partner stands here or beside the map, never on both.
  commands.refresh();
  const article = $('ledger').querySelector('article');
  article?.scrollTo(0, 0);
  if (!from?.closest('#ledger nav')) article?.focus({ preventScroll: true });
}
export function closeLedger() {
  if (!now) return;
  const back = $('ledger').contains(document.activeElement) ? beforeLedger : null;
  beforeLedger = null;
  now = null;
  forgetRefusal();
  commands.refresh();
  if (back && !back.closest('[hidden]')) back.focus({ preventScroll: true });
}
export function toggleLedger() {
  if (now) closeLedger();
  else openPage(pageFor(last) ?? 'goals');
}
/** Another town opens. */
export function forgetPages() {
  closeLedger();
  last = 'goals';
}

export function refreshLedger() {
  const box = $('ledger');
  if (now && !pageFor(now)) now = 'goals';
  setHidden(box, !now);
  document.body.classList.toggle('reads', !!now);
  if (!now) return;
  const pages = pagesNow();
  const page = PAGES.find(({ name }) => name === now)!;
  const { says, body } = page.html();
  box.setAttribute('aria-label', PAGE_NAMES[now]);
  box.classList.toggle('alone', pages.length < 2);
  const words = html(
    pages.length > 1 && `<nav aria-label="Pages">${pages.map(pageRow).join('')}</nav>`,
    `<article tabindex="-1" aria-label="${PAGE_NAMES[now]}" data-key="${now}">${adviser(now)}<h1>${sentences(says)}</h1>${body}</article>`,
    helpButton(ledgerTopics[now]),
    `<button class="flat icon close" data-do="close-ledger" aria-label="${CLOSE}">${svg('close')}</button>`,
  );
  paint(box, words, (wanted) => keepRows(box.querySelector('article'), wanted.querySelector('article')));
}
export const wireLedger = () => watchPointer($('ledger'));
/** A line ends between two sentences, if it can. */
const sentences = (says: string) =>
  says
    .split(/(?<=\.) /)
    .map((one) => `<span>${one}</span>`)
    .join(' ');
const pageRow = ({ name, key }: Page) =>
  html(
    `<button class="tool" data-do="page" data-page="${name}" aria-pressed="${name === now}" title="${PAGE_NAMES[name]} (G, ${key.toUpperCase()})">`,
    `<span>${PAGE_NAMES[name]}</span><kbd>G ${key.toUpperCase()}</kbd></button>`,
  );

/** A row of a table that leads to a building. Without a building it is only a row. The first cell is the name. */
export function placeRow(name: string, cells: string[], place?: Bld, icon = '') {
  const head = place ? `<button class="go">${icon}${name}</button>` : `<span>${icon}${name}</span>`;
  return html(
    place ? `<tr class="leads" data-do="go" data-id="${place.id}">` : '<tr>',
    `<th scope="row">${head}</th>${cells.join('')}`,
    `<td class="end">${place ? svg('next', 16) : ''}</td></tr>`,
  );
}

onAction({
  ledger: toggleLedger,
  'close-ledger': closeLedger,
  'read-plate': () => {
    choosePlateYear();
    openPage('annals');
  },
  'see-bench': (button) => {
    closeLedger();
    showBench(Number(button.dataset.place));
  },
  page: (button) => openPage(button.dataset.page as PageName),
  go: (row) => {
    const b = game.town.bld(Number(row.dataset.id));
    if (!b) return;
    game.view.chosen = { bld: b.id };
    showInfo();
    showBuilding(b);
    commands.refresh();
  },
});
