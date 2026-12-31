// Events: things that happen on a date or when the town is ready for them. runList() also serves free play.
import { EPISODES } from '../../data/episodes';
import { DEBT, WEDDING } from '../../data/episodes/one';
import type { EventDef } from '../../data/episodes/script';
import { ORDER } from '../../data/episodes/two';
import { LOAD } from '../../data/goods';
import { PEOPLE_PER_FLOOR, SETTLE_MONTHS } from '../../data/homes';
import { CREDIT } from '../../data/rules';
import { DEBT_SPARE, DEBT_WARNINGS, FOOD_WARNING, MONEY_WARNING } from '../../data/story';
import {
  BEAM_NAMES,
  type BeamName,
  countLine,
  EVENT_LINES,
  type Line,
  type LineNumbers,
} from '../../data/text/story';
import { WORKS } from '../../data/works';
import { floorsOfFields } from '../food';
import { stockOf } from '../goods';
import type { Bld, Notice } from '../types';
import { type Facts, kindsOf, type Scene } from './facts';
import { addNotice, noticeWords, type Voice } from './wall';

type EventId = keyof typeof EVENT_LINES;

const debtMonths = ({ story, t }: Facts) =>
  story.debt ? story.debt.due - t.month() : Number.POSITIVE_INFINITY;
const debtIn = (f: Facts, months: number) => debtMonths(f) > 0 && debtMonths(f) <= months;
const orderIsOpen = (f: Facts) => !!f.story.order && (f.story.goals.order ?? 'open') === 'open';
/** The name on the beam, if it is one that has a line. */
const beamOf = (f: Facts) => {
  const name = kindsOf(f.t, 'temple')[0]?.work?.name;
  return name && name in BEAM_NAMES ? (name as BeamName) : undefined;
};
const channelIsWet = (b: Bld) => b.kind === 'conduit' && (b.work?.done ?? 0) > 0;

/** An event without a rule here only waits for its date. */
const WHEN: { [id in EventId]?: (f: Facts) => boolean } = {
  arrival: (f) => f.homes.length > 0,
  smoke: (f) => !f.story.cracked && f.t.state.blds.some((b) => b.fire),
  crack: (f) => f.story.cracked,
  fifty: (f) => f.people >= 50,
  vine: (f) => f.homes.some((b) => b.q >= 1 && b.calm >= SETTLE_MONTHS),
  gravel: (f) => f.t.state.roads.some((road) => road >= 2),
  twoKilns: (f) => kindsOf(f.t, 'kiln').some((b) => !b.site && b.staffed),
  canPay: (f) => !!f.story.debt && debtMonths(f) > 0 && f.money >= DEBT.coins + DEBT_SPARE && f.monthsIn >= 3,
  wedding: ({ month, story }) =>
    !story.order &&
    !story.ended &&
    story.delivered > 0 &&
    month >= WEDDING.comesIn[0] &&
    month <= WEDDING.comesIn[1],
  weddingMet: (f) => f.story.goals.wedding === 'done',
  weddingMissed: (f) => f.story.goals.wedding === 'lost',
  debtYear: (f) => debtIn(f, DEBT_WARNINGS.year),
  debtQuarter: (f) => debtIn(f, DEBT_WARNINGS.quarter),
  debtLast: (f) => debtIn(f, DEBT_WARNINGS.last),
  debtLate: (f) => !!f.story.debt && debtMonths(f) <= 0,

  harvest: (f) => kindsOf(f.t, 'farm').length > 0,
  noFarm: (f) => !kindsOf(f.t, 'farm').length,
  orderSoon: orderIsOpen,
  orderMet: (f) => f.story.goals.order === 'done',
  orderMissed: (f) => f.story.goals.order === 'lost',
  firstBread: (f) => stockOf(f.t, 'bread') > 0,
  channel: (f) => !f.conduit && f.t.state.blds.some(channelIsWet),
  platform: (f) => f.temple === 2,
  walls: (f) => f.temple === 3,
  roof: (f) => f.temple === 4,
  beam: (f) => f.temple >= WORKS.temple.length && !!beamOf(f),
  bigTown: (f) => f.year > 1 && f.people > floorsOfFields(f.t) * PEOPLE_PER_FLOOR,
  countSoon: (f) => !f.story.ended,
  cerialia: (f) => f.temple >= 1,
  feast: (f) => f.temple >= WORKS.temple.length,

  foodFirst: (f) => f.people > 0 && f.food <= FOOD_WARNING.first,
  foodLast: (f) => f.people > 0 && f.food < FOOD_WARNING.last,
  credit: (f) => f.money < 0,
  locked: (f) => f.money < CREDIT,
  nearRuin: (f) => f.money < MONEY_WARNING.last,
};
/** What an event changes in the story. */
const EFFECT: { [id in EventId]?: (f: Facts) => void } = {
  wedding: ({ story }) => {
    story.order = { units: WEDDING.loads * LOAD, sent: 0, due: story.began + WEDDING.due };
  },
};
/** When this is true the event may happen again. */
const AGAIN: { [id in EventId]?: (f: Facts) => boolean } = {
  foodFirst: (f) => f.food > FOOD_WARNING.clear,
  foodLast: (f) => f.food > FOOD_WARNING.clear,
  credit: (f) => f.money > MONEY_WARNING.clear,
  locked: (f) => f.money > MONEY_WARNING.clear,
  nearRuin: (f) => f.money > MONEY_WARNING.clear,
};

