// Episode 1: Cold kiln, 30 BCE.
import type { EpisodeStart, ToolName } from '../../sim/types';
import type { EventDef, GoalDef, StepDef } from './script';

export const ONE: EpisodeStart = {
  month: 3,
  year: -30,
  coins: 1000,
  grainLoads: 12,
  dry: false,
  merchant: { potteryPrice: 80, potteryLoads: 4, grainPrice: 12, grainLoads: 2 },
  policy: { harvest: 'help', buyBelow: 3, keepPottery: 0 },
};
/** The debt to the old master and the months until it is due. */
export const DEBT = { coins: 500, months: 36 };
/** A small order for the quiet months after the first sale. It comes in January of the second year, or a little later
 * when the first plates are late, and must be in Pisae before 1 June. */
export const WEDDING = { loads: 4, comesIn: [1, 3], due: 15, reward: 100 };
export const GOALS_ONE = { plainPeople: 150, potteryLoads: 10, settledHomes: 8 };

/** The free offer in the quiet months: one tile of stone in so many ticks, and the shortest and longest street. */
export const PAVING = { every: 40, least: 5, most: 24 };

/** What the first steps of the guide ask for. */
export const STEP_COUNTS_ONE = { streets: 15, plots: 6 };

/** Open from the first minute. */
export const FIRST_TOOLS: ToolName[] = ['street', 'plot', 'well', 'remove'];

export const STEPS_ONE = [
  { id: 'street', tool: 'street', place: 'gate' },
  { id: 'plots', tool: 'plot', place: 'family' },
  { id: 'well', tool: 'well', place: 'plot' },
  { id: 'food', tool: 'food', place: 'family' },
  { id: 'plain', extras: ['round'], place: 'food' },
  { id: 'clay', tool: 'claypit', place: 'clay' },
  { id: 'wood', tool: 'forester', place: 'wood' },
  { id: 'store', tool: 'store', place: 'family' },
  { id: 'firing', place: 'family' },
  { id: 'sale', extras: ['kiln'], place: 'gate' },
  { id: 'grow' },
] as const satisfies StepDef[];

/** Months are those of the calendar: the episode begins in March of year 1. */
export const EVENTS_ONE = [
  { id: 'arrival', kind: 'news' },
  { id: 'smoke', kind: 'news' },
  { id: 'crack', kind: 'important' },
  { id: 'fifty', kind: 'news' },
  { id: 'vine', kind: 'news' },
  { id: 'gravel', kind: 'news' },
  { id: 'twoKilns', kind: 'news' },
  { id: 'canPay', kind: 'news' },
  { id: 'wedding', kind: 'important', year: 2 },
  { id: 'weddingMet', kind: 'important' },
  { id: 'weddingMissed', kind: 'important' },
  { id: 'debtYear', kind: 'important' },
  { id: 'debtQuarter', kind: 'important' },
  { id: 'debtLast', kind: 'important' },
  { id: 'debtLate', kind: 'important' },
  // What the valley hears from Rome. All of it happened.
  { id: 'antony', kind: 'news', year: 1, month: 10 },
  { id: 'saturnalia', kind: 'news', year: 1, month: 12 },
  { id: 'janus', kind: 'news', year: 2, month: 1 },
  { id: 'triumph', kind: 'news', year: 2, month: 8 },
  { id: 'census', kind: 'news', year: 3, month: 4 },
] as const satisfies EventDef[];

/** Stands in the list from the day of the order on. It is no lamp on the plate. */
export const WEDDING_GOAL = {
  id: 'wedding',
  main: false,
  measure: 'orderLoads',
  of: WEDDING.loads,
  reward: WEDDING.reward,
  until: 'order',
  asked: true,
} as const satisfies GoalDef;

export const GOAL_LIST_ONE = [
  { id: 'plainPeople', main: true, measure: 'plainPeople', of: GOALS_ONE.plainPeople },
  { id: 'pottery', main: true, measure: 'potteryLoads', of: GOALS_ONE.potteryLoads },
  { id: 'debt', main: false, measure: 'debtPaid', of: 1, until: 'debt' },
  { id: 'settled', main: false, measure: 'settledHomes', of: GOALS_ONE.settledHomes },
] as const satisfies GoalDef[];
