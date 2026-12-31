// Episode 2: Bread before winter, 27 BCE.
import type { EpisodeStart, ToolName } from '../../sim/types';
import { FEAST_MONTH } from '../works';
import type { EventDef, GoalDef, StepDef } from './script';

export const TWO: EpisodeStart = {
  month: 3,
  year: -27,
  coins: 1500,
  grainLoads: 6,
  dry: true,
  merchant: { potteryPrice: 100, potteryLoads: 4, grainPrice: 30, grainLoads: 1 },
  policy: { harvest: 'help', buyBelow: 3, keepPottery: 0 },
};
/** The big order: loads, months from the start until it is due (1 October), coins as thanks. */
export const ORDER = { loads: 8, months: 7, reward: 300 };
export const GOALS_TWO = { people: 300, foodMonths: 8, templeStage: 4 };
/** The month in which the sign writer counts, and the month in which the wheat is ripe. */
export const COUNT_MONTH = 12;
export const HARVEST_MONTH = 6;

/** Homes need some months to fill, so the first step counts plots. Else the farms come too late for the harvest. */
export const STEP_COUNTS_TWO = { plots: 16, people: 300, months: 1, farms: 2 };

/** Open in March, because wheat does not wait for the guide. */
export const SPRING_TOOLS: ToolName[] = ['farm', 'granary'];

/** Steps of episode 1 that count as done. The guide comes back to one when its building is gone. */
export const BASICS = ['street', 'plots', 'well', 'food', 'clay', 'wood', 'store'] as const;

export const STEPS_TWO = [
  { id: 'families', tool: 'plot', place: 'placeA' },
  { id: 'ford', tool: 'street', place: 'ford' },
  { id: 'farms', tool: 'farm', place: 'fields' },
  { id: 'granary', tool: 'granary', place: 'fields' },
  { id: 'plates', tool: 'kiln', place: 'family' },
  { id: 'harvest', place: 'farm' },
  { id: 'bread', tool: 'bakery', place: 'granary' },
  { id: 'conduit', extras: ['shrine'], place: 'conduit' },
  { id: 'decent', tool: 'fountain', extras: ['goods'], place: 'plot' },
  { id: 'temple', tool: 'temple', place: 'temple' },
  { id: 'roof', place: 'temple' },
  { id: 'count' },
] as const satisfies StepDef[];

export const EVENTS_TWO = [
  { id: 'augustus', kind: 'news', year: 1, month: 3 },
  { id: 'dry', kind: 'important', month: 4, yearly: true },
  { id: 'harvestSoon', kind: 'important', year: 1, month: 5 },
  { id: 'harvest', kind: 'important', year: 1, month: 6 },
  { id: 'noFarm', kind: 'important', year: 1, month: 6 },
  { id: 'orderSoon', kind: 'important', year: 1, month: 8 },
  { id: 'orderMet', kind: 'important' },
  { id: 'orderMissed', kind: 'important' },
  { id: 'rain', kind: 'news', year: 1, month: 9 },
  { id: 'firstBread', kind: 'news' },
  { id: 'channel', kind: 'news' },
  { id: 'platform', kind: 'news' },
  { id: 'walls', kind: 'news' },
  { id: 'roof', kind: 'important' },
  { id: 'beam', kind: 'important' },
  { id: 'bigTown', kind: 'important' },
  { id: 'countSoon', kind: 'important', month: 11, yearly: true },
  { id: 'pantheon', kind: 'news', year: 2, month: 2 },
  { id: 'cerialia', kind: 'news', year: 2, month: 4 },
  { id: 'feast', kind: 'news', month: FEAST_MONTH, yearly: true },
] as const satisfies EventDef[];

export const GOAL_LIST_TWO = [
  { id: 'people', main: true, measure: 'people', of: GOALS_TWO.people },
  { id: 'food', main: true, measure: 'foodMonths', of: GOALS_TWO.foodMonths },
  { id: 'roof', main: true, measure: 'templeStages', of: GOALS_TWO.templeStage },
  { id: 'order', main: false, measure: 'orderLoads', of: ORDER.loads, reward: ORDER.reward, until: 'order' },
  { id: 'opening', main: false, measure: 'templeOpen', of: 1 },
] as const satisfies GoalDef[];

/** Warnings that every episode has. */
export const EVENTS_ALWAYS = [
  { id: 'foodFirst', kind: 'important' },
  { id: 'foodLast', kind: 'important' },
  { id: 'credit', kind: 'important' },
  { id: 'locked', kind: 'important' },
  { id: 'nearRuin', kind: 'important' },
] as const satisfies EventDef[];
