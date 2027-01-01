// The money of each month: taxes, wages and repairs, and what an average month brings.

import { PIECES } from '../data/beauty';
import { BREW } from '../data/beer';
import { BRICKS } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import { COIN } from '../data/coin';
import { crossingCost } from '../data/crossings';
import { PUMP } from '../data/fields';
import { CLAY_PER_MONTH, FARM, FIRING, LOAD, POTTERY_MONTHS, WOOD_PER_MONTH } from '../data/goods';
import { FISHING } from '../data/land';
import { LEVELS } from '../data/levels';
import { LEAN_SEASON, RUIN, UPKEEP_PER_YEAR, WAGE } from '../data/rules';
import { SHORE_MONTHS } from '../data/shore';
import { annualHands } from '../data/stone';
import { MONTH } from '../data/year';
import { tendGardens } from './beautyCare';
import { piecesOf } from './beautyLayout';
import { isCoinShort } from './coin';
import { note, turnCoins } from './coins';
import { crossingsOf, stride } from './crossingLine';
import { houseTax } from './elite';
import { farmYear } from './fieldWork';
import { closeBids } from './forum';
import { taxGift } from './gods';
import { closeGold, goldAhead } from './gold';
import { foodMonths, isKiln, stockOf } from './goods';
import { isPress, pressYear } from './groves';
import { countFloors } from './homes';
import { loansAhead, stepLoans } from './lenders';
import { forgiveMonth } from './levelRules';
import { balanceAhead } from './outlook';
import { paymentsAhead } from './payments';
import { paidByGuests } from './races';
import { paysLender } from './scenario';
import { askMore, stepCopper, wageNow } from './silver';
import { filledJobs, jobsOf, trouble, winterHelpers } from './staff';
import { merchantOf } from './story/merchant';
import { stepTaxes, taxPart } from './taxes';
import type { Town } from './town';
import { closeWork } from './trust';
import type { Bld } from './types';
import { isResting } from './war/book';

/** A family in the tents pays again when the roof is on. */
const taxOf = (t: Town, b: Bld) =>
  (b.house ? houseTax(b) : b.site ? 0 : (b.floors * t.rules.taxPerFloor[b.q]) / 12) * taxGift(t);
/** What the town gets. The homes in the street of a lender pay him. */
export const monthlyTax = (t: Town, b: Bld) =>
  paysLender(t, b) ? 0 : taxOf(t, b) * (isCoinShort(t) ? COIN.taxes : 1) * taxPart(t, b);
/** Coins a month that go to the lender instead. */
export const lenderTax = (t: Town) =>
  t.state.blds.reduce((sum, b) => sum + (paysLender(t, b) ? taxOf(t, b) : 0), 0);
const monthlyWages = (t: Town) =>
  (t.state.freePlay ? t.state.freePlay.pay.hands : filledJobs(t)) * wageNow(t);
export const monthlyUpkeep = (t: Town) => {
  const pieces = piecesOf(t).reduce((sum, p) => sum + PIECES[p.kind].coins, 0);
  let value =
    pieces + t.state.blds.reduce((sum, b) => sum + (isResting(t, b) ? 0 : BUILDINGS[b.kind].cost), 0);
  for (const c of crossingsOf(t))
    if (c.kind !== 'stone') value += crossingCost(c.kind, (c.to - c.from) / stride(t.map, c.from, c.to) - 1);
  return (value * upkeepRate(t)) / 12;
};
/** The part of its price that everything here costs again each year. */
export const upkeepRate = ({ state: { freePlay } }: Town) =>
  freePlay ? LEVELS[freePlay.level ?? 'roman'].upkeep : UPKEEP_PER_YEAR;
const monthlyCosts = (t: Town) => monthlyWages(t) + monthlyUpkeep(t);

/** Coins that should stay in the chest when somebody asks for something that can wait: the wages of some months. In steps of 50,
 * so that the number on a card does not change with each new family. */
export const chestOf = (t: Town) => Math.max(LEAN_SEASON, 50 * Math.ceil((4 * countFloors(t)) / 50));

/** Free play: each tick counts who is at work, so that a pause on pay day saves nothing. */
export function countWork(t: Town) {
  const { freePlay } = t.state;
  if (!freePlay) return;
  freePlay.pay.workerTicks += freePlay.pay.hands;
  const guests = paidByGuests(t);
  if (guests) freePlay.pay.guestTicks = (freePlay.pay.guestTicks ?? 0) + guests;
  if (freePlay.visits && freePlay.gardeners) tendGardens(t);
}
/** The episodes pay for everybody who is there on pay day, as they always did. */
function wagesDue(t: Town) {
  const pay = t.state.freePlay?.pay;
  if (!pay) return monthlyWages(t);
  const year = t.state.freePlay?.trust;
  const wages = ((pay.workerTicks / MONTH) * WAGE + (year ? closeWork(t, year) : 0)) * (1 + askMore(t));
  pay.workerTicks = 0;
  delete pay.guestTicks;
  return wages;
}

/** Taxes come in; wages and repairs go out. */
export function closeMonth(t: Town) {
  closeGold(t);
  for (const b of t.state.blds) t.state.money += monthlyTax(t, b);
  const upkeep = monthlyUpkeep(t);
  const wages = wagesDue(t);
  const costs = wages + upkeep;
  t.state.money -= costs;
  note(
    t,
    'taxes',
    t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0),
  );
  note(t, 'wages', -wages);
  note(t, 'upkeep', wages - costs);
  stepLoans(t);
  stepCopper(t);
  forgiveMonth(t);
  stepTaxes(t);
  closeBids(t);
  turnCoins(t);
}

