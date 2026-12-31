// What can happen to a town from outside. One list, and one scheduler for all of it: sim/events.ts.
//
// To add an event:
// 1. Give it a name in EventId and its line in EVENTS. That says when, how often and to whom it can happen.
// 2. Write its words in text/events.ts. The compiler asks for each of them.
// 3. Only if no event before it asked for the same thing: one line in NEEDS or one more form of Change, and the rule that
//    reads it. A rule never asks "did this event happen?" but "what is true in this month?", see changeIn().
// Quiet, the saved state, the look ahead of the panels and the page "Goods and trade" come with it.

import type { Good, Partner } from '../sim/types';
import { BREWER } from './beer';
import { STORY_EVERY } from './story';
import { BARGE_MONTHS } from './trade';

export type EventId =
  | 'order'
  | 'road'
  | 'army'
  | 'thanks'
  | 'elsewhere'
  | 'snake'
  | 'boatman'
  | 'wolf'
  | 'brewer'
  | 'brewerAgain'
  | 'wetHarvest'
  | 'fullBarns'
  | 'soldiers'
  | 'theirTheatre'
  | 'games'
  | 'otherPlates';
/** Under this name the town remembers it. What follows from something with a partner is remembered for each of them. */
export type EventKey = EventId | `${EventId}-${Partner}`;
/** How something ended. What comes after it asks for one of these. */
export type Outcome = 'done' | 'late' | 'letDown' | 'refused' | 'taken' | 'passed';

/** What must be true on the day on which the town hears of it. The rules are in sim/events.ts. */
export type Need =
  | 'trades'
  | 'noPromise'
  | 'notAlone'
  | 'buysFromHim'
  | 'fullGranary'
  | 'smellNearGate'
  | 'barleyForBrewer'
  | 'fewPrices'
  | 'tookMuch';

/** What is different while it lasts. Whatever it is, a town that it would ruin or leave hungry is spared: see canBear(). */
export type Change =
  /** No new cart of this partner. Who is on the road goes on, and a barge does not need the road. */
  | { closes: 'road' }
  /** Coins more for each load of what he sells. Below zero he asks less. */
  | { price: number }
  /** A part of the usual price more or less for these goods, in a town whose prices move. Without a way both when he buys and when
   * he sells. */
  | { parts: Partial<Record<Good, number>>; way?: 'sell' | 'buy' }
  /** He buys none of this good. */
  | { closes: 'good' };

export interface EventDef {
  /** Only on these maps. */
  maps?: string[];
  partner?: Partner;
  /** The partner of this map who sells us this good, or who buys it from us. */
  whoSells?: Good;
  whoBuys?: Good;
  good?: Good;
  /** Months of the year in which the town hears of it, the last one included. */
  window?: [from: number, to: number];
  /** Only in this year. Else each year again. */
  year?: number;
  /** At most one time in the life of a town. */
  once?: true;
  /** Not in the first months of a town. */
  notBefore?: number;
  /** It follows from how something else ended, so many months later. */
  after?: { event: EventId; outcome: Outcome | Outcome[]; months: [from: number, to: number] };
  /** From 0 to 1, drawn once for each year or each cause. */
  chance: number;
  needs: Need[];
  /** The town has to answer. */
  asks?: true;
  /** Somebody comes in person to a building of the town, and leaves something there. Which building that is stands in the saved
   * event, and all that shows follows from it: see visits.ts. */
  isVisit?: true;
  /** For so many months the town may take him up on it: see answerNews(). To say nothing is an answer too, and it ends without
   * a word. */
  offer?: number;
  /** Not a day of the calendar brings it: a barge that touches the quay, or the first roof that ever smells of smoke. */
  cause?: 'barge' | 'smell';
  /** Only in towns that were founded with this. */
  rule?: 'visits' | 'market';
  /** With a yes the town knows this good from then on. */
  brings?: 'beer';
  /** He does not give up when the town is not ready for him in his months. He comes as soon as it is. */
  isPatient?: true;
  /** It brings the town coins, or saves some. A fire does not keep this away. */
  helps?: true;
  /** It goes with a scene on the map. Any choice is on the building's panel, outside the queue for questions. */
  isAside?: true;
  /** Nobody comes to tell it: the end of the thing before it did that already. */
  isSilent?: true;
  /** Months between the news and the change, and how long the change lasts. */
  warns: number;
  lasts: number;
  change?: Change;
}

/** A man comes down from the pass with a kettle, to a town that has barley, people and coins enough. He stops at the granary. */
const KETTLE: EventDef = {
  maps: [BREWER.map],
  partner: 'clavenna',
  chance: 1,
  needs: ['barleyForBrewer'],
  isVisit: true,
  offer: 3,
  brings: 'beer',
  warns: 0,
  lasts: 0,
};
/** News that moves a price: told two months before, at most two in a year, and never two for the same good. The usual price is that
 * of goods.ts. */
