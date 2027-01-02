// The table of "Goods and trade" in free play. One good, one order: the town sells what is over a number, or buys when it
// has less. A row opens and shows who buys and who sells. The number is always what stays at home.
import { BEDS } from '../data/bigTown';
import { firstOrder, LOAD } from '../data/goods';
import {
  GOOD_NAMES,
  GUIDE_WORDS,
  LEDGER,
  loadCount,
  PARTNER_NAMES,
  TRADE,
  WINTER_WORDS,
  WORKPLACE,
} from '../data/text';
import { BARGAIN } from '../data/text/contracts';
import { DELIVERED } from '../data/text/trade';
import { JARS, MOST_IN_ORDER } from '../data/trade';
import { currentDeal } from '../sim/contracts';
import { deliveriesOf } from '../sim/deliveries';
import { isWinterBreak } from '../sim/levelRules';
import { nextLoadOf } from '../sim/nextLoad';
import { bedsAdd, mostExports, nextExportStep, ownGoods, priceOf, tradeRows } from '../sim/trade';
import type { Good, Partner, TradeRow } from '../sim/types';
import { ask } from './ask';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { placeRow } from './ledger';
import { priceMark, priceStrip, priceWish } from './priceStrip';
import { waitWords } from './supply';
import { goodPicture } from './workshop';

/** The good whose row is open. */
let openGood: Good | undefined;
/** The sign writer talks about this good. */
export const openRow = (good: Good) => {
  openGood = good;
};

/** Before the player says anything: so many loads stay at home, and with fewer than so many the town buys. */
const KEEP_AT_FIRST = 2;
const BUY_AT_FIRST = 6;
const firstNumber = (good: Good, way: TradeRow['way']) =>
  way === 'sell' ? KEEP_AT_FIRST : Math.min(BUY_AT_FIRST, firstOrder(good).loads);

const isOn = ({ order, way }: TradeRow) => order.kind === way;
const inLoads = (units: number) => loadCount(Math.floor(units));
/** A cart may bring half a load. */
const ofLimit = (done: number, most: number) => WORKPLACE.ofLoads(inLoads(done), inLoads(most));
const rowsOf = (good: Good) => tradeRows(game.town).filter((row) => row.good === good);

/** An arrow beside the order: what the best partner of today names, over or under the usual price. */
function bestMark(on: TradeRow[]) {
  const [{ good, way }] = on;
  const prices = on.map(({ price }) => price);
  return priceMark(way === 'sell' ? Math.max(...prices) : Math.min(...prices), priceOf(game.town, good, way));
}
/** The town may never have had it, and can still get it, has an order for it, or will make it. */
export const isTraded = (good: Good) =>
  ownGoods(game.town).includes(good) || rowsOf(good).some((row) => row.way === 'buy' || isOn(row));

export function tradeTable(goods: Good[], lastsOf: (good: Good) => string) {
  const all = tradeRows(game.town);
  const next = nextExportStep(game.town);
  const sold = all.reduce(
    (sum, { way, good, done }) => sum + (way === 'sell' && !JARS.includes(good) ? done : 0),
    0,
  );
  const head = [LEDGER.store, LEDGER.lasts, TRADE.order, TRADE.thisYear];
  return html(
    isWinterBreak(game.town) && `<p class="dim">${WINTER_WORDS.carts}</p>`,
    `<table class="trade"><thead><tr><th></th>${head.map((name) => `<th scope="col">${name}</th>`).join('')}<th></th></tr></thead><tbody>`,
    ...goods.map((good) =>
      goodRows(
        good,
        all.filter((row) => row.good === good),
        lastsOf(good),
      ),
    ),
    `</tbody><tfoot><tr><th scope="row" colspan="4"><span>${TRADE.exports(goods.some((good) => JARS.includes(good)))}</span></th><td>${ofLimit(sold, mostExports(game.town) * LOAD)}</td><td></td></tr></tfoot></table>`,
    next && `<p class="dim">${TRADE.next(next.people, next.loads)}</p>`,
  );
}

