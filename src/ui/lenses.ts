// The plans at the bottom, with the buttons that turn the map and take a step back.
import { WORDS } from '../data/beauty';
import { ELITE_SIGNS } from '../data/elite';
import { BEST_QUALITY } from '../data/homes';
import {
  BAR,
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
import { hasRoof, heatStep, openRoofs } from '../sim/fire';
import { sendersPast } from '../sim/quiet';
import type { Need } from '../sim/types';
import { leavesOf } from '../view/beautyMap';
import { askedNow, bestQuality, wantedBy } from '../view/plans';
import type { Lens } from '../view/view';
import { $, html, onAction, paint, setHidden } from './dom';
import { housesWant } from './elite';
import { game, redrawMarks } from './game';
import { svg } from './icons';
import { showInfo } from './info';
import { closeLedger } from './ledger';
import { showBuilding } from './look';

/** The keys 1 to 6 choose these. */
const ALL_LENSES = ['rounds', 'errands', 'missing', 'busy', 'beauty', 'safety'] as const satisfies Lens[];
export function lensesNow() {
  const { beauty, fire } = game.town.rules;
  return ALL_LENSES.filter((lens) => (lens !== 'beauty' || beauty) && (lens !== 'safety' || fire));
}

export function refreshLenses() {
  const { lens } = game.view;
  const plans = lensesNow().map(
    (name, i) =>
      `<button class="flat" data-do="lens" data-lens="${name}" aria-pressed="${lens === name}" title="${LENS_NAMES[name]} (${i + 1})"><kbd>${i + 1}</kbd>${LENS_NAMES[name]}</button>`,
  );
  const { canUndo, undoEnds, undoGives, undoLoses } = game.town;
  const undo = undoGives === undefined ? BAR.undo : BAR.undoGives(undoGives, undoLoses);
  // Nothing is left to take back, because a giant stands where something else stood.
  const noUndo = !canUndo && undoEnds ? BAR.undoEnds(BUILDING_NAMES[undoEnds]) : '';
  const button = (what: string, name: string, key: string, off = false, why = '') =>
    `<button class="flat icon" data-do="${what}" aria-label="${name}" title="${why || `${name} (${key})`}"${off ? ' disabled' : ''}>${svg(what)}</button>`;
  paint(
    $('plans'),
    html(
      `<div>${plans.join('')}</div><div>`,
      button('left', BAR.turnLeft, 'Q'),
      button('right', BAR.turnRight, 'E'),
      // The same key has another name on a Mac.
      button('undo', undo, /Mac|iP(?:hone|ad)/.test(navigator.platform) ? '⌘Z' : 'Ctrl Z', !canUndo, noUndo),
      '</div>',
    ),
  );
  refreshLegend();
}

/** The names of the signs in the plan "Missing", and how many homes have each of them. */
function refreshLegend() {
  const { view, town } = game;
  const box = $('legend');
  const best = bestQuality(town);
  const isCarts = view.lens === 'busy' && best >= BEST_QUALITY;
  const isBeauty = view.lens === 'beauty';
  const isSafety = view.lens === 'safety';
  setHidden(box, view.lens !== 'missing' && !isCarts && !isBeauty && !isSafety);
  if (box.hidden) {
    keepRoom(0);
    return;
  }
  if (isCarts) paint(box, cartsLegend());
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