const PRICE_NEWS = {
  rule: 'market',
  notBefore: 12,
  needs: ['fewPrices'] as Need[],
  warns: 2,
} satisfies Partial<EventDef>;
/** The first one goes first when two of them could come on the same day. */
export const EVENTS: Record<EventId, EventDef> = {
  /** The one order of the year. What he asks for, and how it goes, stays in sim/townOrder.ts. */
  order: { window: [3, 5], notBefore: 12, chance: 1, needs: [], asks: true, helps: true, warns: 0, lasts: 0 },
  /** The men of Cortona lift the planks of a bridge on their side. */
  road: {
    partner: 'cortona',
    window: [6, 7],
    notBefore: 12,
    chance: 1 / 4,
    needs: ['trades', 'noPromise', 'notAlone'],
    warns: 2,
    lasts: 2,
    change: { closes: 'road' },
  },
  /** 25 BCE. The war against the Salassi in the Alps is true, and what grain costs that autumn is invented. */
  army: {
    maps: ['comum'],
    partner: 'mediolanum',
    good: 'grain',
    window: [7, 7],
    year: -25,
    chance: 1,
    needs: [],
    warns: 2,
    lasts: 2,
    change: { price: 5 },
  },
  /** Who had his order from us thinks of us when he has something himself. */
  thanks: {
    after: { event: 'order', outcome: 'done', months: [5, 9] },
    chance: 1 / 2,
    needs: ['buysFromHim'],
    helps: true,
    warns: 1,
    lasts: 2,
    change: { price: -6 },
  },
  /** Who got less than half of what we promised buys it from somebody else for one year. */
  elsewhere: {
    after: { event: 'order', outcome: 'letDown', months: [0, 0] },
    chance: 1,
    needs: [],
    isSilent: true,
    warns: 1,
    lasts: 12,
    change: { closes: 'good' },
  },
  /** A snake goes under the wall of a full granary, before Ceres has her roof. The keeper sees a sign in it and the mason a
   * hole. Both lead to the same clay. */
  snake: {
    maps: ['arretium-open'],
    window: [8, 10],
    notBefore: 12,
    once: true,
    chance: 1 / 2,
    needs: ['fullGranary'],
    isVisit: true,
    offer: 1,
    warns: 0,
    lasts: 0,
  },
  /** A man nobody knows catches the rope of a barge. When it leaves he is gone, and his knot is still there. */
  boatman: {
    window: [BARGE_MONTHS[0], BARGE_MONTHS[1]],
    notBefore: 12,
    once: true,
    chance: 1 / 2,
    needs: [],
    cause: 'barge',
    rule: 'visits',
    isVisit: true,
    isAside: true,
    offer: 1,
    warns: 0,
    lasts: 0,
  },
  /** A wolf comes through the gate to the first roof that ever smells of smoke. He harms nobody. */
  wolf: {
    chance: 1 / 2,
    needs: ['smellNearGate'],
    cause: 'smell',
    rule: 'visits',
    isVisit: true,
    offer: 1,
    // The wolf comes when a roof smells.
    helps: true,
    isAside: true,
    warns: 0,
    lasts: 0,
  },
  brewer: { ...KETTLE, window: [4, 9], notBefore: 24, once: true },
  /** Who hears no, or nothing, comes one time more. */
  brewerAgain: {
    ...KETTLE,
    isPatient: true,
    after: { event: 'brewer', outcome: ['refused', 'passed'], months: [BREWER.again, BREWER.again + 11] },
  },
  /** It rained on the wheat of who sells us grain. */
  wetHarvest: {
    ...PRICE_NEWS,
    whoSells: 'grain',
    good: 'grain',
    window: [6, 6],
    chance: 1 / 5,
    lasts: 8,
    change: { parts: { grain: 0.4, beans: 0.2 }, way: 'buy' },
  },
  fullBarns: {
    ...PRICE_NEWS,
    whoSells: 'grain',
    good: 'grain',
    window: [6, 6],
    chance: 1 / 4,
    helps: true,
    lasts: 5,
    change: { parts: { grain: -0.25 }, way: 'buy' },
  },
  /** A legion camps on its way to somewhere else. It eats, and it is cold. */
  soldiers: {
    ...PRICE_NEWS,
    whoSells: 'grain',
    good: 'grain',
    window: [8, 11],
    chance: 1 / 6,
    lasts: 4,
    change: { parts: { grain: 0.25, wool: 0.25, cloth: 0.25 } },
  },
  /** He builds for himself. */
  theirTheatre: {
    ...PRICE_NEWS,
    whoSells: 'wood',
    good: 'wood',
    window: [2, 10],
    chance: 1 / 6,
    lasts: 8,
    change: { parts: { wood: 0.25, stone: 0.25 } },
  },
  /** Four days with guests in every house. */
  games: {
    ...PRICE_NEWS,
    whoBuys: 'wine',
    good: 'pottery',
    window: [3, 8],
    chance: 1 / 4,
    helps: true,
    lasts: 2,
    change: { parts: { pottery: 0.25, wine: 0.25 }, way: 'sell' },
  },
  /** Somebody else sees that he likes plates. */
  otherPlates: {
    ...PRICE_NEWS,
    good: 'pottery',
    window: [9, 11],
    chance: 1 / 6,
    needs: ['fewPrices', 'tookMuch'],
    lasts: 8,
    change: { parts: { pottery: -0.25 }, way: 'sell' },
  },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

export const NEWS = {
  /** The tick of the month at which the town hears of it: the look at which the order of the year is asked. */
  at: STORY_EVERY,
  /** Months between two questions from outside. */
  apart: 4,
  /** So many months after a fire nobody comes with bad news. */
  afterFire: 3,
  /** Who trades with one partner only needs so many coins, or so many months of food, before that road may close. */
  safe: { coins: 500, food: 12 },
  /** No event brings a town below this. */
  debt: -500,
  /** With fewer coins than this nothing from outside may hurt: no such event begins, and one that was named ends before it does
   * harm. From here to ruin it is so far that no closed road and no late payment covers the way. */
  poor: 200,
  /** An order that the player changed counts for so many months as it was, so nobody dodges the news with it. */
  remembers: 2,
  /** So many times in a year a price may move by news. */
  pricesInYear: 2,
  /** Who took so many loads of plates from us in this year is worth a visit of somebody else. */
  tookMuch: 4,
  /** With less than this part of a promise he is let down. */
  half: 0.5,
};
