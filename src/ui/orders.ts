// The orders of a store or a granary, one sentence for each good. A click on the sentence opens it. Without a touch every
// store takes a sensible part of everything.
import { LOAD } from '../data/goods';
import { GOOD_ICONS, GOOD_NAMES, loadCount, ORDERS, WORKPLACE } from '../data/text';
import { knowsStone } from '../sim/quarryPlan';
import { storeRows } from '../sim/stores';
import type { Bld, Good, StoreOrder, StoreRow } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { keptByClay } from './visitPanel';
import { progress } from './workplace';

/** The good whose order is open. */
let openGood: Good | undefined;
export const forgetOrder = () => {
  openGood = undefined;
};

const loadsIn = (units: number) => loadCount(Math.floor(units));

/** The room that all goods of this store share. */
export function roomRow(b: Bld) {
  const all = game.town.rules.sharedRoom[b.kind];
  if (all === undefined) return '';
  const used = storeRows(game.town, b).reduce((sum, { stock }) => sum + stock, 0);
  return `<div class="long"><dt>${ORDERS.room}</dt><dd>${WORKPLACE.stock(loadsIn(used), loadCount(all))}</dd>${progress(used / all)}</div>`;
}

export function ordersHtml(b: Bld) {
  // Stone is news only to a town that cuts it.
  const rows = storeRows(game.town, b).filter(({ good }) => good !== 'stone' || knowsStone(game.town));
  if (!rows.length) return '';
  const most = game.town.rules.sharedRoom[b.kind]! / LOAD;
  return `<ul class="orders">${rows.map((row) => orderRow(b, row, most)).join('')}</ul>`;
}

const hasLimit = ({ kind }: StoreOrder) => kind === 'takes' || kind === 'fetches';

function orderRow(b: Bld, { good, order, stock, coming, promised }: StoreRow, most: number) {
  const isOpen = good === openGood;
  const isFull = hasLimit(order) && stock >= order.loads * LOAD;
  const notes = [
    isFull && stock > 0 && ORDERS.full,
    coming > 0 && ORDERS.coming(loadsIn(coming)),
    promised > 0 && ORDERS.promised(loadsIn(promised)),
    good === 'grain' && keptByClay(b),
  ].filter(Boolean);
  return html(
    `<li data-key="${good}"><button class="order" data-do="open-order" data-good="${good}" aria-expanded="${isOpen}">`,
    `${svg(GOOD_ICONS[good])}<span>${GOOD_NAMES[good]}</span><b${stock ? '' : ' class="none"'}>${loadsIn(stock)}</b>`,
    `<small>${ORDERS.says[order.kind](order.loads)}</small>${svg(isOpen ? 'up' : 'down', 16)}`,
    notes.length > 0 && `<small class="notes">${notes.join('. ')}</small>`,
    '</button>',
    isOpen && choices(b, good, order, most),
    '</li>',
  );
}

function choices(b: Bld, good: Good, order: StoreOrder, most: number) {
  const does = (kind: StoreOrder['kind'], loads: number) =>
    `data-do="order" data-id="${b.id}" data-good="${good}" data-kind="${kind}" data-loads="${loads}"`;
  const kinds = Object.keys(ORDERS.kinds) as StoreOrder['kind'][];
  const step = (by: number) => {
    const loads = order.loads + by;
    return `<button class="icon" ${does(order.kind, loads)} aria-label="${ORDERS.upTo} ${loads}"${loads < 1 || loads > most ? ' disabled' : ''}>${svg(by < 0 ? 'less' : 'more', 16)}</button>`;
  };
  return html(
    '<div class="choices"><div class="kinds">',
    ...kinds.map(
      (kind) =>
        `<button ${does(kind, Math.max(1, order.loads))} aria-pressed="${kind === order.kind}">${ORDERS.kinds[kind]}</button>`,
    ),
    '</div>',
    hasLimit(order) &&
      `<div class="limit"><span>${ORDERS.upTo}</span><div class="stepper">${step(-1)}<output>${order.loads}</output>${step(1)}</div></div>`,
    '</div>',
  );
}

onAction({
  'open-order': (button) => {
    const good = button.dataset.good as Good;
    openGood = openGood === good ? undefined : good;
    commands.refresh();
  },
  order: (button) => {
    const { id, good, kind, loads } = button.dataset;
    game.town.setOrder(Number(id), good as Good, { kind: kind as StoreOrder['kind'], loads: Number(loads) });
    commands.refresh();
  },
});
