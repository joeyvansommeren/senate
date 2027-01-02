// Plan numbers never depend on the rules of the current town.

import { WORDS } from '../data/beauty';
import { ELITE_SIGNS } from '../data/elite';
import { BEST_QUALITY } from '../data/homes';
import {
  BUILDING_NAMES,
  CARTS,
  FIRE_PANEL,
  HEAT_WORDS,
  LENS_NAMES,
  NEED_NAMES,
  NOTHING_MISSING,
  RIVER_WORDS,
} from '../data/text';
import { ELITE_WORDS } from '../data/text/elite';
import { SCREEN } from '../data/text/screen';
import { hasRoof, heatStep, openRoofs } from '../sim/fire';
import { sendersPast } from '../sim/quiet';
import type { Need } from '../sim/types';
import { leavesOf } from '../view/beautyMap';
import { askedNow, bestQuality, wantedBy } from '../view/plans';
import { isService, type Service, serviceSigns } from '../view/servicePlans';
import type { Lens } from '../view/view';
import { sources, waterCounts } from '../view/waterPlan';
import { $, html, onAction, paint, setHidden } from './dom';
import { housesWant } from './elite';
import { game, redrawMarks } from './game';
import type { GroupName } from './groups';
import { svg } from './icons';
import { showInfo } from './info';
import { closeLedger } from './ledger';
import { showBuilding } from './look';

const ALL_LENSES = [
  'rounds',
  'errands',
  'missing',
  'busy',
  'beauty',
  'safety',
  'drinking',
  'labour',
  'meals',
  'worship',
] as const satisfies Lens[];
const owners: Partial<Record<GroupName, Lens[]>> = {
  today: ['rounds', 'errands'],
  homes: ['missing'],
  trade: ['busy'],
  gardens: ['beauty'],
  water: ['drinking'],
  work: ['labour'],
  food: ['meals'],
  gods: ['worship'],
  safety: ['safety'],
};
export function lensesNow() {
  const { beauty, fire } = game.town.rules;
  return ALL_LENSES.map((name) =>
    (name === 'beauty' && !beauty) || (name === 'safety' && !fire) ? undefined : name,
  );
}
export function planButtons(subject: GroupName | 'story', before = '') {
  const all = lensesNow();
  const names = subject === 'story' ? all : (owners[subject] ?? []);
  const plans = names.map((name) => {
    if (!name || name === 'none') return '';
    const key = String((all.indexOf(name) + 1) % 10);
    return key
      ? `<button class="flat" data-do="lens" data-lens="${name}" aria-pressed="${game.view.lens === name}" aria-keyshortcuts="${key}">${LENS_NAMES[name]}<kbd>${key}</kbd></button>`
      : '';
  });
  return `<div class="views">${before}${plans.join('')}</div>`;
}
export function refreshLenses() {
  for (const button of $('subject').querySelectorAll<HTMLElement>('[data-lens]'))
    button.setAttribute('aria-pressed', String(game.view.lens === button.dataset.lens));
  refreshLegend();
}
function serviceLegend(lens: Service) {
  const rows = new Map<string, number>();
  for (const { mark, words } of serviceSigns(game.town, lens)) {
    const n = Number(mark.replace('!', ''));
    const symbol =
      mark === '!' || Number.isNaN(n) ? mark : (mark.startsWith('!') ? '! ' : '') + ('●'.repeat(n) || '○');
    const label = `${symbol} ${words}`;
    rows.set(label, (rows.get(label) ?? 0) + 1);
  }
  return (
    [...rows].map(([label, count]) => `<li class="service">${label} <b>${count}</b></li>`).join('') ||
    `<li>${NOTHING_MISSING}</li>`
  );
}
function waterLegend() {
  const counts = waterCounts(game.town);
  const shapes = {
    fountain: 'M10 1 L16 10 C20 21 0 21 4 10 Z',
    well: 'M10 4 a6 6 0 1 1 -.01 0',
    pipe: 'M3 5 H14 V17',
    dry: 'M4 4 L16 16 M4 16 L16 4',
  };
  return sources
    .map(
      (name) =>
        `<li data-key="${name}"><svg width="20" height="20" aria-hidden="true"><path d="${shapes[name]}" stroke="${name === 'dry' ? '#873d33' : '#214f65'}" fill="${name === 'fountain' ? '#214f65' : 'none'}" stroke-width="3"/></svg>${SCREEN[name]} <b>${counts[name]}</b></li>`,
    )
    .join('');
}