export const numbersOf = (f: Facts): LineNumbers => ({
  year: f.year,
  people: f.people,
  food: f.food,
  roof: f.temple >= WORKS.temple.length - 1,
  orderLeft: Math.max(0, ORDER.loads * LOAD - (f.story.order?.sent ?? 0)),
  orderSent: f.story.order?.sent ?? 0,
  beam: beamOf(f) ?? 'you',
});

/** These lines speak about the town of this moment. If the moment is over before one is painted, it is dropped. */
const OF_THE_MOMENT: EventId[] = [
  'foodFirst',
  'foodLast',
  'credit',
  'locked',
  'nearRuin',
  'canPay',
  'noFarm',
  'orderSoon',
  'smoke',
  'channel',
  'platform',
  'walls',
];
/** May this notice still be shown, or has the town changed? */
export function isStillTrue(f: Facts, { key }: Notice) {
  const id = OF_THE_MOMENT.find((id) => id === key);
  return !id || (WHEN[id]?.(f) ?? true);
}

/** The words of a notice at this moment. The months of food are those of the top bar, also when the notice waited. */
export function wordsNow(f: Facts, { key, text }: Notice): string {
  return key === 'foodFirst' && f.food <= FOOD_WARNING.first
    ? EVENT_LINES.foodFirst(numbersOf(f))
    : noticeWords(text);
}

export interface EventRules<Id extends string> {
  list: EventDef<Id>[];
  /** An event without a rule here only waits for its date. */
  when: (id: Id) => boolean;
  /** When this is true the event may happen again. */
  again: (id: Id) => boolean;
  /** Its words, and the place for "Show me". */
  say: (id: Id) => { text: string; place?: number };
  /** What it changes. */
  effect?: (id: Id) => void;
}
/** Each event happens once, or once a year, or again after all was well for a while. */
export function runList<Id extends string>(
  { t, month: nowMonth, year: nowYear }: Scene,
  voice: Voice,
  { list, when, again, say, effect }: EventRules<Id>,
) {
  for (const { id, kind, month, year, yearly } of list) {
    const key = yearly ? `${id}-${nowYear}` : id;
    if (voice.seen.includes(key)) {
      if (again(id)) voice.seen = voice.seen.filter((other) => other !== key);
      continue;
    }
    if ((month && month !== nowMonth) || (year && year !== nowYear) || !when(id)) continue;
    voice.seen.push(key);
    effect?.(id);
    const { text, place } = say(id);
    addNotice(t, voice, kind, key, text, place);
  }
}
/** Drops what is no longer true. It may come back when it is true again. */
export function dropOld(voice: Voice, isTrue: (notice: Notice) => boolean) {
  const old = voice.queue.filter((notice) => !isTrue(notice));
  if (!old.length) return;
  voice.queue = voice.queue.filter((notice) => !old.includes(notice));
  voice.seen = voice.seen.filter((key) => !old.some((notice) => notice.key === key));
}

export function runEvents(f: Facts) {
  dropOld(f.story, (notice) => isStillTrue(f, notice));
  runList(f, f.story, {
    list: EPISODES[f.story.episode].events,
    when: (id) => WHEN[id]?.(f) ?? true,
    again: (id) => AGAIN[id]?.(f) ?? false,
    say: (id) => {
      const line: Line = EVENT_LINES[id];
      return { text: typeof line === 'string' ? line : line(numbersOf(f)) };
    },
    effect: (id) => EFFECT[id]?.(f),
  });
}

/** The first look in the month of the count: true once a year. */
export function isCountDay({ story, month, year }: Facts) {
  const key = `count-${year}`;
  const { counts } = EPISODES[story.episode];
  if (!counts || story.ended || month !== counts.month || story.seen.includes(key)) return false;
  story.seen.push(key);
  return true;
}
export function missedCount(f: Facts) {
  addNotice(f.t, f.story, 'important', `count-${f.year}`, countLine(numbersOf(f)));
}
