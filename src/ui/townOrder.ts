// The order of the year in free play: the question and the count on the panel of the sign writer, and the first part of the
// page "Goods and trade".

import { LOAD } from '../data/goods';
import { GUIDE_WORDS, loadCount, number, orderWhy, TOWN_ORDER, WINTER_WORDS } from '../data/text';
import { BARGAIN } from '../data/text/contracts';
import { buyerReply, EVENT_WORDS, GRAIN_WITHDRAWN, NEWS_WORDS } from '../data/text/events';
import { ORDERS } from '../data/townOrder';
import { today } from '../sim/calendar';
import { dealFor, signContract } from '../sim/contracts';
import { mayAnswer, newsEntries, newsOf } from '../sim/events';
import { isWinterBreak } from '../sim/levelRules';
import {
  answerOrder,
  bonusOf,
  canAnswer,
  coinsOfOrder,
  endOf,
  lessForOrder,
  needOf,
  onCarts,
  orderOfYear,
  paidFor,
  sentInTime,
  thanksIn,
} from '../sim/townOrder';
import { loadsWith, thanksAdd } from '../sim/trade';
import type { TownOrder } from '../sim/types';
import { answerButtons } from './answers';
import { sealHtml } from './coinPictures';
import { terms as contractTerms, orderChoices, winterReceipt } from './contracts';
import { asText, html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { isPageOpen } from './ledger';
import { orderDeadline, promiseDate } from './promises';
import { withdrawnPrice } from './withdrawnPrice';

const monthsLeft = (order: TownOrder) => TOWN_ORDER.monthsLeft(endOf(order) - game.town.month());
/** "2 of 4" loads. Goods on his cart count, because he took them. */
const progress = (order: TownOrder) =>
  GUIDE_WORDS.countOf(
    Math.floor((order.sent + onCarts(game.town, order)) / LOAD),
    Math.ceil(order.units / LOAD),
  );

/** Show the same four lines on the map and in the ledger. */
function terms(order: TownOrder, { less, two }: ReturnType<typeof orderChoices>) {
  const { town } = game;
  const comesOff = lessForOrder(town, order);
  const bought = comesOff > 0 ? TOWN_ORDER.bought(comesOff) : '';
  if (two)
    return contractTerms(
      town,
      order,
      [order.good === 'fish' ? TOWN_ORDER.fish : '', bought].filter(Boolean).join(' '),
    );
  const mayLeave = newsOf(town) && town.state.freePlay!.level !== 'calm';
  const all = TOWN_ORDER.offer(order.good, coinsOfOrder(order) + bonusOf(order));
  return html(
    `<p><b>${TOWN_ORDER.amount(order)}</b> ${all}</p>`,
    bought && `<p>${bought}</p>`,
    less &&
      `<p><b>${TOWN_ORDER.amount(less.pledge)}</b> ${TOWN_ORDER.less(coinsOfOrder(less.pledge), Math.round((less.inTime * 10) / LOAD) / 10)}</p>`,
    `<p>${order.state === 'refused' ? TOWN_ORDER.refused : whyOf(order)}${order.good === 'fish' && !less ? ` ${TOWN_ORDER.fish}` : ''}</p>`,
    // Who can send all of it thinks of next year. Who cannot must know what half of it costs him.
    `<p>${less && mayLeave ? NEWS_WORDS.halfOnly : TOWN_ORDER.thanks(order, thanksAdd(town, order))}</p>`,
  );
}
function question(order: TownOrder) {
  const choices = orderChoices(game.town, order);
  const { less, two } = choices;
  const buttons = html(
    `<button class="main" data-do="answer-order" data-take="yes">${two ? BARGAIN.one : less ? TOWN_ORDER.amount(order) : TOWN_ORDER.take}</button>`,
    two && `<button data-do="answer-order" data-take="two">${BARGAIN.two}</button>`,
    less && `<button data-do="answer-order" data-take="small">${TOWN_ORDER.amount(less.pledge)}</button>`,
    order.state === 'asked' && `<button data-do="answer-order">${TOWN_ORDER.refuse}</button>`,
  );
  return { body: `<b>${promiseDate(orderDeadline(order), game.town)}</b>${terms(order, choices)}`, buttons };
}

const whyOf = (order: TownOrder) => orderWhy(needOf(order), order);

/** Wait for the announcement. The trade page remains available to look ahead. */
const ready = (order: TownOrder) =>
  order.state === 'asked' && !game.town.state.freePlay?.queue.some((n) => n.key.startsWith('order-asked-'));

export function orderAsked(): { title: string; says: string; buttons: string } | undefined {
  const order = orderOfYear(game.town);
  if (!order || isPageOpen('goods') || !ready(order)) return;
  const title = TOWN_ORDER.asks(order);
  const { body, buttons } = question(order);
  return {
    title,
    says: `<section class="writer terms" data-key="order-asked"><h2>${title}</h2>${body}</section>`,
    buttons,
  };
}
/** One line that opens the trade page: an order that was taken, or a question that waits behind something more urgent. */
export function orderLine(): string {
  const order = orderOfYear(game.town);
  if (!order || isPageOpen('goods') || (order.state !== 'taken' && !ready(order))) return '';
  const isTaken = order.state === 'taken';
  return html(
    `<section class="goals" data-key="order-${order.state}"><button class="fold" data-do="page" data-page="goods">`,
    `<span>${isTaken ? TOWN_ORDER.short(order) : TOWN_ORDER.asks(order)}</span>`,
    `<small>${isTaken ? `${progress(order)} · ` : ''}${promiseDate(orderDeadline(order), game.town)}</small>`,
    `${svg('next', 16)}</button></section>`,
  );
}

/** The first part of the trade page: the order of the year, and what other towns sent word of. */
export const newsSection = () =>
  html(
    orderSection(),
    priceNote(),
    newsEntries(game.town)
      .map(({ id, facts }) => {
        const { title, says, so, answers } = EVENT_WORDS[id];
        return `<section class="year-order"><h2>${title(facts)}</h2><p>${says(facts)}</p><p><b>${so(facts)}</b></p>${answers && mayAnswer(game.town, id) ? answerButtons(id, answers) : ''}</section>`;
      })
      .join(''),
  );

/** Empty when there is nothing to do or to know. */
function orderSection(): string {
  const { town } = game;
  const order = orderOfYear(town);
  if (!order) return '';
  const section = (...body: string[]) =>
    html(`<section class="year-order"><h2>${TOWN_ORDER.title}</h2>`, ...body, '</section>');
  if (order.state === 'asked' || (order.state === 'refused' && canAnswer(town))) {
    const { body, buttons } = question(order);
    return html(
      `<section class="year-order"><h2>${TOWN_ORDER.asks(order)}</h2>${body}`,
      `<div class="buttons">${buttons}</div></section>`,
    );
  }
  if (order.state === 'taken') return section(takenHtml(order), winterReceipt(town, order));
  // With news the entry stays until the next one: what was sent, what was paid, and what the buyer said.
  if (newsOf(town)) return section(settledHtml(order), winterReceipt(town, order), thanksHtml(order));
  const thanks = thanksHtml(order);
  return thanks && section(thanks);
}

function settledHtml(order: TownOrder) {
  const { state, units, sent } = order;
  const what = `<p><b>${TOWN_ORDER.short(order)}</b></p>`;
  if (state === 'refused') return html(what, `<p class="dim">${NEWS_WORDS.refused}</p>`);
  // What left the town and what was paid, and never what they asked for.
  const settled = NEWS_WORDS.settled(loadCount(sent), loadCount(units), number(Math.round(paidFor(order))));
  const onRoad = onCarts(game.town, order);
  return html(
    what,
    `<p>${settled}</p>`,
    onRoad > 0 && `<p>${NEWS_WORDS.onRoad(loadCount(onRoad))}</p>`,
    `<p>${buyerReply(order, onRoad)}</p>`,
  );
}
function thanksHtml(order: TownOrder) {
  const { town } = game;
  const thanks = thanksIn(order, today(town).year);
  if (!thanks) return '';
  const { partner, good } = thanks;
  const words = TOWN_ORDER.thanksNow(
    thanks,
    loadsWith(town, partner, good, 'sell') - thanksAdd(town, thanks),
    loadsWith(town, partner, good, 'sell'),
  );
  return `<p>${words}${isWinterBreak(town) ? ` ${WINTER_WORDS.carts}` : ''}</p>`;
}

function takenHtml(order: TownOrder) {
  const { town } = game;
  const inTime = sentInTime(town, order);
  const isSlow = inTime < order.units - ORDERS.forgives;
  return html(
    `<p><b>${TOWN_ORDER.short(order)}</b> · ${promiseDate(orderDeadline(order), game.town)}. ${monthsLeft(order)}.</p>`,
    !dealFor(town, order) && `<p>${whyOf(order)}</p>`,
    order.smaller && `<p>${TOWN_ORDER.ordinary}</p>`,
    `<p>${TOWN_ORDER.sent(loadCount(order.sent), loadCount(onCarts(town, order)))}</p>`,
    isSlow
      ? `<p class="waits">${svg('wait', 16)}${TOWN_ORDER.tooSlow(inTime / LOAD, order.units / LOAD)}</p>`
      : `<p class="dim">${TOWN_ORDER.inTime}</p>`,
    // Our answer went out with it.
    sealHtml(),
  );
}

onAction({
  'answer-order': (button) => {
    const { take } = button.dataset;
    if (take === 'two') signContract(game.town);
    else answerOrder(game.town, !!take, take === 'small');
    commands.refresh();
  },
});
function priceNote() {
  const reason = withdrawnPrice(game.town)?.reason;
  return (
    reason &&
    `<section class="year-order withdrawn"><h2>${GRAIN_WITHDRAWN.title}</h2><p>${asText(reason)}</p></section>`
  );
}
