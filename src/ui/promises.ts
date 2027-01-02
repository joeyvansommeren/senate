import { EVENTS } from '../data/events';
import { favourAnswerUntil } from '../data/favours';
import { COUNCIL_NAMES, COUNCIL_WORDS, GOOD_NAMES, loadCount, MONTH_NAMES, TOWN_ORDER } from '../data/text';
import { FACT as ANSWER_FACT } from '../data/text/answers';
import { COIN_WORDS } from '../data/text/coin';
import { EVENT_WORDS } from '../data/text/events';
import { FAVOUR_WORDS } from '../data/text/favours';
import { REPORT, SCREEN } from '../data/text/screen';
import { ORDERS } from '../data/townOrder';
import { annalDate } from '../sim/annals';
import { dateAt } from '../sim/calendar';
import { canStrike, coinOf } from '../sim/coin';
import { councilOf, councilPlace } from '../sim/council';
import { COUNCIL_WORKS } from '../sim/councilWorks';
import { mayAnswer, newsEntries } from '../sim/events';
import { favourIsWaiting, favourNow, favourProgress } from '../sim/favours';
import type { Town } from '../sim/town';
import { canAnswer, endOf, isSentInTime, onCarts, orderOfYear } from '../sim/townOrder';
import type { TownOrder } from '../sim/types';
import { warOf } from '../sim/war/book';
import { isAsked, isAtGate } from '../sim/war/raids';

export interface PromiseLine {
  what: string;
  subject?: 'trade' | 'money' | 'safety';
  ids?: number[];
  requested?: string;
  compact?: string;
  action: string;
  due?: number;
  before?: boolean;
  /** Nobody knows the day. */
  inMonth?: boolean;
  /** It is here already. */
  isHere?: boolean;
  delivery?: boolean;
  ready?: boolean;
}
export const orderDeadline = (order: TownOrder) =>
  order.state === 'taken'
    ? { due: endOf(order), delivery: true }
    : { due: order.due - ORDERS.dueIn + ORDERS.answerUntil, before: true };
export function promises(t: Town) {
  const list: PromiseLine[] = [];
  if (!t.state.freePlay) return list;
  const order = orderOfYear(t);
  const goods = 'data-do="page" data-page="goods"';
  if (order?.state === 'asked' && canAnswer(t)) {
    list.push({
      compact: TOWN_ORDER.short(order),
      what: SCREEN.order(
        TOWN_ORDER.asks(order),
        TOWN_ORDER.amount(order),
        GOOD_NAMES[order.good].toLowerCase(),
      ),
      ...orderDeadline(order),
      action: goods,
      subject: 'trade',
    });
  } else if (order?.state === 'taken' && !isSentInTime(t, order)) {
    const sent = loadCount(order.sent + onCarts(t, order));
    list.push({
      compact: TOWN_ORDER.short(order),
      what: SCREEN.address(TOWN_ORDER.short(order), SCREEN.sent(sent)),
      ...orderDeadline(order),
      action: goods,
      subject: 'trade',
    });
  }
  for (const { id, event, facts } of newsEntries(t)) {
    if (EVENT_WORDS[id].answers && mayAnswer(t, id))
      list.push({
        what: EVENT_WORDS[id].title(facts),
        due: event.at + EVENTS[id].offer!,
        before: true,
        action: goods,
        subject: 'trade',
      });
  }
  const favour = favourNow(t);
  if (favour && !favourIsWaiting(t)) {
    const { name, short } = FAVOUR_WORDS[favour.id];
    const before = favour.state === 'asked';
    list.push({
      what: SCREEN.address(name, short),
      due: before ? favourAnswerUntil(favour) : favour.due,
      ready: !before && favourProgress(t, favour) >= favour.wants,
      before,
      action: 'data-do="page" data-page="goals"',
    });
  }
  const council = councilOf(t);
  if (council?.state === 'asked')
    for (const ask of council.asks) list.push({ what: COUNCIL_WORDS.asks(ask), action: 'data-do="council"' });
  if (coinOf(t)?.state === 'short' && canStrike(t))
    list.push({
      what: SCREEN.address(COUNCIL_NAMES.petronius.name, COIN_WORDS.question.title),
      action: 'data-do="coin"',
      subject: 'money',
    });
  const raid = warOf(t)?.coming;
  if (raid && isAsked(t, raid))
    list.push({
      what: isAtGate(t, raid) ? ANSWER_FACT.raidHere : SCREEN.raid,
      ready: !!raid.answer,
      subject: 'safety',
      due: raid.due,
      inMonth: true,
      isHere: isAtGate(t, raid),
      action: 'data-do="page" data-page="defence"',
    });
  return list.sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
}
export function promiseDate(
  {
    due,
    before,
    delivery,
    inMonth,
    isHere,
  }: Pick<PromiseLine, 'due' | 'before' | 'delivery' | 'inMonth' | 'isHere'>,
  t?: Town,
) {
  if (due === undefined || isHere) return '';
  const month = MONTH_NAMES[(t ? dateAt(t, due) : annalDate(due)).month - 1];
  if (inMonth) return month;
  return before ? SCREEN.before(month) : delivery ? SCREEN.deliver(month) : SCREEN.day(month);
}

export function councilWorks(t: Town) {
  const council = councilOf(t);
  const list: PromiseLine[] = [];
  if (council) {
    const projects = [...(council.building ?? [])];
    const ask = council.asks[council.chosen];
    if (ask && council.state === 'taken') projects.push({ ask, made: council.made });
    for (const { ask, made } of projects) {
      if (COUNCIL_WORKS[ask.work].isDone(t, ask, made)) continue;
      if (ask.stage !== undefined && made.some((id) => (t.bld(id)?.work?.done ?? 0) > ask.stage!)) continue;
      const tile = councilPlace(t, made);
      if (tile !== undefined)
        list.push({
          ids: made,
          requested: REPORT.asked(COUNCIL_NAMES[ask.member].short),
          what: COUNCIL_WORDS.work(ask),
          action: `data-do="show-place" data-place="${tile}"`,
        });
    }
  }
  return list;
}