function goodRows(good: Good, rows: TradeRow[], lasts: string) {
  const { town } = game;
  const stock = ask.stockOf(town, good);
  const winter = good === 'grain' && currentDeal(town);
  const on = rows.filter((row) => (winter ? row.way === 'buy' : isOn(row)));
  const first = on.find(isOn);
  const sum = (what: 'done' | 'most') => on.reduce((all, row) => all + row[what], 0);
  const cell = (words: string, isNone = false) => `<td${isNone ? ' class="none"' : ''}>${words}</td>`;
  const cells = [
    cell(inLoads(stock), !stock),
    cell(lasts, lasts === '–'),
    cell(
      first
        ? `${TRADE[first.way](first.order.loads)}${bestMark(on.filter(isOn))}${waitMark(on.filter(isOn))}`
        : winter
          ? BARGAIN.winter
          : '–',
      !first && !winter,
    ),
    cell(on.length ? ofLimit(sum('done'), sum('most')) : ''),
  ];
  const [most] = town.state.blds
    .filter((b) => b.stock[good])
    .sort((a, b) => (b.stock[good] ?? 0) - (a.stock[good] ?? 0));
  // Nobody trades it, so its row leads to its place, as in every table.
  if (!rows.length) return placeRow(GOOD_NAMES[good], cells, most, goodPicture(good));
  const isOpen = good === openGood;
  return html(
    `<tr class="leads" data-do="open-good" data-good="${good}">`,
    `<th scope="row"><button class="go" aria-expanded="${isOpen}">${goodPicture(good)}${GOOD_NAMES[good]}</button></th>`,
    ...cells,
    `<td class="end">${svg(isOpen ? 'up' : 'down', 16)}</td></tr>`,
    isOpen && `<tr class="detail"><td colspan="6">${detail(good, rows, most?.id)}</td></tr>`,
  );
}

/** Why an order waits, and when its next load moves. */
function waitText({ partner, good }: TradeRow) {
  const next = nextLoadOf(game.town, partner, good);
  return next ? waitWords(next) : '';
}
const waitHtml = (row: TradeRow) =>
  nextLoadOf(game.town, row.partner, row.good)?.why
    ? `<p class="waits">${svg('wait', 16)}${waitText(row)}</p>`
    : `<p class="dim">${waitText(row)}</p>`;
/** On the closed row: this order waits for something that the player may want to know. Another partner may still carry it. */
function waitMark(on: TradeRow[]) {
  const all = on.map((row) => ({ row, next: nextLoadOf(game.town, row.partner, row.good) }));
  if (!all.length || all.some(({ next }) => !next?.why || next.isHere || next.isContent)) return '';
  const text = waitText(all[0].row);
  return `<i class="price-mark" role="img" aria-label="${text}" title="${text}">${svg('wait', 14)}</i>`;
}
/** In a story: does all that it wants leave before its last day? */
const deliveryHtml = (good: Good) =>
  deliveriesOf(game.town, good)
    .map(({ text, of, inTime, late, month }) => {
      const says = `${text}. ${DELIVERED(inTime, of, late, month)}`;
      return late ? `<p class="waits">${svg('wait', 16)}${says}</p>` : `<p class="dim">${says}</p>`;
    })
    .join('');
/** What would let a partner buy more. No scenario has an order of the year. */
function moreHtml(good: Good, rows: TradeRow[]) {
  const { town } = game;
  // For who takes a few loads and for who takes many it can be one load apart.
  const adds = rows.filter((row) => row.way === 'sell').map((row) => bedsAdd(town, row.partner, good));
  const [least, most] = [Math.min(...adds), Math.max(...adds)];
  const beds = BEDS.goods.includes(good) && TRADE.beds(least === most ? `${most}` : `${least} or ${most}`);
  const says = [!town.state.freePlay?.scenario && TRADE.more, beds].filter(Boolean).join(' ');
  return says && `<p class="dim">${says}</p>`;
}
function detail(good: Good, rows: TradeRow[], place: number | undefined, compact = false) {
  const winter = good === 'grain' && currentDeal(game.town);
  const first = rows.find(isOn);
  const kept = Math.max(...rows.map((row) => row.kept));
  // Said once: the town counts its loads, whoever takes them.
  const resold = rows.find((row) => row.resold)?.resold;
  const name = first && (first.way === 'sell' ? TRADE.keep : TRADE.under);
  const step = (loads: number, icon: string) =>
    `<button class="icon" data-do="trade-number" data-good="${good}" data-loads="${loads}" aria-label="${name} ${loads}"${loads < 0 || loads > MOST_IN_ORDER ? ' disabled' : ''}>${svg(icon, 16)}</button>`;
  return html(
    winter && `<p>${BARGAIN.locked(winter.partner)}</p>`,
    ...rows.map((row, i) =>
      html(
        `<label><span>${TRADE[row.way === 'sell' ? 'sellTo' : 'buyFrom'](PARTNER_NAMES[row.partner])}</span><span class="dim price">${LEDGER.price(row.price)}${row.resold?.less ? TRADE.less(row.resold.less) : ''}${priceMark(row.price, priceOf(game.town, row.good, row.way))}</span><span class="dim">${ofLimit(row.done, row.most)}</span><input type="checkbox" role="switch" data-change="trade" data-good="${good}" data-partner="${row.partner}"${isOn(row) ? ' checked' : winter && row.way === 'sell' ? ' disabled' : ''}></label>`,
        // The same words for two partners are said once, below the last one.
        isOn(row) &&
          !rows.slice(i + 1).some((later) => isOn(later) && waitText(later) === waitText(row)) &&
          waitHtml(row),
        !compact && priceStrip(row),
      ),
    ),
    !compact && resold && `<p class="dim">${TRADE.resold(resold.units)}</p>`,
    rows.some((row) => row.way === 'sell') && deliveryHtml(good),
    !compact && `<p class="dim">${TRADE.counted}</p>`,
    !compact && rows.some((row) => row.way === 'sell') && moreHtml(good, rows),
    first &&
      `<div class="limit"><span>${name}</span><div class="stepper">${step(first.order.loads - 1, 'less')}<output>${first.order.loads}</output>${step(first.order.loads + 1, 'more')}</div></div>`,
    !compact && first && priceWish(good, first.way, first.order),
    first?.way === 'sell' && kept > 0 && `<p class="dim">${TRADE.kept(inLoads(kept))}</p>`,
    place !== undefined &&
      `<button class="link" data-do="go" data-id="${place}">${svg('pin', 16)}${GUIDE_WORDS.show}</button>`,
  );
}

