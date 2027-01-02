import type { Rules } from '../../data/handbook/page';
import { hasBrickBills } from '../../sim/bricks';
import { hasGold } from '../../sim/gold';
import { levelRules } from '../../sim/levelRules';
import { upkeepRate } from '../../sim/money';
import type { Town } from '../../sim/town';
import { isArmed } from '../../sim/war/book';
import { hasSeaWar } from '../../sim/war/fleet';

/** Episodes one and two share the general handbook. Other towns keep the rules of their save. */
export function bookRules(town: Town): Rules | undefined {
  const free = town.state.freePlay;
  if (!free) return;
  const level = levelRules(town);
  // Some older rules inherit their defaults from the mode.
  return Object.assign(Object.create(town.rules), {
    pleasant: !!free.pleasant,
    fuel: !!free.fuel,
    brick: town.rules.brick,
    greatWorks: town.rules.greatWorks,
    bricks: hasBrickBills(town),
    pit: !!free.pit,
    snow: !!free.snow,
    flood: !!free.flood,
    twoWinters: !!free.scenario && !!free.flood,
    storm: !!free.storm,
    news: !!free.news,
    favours: !!free.favours,
    patron: !!free.patron && town.rules.patron,
    trust: !!free.trust,
    twoStreets: !!free.twoStreets,
    contracts: !!free.contracts,
    prices: !!free.market,
    taxes: !!free.taxes,
    lenders: !!free.loans,
    silver: !!free.silver,
    visits: !!free.visits,
    levels: !free.scenario && (!free.level || !!free.levelRules),
    stern: level.roadShut.length > 0,
    calm: level.isSafe,
    upkeep: upkeepRate(town),
    gold: hasGold(town),
    raids: isArmed(town),
    seaRaids: hasSeaWar(town),
  });
}
