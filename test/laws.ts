// All laws of the town. A new part of the game puts its own ones into this list.

import {
  COINS_BALANCE,
  FRUIT_BALANCE,
  HANDS_BALANCE,
  HOMES_BALANCE,
  PLANTS_BALANCE,
  PRICE_BALANCE,
} from './balance';
import { BATH_GRANT } from './bathStoneLaw';
import { ONLY_BOAT } from './boatLaw';
import { COIN_STORY } from './coinLaw';
import { WINTER_BARGAIN } from './contractLaw';
import { RICH_HOUSES } from './eliteLaw';
import { FAVOUR_BOOK } from './favourLaw';
import { GODS_LAW } from './godLaw';
import { GOLD_SAND } from './goldLaw';
import { GROVE_JARS, GROVE_LAND, GROVE_LIFE, GROVE_ROAD } from './groveLaw';
import { HANDS } from './handsLaw';
import { ORE } from './ironLaw';
import { COINS_BOOK, COINS_FROM, GOODS_BOOK, LAND, SAVE } from './law';
import { LEVEL_PROMISE } from './levelLaw';
import { HEAVY_TAX, PRICE_LIMITS } from './moneyLaw';
import { CLOSED_ROAD, NEWS_BOOK, RECEIPT } from './newsLaw';
import { PATRON_BOOK } from './patronLaw';
import { PIT_BOOKS, PIT_SHAPE } from './pitLaw';
import { PIT_ACCESS, PIT_HELPERS, PIT_PROMISE } from './pitSupply';
import { NEIGHBOURS } from './placeLaw';
import { POET_COUNT } from './poetLaw';
import { GUEST_BOOK } from './postLaw';
import { LOCAL_COUNT } from './scenarioLaw';
import { SHIPS } from './shipLaw';
import { WATER } from './shoreLaw';
import { SHORT_WALKS } from './shortWalkLaw';
import { WORK } from './trustLaw';
import { TWO_STREETS } from './twoStreetsLaw';
import { VISITS } from './visitLaw';
import { WAR } from './warLaw';
import { RIVER_LAW, SNOW_LAW, STORM_LAW } from './weatherLaw';

export const LAWS = [
  LAND,
  GOODS_BOOK,
  COINS_BOOK,
  COINS_FROM,
  COINS_BALANCE,
  PRICE_BALANCE,
  HANDS_BALANCE,
  WORK,
  PIT_SHAPE,
  PIT_BOOKS,
  BATH_GRANT,
  PIT_ACCESS,
  PIT_PROMISE,
  PIT_HELPERS,
  GROVE_LAND,
  GROVE_LIFE,
  GROVE_JARS,
  GROVE_ROAD,
  PLANTS_BALANCE,
  FRUIT_BALANCE,
  HOMES_BALANCE,
  COIN_STORY,
  GOLD_SAND,
  GODS_LAW,
  WAR,
  NEWS_BOOK,
  RECEIPT,
  WINTER_BARGAIN,
  CLOSED_ROAD,
  VISITS,
  PRICE_LIMITS,
  HEAVY_TAX,
  LEVEL_PROMISE,
  FAVOUR_BOOK,
  PATRON_BOOK,
  RICH_HOUSES,
  TWO_STREETS,
  HANDS,
  SNOW_LAW,
  RIVER_LAW,
  STORM_LAW,
  ONLY_BOAT,
  NEIGHBOURS,
  LOCAL_COUNT,
  SHORT_WALKS,
  SHIPS,
  GUEST_BOOK,
  WATER,
  ORE,
  POET_COUNT,
  SAVE,
];