onAction({
  'open-good': (row) => {
    const good = row.dataset.good as Good;
    openGood = openGood === good ? undefined : good;
    commands.refresh();
  },
  trade: (input) => {
    const { town } = game;
    const good = input.dataset.good as Good;
    const partner = input.dataset.partner as Partner;
    const rows = rowsOf(good);
    const me = rows.find((row) => row.partner === partner)!;
    const isChosen = (input as HTMLInputElement).checked;
    // A blocked sale must not turn off the ordinary grain order first.
    if (isChosen && me.way === 'sell' && good === 'grain' && currentDeal(town)) return;
    const other = rows.find((row) => isOn(row) && row.way === me.way)?.order;
    const loads = other?.loads ?? firstNumber(good, me.way);
    // The town buys a good or sells it, never both. So the other way ends first.
    town.order(() => {
      if (isChosen)
        for (const row of rows)
          if (row.way !== me.way) town.setTrade(row.partner, good, { kind: 'none', loads: 0 });
      town.setTrade(partner, good, isChosen ? { ...other, kind: me.way, loads } : { kind: 'none', loads: 0 });
    });
    commands.refresh();
  },
  'trade-wish': (input) => {
    const good = input.dataset.good as Good;
    const { value } = input as HTMLInputElement;
    const when = value === 'usual' || value === 'best' ? value : undefined;
    game.town.order(() => {
      for (const row of rowsOf(good))
        if (isOn(row)) game.town.setTrade(row.partner, good, { ...row.order, when });
    });
    commands.refresh();
  },
  'trade-number': (button) => {
    const good = button.dataset.good as Good;
    game.town.order(() => {
      for (const row of rowsOf(good))
        if (isOn(row))
          game.town.setTrade(row.partner, good, { ...row.order, loads: Number(button.dataset.loads) });
    });
    commands.refresh();
  },
});

export function tradeControls() {
  if (!game.town.state.freePlay) return '';
  const all = tradeRows(game.town);
  const { town } = game;
  const seen = (good: Good) =>
    ask.stockOf(town, good) > 0 ||
    Object.values(town.state.flows[good] ?? {}).some((list) => Array.isArray(list) && list.some(Boolean)) ||
    all.some((row) => row.good === good && row.done);
  return [...new Set(all.map((row) => row.good))]
    .filter(seen)
    .sort((a, b) => Number(b === 'pottery') - Number(a === 'pottery'))
    .map((good) =>
      html(
        `<button class="flat item" data-do="open-good" data-good="${good}" aria-expanded="${openGood === good}">${goodPicture(good)}<span>${GOOD_NAMES[good]}</span>${inLoads(ask.stockOf(game.town, good))}${svg(openGood === good ? 'up' : 'down', 16)}</button>`,
        openGood === good &&
          `<div class="order-detail">${detail(
            good,
            all.filter((row) => row.good === good),
            undefined,
            true,
          )}</div>`,
      ),
    )
    .join('');
}
