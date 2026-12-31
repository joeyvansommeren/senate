// Players of the scenarios. Each is the Steward of free play with a plan of his own: when he pays, what he answers, and
// what he lives from. They use only what a player has on the screen.

import { LOAD } from '../../src/data/goods';
import { mapOf } from '../../src/data/maps';
import type { ScenarioDef } from '../../src/data/scenarios/form';
import { MONTH } from '../../src/data/year';
import {
  bookOf,
  letterNow,
  missedScenarioCount,
  nextPayment,
  scenarioReport,
  whyNotAnswer,
} from '../../src/sim/scenario';
import { buildScenario } from '../../src/sim/scenarioTown';
import type { Town } from '../../src/sim/town';
import type { Good, Partner, TradeOrder } from '../../src/sim/types';
import { followGuide } from './followGuide';
import { LOCAL_PLANS } from './localStories';
import { WATER_PLANS } from './shortWalk';
import { varied } from './starts';
import { Steward, TRADES, type Trade, type Ways } from './steward';

export interface ScenarioPlan {
  name: string;
  /** What a test expects of him. */
  wins?: boolean;
  trade: Trade;
  ways?: Partial<Ways>;
  /** The answer to each letter. Without one he takes the last answer that he can give. */
  answers: Record<string, string>;
  /** One local decision before the usual work of the town. True when it took this turn. */
  act?: (t: Town) => boolean;
  /** Orders for the partners, from the first day. */
  orders?: [Partner, Good, TradeOrder][];
  /** The month from which he wants the street back. */
  buysStreet?: number;
  /** He pays a part when so many coins stay in the chest. Without it he never pays. */
  keeps?: number;
  /** He takes the homes in the street of the lender away, and builds others. */
  emptiesStreet?: boolean;
  /** The first month in which he pays. */
  paysFrom?: number;
  /** From this month on he builds nothing new, and saves for the loan. */
  savesFrom?: number;
  /** From this month on he keeps so many coins ready: he has heard that somebody will ask for them. */
  ready?: { from: number; until: number; coins: number };
  /** He gives no further orders after the first day. */
  isIdle?: boolean;
  /** No plan of his own. Read the current task and the marks on the homes. */
  byGuide?: boolean;
}

const CAREFUL: ScenarioPlan = {
  name: 'careful',
  wins: true,
  byGuide: true,
  trade: { name: 'none', food: [], earns: [] },
  answers: {},
};