/** Coins that the first of the next month takes, and the days of the year that cost something until the end of it. */
export function billsAhead(t: Town): number {
  const taxes = t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0);
  const month = taxes - monthlyCosts(t) + loansAhead(t, 1)[0];
  const days = paymentsAhead(t, 2).reduce((sum, { coins }) => sum + Math.max(0, -coins), 0);
  return Math.max(0, -month) + days;
}

/** Under this debt the game is lost, in the episodes and in free play. The panels then offer the save of 1 January. */
export const isRuined = (t: Town) => !t.isTest && t.state.money < RUIN;

/** What the town earns in a month as it is now, for the top bar. */
export function monthlyBalance(t: Town) {
  if (t.state.freePlay && !t.isTest) return balanceAhead(t);
  let earned = 0;
  for (const b of t.state.blds) {
    earned += monthlyTax(t, b);
    const { income } = BUILDINGS[b.kind];
    if (t.isTest && income && !trouble(t, b)) earned += income;
  }
  if (t.isTest) return earned - monthlyCosts(t);
  return earned + monthlyTrade(t) - monthlyCosts(t) + wagesEvenedOut(t);
}
/** Taxes less wages and repairs in an average month, before any trade. */
export const usualIncome = (t: Town) =>
  t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0) - monthlyCosts(t) + wagesEvenedOut(t);

/** Months of the year in which these need their workers. */
const SEASONS: Partial<Record<Bld['kind'], number[]>> = {
  farm: FARM.works,
  landing: FISHING.months,
  pump: [PUMP.months[0], PUMP.months.at(-1)!],
};
/** A farm pays its workers only from March to July, and the extra hands even shorter; a landing pays nobody in winter. The
 * balance shows the average of the whole year. */
function wagesEvenedOut(t: Town) {
  const wage = wageNow(t);
  return t.state.blds.reduce((sum, b) => {
    if (b.kind === 'quarry' && b.staffed)
      return (
        sum +
        (jobsOf(t, b) + (b.helpers ?? 0) - annualHands(BUILDINGS.quarry.jobs, winterHelpers(t)) / 12) * wage
      );
    if (b.kind === 'farmhouse' && !b.site && !b.paused) {
      const year = farmYear(t, b.id).reduce((all, { hands, helpers }) => all + hands + helpers, 0) / 12;
      return sum + ((b.staffed ? jobsOf(t, b) : 0) + (b.helpers ?? 0) - year) * wage;
    }
    if (isPress(b)) {
      if (b.site || b.paused) return sum;
      const year = pressYear(t, b).reduce((all, hands) => all + hands, 0) / 12;
      return sum + ((b.staffed ? jobsOf(t, b) : 0) - year) * wage;
    }
    if (b.kind === 'goldWasher') {
      const year = goldAhead(t, 12).reduce((all, { hands }) => all + hands, 0) / 12;
      return sum + ((b.helpers ?? 0) - year) * wage;
    }
    if ((b.kind === 'brewhouse' || b.kind === 'brickyard') && !b.site && !b.paused) {
      const { months } = b.kind === 'brewhouse' ? BREW : BRICKS;
      const year = (BUILDINGS[b.kind].jobs * months.length * wage) / 12;
      return sum + (b.staffed ? jobsOf(t, b) : 0) * wage - year;
    }
    const season = SEASONS[b.kind];
    const shore = SHORE_MONTHS[b.kind];
    if (!(season || shore) || b.site || b.paused) return sum;
    const partOfYear = (shore ? shore.length : season![1] - season![0] + 1) / 12;
    const now = (b.staffed ? jobsOf(t, b) : 0) + (b.crop?.hands ?? 0);
    return sum + (now - BUILDINGS[b.kind].jobs * partOfYear) * wage;
  }, 0);
}

/** The episodes: what the merchant pays and takes in an average month, if the town goes on like this. */
function monthlyTrade(t: Town) {
  const { potteryPrice, potteryLoads, grainPrice, grainLoads } = merchantOf(t);
  const { blds, policy } = t.state;
  const working = (kind: Bld['kind']) => blds.filter((b) => b.kind === kind && b.staffed).length;
  // One year can also live from what is in the stores.
  const firings = Math.min(
    blds.filter((b) => isKiln(b) && b.staffed).length / FIRING.months,
    (working('claypit') * CLAY_PER_MONTH + stockOf(t, 'clay') / 12) / FIRING.clay,
    (working('forester') * WOOD_PER_MONTH + stockOf(t, 'wood') / 12) / FIRING.wood,
  );
  const plates = blds.reduce((sum, b) => sum + (b.got.goods > 0 ? b.floors / POTTERY_MONTHS : 0), 0);
  const toSell = working('store') ? Math.max(0, firings * FIRING.pottery - plates) : 0;
  const sold = Math.min(toSell, potteryLoads * LOAD);
  if (foodMonths(t) >= policy.buyBelow + 1) return (sold * potteryPrice) / LOAD;
  const perFarm = (FARM.harvest * (policy.harvest === 'help' ? 1 : FARM.alone)) / 12;
  const farms = blds.filter((b) => b.kind === 'farm' && !b.site && !b.paused).length;
  const lacking = Math.max(0, countFloors(t) - farms * perFarm);
  const bought = policy.buyBelow ? Math.min(lacking, grainLoads * LOAD) : 0;
  return (sold * potteryPrice - bought * grainPrice) / LOAD;
}