/** The names of the signs in the plan "Missing", and how many homes have each of them. */
function refreshLegend() {
  const { view, town } = game;
  const box = $('legend');
  const best = bestQuality(town);
  const isCarts = view.lens === 'busy' && best >= BEST_QUALITY;
  const isBeauty = view.lens === 'beauty';
  const isSafety = view.lens === 'safety';
  setHidden(
    box,
    !isService(view.lens) &&
      view.lens !== 'drinking' &&
      view.lens !== 'missing' &&
      !isCarts &&
      !isBeauty &&
      !isSafety,
  );
  if (box.hidden) {
    keepRoom(0);
    return;
  }
  if (isService(view.lens)) paint(box, serviceLegend(view.lens));
  else if (view.lens === 'drinking') paint(box, waterLegend());
  else if (isCarts) paint(box, cartsLegend());
  else if (isSafety) paint(box, safetyLegend());
  // The colours of the map keep their words, also when the player asked about some homes.
  else if (isBeauty) paint(box, needRows(askedRow()) + beautyLegend());
  else {
    const homes = new Map<Need, number>();
    for (const b of town.state.blds) {
      const need = b.kind === 'plot' && wantedBy(town, b, best);
      if (need) homes.set(need, (homes.get(need) ?? 0) + 1);
    }
    const rows = view.asked ? needRows(askedRow()) : needRows([...homes]) + houseRows();
    paint(box, rows || `<li>${NOTHING_MISSING}</li>`);
  }
  keepRoom(box.offsetHeight);
}
const needRows = (list: [Need, number][]) =>
  list
    .sort((a, b) => b[1] - a[1])
    .map(([need, count]) => `<li data-key="${need}">${svg(need)}${NEED_NAMES[need]} <b>${count}</b></li>`)
    .join('');
/** The rich houses stand after the homes: they ask for other things. */
const houseRows = () =>
  [...housesWant()]
    .map(
      ([need, { length }]) =>
        `<li data-key="rich-${need}">${svg(ELITE_SIGNS[need])}${ELITE_WORDS.one}: ${ELITE_WORDS.short[need].toLowerCase()} <b>${length}</b></li>`,
    )
    .join('');
/** Only the need that the player asked about, until no home misses it any more. */
function askedRow(): [Need, number][] {
  const { town, view } = game;
  const { length } = askedNow(view, town);
  return length ? [[view.asked!.need, length]] : [];
}
/** Whose carts pass homes, and how many. A click shows the way of that cart, and what helps. */
function cartsLegend() {
  const { town, view } = game;
  const senders = sendersPast(town);
  if (!senders.length) return `<li>${CARTS.none}</li>`;
  // Of two sheepfolds only the worse one: when it is quiet, the other one takes its place.
  const kindOf = (id: number) => town.bld(id)!.kind;
  const first = senders.filter(
    ({ id }, i) => senders.findIndex((one) => kindOf(one.id) === kindOf(id)) === i,
  );
  const rows = first.slice(0, MOST_SENDERS).map(({ id, homes }) => {
    const kind = kindOf(id);
    return `<li data-key="${id}"><button class="flat" data-do="sender" data-id="${id}" aria-pressed="${view.chosen.bld === id}">${svg(kind)}${BUILDING_NAMES[kind]} <b>${homes.length}</b></button></li>`;
  });
  return `<li>${CARTS.past}</li>${rows.join('')}`;
}
/** The legend stays one or two rows. */
const MOST_SENDERS = 4;
/** The four words with their leaves, and how many homes have each of them. */
function beautyLegend() {
  const homes = [0, 0, 0, 0];
  for (const b of game.town.state.blds) if (b.kind === 'plot' && b.live) homes[leavesOf(game.town, b)]++;
  return WORDS.map(
    (word, i) =>
      `<li data-key="${word}" class="tone tone-${i}"><i>${i ? svg(`leaf${i}`, 16) : ''}</i>${word} <b>${homes[i]}</b></li>`,
  ).join('');
}
/** The four words for the heat with their signs, and how many roofs have each of them. Last the roofs that nobody watches. */
function safetyLegend() {
  const roofs = [0, 0, 0, 0];
  for (const b of game.town.state.blds) if (hasRoof(b)) roofs[heatStep(b.heat)]++;
  const row = (key: string, tone: string, sign: string, words: string, count: number) =>
    `<li data-key="${key}" class="tone ${tone}"><i>${sign}</i>${words} <b>${count}</b></li>`;
  return html(
    ...HEAT_WORDS.map((word, i) => row(word, `heat-${i}`, i ? svg(`heat${i}`, 16) : '', word, roofs[i])),
    row('open', 'unwatched', '', FIRE_PANEL.open, openRoofs(game.town).length),
    game.town.state.freePlay?.flood &&
      `<li data-key="river" class="tone"><i>${svg('lowGround')}</i>${RIVER_WORDS.row}</li>`,
  );
}
/** The panel about one thing ends above the legend, so that its last button stays free. */
const keepRoom = (height: number) => document.body.style.setProperty('--legend', `${height}px`);

/** The same plan again closes it. */
export function setLens(lens: Lens) {
  const { view } = game;
  view.lens = view.lens === lens ? 'none' : lens;
  view.asked = undefined;
  view.proposed = undefined;
  redrawMarks();
  refreshLenses();
}
/** See commands. */
export function showPlan(lens: Lens, asked: NonNullable<typeof game.view.asked>) {
  const { view } = game;
  closeLedger();
  view.chosen = {};
  showInfo();
  view.lens = lens;
  view.asked = asked;
  redrawMarks();
  refreshLenses();
}

onAction({
  lens: (button) => setLens(button.dataset.lens as Lens),
  sender: (button) => {
    const b = game.town.bld(Number(button.dataset.id));
    if (!b) return;
    game.view.chosen = { bld: b.id };
    showInfo();
    showBuilding(b);
    refreshLenses();
  },
});