/** "Two ships of Cominius are late." */
const HEARD_IN_JULY = { from: 40, until: 44, coins: 550 };
/** For a scenario that has no players of its own yet: one who builds, one who saves early, and one who does nothing. */
export const USUAL_PLANS: ScenarioPlan[] = [
  { name: 'builder', trade: TRADES.mixed, answers: {}, keeps: 300 },
  {
    name: 'saver',
    trade: TRADES.wheat,
    ways: { people: 600, wantsComfort: false },
    answers: {},
    savesFrom: 36,
    keeps: 150,
  },
  { name: 'idle', trade: TRADES.wheat, answers: {}, isIdle: true },
];
export const PLANS: Record<string, ScenarioPlan[]> = {
  ...LOCAL_PLANS,
  'the-second-handle': WATER_PLANS,
  creditor: [
    {
      name: 'landlord',
      wins: true,
      trade: TRADES.wheat,
      ways: { people: 600, wantsComfort: false },
      answers: { list: 'strike', offer: 'wait' },
      buysStreet: 0,
      paysFrom: 36,
      savesFrom: 36,
      keeps: 150,
    },
    {
      name: 'payer',
      wins: true,
      trade: TRADES.wheat,
      ways: { people: 600, wantsComfort: false },
      answers: { list: 'wait', offer: 'pay', knock: 'welcome' },
      savesFrom: 30,
      keeps: 600,
      ready: HEARD_IN_JULY,
    },
    {
      name: 'emptier',
      wins: true,
      trade: TRADES.mixed,
      ways: { people: 600, wantsComfort: false },
      answers: { list: 'wait', offer: 'pay', knock: 'refuse' },
      emptiesStreet: true,
      paysFrom: 18,
      savesFrom: 18,
      keeps: 150,
      ready: HEARD_IN_JULY,
    },
    // He builds and builds, and thinks that six years are long.
    { name: 'builder', trade: TRADES.mixed, answers: {} },
    { name: 'careless', trade: TRADES.wheat, answers: {}, isIdle: true },
  ],
  'bread-for-rome': [
    {
      name: 'farmer',
      wins: true,
      trade: { name: 'fields', food: ['farm', 'farm'], earns: ['quay', 'landing', 'landing', 'kiln'] },
      ways: { people: 350, wantsComfort: false },
      answers: { walkers: 'come', night: 'all' },
      orders: [
        ['pisae', 'grain', { kind: 'sell', loads: 10 }],
        ['pisae', 'fish', { kind: 'sell', loads: 0 }],
        // Coins become beans, and the grain can go.
        ['cortona', 'beans', { kind: 'buy', loads: 4 }],
      ],
    },
    {
      name: 'fisher',
      wins: true,
      trade: {
        name: 'boats',
        food: ['landing', 'landing', 'landing'],
        earns: ['quay', 'kiln', 'landing', 'kiln'],
      },
      ways: { people: 350, wantsComfort: false },
      answers: { walkers: 'no', night: 'half' },
      orders: [
        ['pisae', 'fish', { kind: 'sell', loads: 0 }],
        ['cortona', 'grain', { kind: 'buy', loads: 10 }],
        ['cortona', 'beans', { kind: 'buy', loads: 4 }],
      ],
    },
    // He sends what is left over, and never asks why so little is left.
    {
      name: 'builder',
      trade: { name: 'pots first', food: ['farm'], earns: ['kiln', 'landing', 'quay'] },
      ways: { people: 600 },
      answers: {},
      orders: [['pisae', 'fish', { kind: 'sell', loads: 0 }]],
    },
    { name: 'careless', trade: TRADES.wheat, answers: {}, isIdle: true },
  ],

  'the-mark': [
    // Plain homes, and every plate goes to the boats.
    {
      name: 'potter',
      wins: true,
      trade: { name: 'pots', food: ['farm', 'landing', 'landing'], earns: ['quay', 'kiln', 'kiln', 'kiln'] },
      ways: { people: 510, wantsComfort: false, plotTurn: 2, staysPlain: true },
      answers: { days: 'none', thin: 'break', lamp: 'keep', dear: 'send', whose: 'his' },
      orders: [['pisae', 'pottery', { kind: 'sell', loads: 0 }]],
    },
    {
      name: 'fisher',
      wins: true,
      trade: { name: 'boats', food: ['landing', 'landing', 'landing'], earns: ['quay', 'kiln'] },
      ways: { people: 510, wantsComfort: false, plotTurn: 2, staysPlain: true },
      answers: { days: 'some', thin: 'leave', lamp: 'pay', dear: 'trader', whose: 'both' },
      orders: [
        ['pisae', 'pottery', { kind: 'sell', loads: 0 }],
        ['pisae', 'fish', { kind: 'sell', loads: 1 }],
        ['cortona', 'beans', { kind: 'buy', loads: 4 }],
      ],
    },
    {
      name: 'shepherd',
      wins: true,
      trade: { name: 'wool', food: ['farm', 'landing'], earns: ['quay', 'sheep', 'kiln', 'sheep'] },
      ways: { people: 510, wantsComfort: false, plotTurn: 2, staysPlain: true },
      answers: { dear: 'keep', whose: 'ours' },
      orders: [
        ['pisae', 'pottery', { kind: 'sell', loads: 0 }],
        ['pisae', 'wool', { kind: 'sell', loads: 0 }],
      ],
    },
    { name: 'reader', wins: true, byGuide: true, trade: { name: 'none', food: [], earns: [] }, answers: {} },
    // Decent homes first. His own tables eat the plates.
    {
      name: 'host',
      trade: { name: 'pots', food: ['farm', 'landing', 'landing'], earns: ['quay', 'kiln', 'kiln', 'kiln'] },
      ways: { people: 510, wantsComfort: false, plotTurn: 2 },
      answers: {},
      orders: [['pisae', 'pottery', { kind: 'sell', loads: 0 }]],
    },
    // He digs clay, cuts wood and lets the first kiln do the rest.
    {
      name: 'one kiln',
      wins: false,
      trade: { name: 'one', food: ['farm'], earns: ['quay'] },
      ways: { people: 240, wantsComfort: false, staysPlain: true },
      answers: {},
      orders: [['pisae', 'pottery', { kind: 'sell', loads: 0 }]],
    },
    {
      name: 'careless',
      wins: false,
      trade: TRADES.wheat,
      answers: {},
      isIdle: true,
      orders: [['pisae', 'pottery', { kind: 'sell', loads: 0 }]],
    },
  ],

  'bottom-of-a-bowl': [
    CAREFUL,
    {
      name: 'yard',
      wins: true,
      trade: { name: 'pots', food: ['farm', 'farm'], earns: ['kiln', 'kiln', 'kiln'] },
      ways: { people: 500, wantsComfort: false, plotTurn: 2 },
      answers: { stamp: 'old', jars: 'sell', shelves: 'paid', copy: 'clay' },
    },
    {
      name: 'oak grove',
      wins: true,
      trade: { name: 'pork', food: ['pigs', 'beans', 'farm'], earns: ['kiln', 'kiln', 'kiln'] },
      ways: { people: 600, wantsComfort: false, plotTurn: 2 },
      answers: { stamp: 'new', jars: 'keep', shelves: 'school', copy: 'shard' },
    },
    // The family kiln keeps trading. Nobody builds the other potters a kiln.
    {
      name: 'careless',
      trade: TRADES.wheat,
      answers: {},
      isIdle: true,
      orders: [['pisae', 'pottery', { kind: 'sell', loads: 2 }]],
    },
  ],
  'long-table': [
    CAREFUL,
    {
      name: 'shore',
      wins: true,
      trade: { name: 'fish', food: ['landing', 'landing', 'landing', 'landing'], earns: ['quay', 'kiln'] },
      ways: { people: 510, wantsComfort: false },
      answers: { places: 'eight', cups: 'fish', shade: 'cover', stool: 'keep' },
    },
    {
      name: 'inland',
      wins: true,
      trade: { name: 'grain', food: ['farm', 'farm', 'beans', 'pigs'], earns: ['kiln', 'sheep', 'weaver'] },
      ways: { people: 650, wantsComfort: false, plotTurn: 1 },
      answers: { places: 'none', cups: 'name', shade: 'inside', stool: 'sell' },
    },
    // Invitations alone cannot house the four families.
    { name: 'careless', trade: TRADES.wheat, answers: { places: 'four' }, isIdle: true },
  ],
  'cook-at-the-far-end': [
    CAREFUL,
    {
      name: 'nets',
      wins: true,
      trade: {
        name: 'fish',
        food: ['landing', 'landing', 'landing', 'landing'],
        earns: ['landing', 'landing', 'landing', 'landing'],
      },
      ways: { people: 290, wantsComfort: false },
      answers: { term: 'early', supper: 'send', chalk: 'own' },
      orders: [
        ['pisae', 'fish', { kind: 'sell', loads: 0 }],
        ['pisae', 'beans', { kind: 'sell', loads: 0 }],
        ['cortona', 'grain', { kind: 'buy', loads: 12 }],
      ],
    },
    {
      name: 'beans',
      wins: true,
      trade: {
        name: 'huts',
        food: ['beans', 'farm', 'pigs', 'pigs', 'pigs'],
        earns: ['beans', 'farm', 'pigs', 'pigs', 'pigs'],
      },
      ways: { people: 310, wantsComfort: false },
      answers: { term: 'late', supper: 'send', chalk: 'share' },
      orders: [
        ['pisae', 'beans', { kind: 'sell', loads: 0 }],
        ['pisae', 'pork', { kind: 'sell', loads: 0 }],
        ['pisae', 'fish', { kind: 'sell', loads: 0 }],
        ['pisae', 'grain', { kind: 'sell', loads: 7 }],
      ],
    },
    // More of the one thing Chreste already has.
    {
      name: 'careless',
      trade: TRADES.wheat,
      answers: {},
      isIdle: true,
      orders: [['pisae', 'grain', { kind: 'sell', loads: 4 }]],
    },
  ],
};

