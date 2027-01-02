import { GROUP_NAMES, MONTH_NAMES, PAGE_NAMES, type PageName } from '../data/text';
import { FACT, SCREEN } from '../data/text/screen';
import { $, asText, html, onAction, paint } from './dom';
import { fitPanel } from './fitPanel';
import { commands, game } from './game';
import type { GroupName } from './groups';
import { svg } from './icons';
import { pageFor } from './ledger';
import { planButtons } from './lenses';
import { tradeControls } from './pageTrade';
import { factAction } from './reportFacts';
import { projects, stageOf } from './subjectCounts';
import { facts } from './subjectFacts';
import { councilLinks, waterLinks } from './subjectPages';
import { reports } from './subjectReports';
import { taxControls } from './taxes';
import { todayPanel } from './today';

let goods = false;
onAction({
  'trade-list': (button) => {
    goods = button.dataset.list === 'goods';
    commands.refresh();
    $('subject-list').scrollTop = 0;
  },
});
export function showTradeTools() {
  goods = false;
}
function tradeSwitch() {
  const button = (what: string, name: string, on: boolean) =>
    `<button class="flat" data-do="trade-list" data-list="${what}" aria-pressed="${on}">${name}</button>`;
  return button('goods', FACT.goods, goods) + button('buildings', FACT.buildings, !goods);
}
function state(name: GroupName, page?: PageName) {
  const rows = facts(game.town, name).map((row) => {
    const [label, value, id, bad] = row;
    const action = factAction(row, id, page);
    const pair = `<span>${bad ? '<strong class="alarm">!</strong>' : ''}${asText(label)}</span><b>${asText(value)}</b>`;
    return action ? `<button class="flat" ${action}>${pair}</button>` : `<div>${pair}</div>`;
  });
  return rows.length ? `<div class="facts">${rows.join('')}</div>` : '';
}
function ongoing() {
  const { town } = game;
  return (
    projects(town)
      .slice(1)
      .map((b) => {
        const one = stageOf(town, b);
        return `<button class="flat item" data-do="show-building" data-id="${b.id}"><span>${one.name}</span><b>${one.stage} · ${one.reason}</b>${svg('next', 16)}</button>`;
      })
      .join('') + councilLinks()
  );
}
function report(page: PageName | undefined) {
  if (!page) return '';
  const name = PAGE_NAMES[page];
  return `<button class="flat report-link" data-do="page" data-page="${page}" title="${name}" aria-label="${name}">${svg('ledger', 18)}<span>${name}</span>${svg('next', 16)}</button>`;
}
/** "1 June" stays together. Only in what one reads: a key of a button may hold a date too. */
const DATES = new RegExp(`\\b(\\d{1,2}) (?=(?:${MONTH_NAMES.join('|')})\\b)`, 'g');
const wholeDates = (text: string) => text.replace(/>[^<]+/g, (words) => words.replace(DATES, '$1\u00a0'));
export function renderPanel(name: GroupName, rows: string, search: boolean, brief: boolean, help: string) {
  const today = todayPanel();
  const target = reports[name];
  const page = target && pageFor(target);
  const title = search ? SCREEN.find : brief ? SCREEN.tools : GROUP_NAMES[name];
  const normal = !search && !brief;
  const showToday = normal && name === 'today';
  const trade = normal && name === 'trade' && !!game.town.state.freePlay;
  const key = search ? 'find' : brief ? 'story' : name;
  const panel = $('panel');
  panel.setAttribute('aria-labelledby', `tab-${brief ? 'story' : name}`);
  const heading = html(
    `<header><h2>${title}</h2>${help}<button data-do="fold-panel" class="flat" aria-label="${SCREEN.fold}" title="${SCREEN.fold} (P)" aria-keyshortcuts="p"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 3H18V17H2ZM13 3V17M4 10H10M7 7L10 10L7 13"/></svg></button></header>`,
    normal && state(name, page),
    !search && planButtons(brief ? 'story' : name, trade ? tradeSwitch() : ''),
  );
  paint($('subject'), wholeDates(heading));
  const items = html(
    `<section data-key="${key}">`,
    normal && name === 'works' && ongoing(),
    trade && goods ? tradeControls() || `<h3>${FACT.empty}</h3>` : rows,
    normal && name === 'water' && waterLinks(),
    showToday && today.body(),
    normal && name === 'money' && taxControls(),
    '</section>',
  );
  paint($('subject-list'), wholeDates(items));
  if (panel.dataset.subject !== key) $('subject-list').scrollTop = 0;
  panel.dataset.subject = key;
  const footer = html(!search && report(page), showToday ? today.pinned : today.footer);
  paint($('subject-foot'), wholeDates(footer));
  fitPanel(heading, items, footer);
}
