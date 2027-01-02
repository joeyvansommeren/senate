// "Continue": the sign writer says in one line where the player was: what goes on in the town, and what comes next.
// To add something, put it in one of the two lists. The first one that has something to say is heard.

import { LOAD } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { FISHING, RHYTHMS } from '../data/land';
import { FOOD_WARNING } from '../data/story';
import {
  BACK_NEXT,
  BACK_NOW,
  BUILDING_NAMES,
  GOOD_NAMES,
  GUIDE_WORDS,
  loadsOf,
  MONTH_NAMES,
  SHORT_GOALS,
  STAGE_PLACES,
  WAITING,
  WHEAT_IN,
} from '../data/text';
import { today } from '../sim/calendar';
import { monthsLeft } from '../sim/greatWorks';
import { countPeople } from '../sim/homes';
import type { Town } from '../sim/town';
import { endOf } from '../sim/townOrder';
import type { Kind } from '../sim/types';
import { lackingGoods, runningStage } from '../sim/works';
import { ask } from './ask';
import { countOf, listOf } from './conclusions';
import { storage } from './game';

type Say = (t: Town) => string | undefined | false;
/** What stands and is finished. */
const has = (t: Town, kind: Kind) => t.state.blds.some((b) => b.kind === kind && !b.site && !b.paused);
/** Nobody plans further than this, in months. */
const SOON = 4;
/** Months from now until the first day of this month. */
const until = (t: Town, month: number) => (month - today(t).month + 12) % 12;
const isSoon = (t: Town, month: number) => until(t, month) > 0 && until(t, month) <= SOON;

const isHungry: Say = (t) => countPeople(t) > 0 && ask.foodMonths(t) < FOOD_WARNING.last && BACK_NOW.hungry;
const isPoor: Say = (t) => t.state.money < 0 && BACK_NOW.debt;
const isCutting: Say = (t) => {
  const fields = t.state.blds.flatMap(({ crop }) => (crop && crop.grown > 0 ? [crop.cut] : []));
  const cut = fields.reduce((sum, part) => sum + part, 0) / fields.length;
  if (![6, 7].includes(today(t).month) || !(cut > 0) || cut >= 1) return undefined;
  return BACK_NOW.cutting(cut < 0.35 ? WHEAT_IN.little : cut < 0.65 ? WHEAT_IN.half : WHEAT_IN.most);
};
const isWorking: Say = (t) => {
  const b = t.state.blds.find((one) => runningStage(one) && !one.paused);
  const stage = b && runningStage(b);
  if (!stage) return undefined;
  const place = STAGE_PLACES[stage.id] ?? '';
  const goods = lackingGoods(b).map(([good]) => GOOD_NAMES[good].toLowerCase());
  // First what the player can change: a street, or hands.
  const why = ask.waiting(t, b);
  if (why && why !== WAITING.stage(lackingGoods(b))) return BACK_NOW.stopped(place, why);
  // The loads of a great work come one by one. If one of them stopped it, that is the reason above.
  return goods.length && !isGreat(b.kind)
    ? BACK_NOW.waits(place, listOf(goods))
    : BACK_NOW.stage(place, Math.max(1, monthsLeft(t, b)));
};
const isBuilding: Say = (t) => {
  const kinds = new Map<Kind, number>();
  for (const { kind, site } of t.state.blds) if (site) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  const names = [...kinds].slice(0, 2).map(([kind, n]) => countOf(BUILDING_NAMES[kind], n));
  return names.length > 0 && BACK_NOW.sites(listOf(names));
};
const burns: Say = (t) => t.state.blds.some((b) => b.fire && b.staffed) && BACK_NOW.fire;

const orderComes: Say = (t) => {
  const order = t.state.freePlay?.order;
  const months = order ? endOf(order) - t.month() : 0;
  if (order?.state !== 'taken' || months <= 0 || order.sent >= order.units) return undefined;
  const month = MONTH_NAMES[(today(t).month - 1 + months) % 12];
  const loads = Math.ceil((order.units - order.sent) / LOAD);
  return BACK_NEXT.order(loadsOf(loads), GOOD_NAMES[order.good].toLowerCase(), month);
};
const harvestComes: Say = (t) => has(t, 'farm') && isSoon(t, 6) && BACK_NEXT.harvest;
const woolComes: Say = (t) => has(t, 'sheep') && isSoon(t, RHYTHMS.sheep[0].gives[0][0]) && BACK_NEXT.wool;
const beansCome: Say = (t) => {
  const month = RHYTHMS.beans.map(({ gives }) => gives[0][0]).find((one) => isSoon(t, one));
  return has(t, 'beans') && !!month && BACK_NEXT.beans(MONTH_NAMES[month - 1]);
};
const boatsGo: Say = (t) => has(t, 'landing') && isSoon(t, FISHING.months[0]) && BACK_NEXT.boats;
const goalWaits: Say = (t) => {
  const goal = ask.goals(t).find(({ main, state, now, of }) => main && state === 'open' && now < of);
  if (!goal) return;
  const label = t.state.story ? (SHORT_GOALS[goal.id] ?? goal.text) : goal.text;
  // Many goals end with a colon already, for their number in the list.
  return BACK_NEXT.goal(label.replace(/:$/, ''), GUIDE_WORDS.countOf(Math.floor(goal.now), goal.of));
};
const yearEnds: Say = (t) => !!t.state.freePlay && BACK_NEXT.january;

const NOW: Say[] = [isHungry, isPoor, isCutting, isWorking, isBuilding];
const NEXT: Say[] = [orderComes, harvestComes, woolComes, beansCome, boatsGo, goalWaits, yearEnds];
const firstOf = (list: Say[], t: Town) => {
  for (const say of list) {
    const words = say(t);
    if (words) return words;
  }
  return '';
};

/** The next words for a quiet town. The browser remembers which ones came last, or else this page does. */
let calmLast = -1;
function calmWords() {
  const kept = Number.parseInt(storage.get('calm') ?? '', 10);
  calmLast = ((Number.isNaN(kept) ? calmLast : kept) + 1) % BACK_NOW.calm.length;
  storage.set('calm', `${calmLast}`);
  return BACK_NOW.calm[calmLast];
}

/** Empty for a town that has just begun: there the guide says everything. "trouble" is the first thing that needs the
 * player, as the page "Goals and council" says it. A warm roof is urgent, and goes before the rest. */
export function welcomeSays(t: Town, trouble = '', isUrgent = false): string {
  if (t.isTest || !countPeople(t) || t.state.story?.ended) return '';
  const needs = trouble && BACK_NOW.trouble(trouble);
  const now = (isUrgent && needs) || firstOf(NOW, t) || needs || burns(t) || calmWords();
  return `${now} ${firstOf(NEXT, t)}`.trim();
}