/** He never has so many coins, so he never buys what can wait. */
const SAVED = 100_000;

export interface Played {
  town: Town;
  report: NonNullable<ReturnType<typeof scenarioReport>> | null;
  /** Every month: coins, what is left of the loan, and loads of food that were sent. */
  months: { month: number; coins: number; left: number; sent: number }[];
  log: string[];
}

/** "start" 0 is the play that all tests know. With another one the next houses have other numbers, so ties fall another way, and he
 * looks at his town at another hour of the day, both from the first day on. */
export function playScenario(
  def: ScenarioDef,
  plan: ScenarioPlan,
  start = 0,
  previous?: Town,
  onMonth?: (t: Town) => void,
  observe?: (town: Town) => void,
): Played {
  const { town, problems } = buildScenario(def, previous);
  if (problems.length) throw new Error(problems.join('\n'));
  varied(town, start);
  const player = new Steward(mapOf(def.map), plan.trade, plan.ways);
  const [left, top, right, bottom] = def.loan?.street ?? [0, 0, -1, -1];
  const isHis = ([x, y]: [number, number]) => x >= left && x <= right && y >= top && y <= bottom;
  player.takeOver(town, (spot) => !plan.emptiesStreet || !isHis(spot));
  while (town.state.freePlay!.card >= 0) town.nextCard();
  if (plan.emptiesStreet)
    for (const { kind, x, y } of [...town.state.blds])
      if (kind === 'plot' && isHis([x, y])) town.remove(y * town.map.size + x);
  for (const order of plan.orders ?? []) {
    const why = town.setTrade(...order);
    if (why) throw new Error(`${plan.name}: ${why}`);
  }
  const months: Played['months'] = [];
  const log: string[] = [];
  const say = (what: string) => log.push(`${town.month()} ${what}`);
  const read = plan.byGuide && followGuide(player, say);
  while (!scenarioReport(town) && !town.state.freePlay!.ruined && town.month() <= def.months) {
    const letter = letterNow(town);
    if (letter) {
      const free = letter.choices.filter((choice) => !whyNotAnswer(town, choice));
      // The careful reader keeps his food and declines new deals, whichever button comes first.
      const choice = read
        ? free.find(({ does }) => !does.coins && !does.food && !does.families && !does.ends)
        : free.find(({ id }) => id === plan.answers[letter.id]);
      const wanted = choice ?? free.at(-1);
      if (!town.answerLetter(wanted?.id))
        throw new Error(
          `No answer works for the letter "${letter.id}". Give it one answer that costs nothing.`,
        );
      say(`${letter.id}: ${wanted?.id ?? 'read'}`);
      continue;
    }
    if (town.state.tick % MONTH === 0)
      months.push({
        month: town.month(),
        coins: Math.round(town.state.money),
        left: bookOf(town)!.loan?.left ?? 0,
        sent: Math.floor(Object.values(bookOf(town)!.sent).reduce((sum, units) => sum + units, 0) / LOAD),
      });
    const { pause } = player.ways;
    const looks = town.state.tick % pause === (start * 37) % pause;
    if (looks) observe?.(town);
    if (looks && read) read();
    else if (looks && !plan.isIdle && !plan.act?.(town)) {
      if (town.month() >= (plan.savesFrom ?? Number.POSITIVE_INFINITY))
        Object.assign(player.ways, { wantsComfort: false, people: 0, reserve: SAVED });
      const { ready } = plan;
      const isReady = ready && town.month() >= ready.from && town.month() <= ready.until;
      const keeps = Math.max(plan.keeps ?? 0, isReady ? ready.coins : 0);
      const { money } = town.state;
      const price = def.loan?.streetCosts ?? 0;
      const wantsStreet = bookOf(town)!.loan?.holdsStreet && plan.buysStreet !== undefined;
      if (wantsStreet && town.month() >= plan.buysStreet! && money >= price + 100) {
        if (!town.buyStreet()) say('buys the street');
      } else if (
        !wantsStreet &&
        plan.keeps !== undefined &&
        town.month() >= (plan.paysFrom ?? 0) &&
        nextPayment(town)
      ) {
        if (money >= nextPayment(town) + keeps && !town.payLoan())
          say(`pays, ${bookOf(town)!.loan!.left} left`);
        // On the last day the chest may be empty.
        else if (bookOf(town)!.ends - town.month() <= 1 && !town.payLoan()) say('pays the last');
        else player.act();
      } else player.act();
    }
    // Include a payment or a stone laid at this very tick in the monthly reading.
    if (onMonth && town.state.tick % MONTH === (start * 37) % MONTH) {
      onMonth(town);
      if (scenarioReport(town)) break;
    }
    town.step();
    town.news.length = 0;
    if (def.after && town.state.tick % MONTH === 0) {
      const missed = missedScenarioCount(town);
      if (missed) return { town, report: missed, months, log };
    }
  }
  return { town, report: scenarioReport(town), months, log };
}
